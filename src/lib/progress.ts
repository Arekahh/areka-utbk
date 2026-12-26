export type ModuleStatus = "tamat" | "proses" | "belum";

export const MODULE_STATUS: Record<ModuleStatus, { label: string; look: string }> = {
  tamat: { label: "RESMI MENAMATKAN", look: "bg-[#BFEBC4]" },
  proses: { label: "OWTEIWEI", look: "bg-soft" },
  belum: { label: "KERJAIN WOI", look: "bg-[#F4A9BE]" },
};

type Saved = { answers?: string; done?: boolean; tamat?: boolean; status?: ModuleStatus };

/** Tamat = sudah dinilai atau ditandai sendiri. Proses = ada jawaban, coretan, atau pembatas. */
export function moduleStatus(saved: Saved | undefined, touched: boolean): ModuleStatus {
  if (saved?.status) return saved.status; // dipindah manual
  if (saved?.done || saved?.tamat) return "tamat";
  return touched || saved?.answers?.trim() ? "proses" : "belum";
}

type Result = { score: number | null; correct: number | null; incorrect: number | null; unanswered: number | null };
type Answer = { path: string; data: { answers?: string; key?: string; marks?: unknown[] } | null };
type Part = { done: boolean; label: string };

/** Tiga kelengkapan tryout dinilai sendiri-sendiri: skor, PDF soal, dan jawaban. */
export function tryoutStatus(
  id: string, results: Result[], totalScore: number | null, subjects: number, hasPdf: boolean, answers: Answer[],
): Part[] {
  const filled = results.filter((r) => [r.score, r.correct, r.incorrect, r.unanswered].some((v) => v != null)).length;
  const score = filled ? `Skor ${filled}/${Math.max(subjects, filled)} subtes` : totalScore != null ? "Skor total" : "Skor";
  // Jawaban dan kunci dari PDF, atau tanda benar/salah dari isi cepat.
  const keyed = answers.some((a) => a.path.includes(`/to/${id}/`) && a.data?.answers?.trim() && a.data.key?.trim());
  const marked = answers.some((a) => a.path.includes(`/grid/${id}/`) && a.data?.marks?.length);
  return [
    { done: filled > 0 || totalScore != null, label: score },
    { done: hasPdf, label: "PDF soal" },
    { done: keyed || marked, label: !keyed && marked ? "Jawaban (isi cepat)" : "Jawaban & kunci" },
  ];
}
