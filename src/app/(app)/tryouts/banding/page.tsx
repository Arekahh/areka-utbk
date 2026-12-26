import { createClient } from "@/lib/supabase/server";
import { Compare } from "./compare";

export const metadata = { title: "Bandingkan tryout · Areka UTBK Intelligence" };

export default async function BandingPage() {
  const supabase = await createClient();
  const [tryouts, subjects] = await Promise.all([
    supabase.from("tryouts").select("id, title, tryout_results(subject_id, score, correct, incorrect, unanswered)").order("created_at"),
    supabase.from("subjects").select("id, name").order("name"),
  ]);
  const error = tryouts.error ?? subjects.error;
  if (error) throw new Error(`Gagal memuat perbandingan: ${error.message}`);
  return <Compare tryouts={tryouts.data ?? []} subjects={subjects.data ?? []} />;
}
