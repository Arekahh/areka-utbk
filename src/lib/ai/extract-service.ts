import { createHash } from "node:crypto";
import { extractionInputHash, type CacheKey } from "./cache";
import { estimateCostUsd, type Pricing } from "./cost";
import { normalizeExtraction, type Extraction, type SubjectRef } from "./extraction";
import { MAX_IMAGE_BYTES, MAX_IMAGES_PER_EXTRACTION, sniffImageMime } from "./image";
import { EXTRACT_PROMPT, EXTRACT_SYSTEM } from "./prompt";
import { AiError, type AiErrorCode, type AiProvider, type AiUsage } from "./types";

export type FileRow = { id: string; storage_path: string; mime_type: string; size_bytes: number; sha256: string };
export type DuplicateHit = { id: string; title: string; takenOn: string };

export type ExtractDeps = {
  provider: AiProvider;
  today: string; // YYYY-MM-DD zona Jakarta
  pricing: Pricing;
  loadFiles(ids: string[]): Promise<FileRow[]>;
  loadSubjects(): Promise<SubjectRef[]>;
  download(path: string): Promise<Uint8Array>;
  getCached(key: CacheKey): Promise<unknown | null>;
  /** true bila kuota harian masih ada dan permintaan tercatat. */
  reserveQuota(): Promise<boolean>;
  saveResult(key: CacheKey, firstFileId: string, raw: unknown, usage: AiUsage, estCostUsd: number | null): Promise<void>;
  findDuplicates(e: Extraction): Promise<DuplicateHit[]>;
  findLinkedTryouts(fileIds: string[]): Promise<string[]>;
};

export type ExtractOutcome = {
  extraction: Extraction;
  cached: boolean;
  usage: (AiUsage & { estCostUsd: number | null }) | null;
  provider: string;
  model: string;
  possibleDuplicates: DuplicateHit[];
  alreadyLinkedTo: string[];
};

/** Galat yang pesannya aman ditampilkan, dengan status HTTP yang cocok. */
export class ServiceError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

const STATUS: Record<AiErrorCode, number> = { config: 503, auth: 502, rate_limit: 429, bad_request: 502, blocked: 422, bad_response: 502, upstream: 502, timeout: 504 };
const EXPECTED_KEYS = ["title", "source", "taken_on", "total_score", "subjects"];
const ALLOWED = new Set(["image/png", "image/jpeg", "image/webp"]);
export const EXTRACT_KIND = "extract_result";

export async function runExtraction(deps: ExtractDeps, fileIds: string[]): Promise<ExtractOutcome> {
  const ids = [...new Set(fileIds)];
  if (ids.length < 1 || ids.length > MAX_IMAGES_PER_EXTRACTION) {
    throw new ServiceError(400, `Pilih 1 sampai ${MAX_IMAGES_PER_EXTRACTION} gambar.`);
  }

  const files = await deps.loadFiles(ids);
  if (files.length !== ids.length) throw new ServiceError(404, "Sebagian file tidak ditemukan.");
  if (files.some((f) => !ALLOWED.has(f.mime_type))) {
    throw new ServiceError(400, "Hanya gambar PNG, JPEG, atau WebP yang bisa diekstrak. PDF dipakai pada langkah analisis soal.");
  }

  const key: CacheKey = {
    kind: EXTRACT_KIND,
    provider: deps.provider.id,
    model: deps.provider.model,
    inputHash: extractionInputHash(files.map((f) => f.sha256)),
  };
  const subjects = await deps.loadSubjects();
  const finish = async (raw: unknown, cached: boolean, usage: ExtractOutcome["usage"]): Promise<ExtractOutcome> => {
    const extraction = normalizeExtraction(raw, subjects, deps.today);
    const [possibleDuplicates, alreadyLinkedTo] = await Promise.all([deps.findDuplicates(extraction), deps.findLinkedTryouts(ids)]);
    return { extraction, cached, usage, provider: key.provider, model: key.model, possibleDuplicates, alreadyLinkedTo };
  };

  // 1) Cache: file yang sama + model yang sama tidak diproses ulang, tidak memakai kuota, tidak berbiaya.
  const cached = await deps.getCached(key);
  if (cached !== null) return finish(cached, true, null);

  // 2) Unduh dan verifikasi isi file SEBELUM memakai kuota. Hash dari klien tidak dipercaya begitu saja.
  const images = [];
  for (const f of files) {
    const bytes = await deps.download(f.storage_path);
    if (bytes.length === 0 || bytes.length > MAX_IMAGE_BYTES) throw new ServiceError(400, "Ukuran file tidak valid (maksimal 15 MB).");
    const mime = sniffImageMime(bytes);
    if (!mime) throw new ServiceError(400, "Isi file bukan gambar PNG, JPEG, atau WebP yang valid.");
    if (createHash("sha256").update(bytes).digest("hex") !== f.sha256) {
      throw new ServiceError(400, "Isi file tidak cocok dengan data unggahan. Unggah ulang file tersebut.");
    }
    images.push({ mimeType: mime, data: bytes });
  }

  // 3) Kuota harian, dicatat sebelum panggilan berbayar.
  if (!(await deps.reserveQuota())) {
    throw new ServiceError(429, "Batas permintaan AI harian sudah tercapai. Coba lagi besok, atau isi tryout secara manual.");
  }

  // 4) Panggilan ke penyedia.
  let json: unknown;
  let usage: AiUsage;
  try {
    ({ json, usage } = await deps.provider.generateJson({ system: EXTRACT_SYSTEM, prompt: EXTRACT_PROMPT, images }));
  } catch (e) {
    if (e instanceof AiError) throw new ServiceError(STATUS[e.code], e.message);
    console.error("panggilan AI gagal tak terduga", e instanceof Error ? e.message : e);
    throw new ServiceError(500, "Terjadi kesalahan tak terduga saat memanggil AI.");
  }

  // Jawaban sampah tidak di-cache: pengguna boleh mencoba lagi, bukan terjebak pada hasil rusak.
  if (typeof json !== "object" || json === null || Array.isArray(json) || !EXPECTED_KEYS.some((k) => k in json)) {
    throw new ServiceError(502, "AI mengembalikan jawaban yang bentuknya tidak sesuai. Coba lagi atau ganti model.");
  }

  const estCostUsd = estimateCostUsd(key.model, usage, deps.pricing);
  await deps.saveResult(key, files[0].id, json, usage, estCostUsd);
  return finish(json, false, { ...usage, estCostUsd });
}
