"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { parseTryoutInput, type FieldErrors } from "@/lib/tryout-input";

export type TryoutFormState = {
  errors?: FieldErrors;
  formError?: string;
  /** Nilai yang diketik, dikembalikan supaya form tidak kosong setelah gagal. */
  values?: Record<string, string>;
};

const jakartaToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());

export async function createTryout(_prev: TryoutFormState, formData: FormData): Promise<TryoutFormState> {
  const values: Record<string, string> = {};
  for (const [k, v] of formData.entries()) if (typeof v === "string") values[k] = v;

  const supabase = await createClient();
  const { data: subjects, error: subjectsError } = await supabase.from("subjects").select("id");
  if (subjectsError) return { formError: "Gagal memuat daftar subtes. Coba lagi.", values };

  const parsed = parseTryoutInput(values, (subjects ?? []).map((s) => s.id), jakartaToday());
  if (!parsed.ok) return { errors: parsed.errors, values };

  const d = parsed.data;
  // File bukti dari alur unggah (opsional). Kepemilikan juga dijaga trigger di database.
  let fileIds: string[] = [];
  try {
    const f = z.array(z.uuid()).max(5).safeParse(JSON.parse(values.file_ids || "[]"));
    if (f.success) fileIds = f.data;
  } catch {
    /* file_ids rusak: simpan tanpa tautan bukti */
  }

  const { error } = await supabase.rpc("save_tryout", {
    p_title: d.title,
    p_taken_on: d.takenOn,
    p_source_name: d.source,
    p_total_score: d.totalScore,
    p_notes: d.notes,
    p_results: d.results,
    p_file_ids: fileIds,
  });

  if (error) {
    if (error.code === "23505") {
      return {
        errors: { title: "Tryout dengan judul, sumber, dan tanggal yang sama sudah tersimpan. Ubah salah satunya bila ini tryout berbeda." },
        values,
      };
    }
    console.error("save_tryout gagal", error);
    return { formError: "Tryout belum tersimpan karena terjadi kesalahan. Data yang kamu isi masih ada di form; coba lagi.", values };
  }

  revalidatePath("/dashboard");
  revalidatePath("/tryouts");
  redirect("/tryouts?tersimpan=1");
}

export type DeleteState = { error?: string };

export async function deleteTryout(_prev: DeleteState, formData: FormData): Promise<DeleteState> {
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return { error: "ID tryout tidak valid." };

  const supabase = await createClient();
  // select() agar kita tahu apakah ada baris yang benar-benar terhapus (RLS menyaring milik orang lain).
  const { data, error } = await supabase.from("tryouts").delete().eq("id", id.data).select("id");
  if (error) {
    console.error("hapus tryout gagal", error);
    return { error: "Gagal menghapus tryout. Coba lagi." };
  }
  if (!data?.length) return { error: "Tryout tidak ditemukan. Mungkin sudah dihapus." };

  const { data: auth } = await supabase.auth.getUser();
  // Hapus semua PDF tryout ini (gabungan dan per subtes) beserta coretan dan jawabannya.
  const folder = `${auth.user?.id}/to/${id.data}`;
  const listed = await supabase.storage.from("uploads").list(folder);
  if (listed.error) console.error("daftar PDF tryout gagal", listed.error);
  const pdfs = (listed.data ?? []).map((f) => `${folder}/${f.name}`);
  if (pdfs.length) {
    const removed = await supabase.storage.from("uploads").remove(pdfs);
    if (removed.error) console.error("hapus PDF tryout gagal", removed.error);
    await Promise.all(["module_strokes", "module_answers"].map((t) => supabase.from(t).delete().in("path", pdfs)));
  }

  revalidatePath("/dashboard");
  revalidatePath("/tryouts");
  return {};
}
