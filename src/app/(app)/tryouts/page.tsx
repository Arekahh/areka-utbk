import Link from "next/link";
import { StellaHead } from "@/components/mascot/stella";
import { Alert } from "@/components/ui/field";
import { buttonVariants } from "@/components/ui/button";
import { listTryouts } from "@/lib/dashboard-data";
import { formatDate, num } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { DeleteTryoutButton } from "./delete-button";

export const metadata = { title: "Tryout · Areka UTBK Intelligence" };

export default async function TryoutsPage({ searchParams }: { searchParams: Promise<{ tersimpan?: string }> }) {
  const { tersimpan } = await searchParams;
  const supabase = await createClient();
  const tryouts = await listTryouts(supabase);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="m-0 font-display text-3xl font-bold text-ink">Tryout</h1>
        <Link href="/tryouts/new" className={buttonVariants()}>
          Tambah tryout
        </Link>
      </div>

      {tersimpan && <Alert tone="success">Tryout tersimpan. Dasbor sudah diperbarui.</Alert>}

      {tryouts.length === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-card bg-card p-8 shadow-card">
          <StellaHead mood="happy" className="w-20" />
          <h2 className="m-0 font-display text-xl font-bold text-ink">Belum ada tryout</h2>
          <p className="m-0 text-text">Catat tryout pertamamu. Skor, grafik, dan akurasi per subtes dihitung otomatis dari yang kamu simpan.</p>
          <Link href="/tryouts/new" className={buttonVariants({ size: "sm" })}>
            Tambah tryout
          </Link>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-card bg-card shadow-card">
          <table className="w-full min-w-xl border-collapse text-left text-sm">
            <caption className="sr-only">Daftar tryout, terbaru di atas</caption>
            <thead>
              <tr className="border-b-2 border-line text-xs tracking-widest text-muted uppercase">
                <th scope="col" className="px-6 py-4">Tryout</th>
                <th scope="col" className="px-4 py-4">Tanggal</th>
                <th scope="col" className="px-4 py-4">Sumber</th>
                <th scope="col" className="px-4 py-4 text-right">Skor</th>
                <th scope="col" className="px-6 py-4 text-right">
                  <span className="sr-only">Aksi</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {tryouts.map((t) => (
                <tr key={t.id} className="border-b border-line last:border-0">
                  <th scope="row" className="px-6 py-4 font-bold text-ink">
                    <Link href={`/tryouts/${t.id}`} className="underline">{t.title}</Link>
                  </th>
                  <td className="px-4 py-4 text-text">{formatDate(t.takenOn)}</td>
                  <td className="px-4 py-4 text-text">{t.source ?? <span className="text-muted">–</span>}</td>
                  <td className="px-4 py-4 text-right font-display text-lg font-bold text-mid">{t.score == null ? "–" : num(t.score)}</td>
                  <td className="px-6 py-4">
                    <DeleteTryoutButton id={t.id} title={t.title} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
