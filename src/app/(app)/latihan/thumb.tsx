/* eslint-disable @next/next/no-img-element */
"use client";
import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Gambar halaman pertama, di-cache di browser supaya PDF tidak diunduh ulang. */
export function Thumb({ db, path }: { db: SupabaseClient; path: string }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    (async () => {
      try {
        let url = localStorage.getItem(`thumb:${path}`);
        if (!url) {
          const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
          pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
          const { data, error } = await db.storage.from("uploads").download(path);
          if (error) return;
          const page = await (await pdfjs.getDocument({ data: await data.arrayBuffer() }).promise).getPage(1);
          const viewport = page.getViewport({ scale: 240 / page.getViewport({ scale: 1 }).width });
          const canvas = Object.assign(document.createElement("canvas"), { width: viewport.width, height: viewport.height });
          await page.render({ canvas, viewport }).promise;
          url = canvas.toDataURL("image/jpeg", 0.7);
          try { localStorage.setItem(`thumb:${path}`, url); } catch {}
        }
        setSrc(url);
      } catch {
        /* tanpa preview: ikon tetap tampil */
      }
    })();
  }, [db, path]);
  const box = "mb-1 aspect-[3/4] w-full rounded-btn border border-line bg-card";
  return src ? <img src={src} alt="" className={`${box} object-cover object-top`} /> : <span className={`${box} grid place-items-center`}>PDF</span>;
}
