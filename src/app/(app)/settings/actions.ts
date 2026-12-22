"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AI_PROVIDERS } from "@/lib/ai/types";
import { createClient } from "@/lib/supabase/server";

export type AiSettingsState = { error?: string; saved?: boolean; values?: { provider: string; model: string } };

const schema = z.object({
  provider: z.enum(AI_PROVIDERS as unknown as [string, ...string[]], { error: "Pilih penyedia AI." }),
  model: z
    .string()
    .trim()
    .min(1, "Nama model wajib diisi.")
    .max(100, "Nama model terlalu panjang.")
    .regex(/^[A-Za-z0-9][A-Za-z0-9._:/-]*$/, "Nama model hanya boleh huruf, angka, titik, titik dua, garis miring, strip, dan garis bawah."),
});

export async function saveAiSettings(_prev: AiSettingsState, formData: FormData): Promise<AiSettingsState> {
  const values = { provider: String(formData.get("provider") ?? ""), model: String(formData.get("model") ?? "") };
  const parsed = schema.safeParse(values);
  if (!parsed.success) return { error: parsed.error.issues[0].message, values };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Sesi berakhir. Masuk lagi.", values };

  const { data, error } = await supabase
    .from("profiles")
    .update({ ai_provider: parsed.data.provider, ai_model: parsed.data.model })
    .eq("id", user.id)
    .select("id");
  if (error || !data?.length) {
    console.error("simpan pengaturan AI gagal", error?.message);
    return { error: "Pengaturan belum tersimpan. Coba lagi.", values };
  }
  revalidatePath("/settings");
  return { saved: true, values: parsed.data };
}
