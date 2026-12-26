import Link from "next/link";
import { StellaHead } from "@/components/mascot/stella";
import { Alert } from "@/components/ui/field";
import { buttonVariants } from "@/components/ui/button";
import { listTryouts } from "@/lib/dashboard-data";
import { formatDate, num } from "@/lib/format";
import { tryoutStatus } from "@/lib/progress";
import { createClient } from "@/lib/supabase/server";
import { DeleteTryoutButton } from "./delete-button";

export const metadata = { title: "Tryout · Areka UTBK Intelligence" };

export default async function TryoutsPage({ searchParams }: { searchParams: Promise<{ tersimpan?: string }> }) {
  const { tersimpan } = await searchParams;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const [tryouts, results, subjects, answers] = await Promise.all([
    listTryouts(supabase),
    supabase.from("tryouts").select("id, tryout_results(score, correct, incorrect, unanswered)"),
    supabase.from("subjects").select("id", { count: "exact", head: true }),
    supabase.from("module_answers").select("path, data").or("path.like.*/to/*,path.like.*/grid/*"),
  ]);
  const failed = results.error ?? subjects.error ?? answers.error;
  if (failed) throw new Error(`Gagal memuat status tryout: ${failed.message}`);
  const byId = new Map(results.data!.map((r) => [r.id, r.tryout_results]));
  const rows = await Promise.all(
    tryouts.map(async (t) => {
      const pdfs = await supabase.storage.from("uploads").list(`${auth.user?.id}/to/${t.id}`);
      if (pdfs.error) throw new Error(`Gagal memuat PDF tryout: ${pdfs.error.message}`);
      const hasPdf = pdfs.data.some((f) => f.name.endsWith(".pdf"));
      return { ...t, parts: tryoutStatus(t.id, byId.get(t.id) ?? [], t.score, subjects.count ?? 0, hasPdf, answers.data!) };
    }),
  );
  const complete = rows.filter((t) => t.parts.every((p) => p.done)).length;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="m-0 font-display text-3xl font-bold text-ink">Tryout</h1>
        <Link href="/tryouts/banding" className="underline">Bandingkan tryout</Link>
        <Link href="/tryouts/new" className={buttonVariants()}>
          Tambah tryout
        </Link>
      </div>

      {tersimpan && <Alert tone="success">Tryout tersimpan. Dasbor sudah diperbarui.</Alert>}

      {rows.length > 0 && (
        <p className="m-0 text-text">
          {complete} tryout sudah lengkap, {rows.length - complete} masih ada yang kurang.
        </p>
      )}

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
                <th scope="col" className="px-4 py-4">Kelengkapan</th>
                <th scope="col" className="px-4 py-4 text-right">Skor</th>
                <th scope="col" className="px-6 py-4 text-right">
                  <span className="sr-only">Aksi</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.id} className="border-b border-line last:border-0">
                  <th scope="row" className="px-6 py-4 font-bold text-ink">
                    <Link href={`/tryouts/${t.id}`} className="underline">{t.title}</Link>
                  </th>
                  <td className="px-4 py-4 text-text">{formatDate(t.takenOn)}</td>
                  <td className="px-4 py-4 text-text">{t.source ?? <span className="text-muted">–</span>}</td>
                  <td className="px-4 py-4">
                    <ul className="m-0 flex list-none flex-col items-start gap-1 p-0">
                      {t.parts.map((p) => (
                        <li key={p.label} className={`border-2 border-ink px-2 text-xs font-bold whitespace-nowrap text-ink ${p.done ? "bg-[#BFEBC4]" : "bg-[#F4A9BE]"}`}>
                          {p.done ? "✓" : "✕ Belum:"} {p.label}
                        </li>
                      ))}
                    </ul>
                  </td>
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
