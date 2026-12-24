"use client";
import { useEffect, useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase/client";
import { Thumb } from "./thumb";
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

  // Folder disimpan di profil auth: path file tidak berubah, jadi coretan tetap tersambung.
  const [folders, setFolders] = useState<string[]>([]);
  const [placed, setPlaced] = useState<Record<string, string>>({});
  const [folder, setFolder] = useState("");

  useEffect(() => {
    if (!db) return;
    (async () => {
      const { data: auth } = await db.auth.getUser();
      if (!auth.user) return setMsg("Sesi habis, login ulang.");
      setFolders(auth.user.user_metadata.folders ?? []);
      setPlaced(auth.user.user_metadata.placed ?? {});
      const mark = auth.user.user_metadata.bookmark;
      if (mark && new URLSearchParams(location.search).has("lanjut")) {
        history.replaceState(null, "", "/latihan");
        setOpen(mark.path);
      }
      const dir = `${auth.user.id}/modules`;
      const { data, error } = await db.storage.from("uploads").list(dir, { limit: 100 });
      if (error) return setMsg(`Gagal memuat: ${error.message}`);
      setFiles(data.map((f) => `${dir}/${f.name}`));
      setMsg(data.length ? "" : "Belum ada modul. Unggah PDF pertamamu.");
    })();
  }, [db, version]);

  async function upload(list: File[]) {
    if (!db || !list.length) return;
    const { data: auth } = await db.auth.getUser();
    if (!auth.user) return setMsg("Sesi habis, login ulang.");
    const failed: string[] = [];
    const added: Record<string, string> = {};
    for (const [i, file] of list.entries()) {
      setMsg(`Mengunggah ${i + 1} dari ${list.length}...`);
      if (file.size > 15 * 1024 * 1024) { failed.push(`${file.name} (lebih dari 15 MB)`); continue; }
      const path = `${auth.user.id}/modules/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]+/g, "_")}`;
      const { error } = await db.storage.from("uploads").upload(path, file, { contentType: "application/pdf" });
      if (error) failed.push(`${file.name} (${error.message})`);
      else if (folder) added[path] = folder;
    }
    if (Object.keys(added).length) await organize(folders, { ...placed, ...added });
    setMsg(failed.length ? `Gagal: ${failed.join(", ")}` : `${list.length} file tersimpan.`);
    setVersion((v) => v + 1);
  }

  async function organize(nextFolders: string[], nextPlaced: Record<string, string>) {
    const { error } = await db!.auth.updateUser({ data: { folders: nextFolders, placed: nextPlaced } });
    if (error) return setMsg(`Folder belum tersimpan: ${error.message}`);
    setFolders(nextFolders);
    setPlaced(nextPlaced);
  }

  function newFolder() {
    const name = prompt("Nama folder")?.trim().slice(0, 40);
    if (name && !folders.includes(name)) organize([...folders, name], placed);
  }

  async function remove() {
    if (!db || !confirm("Hapus modul ini beserta coretan dan jawabannya?")) return;
    const { error } = await db.storage.from("uploads").remove([open]);
    if (error) return setMsg(`Gagal menghapus: ${error.message}`);
    const rows = await Promise.all(["module_strokes", "module_answers"].map((t) => db.from(t).delete().eq("path", open)));
    const failed = rows.find((r) => r.error)?.error;
    await db.auth.getUser().then(({ data }) => (data.user?.user_metadata.bookmark?.path === open ? db.auth.updateUser({ data: { bookmark: null } }) : null));
    setOpen("");
    setVersion((v) => v + 1);
    if (failed) alert(`Modul terhapus, tapi datanya belum: ${failed.message}`);
  }

  const title = (p: string) => p.split("/").pop()!.replace(/^\d+-/, "").replace(/_/g, " ");

  return (
    <div className="space-y-4">
      <h1 className="font-display text-3xl font-bold text-ink">Modul latihan</h1>
      <input type="file" accept="application/pdf" multiple aria-label="Unggah PDF modul" onChange={(e) => { upload([...(e.target.files ?? [])]); e.target.value = ""; }} />
      <p role="status" className="text-muted">{msg}</p>
      <div className="flex flex-wrap gap-2">
        {["", ...folders].map((f) => (
          <button key={f} aria-pressed={folder === f} onClick={() => { setFolder(f); setOpen(""); }}
            className={`rounded-btn border px-4 py-3 ${folder === f ? "border-primary bg-soft" : "border-line bg-card"}`}>
            📁 {f || "Semua"} ({files.filter((p) => !f || placed[p] === f).length})
          </button>
        ))}
        <button className="rounded-btn border border-dashed border-line px-4 py-3" onClick={newFolder}>+ Folder</button>
      </div>
      <ul className="flex flex-wrap gap-4">
        {db && files.filter((p) => !folder || placed[p] === folder).map((p) => (
          <li key={p} className="w-36 space-y-1">
            <button className="block w-full text-center" aria-pressed={open === p} onClick={() => setOpen(p)}>
              <Thumb db={db} path={p} />
              <span className="block break-words text-sm font-bold">{title(p)}</span>
            </button>
            <select aria-label={`Folder ${title(p)}`} className="w-full rounded-btn border border-line bg-card text-sm"
              value={placed[p] ?? ""} onChange={(e) => organize(folders, { ...placed, [p]: e.target.value })}>
              <option value="">Tanpa folder</option>
              {folders.map((f) => <option key={f}>{f}</option>)}
            </select>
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
