import Link from "next/link";
import { StellaHead } from "@/components/mascot/stella";
import type { Bookmark } from "@/lib/bookmarks";

/** Satu kotak per pembatas; klik kotak untuk langsung lanjut ke halaman itu. */
export function ContinueCard({ marks }: { marks: Bookmark[] }) {
  const list = [...marks].reverse(); // terbaru di depan
  return (
    <section className="mb-6 flex flex-wrap items-start gap-4 border-2 border-ink bg-card p-4 shadow-card sm:p-5">
      <StellaHead mood="happy" className="w-14 shrink-0 sm:w-16" />
      <div className="min-w-0 flex-[1_1_12rem]">
        <h2 className="font-display text-xl text-ink">Lanjutin latihan kamu yuk</h2>
        <p className="mt-1 mb-0 text-sm text-muted">
          {list.length} pembatas tersimpan. Pilih mau lanjut yang mana:
        </p>
        <ul className="m-0 mt-4 grid list-none grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] gap-3 p-0">
          {list.map((b, i) => {
            const file = b.path.split("/").pop()!;
            const title = file.replace(/^\d+-/, "").replace(/\.pdf$/i, "").replace(/_/g, " ");
            return (
              <li key={`${b.path}#${b.page}`}>
                <Link
                  href={`/latihan?buka=${encodeURIComponent(file)}&hal=${b.page}`}
                  className="group flex h-full flex-col gap-2 border-2 border-ink bg-bg p-3 text-ink no-underline shadow-card transition-transform hover:bg-soft active:translate-x-[3px] active:translate-y-[3px] active:shadow-none"
                >
                  <span className="flex items-center justify-between gap-2 text-xs font-bold">
                    <span className="border-2 border-ink bg-soft px-2 py-0.5">Hal {b.page}</span>
                    {i === 0 && <span className="text-primary">Terakhir</span>}
                  </span>
                  <span className="line-clamp-2 break-words font-bold leading-snug">{title}</span>
                  <span className="mt-auto text-sm text-muted group-hover:text-ink">Lanjut →</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
