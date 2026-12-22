import type { AiUsage } from "./types";

/** Harga per 1 juta token (USD) per nama model. */
export type Pricing = Record<string, { inPerM: number; outPerM: number }>;

/**
 * Harga TIDAK ditanam di kode karena berubah dan berbeda per model.
 * Isi AI_PRICING_JSON, contoh: {"nama-model":{"in":0.10,"out":0.40}} (USD per 1 juta token).
 * Tanpa harga untuk sebuah model, biaya tidak ditebak: hasilnya null dan UI hanya menampilkan jumlah token.
 */
export function parsePricing(raw: string | undefined): Pricing {
  if (!raw) return {};
  try {
    const obj = JSON.parse(raw) as Record<string, { in?: unknown; out?: unknown }>;
    const out: Pricing = {};
    for (const [model, p] of Object.entries(obj)) {
      if (typeof p?.in === "number" && typeof p?.out === "number" && p.in >= 0 && p.out >= 0) {
        out[model] = { inPerM: p.in, outPerM: p.out };
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function estimateCostUsd(model: string, usage: AiUsage, pricing: Pricing): number | null {
  const p = pricing[model];
  if (!p || usage.inputTokens == null || usage.outputTokens == null) return null;
  return (usage.inputTokens * p.inPerM + usage.outputTokens * p.outPerM) / 1_000_000;
}
