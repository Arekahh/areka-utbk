/**
 * Mengubah keluaran model (tidak tepercaya) menjadi bentuk yang aman untuk ditampilkan di layar konfirmasi.
 * Prinsip: tidak ada nilai yang dikarang. Yang tidak terbaca tetap null, yang meragukan ditandai `uncertain`.
 * Keyakinan dari model adalah pengakuan model sendiri, bukan ukuran akurasi terkalibrasi; pengguna tetap yang memverifikasi.
 */

export const CONFIDENCE_THRESHOLD = 0.8;
export const MAX_SCORE = 1000;
export const MAX_COUNT = 500;

export type Fld<T> = {
  value: T | null;
  confidence: number | null;
  /** true bila nilai kosong, keyakinan rendah, keyakinan tidak dilaporkan, atau gagal pemeriksaan. */
  uncertain: boolean;
  note?: string;
};

export type ExtractedSubject = {
  rawName: string;
  subjectId: string | null;
  matchedBy: "exact" | "abbr" | "contains" | null;
  score: Fld<number>;
  correct: Fld<number>;
  incorrect: Fld<number>;
  unanswered: Fld<number>;
};

export type Extraction = {
  title: Fld<string>;
  source: Fld<string>;
  takenOn: Fld<string>;
  totalScore: Fld<number>;
  subjects: ExtractedSubject[];
  warnings: string[];
};

export type SubjectRef = { id: string; name: string };

type Raw = Record<string, unknown>;
const isObj = (v: unknown): v is Raw => typeof v === "object" && v !== null && !Array.isArray(v);

function readConfidence(v: unknown): number | null {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  if (!Number.isFinite(n)) return null;
  // Beberapa model memakai skala 0-100.
  const c = n > 1 && n <= 100 ? n / 100 : n;
  return c < 0 || c > 1 ? null : c;
}

function mk<T>(value: T | null, confidence: number | null, note?: string): Fld<T> {
  const uncertain = value === null || confidence === null || confidence < CONFIDENCE_THRESHOLD || !!note;
  return { value, confidence, uncertain, ...(note ? { note } : {}) };
}

function field(raw: unknown): { value: unknown; confidence: number | null } {
  if (isObj(raw)) return { value: raw.value ?? null, confidence: readConfidence(raw.confidence) };
  // Model mengembalikan nilai polos tanpa keyakinan: terima nilainya, tandai tidak pasti.
  return { value: raw ?? null, confidence: null };
}

/** "634", "634.5", "634,5" -> angka; selain itu null. Tidak menebak format lain. */
function toNumber(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "string" && /^\s*-?\d+([.,]\d+)?\s*$/.test(v)) return Number(v.trim().replace(",", "."));
  return null;
}

function textField(raw: unknown, max: number): Fld<string> {
  const f = field(raw);
  const s = typeof f.value === "string" ? f.value.trim() : "";
  if (!s) return mk<string>(null, f.confidence);
  return mk(s.slice(0, max), f.confidence);
}

function scoreField(raw: unknown): Fld<number> {
  const f = field(raw);
  if (f.value === null) return mk<number>(null, f.confidence);
  const n = toNumber(f.value);
  if (n === null) return mk<number>(null, f.confidence, "Nilai tidak terbaca sebagai angka.");
  if (n < 0 || n > MAX_SCORE) return mk<number>(null, f.confidence, `Skor ${n} di luar rentang 0 sampai ${MAX_SCORE}.`);
  return mk(n, f.confidence);
}

function countField(raw: unknown): Fld<number> {
  const f = field(raw);
  if (f.value === null) return mk<number>(null, f.confidence);
  const n = toNumber(f.value);
  if (n === null || !Number.isInteger(n)) return mk<number>(null, f.confidence, "Jumlah soal tidak terbaca sebagai bilangan bulat.");
  if (n < 0 || n > MAX_COUNT) return mk<number>(null, f.confidence, `Jumlah ${n} di luar rentang 0 sampai ${MAX_COUNT}.`);
  return mk(n, f.confidence);
}

const MONTHS: Record<string, number> = {
  jan: 1, januari: 1, january: 1, feb: 2, februari: 2, february: 2, mar: 3, maret: 3, march: 3, apr: 4, april: 4,
  mei: 5, may: 5, jun: 6, juni: 6, june: 6, jul: 7, juli: 7, july: 7, agu: 8, agt: 8, agustus: 8, aug: 8, august: 8,
  sep: 9, sept: 9, september: 9, okt: 10, oktober: 10, oct: 10, october: 10, nov: 11, november: 11, des: 12, desember: 12, dec: 12, december: 12,
};

function validYmd(y: number, m: number, d: number): string | null {
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** ISO "2026-11-29" atau "29 Nov 2026". Tahun harus tertulis; tidak ada tebakan tahun. */
export function parseDate(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const s = v.trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  if (m) return validYmd(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})\s+([A-Za-z]+)\.?\s+(\d{4})$/.exec(s);
  if (m && MONTHS[m[2].toLowerCase()]) return validYmd(+m[3], MONTHS[m[2].toLowerCase()], +m[1]);
  return null;
}

function dateField(raw: unknown, today: string): Fld<string> {
  const f = field(raw);
  if (f.value === null || f.value === "") return mk<string>(null, f.confidence);
  const d = parseDate(f.value);
  if (!d) return mk<string>(null, f.confidence, "Tanggal tidak terbaca dengan pasti.");
  if (d > today) return mk(d, f.confidence, "Tanggal berada di masa depan. Periksa kembali.");
  return mk(d, f.confidence);
}

// ---------- pencocokan nama subtes ----------

const norm = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, " ").replace(/\b(subtes|tes)\b/g, " ").replace(/\s+/g, " ").trim();

/** Singkatan umum subtes UTBK-SNBT -> nama yang dikenal. Hanya dipakai bila nama tujuan ada di daftar pengguna. */
const ABBR: Record<string, string> = {
  pu: "penalaran umum",
  ppu: "pengetahuan dan pemahaman umum",
  pbm: "pemahaman bacaan dan menulis",
  pk: "pengetahuan kuantitatif",
  lbi: "literasi bahasa indonesia",
  lbe: "literasi bahasa inggris",
  lbing: "literasi bahasa inggris",
  pm: "penalaran matematika",
};

export function matchSubject(rawName: string, subjects: SubjectRef[]): { id: string; via: "exact" | "abbr" | "contains" } | null {
  const n = norm(rawName);
  if (!n) return null;
  const byNorm = subjects.map((s) => ({ id: s.id, n: norm(s.name) }));

  const exact = byNorm.filter((s) => s.n === n);
  if (exact.length === 1) return { id: exact[0].id, via: "exact" };

  const target = ABBR[n.replace(/\s/g, "")];
  if (target) {
    const hit = byNorm.filter((s) => s.n === target);
    if (hit.length === 1) return { id: hit[0].id, via: "abbr" };
  }

  if (n.length >= 6) {
    const hits = byNorm.filter((s) => s.n.includes(n) || (s.n.length >= 6 && n.includes(s.n)));
    if (hits.length === 1) return { id: hits[0].id, via: "contains" }; // ambigu (lebih dari satu) -> tidak dicocokkan
  }
  return null;
}

// ---------- normalisasi utama ----------

export function normalizeExtraction(raw: unknown, subjects: SubjectRef[], today: string): Extraction {
  const warnings: string[] = [];
  if (!isObj(raw)) {
    return {
      title: mk<string>(null, null), source: mk<string>(null, null), takenOn: mk<string>(null, null), totalScore: mk<number>(null, null),
      subjects: [], warnings: ["Jawaban AI tidak bisa dipahami. Isi manual atau coba lagi."],
    };
  }

  if (Array.isArray(raw.warnings)) {
    for (const w of raw.warnings.slice(0, 10)) if (typeof w === "string" && w.trim()) warnings.push(w.trim().slice(0, 300));
  }

  const used = new Set<string>();
  const out: ExtractedSubject[] = [];
  for (const item of (Array.isArray(raw.subjects) ? raw.subjects : []).slice(0, 20)) {
    if (!isObj(item)) continue;
    const rawName = typeof item.name === "string" ? item.name.trim().slice(0, 120) : "";
    if (!rawName) continue;

    let match = matchSubject(rawName, subjects);
    if (match && used.has(match.id)) {
      warnings.push(`Subtes "${rawName}" cocok dengan subtes yang sudah terisi; pilih manual.`);
      match = null;
    }
    if (match) used.add(match.id);

    out.push({
      rawName,
      subjectId: match?.id ?? null,
      matchedBy: match?.via ?? null,
      score: scoreField(item.score),
      correct: countField(item.correct),
      incorrect: countField(item.incorrect),
      unanswered: countField(item.unanswered),
    });
  }

  return {
    title: textField(raw.title, 120),
    source: textField(raw.source, 80),
    takenOn: dateField(raw.taken_on, today),
    totalScore: scoreField(raw.total_score),
    subjects: out,
    warnings,
  };
}

/** Rata-rata keyakinan semua nilai terisi pada satu subtes; null bila tidak ada yang dilaporkan. */
export function subjectConfidence(s: ExtractedSubject): number | null {
  const cs = [s.score, s.correct, s.incorrect, s.unanswered].flatMap((f) => (f.value !== null && f.confidence !== null ? [f.confidence] : []));
  return cs.length ? Math.round((cs.reduce((a, b) => a + b, 0) / cs.length) * 100) / 100 : null;
}
