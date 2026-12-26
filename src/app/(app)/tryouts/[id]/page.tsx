"use client";
import { use, useEffect, useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase/client";
import { Grid } from "./grid";
import { NotionButton } from "./notion-button";
import { Viewer } from "../../latihan/viewer";
import { Answers } from "../../latihan/answers";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export default function TryoutDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [db] = useState(() => (url && anon ? createBrowserSupabase(url, anon) : null));
  const [title, setTitle] = useState("");
  const [dir, setDir] = useState("");
  const [subjects, setSubjects] = useState<{ id: string; name: string }[]>([]);
  const [files, setFiles] = useState<string[]>([]);
  const [part, setPart] = useState("soal"); // "soal" = PDF seluruh tryout, selain itu id subtes
  const [date, setDate] = useState("");
  const [score, setScore] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [saves, setSaves] = useState(0);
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
      const [list, subs] = await Promise.all([db.storage.from("uploads").list(folder), db.from("subjects").select("id, name").order("name")]);
      if (subs.error) return setMsg(`Gagal memuat subtes: ${subs.error.message}`);
      if (list.error) return setMsg(`Gagal memuat PDF: ${list.error.message}`);
      setTitle(t.data.title);
      setDir(folder);
      setDate(t.data.taken_on);
      setScore(t.data.total_score?.toString() ?? "");
      setSubjects(subs.data);
      setFiles(list.data.map((f) => f.name));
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
    const name = `${part}.pdf`;
    const next = `${dir}/${name}`;
    const { error } = await db.storage.from("uploads").upload(next, file, { contentType: "application/pdf" });
    if (error) return setMsg(`Gagal mengunggah: ${error.message}`);
    setFiles((f) => [...f, name]);
    setMsg("");
  }

  async function uploadMany(list: File[]) {
    if (!db || !list.length) return;
    const clean = (t: string) => ` ${t.toLowerCase().replace(/\.pdf$/, "").replace(/[^a-z]+/g, " ").trim()} `;
    const done: string[] = [];
    const failed: string[] = [];
    setMsg("Mengunggah...");
    for (const file of list) {
      const hits = subjects.filter((s) => {
        const short = clean(s.name).trim().split(" ").filter((w) => w !== "dalam").map((w) => w[0]).join("");
        return clean(file.name).includes(clean(s.name)) || clean(file.name).includes(` ${short} `);
      });
      if (hits.length !== 1 || file.size > 15 * 1024 * 1024) { failed.push(file.name); continue; }
      const name = `${hits[0].id}.pdf`;
      const { error } = await db.storage.from("uploads").upload(`${dir}/${name}`, file, { contentType: "application/pdf" });
      if (error) failed.push(`${file.name} (${error.message})`);
      else done.push(name);
    }
    setFiles((f) => [...f, ...done]);
    setMsg(`${done.length} PDF tersimpan.${failed.length ? ` Belum masuk, unggah lewat tombol subtesnya: ${failed.join(", ")}` : ""}`);
  }

  const path = dir && files.includes(`${part}.pdf`) ? `${dir}/${part}.pdf` : "";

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
      {db && dir && <Grid db={db} tryoutId={id} refresh={saves} />}
      {dir && <NotionButton tryoutId={id} />}
      {dir && <h2 className="font-display text-xl text-ink">PDF soal: pilih subtes dulu</h2>}
      {dir && (
        <label className="block text-sm">Unggah banyak sekaligus (nama file memuat nama atau singkatan subtes){" "}
          <input type="file" accept="application/pdf" multiple onChange={(e) => { uploadMany([...(e.target.files ?? [])]); e.target.value = ""; }} />
        </label>
      )}
      {dir && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="PDF soal per subtes">
          {[{ id: "soal", name: "Semua subtes" }, ...subjects].map((s) => (
            <button key={s.id} aria-pressed={part === s.id} onClick={() => setPart(s.id)}
              className={`rounded-btn border px-3 py-2 ${part === s.id ? "border-primary bg-soft" : "border-line bg-card"}`}>
              {s.name}{files.includes(`${s.id}.pdf`) && " · PDF"}
            </button>
          ))}
        </div>
      )}
      {dir && !path && <label key={part} className="block">Unggah PDF soal <input type="file" accept="application/pdf" onChange={(e) => upload(e.target.files?.[0])} /></label>}
      {db && path && (
        <div key={path} className="space-y-4">
          <Viewer db={db} path={path} />
          <Answers db={db} path={path} tryoutId={id} defaultSubject={part === "soal" ? "" : part} onSaved={() => setSaves((n) => n + 1)} />
        </div>
      )}
    </div>
  );
}
