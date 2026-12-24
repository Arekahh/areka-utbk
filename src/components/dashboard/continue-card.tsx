import Link from "next/link";
import { StellaHead } from "@/components/mascot/stella";

export function ContinueCard({ path, page }: { path: string; page: number }) {
  const title = path.split("/").pop()!.replace(/^\d+-/, "").replace(/_/g, " ");
  return (
    <section className="ribboned relative mb-4 flex flex-wrap items-center gap-4 pr-20 sm:pr-24 border-2 border-ink bg-card p-4 shadow-card">
      <StellaHead mood="happy" className="w-16" />
      <div className="min-w-0 flex-[1_1_10rem]">
        <h2 className="font-display text-xl text-ink">Lanjutin latihan kamu yuk</h2>
        <p className="break-words text-muted">{title}, halaman {page}</p>
      </div>
      <Link href="/latihan?lanjut=1" className="rounded-btn bg-primary px-4 py-2 text-white">Lanjutkan</Link>
    </section>
  );
}
