"use client";
import { useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase/client";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const TABLES = ["subjects", "topics", "subtopics", "tryout_sources", "tryouts", "tryout_results", "module_answers", "module_strokes", "ai_analysis_records"];

export function Backup() {
  const [msg, setMsg] = useState("");

  // Hanya menambahkan yang hilang: baris yang masih ada tidak diubah.
  async function restore(file?: File) {
    if (!file) return;
    let tables: Record<string, Record<string, unknown>[]>;
    let profile: { folders?: string[]; placed?: Record<string, string>; bookmark?: unknown; bookmarks?: unknown[] };
    try {
      const parsed = JSON.parse(await file.text());
      tables = parsed.tables;
      profile = parsed.profile ?? {};
      if (!TABLES.some((t) => Array.isArray(tables[t]))) throw new Error();
    } catch {
      return setMsg("Bukan file cadangan Areka.");
    }
    if (!confirm("Pulihkan data yang hilang dari file ini? Data yang masih ada tidak diubah.")) return;
    const db = createBrowserSupabase(url, anon);
    for (const table of TABLES) {
      setMsg(`Memulihkan ${table}...`);
      // Pemilik diisi ulang oleh database; tautan ke file unggahan lama tidak ikut dicadangkan.
      const rows = (tables[table] ?? []).map((row) => {
        const copy = { ...row };
        delete copy.user_id;
        for (const k of ["file_id", "screenshot_file_id", "pdf_file_id"]) if (k in copy) copy[k] = null;
        return copy;
      });
      const onConflict = table === "module_answers" ? "user_id,path" : table === "module_strokes" ? "user_id,path,page" : "id";
      for (let i = 0; i < rows.length; i += 200) {
        const { error } = await db.from(table).upsert(rows.slice(i, i + 200), { onConflict, ignoreDuplicates: true });
        if (error) return setMsg(`Berhenti di ${table}: ${error.message}. Tabel sebelumnya sudah dipulihkan.`);
      }
    }
    const { data: auth, error } = await db.auth.getUser();
    if (error) return setMsg(`Data pulih, folder belum: ${error.message}`);
    const now = auth.user.user_metadata;
    const saved = await db.auth.updateUser({ data: {
      folders: [...new Set([...(now.folders ?? []), ...(profile.folders ?? [])])],
      placed: { ...profile.placed, ...now.placed },
      bookmark: now.bookmark ?? profile.bookmark ?? null,
      ...(now.bookmarks || !profile.bookmarks ? {} : { bookmarks: profile.bookmarks }),
    } });
    setMsg(saved.error ? `Data pulih, folder belum: ${saved.error.message}` : "Pemulihan selesai.");
  }

  async function run() {
    const db = createBrowserSupabase(url, anon);
    setMsg("Menyiapkan cadangan...");
    const out: Record<string, unknown[]> = {};
    for (const table of TABLES) {
      out[table] = [];
      for (let from = 0; ; from += 1000) {
        // Urutkan supaya pembagian halaman tidak melewatkan atau menggandakan baris.
        const order = table.startsWith("module_") ? "path" : "id";
        let query = db.from(table).select("*").order(order);
        if (table === "module_strokes") query = query.order("page");
        const { data, error } = await query.range(from, from + 999);
        if (error) return setMsg(`Cadangan dibatalkan, gagal membaca ${table}: ${error.message}`);
        out[table].push(...data);
        if (data.length < 1000) break;
      }
    }
    // Folder modul, penempatan, dan pembatas buku tersimpan di profil, bukan di tabel.
    const { data: auth, error } = await db.auth.getUser();
    if (error) return setMsg(`Cadangan dibatalkan: ${error.message}`);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), tables: out, profile: auth.user.user_metadata })], { type: "application/json" }));
    link.download = `areka-cadangan-${new Date().toLocaleDateString("sv-SE")}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
    setMsg("Cadangan terunduh. File PDF dan riwayat chat tidak ikut.");
  }

  return (
    <section className="flex flex-col items-start gap-3 rounded-card bg-card p-6 shadow-card sm:p-8">
      <h2 className="m-0 font-display text-xl font-bold text-ink">Cadangan data</h2>
      <p className="m-0 text-muted">Unduh skor, jawaban, coretan, folder, dan jadwal ulang sebagai satu file JSON.</p>
      <button className="bg-soft px-4 py-3 font-bold" onClick={run}>Unduh cadangan</button>
      <label className="block text-sm">Pulihkan dari file cadangan (akun yang sama){" "}
        <input type="file" accept=".json,application/json" onChange={(e) => { restore(e.target.files?.[0]); e.target.value = ""; }} />
      </label>
      <p role="status" className="m-0">{msg}</p>
    </section>
  );
}
