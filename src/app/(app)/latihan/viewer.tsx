"use client";
import { bookmarksOf, toggleBookmark } from "@/lib/bookmarks";
import { useFocus } from "@/lib/focus";
import { useCallback, useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { Flipbook } from "./flipbook";

type Stroke = [number, number][]; // koordinat 0..1 terhadap halaman
type Tool = { undo: () => void; clear: () => void };
type Shared = {
  db: SupabaseClient; path: string; draw: boolean; report: (s: string) => void;
  queueRef: { current: Promise<unknown> }; onInk?: (has: boolean) => void; touch: (t: Tool) => void; seen: (n: number) => void; marked: number[];
};
const btn = "rounded-btn border border-line bg-card px-3 py-2 disabled:opacity-50";

function Page({ doc, n, ratio, db, path, draw, report, queueRef, onInk, touch, seen, marked }: Shared & { doc: PDFDocumentProxy; n: number; ratio: number }) {
  const box = useRef<HTMLDivElement>(null);
  const pdf = useRef<HTMLCanvasElement>(null);
  const ink = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Stroke[]>([]);
  const current = useRef<Stroke | null>(null);
  const [near, setNear] = useState(false);
  const [ready, setReady] = useState(false);

  // Hanya halaman di dekat layar yang digambar, supaya modul tebal tidak menghabiskan memori.
  useEffect(() => {
    const seen = new IntersectionObserver(([e]) => { setNear(e.isIntersecting); if (!e.isIntersecting) setReady(false); }, { rootMargin: "100%" });
    seen.observe(box.current!);
    return () => seen.disconnect();
  }, []);

  // Halaman yang melewati tengah layar dianggap sedang dibaca.
  useEffect(() => {
    const mid = new IntersectionObserver(([e]) => { if (e.isIntersecting) seen(n); }, { rootMargin: "-50% 0px -50% 0px" });
    mid.observe(box.current!);
    return () => mid.disconnect();
  }, [n, seen]);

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
    const c = pdf.current!, o = ink.current!;
    if (!near) { c.width = o.width = 0; return; }
    let dead = false;
    let task: RenderTask | undefined;
    (async () => {
      try {
        await queueRef.current; // tunggu simpanan sebelumnya
        const [p, saved] = await Promise.all([
          doc.getPage(n),
          db.from("module_strokes").select("strokes").eq("path", path).eq("page", n).maybeSingle(),
        ]);
        if (dead) return;
        const viewport = p.getViewport({ scale: 1200 / p.getViewport({ scale: 1 }).width });
        c.width = o.width = viewport.width;
        c.height = o.height = viewport.height;
        task = p.render({ canvas: c, viewport });
        await task.promise;
        if (saved.error) return report(`Coretan hal. ${n} gagal dimuat: ${saved.error.message}`);
        strokes.current = (saved.data?.strokes as Stroke[]) ?? [];
        paint();
        setReady(true);
      } catch (e) {
        if (!dead) report(`Gagal memuat hal. ${n}: ${(e as Error).message}`);
      }
    })();
    return () => { dead = true; task?.cancel(); };
  }, [near, doc, n, db, path, queueRef, report]);

  function save() {
    const row = { path, page: n, strokes: [...strokes.current] };
    report("Menyimpan...");
    queueRef.current = queueRef.current.then(async () => {
      const { error } = await db.from("module_strokes").upsert(row, { onConflict: "user_id,path,page" });
      report(error ? `Belum tersimpan: ${error.message}` : "Tersimpan");
      if (!error) onInk?.(row.strokes.length > 0);
    });
  }
  const tool: Tool = {
    undo: () => { strokes.current.pop(); paint(); save(); },
    clear: () => { if (confirm(`Hapus semua coretan di halaman ${n}?`)) { strokes.current = []; paint(); save(); } },
  };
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
    touch(tool);
  };

  return (
    <div ref={box} data-page={n} className={`relative w-full border border-line bg-white ${marked.includes(n) ? "ribboned" : ""}`} style={{ aspectRatio: ratio }}>
      <canvas ref={pdf} className="block h-full w-full" />
      <canvas ref={ink} className="absolute inset-0 h-full w-full"
        style={{ touchAction: draw ? "pinch-zoom" : "pan-x pan-y pinch-zoom", cursor: draw ? "crosshair" : "auto" }}
        onPointerDown={(e) => {
          if (!draw || !ready || !e.isPrimary || e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          current.current = [point(e)];
        }}
        onPointerMove={(e) => { if (current.current && e.isPrimary) { current.current.push(point(e)); paint(); } }}
        onPointerUp={end} onPointerCancel={() => { current.current = null; paint(); }} />
      <span className="pointer-events-none absolute bottom-1 right-2 text-xs text-muted">{n}</span>
    </div>
  );
}

export function Viewer({ db, path, onInk, onMark, startPage }: { db: SupabaseClient; path: string; startPage?: number; onInk?: (has: boolean) => void; onMark?: (on: boolean) => void }) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [pdfText, setPdfText] = useState("");
  useFocus(pdfText);
  useEffect(() => {
    if (!doc) return;
    let dead = false;
    (async () => {
      let text = "";
      for (let n = 1; n <= doc.numPages && text.length < 7500; n++) {
        const content = await (await doc.getPage(n)).getTextContent();
        text += `\n[hal ${n}] ${content.items.map((i) => ("str" in i ? i.str : "")).join(" ")}`;
      }
      const empty = !text.replace(/\[hal \d+\]|\s/g, "");
      if (!dead) setPdfText(`PDF latihan "${path.split("/").pop()}": ${empty ? "hasil scan, teksnya tidak terbaca; minta user mengetik soalnya" : text}`);
    })().catch(() => {});
    return () => { dead = true; };
  }, [doc, path]);
  const [ratio, setRatio] = useState(0.707);
  const [book, setBook] = useState(false);
  const [tools, setTools] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [wide, setWide] = useState(true);
  const [left, setLeft] = useState(1);
  const [draw, setDraw] = useState(false);
  const [status, setStatus] = useState("Memuat PDF...");
  const [link, setLink] = useState("");
  const top = useRef<HTMLDivElement>(null);
  const queueRef = useRef<Promise<unknown>>(Promise.resolve());
  const last = useRef<Tool | null>(null);
  const [touched, setTouched] = useState(false);
  const [start, setStart] = useState<number | null>(null);
  const leftRef = useRef(1);
  const armed = useRef(false); // jangan menimpa bookmark sebelum melompat ke sana
  const [marked, setMarked] = useState<number[]>([]);
  const isModule = path.includes("/modules/");

  const mark = useCallback((page: number) => {
    if (!armed.current) return;
    leftRef.current = page;
    setLeft(page);
  }, []);

  // Menu pembatas: klik kanan, atau tahan jari (tidak saat mencoret) di halaman mana pun.
  const [menu, setMenu] = useState<{ x: number; y: number; page: number } | null>(null);
  useEffect(() => {
    const root = top.current;
    if (!root || !isModule) return;
    let hold: ReturnType<typeof setTimeout> | undefined;
    let held = false;
    let from = { x: 0, y: 0 };
    const open = (target: EventTarget | null, x: number, y: number) => {
      const page = Number((target as Element | null)?.closest?.("[data-page]")?.getAttribute("data-page"));
      if (page) setMenu({ x: Math.min(x, window.innerWidth - 240), y: Math.min(y, window.innerHeight - 60), page });
      return !!page;
    };
    const stop = () => clearTimeout(hold);
    const down = (e: PointerEvent) => {
      stop();
      held = false;
      from = { x: e.clientX, y: e.clientY };
      if (e.pointerType === "touch" && !draw) hold = setTimeout(() => { held = open(e.target, from.x, from.y); }, 550);
    };
    const move = (e: PointerEvent) => { if (Math.hypot(e.clientX - from.x, e.clientY - from.y) > 10) stop(); };
    const context = (e: MouseEvent) => { stop(); if (open(e.target, e.clientX, e.clientY)) e.preventDefault(); };
    // Klik kanan dan lepas-setelah-tahan tidak boleh ikut membalik halaman buku.
    const swallow = (e: Event) => { if (held || (e as MouseEvent).button === 2) e.stopPropagation(); };
    const list: [string, EventListener][] = [
      ["pointerdown", down as EventListener], ["pointermove", move as EventListener], ["pointerup", stop], ["pointercancel", stop],
      ["contextmenu", context as EventListener], ["mousedown", swallow], ["mouseup", swallow], ["touchend", swallow], ["click", swallow],
    ];
    list.forEach(([t, f]) => root.addEventListener(t, f, true));
    return () => { stop(); list.forEach(([t, f]) => root.removeEventListener(t, f, true)); };
  }, [isModule, draw]);

  useEffect(() => {
    if (!menu) return;
    const close = (e: Event) => { if (!(e.target as Element).closest?.("[role=menu]")) setMenu(null); };
    const events = ["pointerdown", "scroll", "keydown"];
    events.forEach((t) => window.addEventListener(t, close, true));
    return () => events.forEach((t) => window.removeEventListener(t, close, true));
  }, [menu]);

  async function place(page: number) {
    setMenu(null);
    const found = await db.auth.getUser();
    if (found.error) return setStatus(`Pembatas belum tersimpan: ${found.error.message}`);
    const next = toggleBookmark(bookmarksOf(found.data.user.user_metadata), { path, page });
    const { error } = await db.auth.updateUser({ data: next });
    if (error) return setStatus(`Pembatas belum tersimpan: ${error.message}`);
    const here = next.bookmarks.filter((b) => b.path === path).map((b) => b.page);
    setMarked(here);
    onMark?.(here.length > 0);
    setStatus(here.includes(page) ? `Pembatas ditaruh di halaman ${page}.` : "Pembatas dicabut.");
  }

  useEffect(() => {
    db.auth.getUser().then(({ data }) => {
      const here = bookmarksOf(data.user?.user_metadata).filter((b) => b.path === path).map((b) => b.page);
      leftRef.current = startPage ?? here.at(-1) ?? 1;
      setStart(leftRef.current);
      setMarked(here);
    });
  }, [db, path, startPage]);

  // Lompat ke bookmark setelah halaman tersusun (juga saat ganti tampilan).
  useEffect(() => {
    if (!doc || start === null) return;
    armed.current = false;
    const t = setTimeout(() => {
      const at = leftRef.current;
      if (!book) top.current?.querySelector(`[data-page="${at}"]`)?.scrollIntoView({ block: "start" });
      setLeft(at);
      setTimeout(() => { armed.current = true; }, 500);
    }, 300);
    return () => clearTimeout(t);
  }, [doc, start, book, draw]);


  useEffect(() => {
    top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    db.storage.from("uploads").createSignedUrl(path, 3600).then(({ data }) => setLink(data?.signedUrl ?? ""));
  }, [db, path]);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const set = () => setWide(mq.matches);
    set();
    mq.addEventListener("change", set);
    return () => mq.removeEventListener("change", set);
  }, []);

  useEffect(() => {
    let dead = false;
    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
        pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
        const { data, error } = await db.storage.from("uploads").download(path);
        if (error) throw error;
        const d = await pdfjs.getDocument({ data: await data.arrayBuffer() }).promise;
        const size = (await d.getPage(1)).getViewport({ scale: 1 });
        if (!dead) { setRatio(size.width / size.height); setDoc(d); setStatus(""); }
      } catch (e) {
        if (!dead) setStatus(`Gagal membuka PDF: ${(e as Error).message}`);
      }
    })();
    return () => { dead = true; };
  }, [db, path]);

  const total = doc?.numPages ?? 0;
  const step = wide ? 2 : 1;
  const go = (dir: 1 | -1) => {
    const to = left + dir * step;
    if (to < 1 || to > total) return;
    last.current = null;
    setTouched(false);
    mark(to);
  };
  const shared: Shared = { db, path, draw, report: setStatus, queueRef, onInk, touch: (t) => { last.current = t; setTouched(true); }, seen: mark, marked };
  const pages = Array.from({ length: total }, (_, i) => i + 1);
  const spread = pages.slice(left - 1, left - 1 + step);

  return (
    <div ref={top} className="space-y-3 select-none [-webkit-touch-callout:none]">
      {menu && (
        <div role="menu" className="fixed z-50 border-2 border-ink bg-card p-1 shadow-card" style={{ left: menu.x, top: menu.y }}>
          <button role="menuitem" className="px-3 py-2" onClick={() => place(menu.page)}>
            🔖 {marked.includes(menu.page) ? "Cabut pembatas" : "Taruh pembatas"} hal. {menu.page}
          </button>
        </div>
      )}
      {isModule && <p className="text-sm text-muted">Klik kanan atau tahan halaman untuk menaruh pembatas.</p>}
      <div className="pointer-events-none sticky top-0 z-10 flex justify-end">
        <button className="pointer-events-auto h-6 w-8 border-0! bg-card/60 text-xs leading-none opacity-50 shadow-none!" aria-expanded={tools} aria-label="Alat PDF" onClick={() => setTools(!tools)}>⋯</button>
      </div>
      {status && <p role="status" className="text-muted">{status}</p>}
      {tools && <div className="sticky top-6 z-10 flex flex-wrap items-center gap-1 border-2 border-ink bg-bg p-1 text-xs [&>*]:px-2! [&>*]:py-1!">
        {!(book && !draw) && <>
          <button className={btn} aria-label="Perkecil" disabled={zoom <= 0.5} onClick={() => setZoom(zoom - 0.25)}>−</button>
          <button className={btn} aria-label="Ukuran normal" onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button>
          <button className={btn} aria-label="Perbesar" disabled={zoom >= 3} onClick={() => setZoom(zoom + 0.25)}>+</button>
        </>}
        <button className={btn} onClick={() => { last.current = null; setTouched(false); setBook(!book); }}>{book ? "Tampilan: buku" : "Tampilan: gulir"}</button>
        <button className={btn} aria-pressed={draw} onClick={() => setDraw(!draw)}>{draw ? "Mode: coret" : "Mode: geser"}</button>
        <button className={btn} disabled={!touched} onClick={() => last.current?.undo()}>Batalkan</button>
        <button className={btn} disabled={!touched} onClick={() => last.current?.clear()}>Bersihkan halaman</button>
        {link && <a className={btn} href={link} target="_blank" rel="noreferrer">Buka PDF asli</a>}
      </div>}
      {doc && !book && (
        <div className="overflow-x-auto">
          <div className="mx-auto space-y-3" style={{ width: `${zoom * 100}%`, maxWidth: `${48 * zoom}rem` }}>
            {pages.map((n) => <Page key={n} doc={doc} n={n} ratio={ratio} {...shared} />)}
          </div>
        </div>
      )}
      {doc && book && !draw && start !== null && (
        <Flipbook db={db} path={path} doc={doc} ratio={ratio} start={left} onPage={mark} marked={marked} />
      )}
      {doc && book && draw && (
        <div>
          <div className="overflow-x-auto">
            <div className="mx-auto grid md:grid-cols-2" style={{ width: `${zoom * 100}%`, maxWidth: `${72 * zoom}rem` }}>
              {spread.map((n) => <Page key={n} doc={doc} n={n} ratio={ratio} {...shared} />)}
            </div>
          </div>
          <div className="mt-3 flex items-center justify-center gap-3">
            <button className={btn} disabled={left <= 1} onClick={() => go(-1)}>Sebelumnya</button>
            <span>Hal. {spread.join("–")} / {total}</span>
            <button className={btn} disabled={left + step > total} onClick={() => go(1)}>Berikutnya</button>
          </div>
        </div>
      )}
    </div>
  );
}
