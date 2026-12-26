"use client";
import { bookmarksOf } from "@/lib/bookmarks";
import { useCallback, useEffect, useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase/client";
import { Thumb } from "./thumb";
import { Viewer } from "./viewer";
import { Answers } from "./answers";
import { StellaHead } from "@/components/mascot/stella";
import { MODULE_STATUS, moduleStatus, type ModuleStatus } from "@/lib/progress";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export default function LatihanPage() {
  const [db] = useState(() => (url && anon ? createBrowserSupabase(url, anon) : null));
  const [files, setFiles] = useState<string[]>([]);
  const [open, setOpen] = useState("");
  const [full, setFull] = useState(false);
  useEffect(() => {
    if (!full) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setFull(false);
    addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    document.body.classList.add("reading");
    return () => { removeEventListener("keydown", esc); document.body.style.overflow = ""; document.body.classList.remove("reading"); };
  }, [full]);
  const [msg, setMsg] = useState("Memuat daftar modul...");
  const [version, setVersion] = useState(0);

  // Folder disimpan di profil auth: path file tidak berubah, jadi coretan tetap tersambung.
  const [folders, setFolders] = useState<string[]>([]);
  const [placed, setPlaced] = useState<Record<string, string>>({});
  const [folder, setFolder] = useState("");

  // null = belum termuat, supaya label tidak sempat salah.
  const [saved, setSaved] = useState<Record<string, { answers?: string; done?: boolean; tamat?: boolean; status?: ModuleStatus }> | null>(null);
  const [inked, setInked] = useState<Set<string>>(new Set());
  const [marked, setMarked] = useState<string[]>([]);
  const [jump, setJump] = useState<{ path: string; page: number } | null>(null);

  const loadProgress = useCallback(async () => {
    if (!db) return;
    const answers = await db.from("module_answers").select("path, data").like("path", "%/modules/%");
    if (answers.error) return setMsg(`Gagal memuat status: ${answers.error.message}`);
    const paths = new Set<string>();
    // Satu baris per halaman yang dicoret, jadi bisa melewati batas 1000 baris per permintaan.
    for (let from = 0; ; from += 1000) {
      const page = await db.from("module_strokes").select("path").like("path", "%/modules/%").neq("strokes", "[]")
        .order("path").order("page").range(from, from + 999);
      if (page.error) return setMsg(`Gagal memuat status: ${page.error.message}`);
      page.data.forEach((r) => paths.add(r.path));
      if (page.data.length < 1000) break;
    }
    setSaved(Object.fromEntries(answers.data.map((r) => [r.path, r.data])));
    setInked(paths);
  }, [db]);

  useEffect(() => {
    if (!db) return;
    (async () => {
      const { data: auth } = await db.auth.getUser();
      if (!auth.user) return setMsg("Sesi habis, login ulang.");
      setFolders(auth.user.user_metadata.folders ?? []);
      setPlaced(auth.user.user_metadata.placed ?? {});
      const marks = bookmarksOf(auth.user.user_metadata);
      setMarked(marks.map((b) => b.path));
      const last = marks.at(-1);
      if (last && new URLSearchParams(location.search).has("lanjut")) {
        history.replaceState(null, "", "/latihan");
        setOpen(last.path);
      }
      const dir = `${auth.user.id}/modules`;
      const wanted = new URLSearchParams(location.search).get("buka");
      if (wanted && !wanted.includes("/")) {
        const page = Number(new URLSearchParams(location.search).get("hal"));
        if (page > 0) setJump({ path: `${dir}/${wanted}`, page });
        history.replaceState(null, "", "/latihan");
        setOpen(`${dir}/${wanted}`);
      }
      const { data, error } = await db.storage.from("uploads").list(dir, { limit: 100 });
      if (error) return setMsg(`Gagal memuat: ${error.message}`);
      setFiles(data.map((f) => `${dir}/${f.name}`));
      setMsg(data.length ? "" : "Belum ada modul. Unggah PDF pertamamu.");
      await loadProgress();
    })();
  }, [db, version, loadProgress]);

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

  async function move(path: string, status: ModuleStatus) {
    if (!db || !saved || !path.includes("/modules/") || moduleStatus(saved[path], inked.has(path) || marked.includes(path)) === status) return;
    const old = await db.from("module_answers").select("data").eq("path", path).maybeSingle();
    if (old.error) return setMsg(`Gagal memindahkan: ${old.error.message}`);
    const data = { answers: "", key: "", done: false, ...old.data?.data, status };
    const { error } = await db.from("module_answers").upsert({ path, data }, { onConflict: "user_id,path" });
    if (error) return setMsg(`Gagal memindahkan: ${error.message}`);
    setSaved((s) => ({ ...s, [path]: data }));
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
    await db.auth.getUser().then(({ data }) => {
      const rest = bookmarksOf(data.user?.user_metadata).filter((b) => b.path !== open);
      return db.auth.updateUser({ data: { bookmarks: rest, bookmark: rest.at(-1) ?? null } });
    });
    setOpen("");
    setFull(false);
    setVersion((v) => v + 1);
    if (failed) alert(`Modul terhapus, tapi datanya belum: ${failed.message}`);
  }

  const title = (p: string) => p.split("/").pop()!.replace(/^\d+-/, "").replace(/\.pdf$/i, "").replace(/_/g, " ");

  return (
    <div className="space-y-4">
      <h1 className="font-display text-3xl font-bold text-ink">Modul latihan</h1>
      <label className="block cursor-pointer border-2 border-dashed border-ink bg-card p-5 text-center font-bold text-ink"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); upload([...e.dataTransfer.files].filter((f) => f.type === "application/pdf")); }}>
        Ketuk di sini atau seret PDF ke kotak ini
        <input type="file" accept="application/pdf" multiple className="mx-auto mt-3 block" onChange={(e) => { upload([...(e.target.files ?? [])]); e.target.value = ""; }} />
      </label>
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
      {!saved && files.length > 0 && <p className="text-muted">Memuat status...</p>}
      {db && saved && files.length > 0 && (
        <div className="grid divide-y-2 divide-ink/25 md:grid-cols-3 md:divide-x-2 md:divide-y-0">
          {(["belum", "proses", "tamat"] as ModuleStatus[]).map((status) => {
            const list = files
              .filter((p) => (!folder || placed[p] === folder) && moduleStatus(saved[p], inked.has(p) || marked.includes(p)) === status)
              .sort((a, b) => title(a).localeCompare(title(b), "id", { numeric: true }));
            return (
              <section key={status} aria-label={MODULE_STATUS[status].label}
                onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); move(e.dataTransfer.getData("text/plain"), status); }}
                className="min-w-0 py-4 md:px-4 md:py-0 md:first:pl-0 md:last:pr-0">
                <h2 className={`mb-4 flex items-center justify-between gap-2 border-2 border-ink px-3 py-2 text-sm font-bold text-ink shadow-card ${MODULE_STATUS[status].look}`}>
                  {MODULE_STATUS[status].label}
                  <span className="border-2 border-ink bg-card px-2">{list.length}</span>
                </h2>
                {!list.length && <p className="border-2 border-dashed border-ink/30 px-3 py-6 text-center text-sm text-muted">Kosong</p>}
                <ul className="m-0 flex list-none flex-col gap-3 p-0">
                  {list.map((p) => (
                    <li key={p} draggable onDragStart={(e) => e.dataTransfer.setData("text/plain", p)} className={`flex gap-3 border-2 border-ink p-2 shadow-card ${open === p ? "bg-soft" : "bg-card"}`}>
                      <button className="w-16 flex-none self-start border-0! shadow-none!" aria-label={`Buka ${title(p)}`} onClick={() => setOpen(p)}>
                        <Thumb db={db} path={p} />
                      </button>
                      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                        <button className="line-clamp-2 break-words border-0! text-left text-sm font-bold text-ink shadow-none!" aria-pressed={open === p} title={title(p)} onClick={() => setOpen(p)}>
                          {title(p)}
                        </button>
                        <select aria-label={`Folder ${title(p)}`} className="w-full bg-card px-1 py-1 text-xs"
                          value={placed[p] ?? ""} onChange={(e) => organize(folders, { ...placed, [p]: e.target.value })}>
                          <option value="">Tanpa folder</option>
                          {folders.map((f) => <option key={f}>{f}</option>)}
                        </select>
                        <select aria-label={`Pindahkan ${title(p)}`} className="w-full bg-card px-1 py-1 text-xs" value={status}
                          onChange={(e) => move(p, e.target.value as ModuleStatus)}>
                          {(["belum", "proses", "tamat"] as ModuleStatus[]).map((x) => <option key={x} value={x}>{MODULE_STATUS[x].label}</option>)}
                        </select>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
      {!open && <StellaHead mood="calm" className="w-28" />}
      {db && open && (
        <div key={open} className={full && open ? "fixed inset-0 z-40 space-y-4 overflow-auto bg-bg p-3" : "space-y-4"}>
          <div className="flex flex-wrap items-center gap-4">
            <button className="bg-card px-4 py-2 font-bold" onClick={() => { setOpen(""); setFull(false); }}>✕ Tutup PDF</button>
            <button className="bg-soft px-4 py-2 font-bold" aria-pressed={full} onClick={() => setFull(!full)}>{full ? "Keluar layar penuh" : "⛶ Layar penuh"}</button>
            <button className="underline" onClick={remove}>Hapus modul ini</button>
          </div>
          <Viewer db={db} path={open}
            onInk={(has) => (has ? setInked((s) => new Set(s).add(open)) : loadProgress())}
            startPage={jump?.path === open ? jump.page : undefined}
            onMark={(on) => setMarked((m) => (on ? [...m.filter((x) => x !== open), open] : m.filter((x) => x !== open)))} />
          <Answers db={db} path={open} onSaved={(data) => setSaved((s) => ({ ...s, [open]: data }))} />
        </div>
      )}
    </div>
  );
}
