/**
 * DATA CONTOH untuk halaman /pratinjau saja. Tidak pernah dibaca atau ditulis ke database,
 * dan tidak boleh diimpor dari rute yang memakai data pengguna.
 * Angka diambil dari mockup (Main.dc.html).
 */
import { aggregateSubjects, overallAccuracy, summarizeScores, type SubjectCounts } from "@/lib/analytics/accuracy";
import type { DashboardData, TryoutItem } from "@/lib/dashboard-data";

const tryoutsAsc: TryoutItem[] = [
  { id: "s1", title: "TO 1", takenOn: "2026-08-30", score: 548, source: "Platform A" },
  { id: "s2", title: "TO 2", takenOn: "2026-09-13", score: 571, source: "Platform A" },
  { id: "s3", title: "TO 3", takenOn: "2026-09-27", score: 560, source: "Platform B" },
  { id: "s4", title: "TO 4", takenOn: "2026-10-18", score: 602, source: "Platform A" },
  { id: "s5", title: "TO 5", takenOn: "2026-11-15", score: 618, source: "Platform B" },
  { id: "s6", title: "TO 6", takenOn: "2026-11-29", score: 634, source: "Platform A" },
];

// Jumlah soal per subtes mengikuti mockup; benar dibulatkan dari persentasenya.
const counts = (subject: string, total: number, pct: number): SubjectCounts => {
  const correct = Math.round(total * pct);
  return { subject, correct, incorrect: total - correct, unanswered: 0 };
};

const subjects = aggregateSubjects([
  counts("Penalaran Matematika", 70, 0.48),
  counts("Pengetahuan Kuantitatif", 96, 0.55),
  counts("Literasi Bahasa Inggris", 120, 0.63),
  counts("Penalaran Umum", 108, 0.71),
  counts("Pemahaman Bacaan dan Menulis", 90, 0.78),
  counts("Literasi Bahasa Indonesia", 110, 0.82),
]);

export const sampleDashboard: DashboardData = {
  tryouts: [...tryoutsAsc].reverse(),
  scores: summarizeScores(tryoutsAsc.map((t) => ({ takenOn: t.takenOn, title: t.title, score: t.score }))),
  subjects,
  overall: overallAccuracy(subjects),
  recommendations: [
    { topic: "Peluang", subject: "Pengetahuan Kuantitatif", accuracy: 0.41, questions: 48, trend: "turun" },
    { topic: "Barisan dan deret", subject: "Penalaran Matematika", accuracy: 0.46, questions: 38, trend: "turun" },
    { topic: "Inferensi bacaan", subject: "Literasi Bahasa Inggris", accuracy: 0.54, questions: 52, trend: "stabil" },
    { topic: "Silogisme", subject: "Penalaran Umum", accuracy: 0.6, questions: 44, trend: "naik" },
  ],
  insufficient: [{ topic: "Kata baku", subject: "Pemahaman Bacaan dan Menulis", accuracy: 0.33, questions: 3 }],
  notes: [
    "Salah hitung muncul di 11 dari 38 soal yang kamu jawab keliru.",
    "Waktu malam ini terbatas? Satu set 15 soal Peluang sudah cukup.",
  ],
};
