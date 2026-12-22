// Normalisasi keluaran model untuk screenshot jawaban per soal. Tidak pernah menebak.
export type AnswerStatus = "correct" | "incorrect" | "unanswered" | "unknown";

export type AnswerRow = {
  number: number;
  status: AnswerStatus;
  chosenLabel: string | null;
  confidence: number;
  needsReview: boolean;
};

const STATUSES: AnswerStatus[] = ["correct", "incorrect", "unanswered", "unknown"];
export const MIN_CONFIDENCE = 0.8;

export function normalizeAnswers(raw: unknown) {
  const list = (raw as { answers?: unknown } | null)?.answers;
  const rows = new Map<number, AnswerRow>();
  let rejected = 0; // baris tanpa nomor soal yang sah

  for (const item of Array.isArray(list) ? list : []) {
    const r = (item ?? {}) as Record<string, unknown>;
    const number = r.number;
    if (typeof number !== "number" || !Number.isInteger(number) || number < 1 || number > 500) {
      rejected++;
      continue;
    }
    const status = STATUSES.find((s) => s === r.status) ?? "unknown";
    const label = typeof r.chosen_label === "string" ? r.chosen_label.trim().toUpperCase() : "";
    const chosenLabel = /^[A-E]$/.test(label) ? label : null;
    const c = r.confidence;
    const confidence = typeof c === "number" && c >= 0 && c <= 1 ? c : 0;
    const row: AnswerRow = {
      number,
      status,
      chosenLabel,
      confidence,
      needsReview:
        status === "unknown" ||
        confidence < MIN_CONFIDENCE ||
        (status === "unanswered" && chosenLabel !== null),
    };

    const prev = rows.get(number);
    if (!prev) rows.set(number, row);
    else if (prev.status !== status || prev.chosenLabel !== chosenLabel)
      // Dua bacaan bertentangan: jangan pilih salah satu.
      rows.set(number, { number, status: "unknown", chosenLabel: null, confidence: 0, needsReview: true });
  }

  const sorted = [...rows.values()].sort((a, b) => a.number - b.number);
  // Nomor yang hilang di antara nomor terkecil dan terbesar.
  const missing: number[] = [];
  for (let i = 1; i < sorted.length; i++)
    for (let n = sorted[i - 1].number + 1; n < sorted[i].number; n++) missing.push(n);

  return { rows: sorted, missing, rejected };
}
