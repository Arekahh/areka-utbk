"use client";
import { useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";

type Stroke = [number, number][]; // koordinat 0..1 terhadap halaman
const btn = "rounded-btn border border-line bg-card px-3 py-2 disabled:opacity-50";

export function Viewer({ db, path }: { db: SupabaseClient; path: string }) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(1);
  const [draw, setDraw] = useState(true);
  const [loaded, setLoaded] = useState(0); // halaman yang coretannya sudah dimuat
  const [status, setStatus] = useState("Memuat PDF...");
  const pdf = useRef<HTMLCanvasElement>(null);
  const ink = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Stroke[]>([]);
  const current = useRef<Stroke | null>(null);
  const queue = useRef(Promise.resolve());

  function paint() {
    const c = ink.current;
    const g = c?.getContext("2d");
    if (!c || !g) return;
    g.clearRect(0, 0, c.width, c.height);
    g.strokeStyle = "#1d4ed8";
    g.lineWidth = c.width / 450;
    g.lineCap = g.lineJoin = "round";
    for (const s of [...strokes.current, ...(current.current ? [current.current] : [])]) {
      g.beginPath();
      s.forEach(([x, y], i) => g[i ? "lineTo" : "moveTo"](x * c.width, y * c.height));
      g.stroke();
    }
  }

  useEffect(() => {
    let dead = false;
    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
        const { data, error } = await db.storage.from("uploads").download(path);
        if (error) throw error;
        const d = await pdfjs.getDocument({ data: await data.arrayBuffer() }).promise;
        if (!dead) setDoc(d);
      } catch (e) {
        if (!dead) setStatus(`Gagal membuka PDF: ${(e as Error).message}`);
      }
    })();
    return () => { dead = true; };
  }, [db, path]);

  useEffect(() => {
    if (!doc) return;
    let dead = false;
    let task: RenderTask | undefined;
    (async () => {
      try {
        await queue.current; // tunggu simpanan sebelumnya
        const [p, saved] = await Promise.all([
          doc.getPage(page),
          db.from("module_strokes").select("strokes").eq("path", path).eq("page", page).maybeSingle(),
        ]);
        const c = pdf.current, o = ink.current;
        if (dead || !c || !o) return;
        if (saved.error) throw saved.error;
        const viewport = p.getViewport({ scale: 1600 / p.getViewport({ scale: 1 }).width });
        c.width = o.width = viewport.width;
        c.height = o.height = viewport.height;
        task = p.render({ canvas: c, viewport });
        await task.promise;
        strokes.current = (saved.data?.strokes as Stroke[]) ?? [];
        paint();
        setLoaded(page);
        setStatus("");
      } catch (e) {
        if (!dead) setStatus(`Gagal memuat halaman: ${(e as Error).message}`);
      }
    })();
    return () => { dead = true; task?.cancel(); };
  }, [doc, page, db, path]);

  function save() {
    const row = { path, page, strokes: [...strokes.current] };
    setStatus("Menyimpan...");
    queue.current = queue.current.then(async () => {
      const { error } = await db.from("module_strokes").upsert(row, { onConflict: "user_id,path,page" });
      setStatus(error ? `Belum tersimpan: ${error.message}` : "Tersimpan");
    });
  }
  const point = (e: React.PointerEvent): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
  };
  const end = () => {
    if (!current.current) return;
    strokes.current.push(current.current);
    current.current = null;
    paint();
    save();
  };
  const go = (n: number) => { setLoaded(0); current.current = null; setStatus("Memuat halaman..."); setPage(n); };
  const ready = loaded === page;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <button className={btn} disabled={page <= 1} onClick={() => go(page - 1)}>Sebelumnya</button>
        <span>Hal. {page} / {doc?.numPages ?? "?"}</span>
        <button className={btn} disabled={!doc || page >= doc.numPages} onClick={() => go(page + 1)}>Berikutnya</button>
        <button className={btn} aria-pressed={draw} onClick={() => setDraw(!draw)}>{draw ? "Mode: coret" : "Mode: geser"}</button>
        <button className={btn} disabled={!ready} onClick={() => { strokes.current.pop(); paint(); save(); }}>Batalkan</button>
        <button className={btn} disabled={!ready} onClick={() => {
          if (confirm("Hapus semua coretan di halaman ini?")) { strokes.current = []; paint(); save(); }
        }}>Bersihkan halaman</button>
        <span role="status" className="text-muted">{status}</span>
      </div>
      <div className="relative bg-white">
        <canvas ref={pdf} className="block w-full" />
        <canvas ref={ink} className="absolute inset-0 h-full w-full"
          style={{ touchAction: draw ? "none" : "auto", cursor: draw ? "crosshair" : "auto" }}
          onPointerDown={(e) => {
            if (!draw || !ready || !e.isPrimary) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            current.current = [point(e)];
          }}
          onPointerMove={(e) => { if (current.current && e.isPrimary) { current.current.push(point(e)); paint(); } }}
          onPointerUp={end} onPointerCancel={end} />
      </div>
    </div>
  );
}
