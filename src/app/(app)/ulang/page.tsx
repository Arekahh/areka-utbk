"use client";
import { useFocus } from "@/lib/focus";
import { useEffect, useState } from "react";
import { MathText } from "@/components/math-text";
import { createBrowserSupabase } from "@/lib/supabase/client";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const CAUSES = ["Tidak paham konsep", "Salah rumus", "Salah baca soal", "Salah hitung", "Kehabisan waktu", "Menebak"];
const DAYS = [1, 3, 7]; // jarak ulang setelah benar
type Question = { number: number; status?: string; question?: string; options?: string[]; key?: string; topic?: string };
type Card = Question & { id: string; subject: string };
type State = { stage?: number; due?: string; cause?: string };
const dayFromNow = (n: number) => new Date(Date.now() + n * 864e5).toLocaleDateString("sv-SE");

export default function UlangPage() {
  const [db] = useState(() => (url && anon ? createBrowserSupabase(url, anon) : null));
  const [cards, setCards] = useState<Card[]>([]);
  const [items, setItems] = useState<Record<string, State>>({});
  const [path, setPath] = useState("");
  const [all, setAll] = useState(false);
  const [cause, setCause] = useState("");
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState<Record<string, number>>({});
  const [msg, setMsg] = useState("Memuat...");
  const [ask, setAsk] = useState<Card | null>(null);
  useFocus(ask ? `Mengerjakan ulang soal ${ask.subject} no ${ask.number} (${ask.topic}): ${ask.question} Pilihan: ${ask.options?.join(" | ")} Kunci ${ask.key || "?"}. ${picked[ask.id] === undefined ? "User belum menjawab: beri petunjuk saja, jangan bocorkan kunci." : "User sudah menjawab."}` : "");

  useEffect(() => {
    if (!db) return;
    (async () => {
      const { data: auth } = await db.auth.getUser();
      if (!auth.user) return setMsg("Sesi habis, login ulang.");
      const own = `${auth.user.id}/ulang`;
      const [rows, tryouts] = await Promise.all([db.from("module_answers").select("path, data"), db.from("tryouts").select("id")]);
      if (rows.error || tryouts.error) return setMsg("Gagal memuat. Coba muat ulang.");
      const found: Card[] = [];
      for (const r of rows.data) {
        const to = r.data?.to;
        if (!to || !tryouts.data.some((t) => t.id === to.tryoutId)) continue;
        for (const q of (r.data.questions ?? []) as Question[])
          if (q.status === "S" || q.status === "K") found.push({ ...q, id: `${r.path}#${q.number}`, subject: to.subject });
      }
      setCards(found);
      setItems(rows.data.find((r) => r.path === own)?.data?.items ?? {});
      setPath(own);
      setMsg(found.length ? "" : "Belum ada soal salah. Impor hasil Pahamify di halaman tryout dulu.");
    })();
  }, [db]);

  async function update(id: string, change: State) {
    const next = { ...items, [id]: { ...items[id], ...change } };
    setItems(next);
    const { error } = await db!.from("module_answers").upsert({ path, data: { items: next } }, { onConflict: "user_id,path" });
    setMsg(error ? `Gagal menyimpan: ${error.message}` : "");
  }

  function answer(id: string, right: boolean) {
    const stage = right ? (items[id]?.stage ?? 0) + 1 : 0;
    update(id, { stage, due: dayFromNow(right ? (DAYS[stage - 1] ?? 0) : 1) });
  }

  const today = dayFromNow(0);
  const mastered = (c: Card) => (items[c.id]?.stage ?? 0) > DAYS.length;
  const shown = cards.filter((c) =>
    (all || search.trim() !== "" || picked[c.id] !== undefined || (!mastered(c) && (items[c.id]?.due ?? "") <= today)) && (!cause || items[c.id]?.cause === cause) &&
    `${c.subject} ${c.topic} ${c.question} ${c.options?.join(" ")}`.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <div className="space-y-4">
      <h1 className="font-display text-3xl font-bold text-ink">Ulangi yang salah</h1>
      <p className="text-muted">Benar: diulang 1, 3, lalu 7 hari lagi. Salah: besok lagi. {cards.filter(mastered).length} dari {cards.length} sudah dikuasai.</p>
      <div className="flex flex-wrap gap-3">
        <button className="bg-card px-4 py-2 font-bold" aria-pressed={all} onClick={() => setAll(!all)}>{all ? "Tampilkan jadwal hari ini" : "Tampilkan semua"}</button>
        <input type="search" aria-label="Cari soal" placeholder="Cari soal atau materi" className="bg-card px-3 py-2" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select aria-label="Saring penyebab" className="bg-card px-3 py-2" value={cause} onChange={(e) => setCause(e.target.value)}>
          <option value="">Semua penyebab</option>
          {CAUSES.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>
      <p role="status">{msg || (cards.length > 0 && !shown.length ? "Tidak ada yang perlu diulang." : "")}</p>
      {shown.map((c) => {
        const chosen = picked[c.id];
        const hasKey = !!c.key && !!c.options?.length;
        return (
          <article key={c.id} className="space-y-2 border-2 border-ink bg-card p-3 shadow-card">
            <p className="text-sm font-bold">{c.subject} · No. {c.number}{c.topic && ` · ${c.topic}`}</p>
            <p className="whitespace-pre-wrap"><MathText text={c.question ?? ""} /></p>
            {c.options?.map((o, i) => (
              <button key={i} disabled={!hasKey || chosen !== undefined}
                className={`block w-full px-3 py-2 text-left ${chosen !== undefined && "ABCDE"[i] === c.key ? "bg-[#BFEBC4]" : chosen === i ? "bg-[#F4A9BE]" : "bg-card"}`}
                onClick={() => { setPicked({ ...picked, [c.id]: i }); answer(c.id, "ABCDE"[i] === c.key); }}>
                {"ABCDE"[i]}. <MathText text={o} />
              </button>
            ))}
            {!hasKey && chosen === undefined && (
              <div className="flex gap-3">
                {[true, false].map((ok) => <button key={String(ok)} className="bg-card px-3 py-2" onClick={() => { setPicked({ ...picked, [c.id]: -1 }); answer(c.id, ok); }}>{ok ? "Sudah bisa" : "Belum bisa"}</button>)}
              </div>
            )}
            <button className="bg-card px-3 py-1 text-sm" aria-pressed={ask?.id === c.id} onClick={() => setAsk(c)}>{ask?.id === c.id ? "Stella lagi lihat soal ini, klik kepalanya" : "Tanya Stella soal ini"}</button>
            <label className="block text-sm">Kenapa dulu salah?{" "}
              <select className="bg-card px-2 py-1" value={items[c.id]?.cause ?? ""} onChange={(e) => update(c.id, { cause: e.target.value })}>
                <option value="">Belum diisi</option>
                {CAUSES.map((x) => <option key={x}>{x}</option>)}
              </select>
            </label>
          </article>
        );
      })}
    </div>
  );
}
