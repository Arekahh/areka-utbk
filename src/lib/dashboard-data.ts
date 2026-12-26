import type { SupabaseClient } from "@supabase/supabase-js";
import {
  aggregateSubjects,
  overallAccuracy,
  summarizeScores,
  type ScoreSummary,
  type SubjectStat,
} from "@/lib/analytics/accuracy";
import { recommend, type TopicStat } from "@/lib/analytics/recommend";
import { cleanTopic, topicId } from "@/lib/analytics/topic-name";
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

export type Insufficient = TopicStat;

export type DashboardData = {
  tryouts: TryoutItem[]; // terbaru dulu
  scores: ScoreSummary | null;
  subjects: SubjectStat[];
  overall: { accuracy: number; total: number } | null;
  /** null = fitur belum aktif / belum ada data topik. Rekomendasi tidak pernah dikarang. */
  recommendations: Recommendation[] | null;
  insufficient: Insufficient[];
  notes: string[] | null;
};

// Statistik per materi dari data per soal. Penyaringan dan urutan ada di recommend().
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function listTopics(db: any, names: Record<string, string> = {}): Promise<TopicStat[]> {
  const [saved, tryouts] = await Promise.all([db.from("module_answers").select("path, data"), db.from("tryouts").select("id")]);
  if (saved.error || tryouts.error) return [];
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
      const raw = cleanTopic(topic ?? "");
      if (!raw) continue; // soal tanpa materi tidak dijadikan "materi" sebesar subtes
      const name = names[topicId(to.subject, raw)] ?? raw;
      const id = topicId(to.subject, name);
      const s = stats.get(id) ?? { topic: name, subject: to.subject, right: 0, total: 0 };
      s.total++;
      if (ok) s.right++;
      stats.set(id, s);
    }
  }
  return [...stats.values()].map((s) => ({ topic: s.topic, subject: s.subject, accuracy: s.right / s.total, questions: s.total }));
}

/** Hasil "rapikan nama materi" yang tersimpan; yang terbaru menang. */
async function topicNames(supabase: SupabaseClient): Promise<Record<string, string>> {
  const { data } = await supabase.from("ai_analysis_records").select("result").eq("kind", "topic_names").order("created_at");
  return Object.assign({}, ...(data ?? []).map((r) => r.result?.map ?? {}));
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

  const { recommendations, insufficient } = recommend(await listTopics(supabase, await topicNames(supabase)));

  return {
    tryouts,
    scores: summarizeScores(tryouts.map((t) => ({ takenOn: t.takenOn, title: t.title, score: t.score }))),
    subjects,
    overall: overallAccuracy(subjects),
    recommendations: recommendations.length ? recommendations : null,
    insufficient,
    notes: null,
  };
}
