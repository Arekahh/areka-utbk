"use client";
import { useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { PDFDocumentProxy } from "pdfjs-dist";

type Flip = { flip: (p: number) => void; flipNext: () => void; flipPrev: () => void };

/** Buku dengan lembaran melengkung (page-flip). Hanya baca; coretan tersimpan ikut digambar. */
export function Flipbook({ db, path, doc, ratio, start, onPage, marked }: {
  db: SupabaseClient; path: string; doc: PDFDocumentProxy; ratio: number; start: number; onPage: (p: number) => void; marked: number[];
}) {
  const host = useRef<HTMLDivElement>(null);
  const book = useRef<Flip | null>(null);
  const first = useRef(start);
  const [page, setPage] = useState(start);
  const markRef = useRef(marked);
  useEffect(() => {
    markRef.current = marked;
    host.current?.querySelectorAll<HTMLElement>("[data-page]").forEach((el) => el.classList.toggle("ribboned", marked.includes(Number(el.dataset.page))));
  }, [marked]);

  useEffect(() => {
    let dead = false;
    let destroy = () => {};
    (async () => {
      const [{ PageFlip }, saved] = await Promise.all([
        import("page-flip"),
        db.from("module_strokes").select("page, strokes").eq("path", path),
      ]);
      if (dead || !host.current) return;
      const root = host.current.appendChild(document.createElement("div"));
      const pages = Array.from({ length: doc.numPages }, (_, i) => {
        const el = document.createElement("div");
        el.style.background = "#fff";
        el.dataset.page = String(i + 1);
        if (markRef.current.includes(i + 1)) el.classList.add("ribboned");
        const c = el.appendChild(document.createElement("canvas"));
        c.style.cssText = "width:100%;height:100%";
        c.width = 0;
        return root.appendChild(el);
      });
      const drawn = new Set<number>();
      // Gambar halaman di sekitar posisi sekarang, lepaskan yang jauh.
      const render = (at: number) => pages.forEach(async (el, i) => {
        const c = el.firstChild as HTMLCanvasElement;
        if (Math.abs(i - at) > 5) { drawn.delete(i); c.width = 0; return; }
        if (drawn.has(i)) return;
        drawn.add(i);
        const p = await doc.getPage(i + 1);
        const viewport = p.getViewport({ scale: 900 / p.getViewport({ scale: 1 }).width });
        c.width = viewport.width;
        c.height = viewport.height;
        await p.render({ canvas: c, viewport }).promise;
        const g = c.getContext("2d")!;
        g.strokeStyle = "#1d4ed8";
        g.lineWidth = c.width / 450;
        g.lineCap = g.lineJoin = "round";
        for (const s of (saved.data?.find((r) => r.page === i + 1)?.strokes ?? []) as [number, number][][]) {
          g.beginPath();
          s.forEach(([x, y], j) => g[j ? "lineTo" : "moveTo"](x * c.width, y * c.height));
          g.stroke();
        }
      });
      const flip = new PageFlip(root, {
        width: 500, height: Math.round(500 / ratio), size: "stretch",
        minWidth: 280, maxWidth: 560, minHeight: 300, maxHeight: 900,
        showCover: true, usePortrait: true, flippingTime: 800, maxShadowOpacity: 0.5,
        startPage: first.current - 1, mobileScrollSupport: false,
      });
      flip.loadFromHTML(pages);
      flip.on("flip", (e: { data: number }) => { render(e.data); setPage(e.data + 1); onPage(e.data + 1); });
      render(first.current - 1);
      book.current = flip;
      destroy = () => flip.destroy();
    })();
    const node = host.current;
    return () => { dead = true; destroy(); node?.replaceChildren(); };
  }, [db, path, doc, ratio, onPage]);

  const btn = "rounded-btn border border-line bg-card px-3 py-2";
  return (
    <div tabIndex={0} aria-label="Mode buku, seret sudut halaman atau pakai tombol panah"
      onKeyDown={(e) => { if (e.key === "ArrowRight") book.current?.flipNext(); if (e.key === "ArrowLeft") book.current?.flipPrev(); }}>
      <div ref={host} className="mx-auto max-w-6xl overflow-hidden py-2" />
      <div className="flex items-center justify-center gap-3">
        <button className={btn} onClick={() => book.current?.flipPrev()}>Sebelumnya</button>
        <span>Hal. {page} / {doc.numPages}</span>
        <button className={btn} onClick={() => book.current?.flipNext()}>Berikutnya</button>
      </div>
    </div>
  );
}
