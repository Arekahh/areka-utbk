import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { TryoutForm } from "./tryout-form";

export const metadata = { title: "Tambah tryout · Areka UTBK Intelligence" };

export default async function NewTryoutPage() {
  const supabase = await createClient();
  const [subjects, sources] = await Promise.all([
    supabase.from("subjects").select("id, name").order("name"),
    supabase.from("tryout_sources").select("name").order("name"),
  ]);
  if (subjects.error) throw new Error(`Gagal memuat subtes: ${subjects.error.message}`);
  if (sources.error) throw new Error(`Gagal memuat sumber tryout: ${sources.error.message}`);

  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="m-0 font-display text-3xl font-bold text-ink">Tambah tryout</h1>
        <p className="m-0 text-muted">
          Isi manual. Punya screenshot hasilnya?{" "}
          <Link href="/tryouts/upload" className="font-semibold text-ink underline underline-offset-4">
            Unggah dan biarkan AI mengisi
          </Link>
          .
        </p>
      </div>
      <TryoutForm subjects={subjects.data} sources={sources.data.map((s) => s.name)} today={today} />
    </div>
  );
}
