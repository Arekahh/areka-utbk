import { StellaBuddy } from "@/components/stella-buddy";
import { chatProviders } from "@/lib/ai/chat";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { SetupNeeded } from "@/components/setup-needed";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  if (!isSupabaseConfigured()) return <SetupNeeded />;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase.from("profiles").select("display_name").eq("id", user.id).maybeSingle();
  const email = user.email ?? "";

  return (
    <div className="mx-auto flex max-w-330 flex-col gap-8 px-5 pt-6 pb-12 sm:px-8">
      <AppHeader user={{ email, name: profile?.display_name || email.split("@")[0] || "Pengguna" }} />
      {children}
      <StellaBuddy userId={user.id} providers={chatProviders()} />
    </div>
  );
}
