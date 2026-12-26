import type { Extraction, Fld } from "@/lib/ai/extraction";
import { subjectConfidence } from "@/lib/ai/extraction";

/** Nilai awal form konfirmasi dari hasil ekstraksi. Tidak ada nilai yang diisi bila AI tidak membacanya. */
export type FormInitial = {
  values: Record<string, string>;
  /** nama field -> pesan "perlu diperiksa" */
  flags: Record<string, string>;
  fileIds: string[];
  /** subjectId -> keyakinan rata-rata ekstraksi (untuk disimpan di tryout_results) */
  confidence: Record<string, number>;
  /** Subtes yang dibaca AI tetapi tidak cocok dengan subtes mana pun: ditampilkan, tidak diisikan. */
  unmatched: { rawName: string; summary: string }[];
};

function flagFor(f: Fld<unknown>): string | undefined {
  if (!f.uncertain) return undefined;
  if (f.note) return f.note;
  if (f.value === null) return "Tidak terbaca di screenshot. Isi manual.";
  if (f.confidence === null) return "AI tidak melaporkan tingkat keyakinan. Cocokkan dengan screenshot.";
  return `Keyakinan AI rendah (${Math.round(f.confidence * 100)}%). Cocokkan dengan screenshot.`;
}

export function toFormInitial(e: Extraction, fileIds: string[]): FormInitial {
  const values: Record<string, string> = {};
  const flags: Record<string, string> = {};
  const confidence: Record<string, number> = {};

  const put = (name: string, f: Fld<string | number>) => {
    values[name] = f.value === null ? "" : String(f.value); // "" (bukan undefined) agar default seperti tanggal hari ini tidak ikut terisi
    const flag = flagFor(f);
    if (flag) flags[name] = flag;
  };

  put("title", e.title);
  put("source", e.source);
  put("taken_on", e.takenOn);
  put("total_score", e.totalScore);

  const unmatched: FormInitial["unmatched"] = [];
  for (const s of e.subjects) {
    if (!s.subjectId) {
      const show = (label: string, f: Fld<number>) => `${label} ${f.value ?? "–"}`;
      unmatched.push({
        rawName: s.rawName,
        summary: [show("skor", s.score), show("benar", s.correct), show("salah", s.incorrect), show("kosong", s.unanswered)].join(", "),
      });
      continue;
    }
    put(`score_${s.subjectId}`, s.score);
    put(`correct_${s.subjectId}`, s.correct);
    put(`incorrect_${s.subjectId}`, s.incorrect);
    put(`unanswered_${s.subjectId}`, s.unanswered);
    const c = subjectConfidence(s);
    if (c !== null) confidence[s.subjectId] = c;
  }
  return { values, flags, fileIds, confidence, unmatched };
}
