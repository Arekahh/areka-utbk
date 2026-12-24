import type { SupabaseClient } from "@supabase/supabase-js";
import {
  aggregateSubjects,
  overallAccuracy,
  summarizeScores,
  type ScoreSummary,
  type SubjectStat,
} from "@/lib/analytics/accuracy";
import { parseKey, sameAnswer } from "@/lib/answer-key";

export type TryoutItem = {
  id: string;
  title: string;
  takenOn: string; // YYYY-MM-DD
  score: number | null;
  source: string | null;
};

export type Recommendation = {
  topic: string;
  subject: string;
  accuracy: number; // 0..1
  questions: number;
  trend?: "naik" | "turun" | "stabil";
};

export type Insufficient = { topic: string; accuracy: number; questions: number };

export type DashboardData = {
  tryouts: TryoutItem[]; // terbaru dulu
  scores: ScoreSummary | null;
  subjects: SubjectStat[];
  overall: { accuracy: number; total: number } | null;
  /** null = fitur belum aktif / belum ada data topik. Rekomendasi tidak pernah dikarang. */
  recommendations: Recommendation[] | null;
  insufficient: Insufficient | null;
  notes: string[] | null;
};

// Topik dari TO PDF. Hanya topik dengan minimal 5 soal dan akurasi di bawah 80%.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function topicRecommendations(db: any): Promise<Recommendation[] | null> {
  const [saved, tryouts] = await Promise.all([db.from("module_answers").select("path, data"), db.from("tryouts").select("id")]);
  if (saved.error || tryouts.error) return null;
  const alive = new Set(tryouts.data.map((t: { id: string }) => t.id));
  const stats = new Map<string, { topic: string; subject: string; right: number; total: number }>();
  for (const { path, data } of saved.data) {
    let to: { subject: string; items: [string, boolean][] } | null = null;
    if (data?.to) {
      if (!alive.has(data.to.tryoutId)) continue;
      to = data.to;
    } else if (data?.done && String(path).includes("/modules/")) {
      // Modul latihan yang sudah dinilai.
      const mine = parseKey(data.answers ?? "");
      const file = String(path).split("/").pop()!.replace(/^\d+-/, "").replace(/\.pdf$/i, "").replace(/_/g, " ");
      const graded = [...parseKey(data.key ?? "").values()].filter((k) => !k.unsure);
      to = { subject: file, items: graded.map((k) => [k.topic, sameAnswer(mine.get(k.number)?.answer ?? "", k.answer)]) };
    }
    if (!to) continue;
    for (const [topic, ok] of to.items) {
      const name = topic || to.subject; // tanpa topik: dikelompokkan per subtes
      const id = `${to.subject}|${name.toLowerCase()}`;
      const s = stats.get(id) ?? { topic: name, subject: to.subject, right: 0, total: 0 };
      s.total++;
      if (ok) s.right++;
      stats.set(id, s);
    }
  }
  const list = [...stats.values()]
    .map((s) => ({ topic: s.topic, subject: s.subject, accuracy: s.right / s.total, questions: s.total }))
    .filter((s) => s.questions >= 5 && s.accuracy < 0.8)
    .sort((a, b) => a.accuracy - b.accuracy);
  return list.length ? list : null;
}

/** Relasi embed Supabase bisa berupa objek atau larik, tergantung inferensi. */
function one<T>(v: T | T[] | null | undefined): T | null {
  if (Array.isArray(v)) return v[0] ?? null;
  return v ?? null;
}

type TryoutRow = {
  id: string;
  title: string;
  taken_on: string;
  total_score: number | string | null;
  tryout_sources: { name: string } | { name: string }[] | null;
};

type ResultRow = {
  correct: number | null;
  incorrect: number | null;
  unanswered: number | null;
  subjects: { name: string } | { name: string }[] | null;
};

export function toTryoutItem(r: TryoutRow): TryoutItem {
  return {
    id: r.id,
    title: r.title,
    takenOn: r.taken_on,
    score: r.total_score == null ? null : Number(r.total_score),
    source: one(r.tryout_sources)?.name ?? null,
  };
}

export async function listTryouts(supabase: SupabaseClient): Promise<TryoutItem[]> {
  const { data, error } = await supabase
    .from("tryouts")
    .select("id, title, taken_on, total_score, tryout_sources(name)")
    .order("taken_on", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Gagal memuat tryout: ${error.message}`);
  return (data as unknown as TryoutRow[]).map(toTryoutItem);
}

/** Data nyata untuk dasbor, dihitung dari tabel tryouts dan tryout_results milik pengguna (dibatasi RLS). */
export async function getDashboardData(supabase: SupabaseClient): Promise<DashboardData> {
  const [tryouts, resultsRes] = await Promise.all([
    listTryouts(supabase),
    supabase.from("tryout_results").select("correct, incorrect, unanswered, subjects(name)"),
  ]);
  if (resultsRes.error) throw new Error(`Gagal memuat hasil subtes: ${resultsRes.error.message}`);

  const subjects = aggregateSubjects(
    (resultsRes.data as unknown as ResultRow[]).flatMap((r) => {
      const name = one(r.subjects)?.name;
      return name ? [{ subject: name, correct: r.correct, incorrect: r.incorrect, unanswered: r.unanswered }] : [];
    }),
  );

  return {
    tryouts,
    scores: summarizeScores(tryouts.map((t) => ({ takenOn: t.takenOn, title: t.title, score: t.score }))),
    subjects,
    overall: overallAccuracy(subjects),
    // Dihitung dari soal per topik, yang baru ada setelah Fase 2 dan 3.
    recommendations: await topicRecommendations(supabase),
    insufficient: null,
    notes: null,
  };
}
