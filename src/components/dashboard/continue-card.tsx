import Link from "next/link";
import { StellaHead } from "@/components/mascot/stella";
import type { Bookmark } from "@/lib/bookmarks";

/** Satu kotak per pembatas; klik kotak untuk langsung lanjut ke halaman itu. */
export function ContinueCard({ marks }: { marks: Bookmark[] }) {
  const list = [...marks].reverse(); // terbaru di depan
  return (
    <section className="mb-4 flex flex-wrap items-start gap-4 border-2 border-ink bg-card p-4 shadow-card">
      <StellaHead mood="happy" className="w-16" />
      <div className="min-w-0 flex-[1_1_12rem]">
        <h2 className="font-display text-xl text-ink">Lanjutin latihan kamu yuk</h2>
        <p className="m-0 text-sm text-muted">Pilih mau lanjut yang mana:</p>
        <ul className="m-0 mt-3 grid list-none grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-3 p-0">
          {list.map((b) => {
            const file = b.path.split("/").pop()!;
            const title = file.replace(/^\d+-/, "").replace(/\.pdf$/i, "").replace(/_/g, " ");
            return (
              <li key={`${b.path}#${b.page}`}>
                <Link
                  href={`/latihan?buka=${encodeURIComponent(file)}&hal=${b.page}`}
                  className="block h-full border-2 border-ink bg-bg p-3 text-ink no-underline shadow-card hover:bg-soft"
                >
                  <span className="line-clamp-2 break-words font-bold">{title}</span>
                  <span className="mt-1 block text-sm text-muted">Halaman {b.page}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
