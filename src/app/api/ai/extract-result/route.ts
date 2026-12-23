import { NextResponse } from "next/server";
import { z } from "zod";
import { getCachedResult, saveResult } from "@/lib/ai/cache";
import { parsePricing } from "@/lib/ai/cost";
import { runExtraction, ServiceError, type ExtractDeps } from "@/lib/ai/extract-service";
import { AiError } from "@/lib/ai/types";
import { createProvider, isProviderId } from "@/lib/ai/provider";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 60; // pemanggilan model dengan gambar bisa lama (batas Vercel Hobby: 60 dtk)

const body = z.object({ fileIds: z.array(z.uuid()).min(1).max(5) });
const jakartaToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
const fail = (status: number, error: string) => NextResponse.json({ error }, { status });

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail(401, "Sesi berakhir. Masuk lagi.");

  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(400, "Permintaan tidak valid.");

  const { data: profile, error: profileError } = await supabase.from("profiles").select("ai_provider, ai_model").eq("id", user.id).maybeSingle();
  if (profileError || !profile) return fail(500, "Gagal membaca pengaturan AI.");
  if (!isProviderId(profile.ai_provider)) return fail(400, "Penyedia AI tidak dikenal. Periksa Pengaturan AI.");

  let provider;
  try {
    provider = createProvider(profile.ai_provider, profile.ai_model);
  } catch (e) {
    return fail(e instanceof AiError && e.code === "config" ? 400 : 500, e instanceof Error ? e.message : "Gagal menyiapkan penyedia AI.");
  }

  const limit = Number(process.env.AI_DAILY_REQUEST_LIMIT);
  const dailyLimit = Number.isInteger(limit) && limit > 0 ? limit : 50;

  const deps: ExtractDeps = {
    provider,
    today: jakartaToday(),
    pricing: parsePricing(process.env.AI_PRICING_JSON),

    async loadFiles(ids) {
      const { data, error } = await supabase.from("uploaded_files").select("id, storage_path, mime_type, size_bytes, sha256").in("id", ids);
      if (error) throw new ServiceError(500, "Gagal membaca data file.");
      return data;
    },
    async loadSubjects() {
      const { data, error } = await supabase.from("subjects").select("id, name");
      if (error) throw new ServiceError(500, "Gagal membaca daftar subtes.");
      return data;
    },
    async download(path) {
      const { data, error } = await supabase.storage.from("uploads").download(path);
      if (error || !data) throw new ServiceError(404, "File tidak bisa diunduh dari penyimpanan. Unggah ulang.");
      return new Uint8Array(await data.arrayBuffer());
    },
    getCached: (key) => getCachedResult(supabase, key),
    async reserveQuota() {
      const { data, error } = await supabase.rpc("reserve_ai_request", { p_kind: "extract_result", p_daily_limit: dailyLimit });
      if (error) throw new ServiceError(500, "Gagal memeriksa kuota AI.");
      return data === true;
    },
    saveResult: (key, fileId, raw, usage, cost) => saveResult(supabase, key, fileId, raw, usage, cost),

    async findDuplicates(e) {
      if (!e.takenOn.value) return [];
      let q = supabase.from("tryouts").select("id, title, taken_on").eq("taken_on", e.takenOn.value);
      if (e.totalScore.value !== null) q = q.eq("total_score", e.totalScore.value);
      const { data } = await q.limit(5);
      return (data ?? []).map((t) => ({ id: t.id, title: t.title, takenOn: t.taken_on }));
    },
    async findLinkedTryouts(fileIds) {
      const { data } = await supabase.from("tryout_files").select("tryouts(title)").in("file_id", fileIds);
      const titles = (data ?? []).flatMap((r) => {
        const t = r.tryouts as { title: string } | { title: string }[] | null;
        return Array.isArray(t) ? t.map((x) => x.title) : t ? [t.title] : [];
      });
      return [...new Set(titles)];
    },
  };

  try {
    return NextResponse.json(await runExtraction(deps, parsed.data.fileIds));
  } catch (e) {
    if (e instanceof ServiceError) return fail(e.status, e.message);
    console.error("extract-result gagal", e instanceof Error ? e.message : e);
    return fail(500, "Terjadi kesalahan di server. Coba lagi.");
  }
}
