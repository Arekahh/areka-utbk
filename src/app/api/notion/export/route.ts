import { NextResponse } from "next/server";
import { z } from "zod";
import { exportTryout } from "@/lib/notion";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 60;
const fail = (status: number, error: string) => NextResponse.json({ error }, { status });

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return fail(401, "Sesi berakhir. Masuk lagi.");
  const token = process.env.NOTION_TOKEN?.trim();
  if (!token) return fail(400, "NOTION_TOKEN belum diisi di server.");
  // Token Notion milik satu orang: batasi ke akunnya bila aplikasi dipakai lebih dari satu akun.
  const owner = process.env.NOTION_OWNER_EMAIL?.trim().toLowerCase();
  if (owner && user.email?.toLowerCase() !== owner) return fail(403, "Akun ini tidak boleh mengirim ke Notion.");
  const id = z.uuid().safeParse((await request.json().catch(() => null))?.tryoutId);
  if (!id.success) return fail(400, "Tryout tidak valid.");

  const { data: t, error } = await supabase.from("tryouts")
    .select("title, taken_on, total_score, notion_page_id, tryout_sources(name), tryout_results(score, correct, incorrect, unanswered, subjects(name))")
    .eq("id", id.data).maybeSingle();
  if (error || !t) return fail(404, "Tryout tidak ditemukan.");

  try {
    const { id: pageId, filled } = await exportTryout(token, process.env.NOTION_TARGET?.trim() || "catatan TO UTBK", {
      title: t.title, platform: (t.tryout_sources as unknown as { name: string } | null)?.name ?? null, date: t.taken_on, total: t.total_score, pageId: t.notion_page_id,
      rows: t.tryout_results.map((r) => ({ ...r, subject: (r.subjects as unknown as { name: string } | null)?.name ?? "?" })),
    });
    const saved = await supabase.from("tryouts").update({ notion_page_id: pageId }).eq("id", id.data);
    if (saved.error) return fail(500, "Terkirim ke Notion, tapi penandanya gagal disimpan. Kirim ulang bisa membuat baris dobel.");
    return NextResponse.json({ filled });
  } catch (e) {
    return fail(502, e instanceof Error ? e.message : "Gagal mengirim ke Notion.");
  }
}
