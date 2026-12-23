import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSupabaseConfig } from "./config";

/** Klien Supabase untuk Server Component, Server Action, dan Route Handler. Memakai kunci anon + sesi pengguna, sehingga RLS berlaku. */
export async function createClient() {
  // Membaca cookie lebih dulu menandai rute sebagai dinamis (bergantung sesi pengguna), jadi tidak diprerender saat build.
  const cookieStore = await cookies();
  const config = getSupabaseConfig();
  if (!config) throw new Error("Supabase belum dikonfigurasi (NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY).");

  return createServerClient(config.url, config.anonKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(list) {
        try {
          for (const { name, value, options } of list) cookieStore.set(name, value, options);
        } catch {
          // Dipanggil dari Server Component (cookie read-only). Aman diabaikan: proxy.ts yang menyegarkan sesi.
        }
      },
    },
  });
}
