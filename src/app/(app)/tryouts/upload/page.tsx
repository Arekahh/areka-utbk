import { getSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { UploadFlow } from "./upload-flow";

export const metadata = { title: "Unggah tryout · Areka UTBK Intelligence" };

export default async function UploadPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const [subjects, sources, profile] = await Promise.all([
    supabase.from("subjects").select("id, name").order("name"),
    supabase.from("tryout_sources").select("name").order("name"),
    supabase.from("profiles").select("ai_provider, ai_model").eq("id", user!.id).maybeSingle(),
  ]);
  if (subjects.error) throw new Error(`Gagal memuat subtes: ${subjects.error.message}`);
  if (sources.error) throw new Error(`Gagal memuat sumber tryout: ${sources.error.message}`);

  const config = getSupabaseConfig()!;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());

  return (
    <UploadFlow
      userId={user!.id}
      supabaseUrl={config.url}
      supabaseAnonKey={config.anonKey}
      subjects={subjects.data}
      sources={sources.data.map((s) => s.name)}
      today={today}
      model={profile.data?.ai_model ?? null}
    />
  );
}
