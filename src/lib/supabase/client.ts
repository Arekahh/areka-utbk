import { createBrowserClient } from "@supabase/ssr";

/** Klien browser. Memakai kunci anon + sesi pengguna, jadi RLS dan kebijakan Storage tetap berlaku. */
export function createBrowserSupabase(url: string, anonKey: string) {
  return createBrowserClient(url, anonKey);
}
