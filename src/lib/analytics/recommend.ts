export const MIN_QUESTIONS_FOR_RECOMMENDATION = 5;
export const RECOMMEND_BELOW = 0.8;

export type TopicStat = { topic: string; subject: string; accuracy: number; questions: number };

const wrong = (t: TopicStat) => Math.round(t.questions * (1 - t.accuracy));

/**
 * Per materi. Materi dengan cukup soal jadi rekomendasi; yang soalnya masih sedikit
 * tetap ditampilkan terpisah (paling banyak salah dulu) tanpa dianggap rekomendasi.
 */
export function recommend(topics: TopicStat[]) {
  const weak = topics.filter((t) => t.accuracy < RECOMMEND_BELOW);
  return {
    recommendations: weak
      .filter((t) => t.questions >= MIN_QUESTIONS_FOR_RECOMMENDATION)
      .sort((a, b) => a.accuracy - b.accuracy || b.questions - a.questions),
    insufficient: weak
      .filter((t) => t.questions < MIN_QUESTIONS_FOR_RECOMMENDATION)
      .sort((a, b) => wrong(b) - wrong(a) || a.accuracy - b.accuracy),
  };
}
