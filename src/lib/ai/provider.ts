import { createGemini } from "./gemini";
import { createOpenAi } from "./openai";
import { AI_PROVIDERS, AiError, type AiProvider, type AiProviderId, type FetchLike } from "./types";

export function isProviderId(v: unknown): v is AiProviderId {
  return typeof v === "string" && (AI_PROVIDERS as readonly string[]).includes(v);
}

/** Kunci API dibaca dari environment di server saja. Fungsi ini tidak boleh diimpor dari komponen klien. */
export function createProvider(
  id: AiProviderId,
  model: string | null | undefined,
  env: Record<string, string | undefined> = process.env,
  fetchImpl: FetchLike = fetch,
): AiProvider {
  const m = model?.trim();
  if (!m) throw new AiError("config", "Model AI belum dipilih. Buka Pengaturan AI dan isi nama model.");
  return id === "gemini" ? createGemini(m, env.GEMINI_API_KEY, fetchImpl) : createOpenAi(m, env.OPENAI_API_KEY, fetchImpl);
}

/** Status kunci untuk halaman pengaturan: hanya ada atau tidak, tidak pernah nilainya. */
export function keyStatus(env: Record<string, string | undefined> = process.env): Record<AiProviderId, boolean> {
  return { gemini: !!env.GEMINI_API_KEY, openai: !!env.OPENAI_API_KEY };
}
