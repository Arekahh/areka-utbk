"use client";
import Link from "next/link";
import { useState } from "react";
import { StellaHead } from "@/components/mascot/stella";
import type { Bookmark } from "@/lib/bookmarks";

export function ContinueCard({ marks }: { marks: Bookmark[] }) {
  const [i, setI] = useState(0); // 0 = pembatas terbaru
  const list = [...marks].reverse();
  const { path, page } = list[i] ?? list[0];
  const file = path.split("/").pop()!;
  const title = file.replace(/^\d+-/, "").replace(/_/g, " ");
  const step = (d: number) => setI((i + d + list.length) % list.length);
  return (
    <section className="ribboned relative mb-4 flex flex-wrap items-center gap-4 pr-20 sm:pr-24 border-2 border-ink bg-card p-4 shadow-card">
      <StellaHead mood="happy" className="w-16" />
      <div className="min-w-0 flex-[1_1_10rem]">
        <h2 className="font-display text-xl text-ink">Lanjutin latihan kamu yuk</h2>
        <div className="mt-2 flex items-center gap-3">
          {list.length > 1 && <button className="bg-card px-3 py-2" aria-label="Sebelumnya" onClick={() => step(-1)}>‹</button>}
          <p className="m-0 min-w-0 flex-1 break-words text-muted">{title}, halaman {page}{list.length > 1 && ` (${i + 1}/${list.length})`}</p>
          {list.length > 1 && <button className="bg-card px-3 py-2" aria-label="Berikutnya" onClick={() => step(1)}>›</button>}
        </div>
      </div>
      <Link href={`/latihan?buka=${encodeURIComponent(file)}&hal=${page}`} className="rounded-btn bg-primary px-4 py-2 text-white">Lanjutkan</Link>
    </section>
  );
}
