import Link from "next/link";
import { Stella } from "@/components/mascot/stella";
import { SetupNeeded } from "@/components/setup-needed";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { cn } from "@/lib/utils";
import { AuthForm } from "./auth-form";

export const metadata = { title: "Masuk · Areka UTBK Intelligence" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ mode?: string }> }) {
  // Baca searchParams lebih dulu: halaman ini harus dinamis agar konfigurasi dibaca saat runtime, bukan dibekukan saat build.
  const { mode: raw } = await searchParams;
  if (!isSupabaseConfigured()) return <SetupNeeded />;

  const mode = raw === "daftar" ? "daftar" : "masuk";

  const tab = (active: boolean) =>
    cn("border-b-[3px] pb-1.5 text-lg font-semibold no-underline", active ? "border-ink text-ink" : "border-transparent text-primary hover:text-ink");

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-wrap items-center justify-center gap-10 px-6 py-12">
      <div className="flex w-full max-w-md flex-col gap-6 rounded-hero bg-card p-8 shadow-hero sm:p-10">
        <div className="flex flex-col gap-2">
          <p className="m-0 text-[13px] font-bold tracking-[0.14em] text-primary uppercase">Areka UTBK Intelligence</p>
          <h1 className="m-0 font-display text-3xl font-bold text-ink">{mode === "masuk" ? "Masuk" : "Buat akun"}</h1>
        </div>
        <div className="flex gap-8">
          <Link href="/login" aria-current={mode === "masuk" ? "page" : undefined} className={tab(mode === "masuk")}>
            Masuk
          </Link>
          <Link href="/login?mode=daftar" aria-current={mode === "daftar" ? "page" : undefined} className={tab(mode === "daftar")}>
            Daftar
          </Link>
        </div>
        <AuthForm key={mode} mode={mode} />
        <Link href="/pratinjau" className="text-sm font-semibold text-muted underline underline-offset-4">
          Lihat pratinjau dengan data contoh
        </Link>
      </div>
      <Stella className="hidden h-auto w-64 md:block" />
    </main>
  );
}
