"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Chat } from "@/app/(app)/chat/chat";
import { Mascot } from "@/components/mascot/mascot";
import type { ChatProvider } from "@/lib/ai/chat";
import type { Mood } from "@/lib/focus";

const LINES: Record<string, [Mood, string][]> = {
  dashboard: [["happy", "haloo bub, mau belajar apa hari ini?"], ["calm", "klik ak klo mau tau target hari ini"]],
  latihan: [["excited", "gas bub satu nomor dlu"], ["calm", "klo mentok tanya ak aja, ak baca PDF nya"]],
  tryouts: [["calm", "mau ak bantu baca hasil TO nya?"], ["happy", "salah itu bahan belajar kok"]],
  kuliah: [["calm", "yo, hari ini matkul apa dulu?"], ["happy", "tugas yang deket deadline dicek dulu ya"]],
  elektro: [["excited", "yuk hitung rangkaiannya"], ["calm", "laporan praktikum jangan lupa tenggatnya"]],
  ulang: [["happy", "yayaya, ulangin pelan pelan"], ["excited", "satu soal lagi bub!"]],
  other: [["calm", "jangan lupa minum bub"], ["happy", "ak di sini yaa"], ["calm", "istirahat bentar juga gapapa"]],
};

export function StellaBuddy({ userId, providers }: { userId: string; providers: ChatProvider[] }) {
  const page = usePathname().split("/")[1];
  const name = page === "kuliah" || page === "elektro" ? "Toshi" : "Stella";
  const [open, setOpen] = useState(false);
  const [say, setSay] = useState("");
  const [mood, setMood] = useState<Mood>("calm");
  const [hop, setHop] = useState(0);

  // Posisi dari kanan-bawah; hidden = disimpan di tepi layar.
  const [spot, setSpot] = useState({ x: 12, y: 12, hidden: false });
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ px: number; py: number; x: number; y: number; t: number; speed: number; moved: boolean } | null>(null);
  const dragged = useRef(false);

  useEffect(() => {
    Promise.resolve().then(() => {
      try {
        const s = JSON.parse(localStorage.getItem("stella-spot") ?? "null");
        // Layar bisa lebih kecil dari saat posisi disimpan.
        if (s) setSpot({ x: Math.min(s.x, innerWidth - 120), y: Math.min(s.y, innerHeight - 120), hidden: !!s.hidden });
      } catch {}
    });
  }, []);

  function place(next: typeof spot) {
    setSpot(next);
    try { localStorage.setItem("stella-spot", JSON.stringify(next)); } catch {}
  }

  function move(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.px;
    const dy = e.clientY - d.py;
    if (!d.moved && Math.hypot(dx, dy) < 8) return;
    const limit = (v: number, max: number) => Math.max(0, Math.min(v, max));
    const x = limit(d.x - dx, innerWidth - (box.current?.offsetWidth ?? 100));
    const y = limit(d.y - dy, innerHeight - 100);
    const time = e.timeStamp;
    d.speed = Math.hypot(e.movementX, e.movementY) / Math.max(1, time - d.t);
    d.t = time;
    d.moved = true;
    setSpot({ x, y, hidden: false });
  }

  function drop(e: React.PointerEvent) {
    const d = drag.current;
    drag.current = null;
    if (!d?.moved) return;
    dragged.current = true;
    // Dilempar (gerakan cepat tepat sebelum dilepas) = sembunyikan.
    const flung = d.speed > 1 && e.timeStamp - d.t < 80;
    setSay("");
    place({ ...spot, hidden: flung });
  }

  function talk() {
    const pool = [...(LINES[page] ?? []), ...LINES.other];
    const [m, line] = pool[Math.floor(Math.random() * pool.length)];
    setMood(m);
    setSay(line);
    setHop((n) => n + 1);
  }

  useEffect(() => {
    if (open) return;
    const pool = LINES[page] ?? LINES.other;
    let timer: ReturnType<typeof setTimeout>;
    const speak = ([m, line]: [Mood, string]) => { setMood(m); setSay(line); setHop((n) => n + 1); timer = setTimeout(next, 8000); };
    // Celetukan acak tiap 1,5 sampai 4 menit; di dasbor menyapa langsung.
    const next = () => {
      setSay("");
      timer = setTimeout(() => {
        const all = [...pool, ...LINES.other];
        speak(all[Math.floor(Math.random() * all.length)]);
      }, 90000 + Math.random() * 150000);
    };
    if (page === "dashboard") timer = setTimeout(() => speak(pool[0]), 1200);
    else next();
    return () => clearTimeout(timer);
  }, [page, open]);

  if (page === "chat") return null;
  if (spot.hidden)
    return <button aria-label="Panggil Stella" className="buddy fixed right-0 bottom-2 z-50 h-7 w-4 border-0! bg-soft p-0 text-[10px] opacity-40 shadow-none!" onClick={() => place({ x: 12, y: 12, hidden: false })}>★</button>;
  const onLeft = !open && typeof window !== "undefined" && spot.x > window.innerWidth / 2;
  return (
    <div ref={box} style={open ? { right: 12, bottom: 12 } : { right: spot.x, bottom: spot.y }}
      className={`buddy fixed z-50 flex max-w-[calc(100vw-1.5rem)] flex-col gap-2 ${onLeft ? "items-start" : "items-end"}`}>
      {open && (
        <div className="max-h-[75dvh] w-96 max-w-full overflow-y-auto border-2 border-ink bg-bg p-2 shadow-card">
          <Chat userId={userId} providers={providers} compact onMood={setMood} />
        </div>
      )}
      {!open && say && <p role="status" className="m-0 max-w-56 border-2 border-ink bg-card px-3 py-2 text-sm text-ink shadow-card">{say}</p>}
      <div className="flex items-end gap-2">
        <button className="bg-card px-2 py-1 text-xs" onClick={() => document.documentElement.classList.toggle("focus-mode")}>Fokus</button>
        {!open && <button className="bg-card px-2 py-1 text-xs" onClick={talk}>Colek</button>}
        {!open && <button className="bg-card px-2 py-1 text-xs" onClick={() => { setSay(""); place({ ...spot, hidden: true }); }}>Umpetin</button>}
        <button key={hop} aria-expanded={open} aria-label={open ? `Tutup chat ${name}` : `Buka chat ${name}`}
          className="buddy-head w-20 touch-none border-0! bg-transparent p-0 shadow-none! select-none"
          onPointerDown={(e) => { dragged.current = false; if (open) return; e.currentTarget.setPointerCapture(e.pointerId); drag.current = { px: e.clientX, py: e.clientY, x: spot.x, y: spot.y, t: e.timeStamp, speed: 0, moved: false }; }}
          onPointerMove={move} onPointerUp={drop} onPointerCancel={drop} onDragStart={(e) => e.preventDefault()}
          onClick={() => { if (dragged.current) { dragged.current = false; return; } setOpen(!open); setSay(""); }}>
          <Mascot mood={mood} className="w-full" />
        </button>
      </div>
    </div>
  );
}
