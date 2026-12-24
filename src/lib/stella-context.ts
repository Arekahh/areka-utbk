import type { SupabaseClient } from "@supabase/supabase-js";
import { getDashboardData } from "@/lib/dashboard-data";
import { moduleStatus } from "@/lib/progress";

/** Ringkasan progres milik pengguna yang sedang masuk (dibatasi RLS), untuk bahan obrolan Stella. */
export async function stellaContext(supabase: SupabaseClient, userId: string, bookmark?: { path: string; page: number } | null) {
  const [data, files, answers, strokes] = await Promise.all([
    getDashboardData(supabase),
    supabase.storage.from("uploads").list(`${userId}/modules`),
    supabase.from("module_answers").select("path, data").like("path", "%/modules/%"),
    supabase.from("module_strokes").select("path").like("path", "%/modules/%").neq("strokes", "[]").limit(1000),
  ]);
  const saved = new Map((answers.data ?? []).map((r) => [r.path, r.data]));
  const inked = new Set((strokes.data ?? []).map((r) => r.path));
  const name = (file: string) => file.replace(/^\d+-/, "").replace(/\.pdf$/i, "").replace(/_/g, " ");
  const modules = (files.data ?? []).filter((f) => f.name.endsWith(".pdf")).map((f) => {
    const path = `${userId}/modules/${f.name}`;
    return { modul: name(f.name), status: moduleStatus(saved.get(path), inked.has(path) || bookmark?.path === path) };
  });

  return JSON.stringify({
    hari_ini: new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date()),
    tanggal_utbk: process.env.NEXT_PUBLIC_UTBK_DATE || "belum diisi",
    tryout_terbaru: data.tryouts.slice(0, 8).map((t) => ({ judul: t.title, tanggal: t.takenOn, skor: t.score })),
    ringkasan_skor: data.scores,
    akurasi_subtes: data.subjects,
    materi_lemah: data.recommendations?.slice(0, 6) ?? [],
    materi_salah_tapi_soal_sedikit: data.insufficient.slice(0, 6),
    modul_latihan: modules,
    terakhir_dibaca: bookmark ? { modul: name(bookmark.path.split("/").pop()!), halaman: bookmark.page } : null,
  });
}
