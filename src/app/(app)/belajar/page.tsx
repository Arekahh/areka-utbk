"use client";
import { useEffect, useState } from "react";
import { MathText } from "@/components/math-text";
import { createBrowserSupabase } from "@/lib/supabase/client";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
type Data = { sessions: { d: string; topic: string; sec: number }[]; notes: { title: string; body: string }[] };
const day = (ago = 0) => new Date(Date.now() - ago * 864e5).toLocaleDateString("sv-SE");

export default function BelajarPage() {
  const [db] = useState(() => (url && anon ? createBrowserSupabase(url, anon) : null));
  const [data, setData] = useState<Data | null>(null);
  const [path, setPath] = useState("");
  const [topic, setTopic] = useState("");
  const [start, setStart] = useState(0);
  const [now, setNow] = useState(0);
  const [acc, setAcc] = useState(0); // detik terkumpul sebelum jeda
  const [note, setNote] = useState({ title: "", body: "" });
  const [msg, setMsg] = useState("Memuat...");

  useEffect(() => {
    if (!db) return;
    (async () => {
      const { data: auth } = await db.auth.getUser();
      if (!auth.user) return setMsg("Sesi habis, login ulang.");
      const own = `${auth.user.id}/belajar`;
      const row = await db.from("module_answers").select("data").eq("path", own).maybeSingle();
      if (row.error) return setMsg(`Gagal memuat: ${row.error.message}`);
      setPath(own);
      setData({ sessions: [], notes: [], ...row.data?.data });
      try {
        const t = JSON.parse(localStorage.getItem("timer") ?? "null");
        if (t) { setStart(t.start); setAcc(t.acc ?? 0); setTopic(t.topic); setNow(Date.now()); }
      } catch {}
      setMsg("");
    })();
  }, [db]);

  useEffect(() => {
    if (!start) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [start]);

  async function save(next: Data) {
    const { error } = await db!.from("module_answers").upsert({ path, data: next }, { onConflict: "user_id,path" });
    if (error) { setMsg(`Gagal menyimpan: ${error.message}`); return false; }
    setData(next);
    setMsg("");
    return true;
  }

  const running = () => (start ? Math.max(0, Math.round((Date.now() - start) / 1000)) : 0);

  function keep(nextStart: number, nextAcc: number) {
    setStart(nextStart);
    setAcc(nextAcc);
    setNow(Date.now());
    try {
      if (nextStart || nextAcc) localStorage.setItem("timer", JSON.stringify({ start: nextStart, acc: nextAcc, topic }));
      else localStorage.removeItem("timer");
    } catch {}
  }

  async function finish() {
    // Batas 4 jam supaya timer yang lupa dimatikan tidak merusak catatan.
    const sec = Math.min(14400, acc + running());
    if (sec >= 60 && !(await save({ ...data!, sessions: [...data!.sessions, { d: day(), topic: topic.trim() || "Umum", sec }] }))) return;
    if (sec < 60) setMsg("Kurang dari 1 menit, tidak dicatat.");
    keep(0, 0);
  }

  if (!data) return <p role="status">{msg}</p>;
  const perDay = new Map<string, number>();
  const perTopic = new Map<string, number>();
  for (const s of data.sessions) {
    perDay.set(s.d, (perDay.get(s.d) ?? 0) + s.sec);
    perTopic.set(s.topic, (perTopic.get(s.topic) ?? 0) + s.sec);
  }
  let streak = 0;
  for (let i = perDay.has(day()) ? 0 : 1; perDay.has(day(i)); i++) streak++;
  const hours = data.sessions.reduce((n, s) => n + s.sec, 0) / 3600;
  const badges: [string, boolean][] = [["Sesi pertama", data.sessions.length > 0], ["3 hari beruntun", streak >= 3], ["7 hari beruntun", streak >= 7], ["10 jam belajar", hours >= 10], ["50 jam belajar", hours >= 50], ["5 rumus dicatat", data.notes.length >= 5]];
  const elapsed = acc + (start ? Math.max(0, Math.floor((now - start) / 1000)) : 0);
  const active = start > 0 || acc > 0;
  const box = "space-y-3 border-2 border-ink bg-card p-4 shadow-card";

  return (
    <div className="space-y-4">
      <h1 className="font-display text-3xl font-bold text-ink">Belajar</h1>
      <p role="status">{msg}</p>
      <section className={box}>
        <h2 className="font-display text-xl">Timer</h2>
        <input aria-label="Materi" placeholder="Materi, misal Peluang" className="bg-card px-3 py-2" maxLength={60} value={topic} disabled={active} onChange={(e) => setTopic(e.target.value)} />
        <p className="font-display text-4xl tabular-nums">{new Date(elapsed * 1000).toISOString().slice(11, 19)}</p>
        <div className="flex flex-wrap gap-3">
          <button className="bg-soft px-4 py-3 font-bold" onClick={() => (start ? keep(0, acc + running()) : keep(Date.now(), acc))}>{start ? "Jeda" : acc ? "Lanjutkan" : "Mulai"}</button>
          {active && <button className="bg-card px-4 py-3 font-bold" onClick={finish}>Selesai dan catat</button>}
        </div>
        {[...perTopic].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([t, sec]) => <p key={t} className="text-sm">{t}: {Math.round(sec / 60)} menit</p>)}
      </section>
      <section className={box}>
        <h2 className="font-display text-xl">Streak: {streak} hari</h2>
        <div className="grid w-fit grid-cols-7 gap-1">
          {Array.from({ length: 35 }, (_, i) => day(34 - i)).map((d) => (
            <span key={d} title={`${d}: ${Math.round((perDay.get(d) ?? 0) / 60)} menit`} className={`h-6 w-6 border-2 border-ink ${perDay.has(d) ? "bg-[#8FD694]" : "bg-card"}`} />
          ))}
        </div>
        <p className="flex flex-wrap gap-2">{badges.map(([name, got]) => <span key={name} className={`border-2 border-ink px-2 py-1 text-sm ${got ? "bg-soft font-bold" : "text-muted"}`}>{got ? "★" : "☆"} {name}</span>)}</p>
      </section>
      <section className={box}>
        <h2 className="font-display text-xl">Buku rumus</h2>
        <input aria-label="Judul catatan" placeholder="Judul" className="block w-full bg-card px-3 py-2" value={note.title} onChange={(e) => setNote({ ...note, title: e.target.value })} />
        <textarea aria-label="Isi catatan" placeholder="Isi. Rumus di antara tanda dolar, misal $a^2+b^2=c^2$" className="block h-24 w-full bg-card px-3 py-2" value={note.body} onChange={(e) => setNote({ ...note, body: e.target.value })} />
        <button className="bg-soft px-4 py-2 font-bold" disabled={!note.title.trim()} onClick={async () => { if (await save({ ...data, notes: [note, ...data.notes] })) setNote({ title: "", body: "" }); }}>Simpan</button>
        {data.notes.map((n, i) => (
          <details key={i} className="border-2 border-ink p-2">
            <summary>{n.title}</summary>
            <p className="whitespace-pre-wrap"><MathText text={n.body} /></p>
            <button className="underline" onClick={() => confirm("Hapus catatan ini?") && save({ ...data, notes: data.notes.filter((_, j) => j !== i) })}>Hapus</button>
          </details>
        ))}
      </section>
    </div>
  );
}
