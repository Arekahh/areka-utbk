import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { EXTRACT_PROMPT_VERSION } from "./prompt";
import type { AiUsage } from "./types";

/** Kunci cache: versi prompt + hash isi setiap file (urutan tidak berpengaruh). Tidak bergantung pada nama file. */
export function extractionInputHash(fileSha256s: string[], promptVersion = EXTRACT_PROMPT_VERSION): string {
  return createHash("sha256").update(JSON.stringify({ v: promptVersion, files: [...fileSha256s].sort() })).digest("hex");
}

export type CacheKey = { kind: string; provider: string; model: string; inputHash: string };

export async function getCachedResult(supabase: SupabaseClient, key: CacheKey): Promise<unknown | null> {
  const { data, error } = await supabase
    .from("ai_analysis_records")
    .select("result")
    .eq("kind", key.kind)
    .eq("provider", key.provider)
    .eq("model", key.model)
    .eq("input_hash", key.inputHash)
    .maybeSingle();
  if (error) throw new Error(`Gagal membaca cache AI: ${error.message}`);
  return data?.result ?? null;
}

export async function saveResult(
  supabase: SupabaseClient,
  key: CacheKey,
  fileId: string | null,
  result: unknown,
  usage: AiUsage,
  estCostUsd: number | null,
): Promise<void> {
  const { error } = await supabase.from("ai_analysis_records").upsert(
    {
      kind: key.kind,
      provider: key.provider,
      model: key.model,
      input_hash: key.inputHash,
      file_id: fileId,
      result,
      input_tokens: usage.inputTokens,
      output_tokens: usage.outputTokens,
      est_cost_usd: estCostUsd,
    },
    { onConflict: "user_id,kind,provider,model,input_hash", ignoreDuplicates: true },
  );
  // Gagal menyimpan cache tidak boleh membuang hasil yang sudah dibayar: catat saja.
  if (error) console.error("gagal menyimpan ai_analysis_records", error.message);
}
