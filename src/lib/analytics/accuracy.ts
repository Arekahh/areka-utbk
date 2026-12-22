/**
 * Perhitungan statistik dasbor. Fungsi murni, tanpa akses database.
 *
 * Definisi akurasi: benar / (benar + salah + kosong).
 * Soal kosong dihitung sebagai tidak benar, sama seperti pada skor tryout.
 */

export type SubjectCounts = {
  subject: string;
  correct: number | null;
  incorrect: number | null;
  unanswered: number | null;
};

export type SubjectStatus = "lemah" | "berkembang" | "kuat" | "belum-cukup";

export type SubjectStat = {
  subject: string;
  correct: number;
  incorrect: number;
  unanswered: number;
  total: number;
  accuracy: number; // 0..1
  status: SubjectStatus;
};

/** Di bawah jumlah ini, status tidak ditetapkan supaya tidak menyesatkan. */
export const MIN_QUESTIONS_FOR_STATUS = 20;
export const WEAK_BELOW = 0.6;
export const STRONG_FROM = 0.75;

export function accuracy(correct: number, incorrect: number, unanswered: number): number | null {
  const total = correct + incorrect + unanswered;
  return total === 0 ? null : correct / total;
}

export function statusFor(acc: number, total: number): SubjectStatus {
  if (total < MIN_QUESTIONS_FOR_STATUS) return "belum-cukup";
  if (acc < WEAK_BELOW) return "lemah";
  if (acc < STRONG_FROM) return "berkembang";
  return "kuat";
}

/**
 * Menggabungkan hasil per subtes dari banyak tryout.
 * Baris yang jumlah benar/salah/kosongnya tidak lengkap dilewati (bukan dianggap nol).
 * Hasil diurutkan dari lemah ke kuat; subtes yang datanya belum cukup ada di akhir.
 */
export function aggregateSubjects(rows: SubjectCounts[]): SubjectStat[] {
  const map = new Map<string, { correct: number; incorrect: number; unanswered: number }>();
  for (const r of rows) {
    if (r.correct == null || r.incorrect == null || r.unanswered == null) continue;
    const cur = map.get(r.subject) ?? { correct: 0, incorrect: 0, unanswered: 0 };
    cur.correct += r.correct;
    cur.incorrect += r.incorrect;
    cur.unanswered += r.unanswered;
    map.set(r.subject, cur);
  }

  const stats: SubjectStat[] = [];
  for (const [subject, c] of map) {
    const total = c.correct + c.incorrect + c.unanswered;
    const acc = accuracy(c.correct, c.incorrect, c.unanswered);
    if (acc === null) continue;
    stats.push({ subject, ...c, total, accuracy: acc, status: statusFor(acc, total) });
  }

  return stats.sort((a, b) => {
    const aEnough = a.status !== "belum-cukup";
    const bEnough = b.status !== "belum-cukup";
    if (aEnough !== bEnough) return aEnough ? -1 : 1;
    return a.accuracy - b.accuracy;
  });
}

export function overallAccuracy(stats: SubjectStat[]): { accuracy: number; total: number } | null {
  const correct = stats.reduce((s, x) => s + x.correct, 0);
  const total = stats.reduce((s, x) => s + x.total, 0);
  return total === 0 ? null : { accuracy: correct / total, total };
}

export type ScoreEntry = { takenOn: string; title: string; score: number | null };

export type ScoreSummary = {
  count: number;
  latest: ScoreEntry & { score: number };
  previous: (ScoreEntry & { score: number }) | null;
  delta: number | null;
  average: number;
  highest: number;
  lowest: number;
  /** Urut dari lama ke baru, untuk grafik. */
  series: (ScoreEntry & { score: number })[];
};

/** Hanya tryout yang punya skor total yang dihitung. Tanpa data, hasilnya null. */
export function summarizeScores(entries: ScoreEntry[]): ScoreSummary | null {
  const series = entries
    .filter((e): e is ScoreEntry & { score: number } => e.score != null)
    .sort((a, b) => a.takenOn.localeCompare(b.takenOn) || a.title.localeCompare(b.title));
  if (series.length === 0) return null;

  const scores = series.map((s) => s.score);
  const latest = series[series.length - 1];
  const previous = series.length > 1 ? series[series.length - 2] : null;
  return {
    count: series.length,
    latest,
    previous,
    delta: previous ? latest.score - previous.score : null,
    average: scores.reduce((a, b) => a + b, 0) / scores.length,
    highest: Math.max(...scores),
    lowest: Math.min(...scores),
    series,
  };
}
