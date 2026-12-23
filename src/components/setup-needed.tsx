import { StellaHead } from "@/components/mascot/stella";

/** Ditampilkan bila variabel lingkungan Supabase belum diisi, supaya tidak berakhir sebagai halaman error mentah. */
export function SetupNeeded() {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-5 px-6 py-12">
      <div className="flex flex-col gap-4 rounded-card bg-card p-8 shadow-card">
        <StellaHead className="w-20" />
        <h1 className="m-0 font-display text-2xl font-bold text-ink">Supabase belum dikonfigurasi</h1>
        <p className="m-0 text-text">
          Isi <code className="rounded bg-line px-1.5 py-0.5 text-sm">NEXT_PUBLIC_SUPABASE_URL</code> dan{" "}
          <code className="rounded bg-line px-1.5 py-0.5 text-sm">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> di <code className="rounded bg-line px-1.5 py-0.5 text-sm">.env.local</code>, lalu jalankan ulang server.
        </p>
        <p className="m-0 text-sm text-muted">Langkah lengkapnya ada di README.md. Tampilan tanpa akun bisa dilihat di halaman pratinjau (data contoh).</p>
        <a href="/pratinjau" className="self-start border-b-[3px] border-ink pb-1 font-bold text-ink no-underline">
          Buka pratinjau
        </a>
      </div>
    </main>
  );
}
