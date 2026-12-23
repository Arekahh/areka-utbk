import { AppHeader } from "@/components/app-header";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import { sampleDashboard } from "@/lib/sample-data";

export const metadata = { title: "Pratinjau (data contoh) · Areka UTBK Intelligence" };

/** Halaman publik dengan DATA CONTOH. Tidak menyentuh database dan tidak membutuhkan login. */
export default function PreviewPage() {
  return (
    <div className="mx-auto flex max-w-330 flex-col gap-8 px-5 pt-6 pb-12 sm:px-8">
      <AppHeader user={null} />
      <DashboardView data={sampleDashboard} name="Areka" sample />
    </div>
  );
}
