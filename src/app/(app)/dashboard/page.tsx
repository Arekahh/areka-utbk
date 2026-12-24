import { ContinueCard } from "@/components/dashboard/continue-card";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import { TidyTopics } from "@/components/dashboard/tidy-topics";
import { getDashboardData } from "@/lib/dashboard-data";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Dasbor · Areka UTBK Intelligence" };

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const [data, profile] = await Promise.all([
    getDashboardData(supabase),
    supabase.from("profiles").select("display_name").eq("id", user!.id).maybeSingle(),
  ]);
  const name = profile.data?.display_name || user!.email?.split("@")[0] || "Pengguna";

  const mark = user!.user_metadata.bookmark as { path: string; page: number } | null | undefined;

  return (
    <>
      {mark && <ContinueCard path={mark.path} page={mark.page} />}
      <DashboardView data={data} name={name} targetDate={process.env.NEXT_PUBLIC_UTBK_DATE} tools={<TidyTopics />} />
    </>
  );
}
