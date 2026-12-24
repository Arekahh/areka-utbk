import { NextResponse } from "next/server";
import { getCachedResult, saveResult } from "@/lib/ai/cache";
import { parsePricing, estimateCostUsd } from "@/lib/ai/cost";
import { createProvider, isProviderId } from "@/lib/ai/provider";
import { TOPIC_KIND, TOPIC_SYSTEM, toMapping, topicHash, topicPrompt } from "@/lib/ai/topic-names";
import { AiError } from "@/lib/ai/types";
import { listTopics } from "@/lib/dashboard-data";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 60;
const reply = (status: number, message: string) => NextResponse.json({ message }, { status });

export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return reply(401, "Sesi berakhir. Masuk lagi.");

  try {
    const { data: profile } = await supabase.from("profiles").select("ai_provider, ai_model").eq("id", user.id).maybeSingle();
    if (!profile || !isProviderId(profile.ai_provider)) return reply(400, "Periksa Pengaturan AI dulu.");
    const provider = createProvider(profile.ai_provider, profile.ai_model);

    // Yang dikirim ke AI hanya nama subtes dan materi, bukan isi soal.
    const list = (await listTopics(supabase)).slice(0, 300).map(({ subject, topic }) => ({ subject, topic }));
    if (!list.length) return reply(400, "Belum ada nama materi untuk dirapikan.");

    const key = { kind: TOPIC_KIND, provider: provider.id, model: provider.model, inputHash: topicHash(list) };
    if ((await getCachedResult(supabase, key)) !== null) return reply(200, "Nama materi sudah rapi, tidak ada yang baru.");

    const limit = Number(process.env.AI_DAILY_REQUEST_LIMIT);
    const quota = await supabase.rpc("reserve_ai_request", { p_kind: TOPIC_KIND, p_daily_limit: Number.isInteger(limit) && limit > 0 ? limit : 50 });
    if (quota.error) return reply(500, "Gagal memeriksa kuota AI.");
    if (quota.data !== true) return reply(429, "Batas permintaan AI harian sudah tercapai.");

    const { json, usage } = await provider.generateJson({ system: TOPIC_SYSTEM, prompt: topicPrompt(list), images: [] });
    const map = toMapping(json, list);
    if (!Object.keys(map).length) return reply(502, "Jawaban AI tidak bisa dipakai. Coba lagi atau ganti model.");
    await saveResult(supabase, key, null, { map }, usage, estimateCostUsd(provider.model, usage, parsePricing(process.env.AI_PRICING_JSON)));
    return reply(200, "Nama materi dirapikan.");
  } catch (e) {
    if (e instanceof AiError) return reply(e.code === "config" ? 400 : 502, e.message);
    console.error("topic-names gagal", e instanceof Error ? e.message : e);
    return reply(500, "Terjadi kesalahan di server. Coba lagi.");
  }
}
