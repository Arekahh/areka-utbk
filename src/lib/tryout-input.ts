/** Validasi input form tryout. Fungsi murni supaya mudah diuji; tidak ada akses database di sini. */

export const MAX_SCORE = 1000;

export type SubjectInput = {
  subject_id: string;
  score: number | null;
  correct: number | null;
  incorrect: number | null;
  unanswered: number | null;
  /** 0..1 dari ekstraksi AI; null bila diisi manual. */
  extraction_confidence: number | null;
};

export type ParsedTryout = {
  title: string;
  takenOn: string;
  source: string | null;
  totalScore: number | null;
  notes: string | null;
  results: SubjectInput[];
};

export type FieldErrors = Record<string, string>;
export type ParseResult = { ok: true; data: ParsedTryout } | { ok: false; errors: FieldErrors };

const isBlank = (v: string | undefined) => v === undefined || v.trim() === "";

/** "634", "634,5", "634.5" -> angka. Selain itu null. */
function toNumber(v: string): number | null {
  const n = Number(v.trim().replace(",", "."));
  return v.trim() !== "" && Number.isFinite(n) ? n : null;
}

function isRealDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/**
 * @param raw        nilai form sebagai string; kunci subtes: score_<id>, correct_<id>, incorrect_<id>, unanswered_<id>
 * @param subjectIds id subtes milik pengguna (hanya id ini yang diterima)
 * @param today      tanggal hari ini (YYYY-MM-DD, zona Jakarta); tryout tidak boleh bertanggal di masa depan
 */
export function parseTryoutInput(raw: Record<string, string>, subjectIds: string[], today: string): ParseResult {
  const errors: FieldErrors = {};

  const title = (raw.title ?? "").trim();
  if (!title) errors.title = "Judul wajib diisi.";
  else if (title.length > 120) errors.title = "Judul maksimal 120 karakter.";

  const takenOn = (raw.taken_on ?? "").trim();
  if (!isRealDate(takenOn)) errors.taken_on = "Tanggal tidak valid.";
  else if (takenOn > today) errors.taken_on = "Tanggal tidak boleh di masa depan.";

  const source = (raw.source ?? "").trim();
  if (source.length > 80) errors.source = "Nama sumber maksimal 80 karakter.";

  const notes = (raw.notes ?? "").trim();
  if (notes.length > 1000) errors.notes = "Catatan maksimal 1000 karakter.";

  let totalScore: number | null = null;
  if (!isBlank(raw.total_score)) {
    totalScore = toNumber(raw.total_score!);
    if (totalScore === null || totalScore < 0 || totalScore > MAX_SCORE) {
      errors.total_score = `Skor total harus angka 0 sampai ${MAX_SCORE}.`;
      totalScore = null;
    }
  }

  const results: SubjectInput[] = [];
  for (const id of subjectIds) {
    const f = {
      score: raw[`score_${id}`],
      correct: raw[`correct_${id}`],
      incorrect: raw[`incorrect_${id}`],
      unanswered: raw[`unanswered_${id}`],
    };
    if (Object.values(f).every(isBlank)) continue; // subtes tidak diisi

    const key = `subject_${id}`;
    let score: number | null = null;
    if (!isBlank(f.score)) {
      score = toNumber(f.score!);
      if (score === null || score < 0 || score > MAX_SCORE) {
        errors[key] = `Skor subtes harus angka 0 sampai ${MAX_SCORE}.`;
        continue;
      }
    }

    const countFields = [f.correct, f.incorrect, f.unanswered];
    const filled = countFields.filter((v) => !isBlank(v)).length;
    let counts: [number | null, number | null, number | null] = [null, null, null];
    if (filled > 0) {
      if (filled < 3) {
        errors[key] = "Isi ketiga jumlah (benar, salah, kosong), atau kosongkan semuanya. Isi 0 bila tidak ada.";
        continue;
      }
      const parsed = countFields.map((v) => {
        const n = toNumber(v!);
        return n !== null && Number.isInteger(n) && n >= 0 && n <= 500 ? n : null;
      });
      if (parsed.some((n) => n === null)) {
        errors[key] = "Jumlah soal harus bilangan bulat 0 sampai 500.";
        continue;
      }
      counts = parsed as [number, number, number];
    }

    const confRaw = raw[`conf_${id}`];
    const conf = isBlank(confRaw) ? null : toNumber(confRaw!);
    results.push({
      subject_id: id, score, correct: counts[0], incorrect: counts[1], unanswered: counts[2],
      extraction_confidence: conf !== null && conf >= 0 && conf <= 1 ? conf : null,
    });
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, data: { title, takenOn, source: source || null, totalScore, notes: notes || null, results } };
}
