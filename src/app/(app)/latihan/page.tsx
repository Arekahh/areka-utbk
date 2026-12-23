"use client";
import { useEffect, useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase/client";
import { Viewer } from "./viewer";
import { Answers } from "./answers";
import { StellaHead } from "@/components/mascot/stella";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export default function LatihanPage() {
  const [db] = useState(() => (url && anon ? createBrowserSupabase(url, anon) : null));
  const [files, setFiles] = useState<string[]>([]);
  const [open, setOpen] = useState("");
  const [msg, setMsg] = useState("Memuat daftar modul...");
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!db) return;
    (async () => {
      const { data: auth } = await db.auth.getUser();
      if (!auth.user) return setMsg("Sesi habis, login ulang.");
      const dir = `${auth.user.id}/modules`;
      const { data, error } = await db.storage.from("uploads").list(dir, { limit: 100 });
      if (error) return setMsg(`Gagal memuat: ${error.message}`);
      setFiles(data.map((f) => `${dir}/${f.name}`));
      setMsg(data.length ? "" : "Belum ada modul. Unggah PDF pertamamu.");
    })();
  }, [db, version]);

  async function upload(file?: File) {
    if (!db || !file) return;
    if (file.size > 15 * 1024 * 1024) return setMsg("Ukuran PDF maksimal 15 MB.");
    const { data: auth } = await db.auth.getUser();
    if (!auth.user) return setMsg("Sesi habis, login ulang.");
    setMsg("Mengunggah...");
    const name = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]+/g, "_")}`;
    const path = `${auth.user.id}/modules/${name}`;
    const { error } = await db.storage.from("uploads").upload(path, file, { contentType: "application/pdf" });
    if (error) return setMsg(`Gagal mengunggah: ${error.message}`);
    setMsg("Tersimpan.");
    setVersion((v) => v + 1);
    setOpen(path);
  }

  async function remove() {
    if (!db || !confirm("Hapus modul ini beserta coretan dan jawabannya?")) return;
    const { error } = await db.storage.from("uploads").remove([open]);
    if (error) return setMsg(`Gagal menghapus: ${error.message}`);
    const rows = await Promise.all(["module_strokes", "module_answers"].map((t) => db.from(t).delete().eq("path", open)));
    const failed = rows.find((r) => r.error)?.error;
    setOpen("");
    setVersion((v) => v + 1);
    if (failed) alert(`Modul terhapus, tapi datanya belum: ${failed.message}`);
  }

  const title = (p: string) => p.split("/").pop()!.replace(/^\d+-/, "").replace(/_/g, " ");

  return (
    <div className="space-y-4">
      <h1 className="font-display text-3xl font-bold text-ink">Modul latihan</h1>
      <input type="file" accept="application/pdf" aria-label="Unggah PDF modul" onChange={(e) => upload(e.target.files?.[0])} />
      <p role="status" className="text-muted">{msg}</p>
      <ul className="flex flex-wrap gap-2">
        {files.map((p) => (
          <li key={p}>
            <button className="rounded-btn border border-line bg-card px-3 py-2" aria-pressed={open === p} onClick={() => setOpen(p)}>
              {title(p)}
            </button>
          </li>
        ))}
      </ul>
      {!open && <StellaHead mood="calm" className="w-28" />}
      {db && open && (
        <div key={open} className="space-y-4">
          <button className="underline" onClick={remove}>Hapus modul ini</button>
          <Viewer db={db} path={open} />
          <Answers db={db} path={open} />
        </div>
      )}
    </div>
  );
}
