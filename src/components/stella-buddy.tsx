"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Chat } from "@/app/(app)/chat/chat";
import { StellaHead } from "@/components/mascot/stella";
import type { ChatProvider } from "@/lib/ai/chat";
import type { Mood } from "@/lib/focus";

const LINES: Record<string, [Mood, string][]> = {
  dashboard: [["happy", "haloo bub, mau belajar apa hari ini?"], ["calm", "klik ak klo mau tau target hari ini"]],
  latihan: [["excited", "gas bub satu nomor dlu"], ["calm", "klo mentok tanya ak aja, ak baca PDF nya"]],
  tryouts: [["calm", "mau ak bantu baca hasil TO nya?"], ["happy", "salah itu bahan belajar kok"]],
  ulang: [["happy", "yayaya, ulangin pelan pelan"], ["excited", "satu soal lagi bub!"]],
  other: [["calm", "jangan lupa minum bub"], ["happy", "ak di sini yaa"], ["calm", "istirahat bentar juga gapapa"]],
};

export function StellaBuddy({ userId, providers }: { userId: string; providers: ChatProvider[] }) {
  const page = usePathname().split("/")[1];
  const [open, setOpen] = useState(false);
  const [say, setSay] = useState("");
  const [mood, setMood] = useState<Mood>("calm");
  const [hop, setHop] = useState(0);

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
  return (
    <div className="buddy fixed right-3 bottom-3 z-50 flex max-w-[calc(100vw-1.5rem)] flex-col items-end gap-2">
      {open && (
        <div className="max-h-[75dvh] w-96 max-w-full overflow-y-auto border-2 border-ink bg-bg p-2 shadow-card">
          <Chat userId={userId} providers={providers} compact onMood={setMood} />
        </div>
      )}
      {!open && say && <p role="status" className="m-0 max-w-56 border-2 border-ink bg-card px-3 py-2 text-sm text-ink shadow-card">{say}</p>}
      <div className="flex items-end gap-2">
        <button className="bg-card px-2 py-1 text-xs" onClick={() => document.documentElement.classList.toggle("focus-mode")}>Fokus</button>
        {!open && <button className="bg-card px-2 py-1 text-xs" onClick={talk}>Colek</button>}
        <button key={hop} aria-expanded={open} aria-label={open ? "Tutup chat Stella" : "Buka chat Stella"}
          className="buddy-head w-20 border-0! bg-transparent p-0 shadow-none!" onClick={() => { setOpen(!open); setSay(""); }}>
          <StellaHead mood={mood} className="w-full" />
        </button>
      </div>
    </div>
  );
}
