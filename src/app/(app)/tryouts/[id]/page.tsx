"use client";
import { use, useEffect, useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase/client";
import { Viewer } from "../../latihan/viewer";
import { Answers } from "../../latihan/answers";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export default function TryoutDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [db] = useState(() => (url && anon ? createBrowserSupabase(url, anon) : null));
  const [title, setTitle] = useState("");
  const [dir, setDir] = useState("");
  const [path, setPath] = useState("");
  const [date, setDate] = useState("");
  const [score, setScore] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(false);
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [running]);
  const [msg, setMsg] = useState("Memuat...");

  useEffect(() => {
    if (!db) return;
    (async () => {
      const [{ data: auth }, t] = await Promise.all([db.auth.getUser(), db.from("tryouts").select("title, taken_on, total_score").eq("id", id).maybeSingle()]);
      if (!auth.user || !t.data) return setMsg("Tryout tidak ditemukan atau sesi habis.");
      const folder = `${auth.user.id}/to/${id}`;
      const list = await db.storage.from("uploads").list(folder);
      if (list.error) return setMsg(`Gagal memuat PDF: ${list.error.message}`);
      setTitle(t.data.title);
      setDir(folder);
      setDate(t.data.taken_on);
      setScore(t.data.total_score?.toString() ?? "");
      if (list.data[0]) setPath(`${folder}/${list.data[0].name}`);
      setMsg("");
    })();
  }, [db, id]);

  async function saveInfo() {
    const total = score.trim() ? Number(score.replace(",", ".")) : null;
    if (!title.trim() || !date || (total !== null && !Number.isFinite(total))) return setMsg("Judul, tanggal, atau skor tidak valid.");
    const { error } = await db!.from("tryouts").update({ title: title.trim(), taken_on: date, total_score: total }).eq("id", id);
    setMsg(error ? `Gagal menyimpan: ${error.message}` : "Perubahan tersimpan.");
  }

  async function upload(file?: File) {
    if (!db || !file) return;
    if (file.size > 15 * 1024 * 1024) return setMsg("Ukuran PDF maksimal 15 MB.");
    setMsg("Mengunggah...");
    const next = `${dir}/soal.pdf`;
    const { error } = await db.storage.from("uploads").upload(next, file, { contentType: "application/pdf" });
    if (error) return setMsg(`Gagal mengunggah: ${error.message}`);
    setPath(next);
    setMsg("");
  }

  return (
    <div className="space-y-4">
      <h1 className="font-display text-3xl font-bold text-ink">{title || "Tryout"}</h1>
      <p role="status">{msg}</p>
      {dir && (
        <div className="flex flex-wrap items-end gap-2">
          <label>Judul<input className="block rounded-btn border border-line bg-card px-3 py-2" value={title} onChange={(e) => setTitle(e.target.value)} /></label>
          <label>Tanggal<input type="date" className="block rounded-btn border border-line bg-card px-3 py-2" value={date} onChange={(e) => setDate(e.target.value)} /></label>
          <label>Skor total<input inputMode="decimal" className="block w-28 rounded-btn border border-line bg-card px-3 py-2" value={score} onChange={(e) => setScore(e.target.value)} /></label>
          <button className="rounded-btn bg-primary px-4 py-2 text-white" onClick={saveInfo}>Simpan</button>
          <button className="rounded-btn border border-line bg-card px-4 py-2" onClick={() => setRunning(!running)}>
            ⏱ {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")} {running ? "Jeda" : "Mulai"}
          </button>
        </div>
      )}
      {dir && !path && <label className="block">Unggah PDF soal <input type="file" accept="application/pdf" onChange={(e) => upload(e.target.files?.[0])} /></label>}
      {db && path && (
        <>
          <Viewer db={db} path={path} />
          <Answers db={db} path={path} tryoutId={id} />
        </>
      )}
    </div>
  );
}
