import { AiError, type AiProviderId } from "./types";

type HttpProvider = AiProviderId | "cloudflare";
const NAMES: Record<HttpProvider, string> = { gemini: "Gemini", openai: "OpenAI", cloudflare: "Cloudflare" };
export const REQUEST_TIMEOUT_MS = 60_000;

/** Gabungkan sinyal pembatalan pemanggil dengan batas waktu permintaan. */
export function withTimeout(signal?: AbortSignal): AbortSignal {
  const t = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  return signal ? AbortSignal.any([signal, t]) : t;
}

/** Ambil pesan error dari badan respons penyedia, dipangkas. Tidak pernah mengembalikan header atau kunci. */
async function providerMessage(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { error?: { message?: unknown } | string; errors?: { message?: unknown }[] };
    const m = typeof body.error === "string" ? body.error : body.error?.message ?? body.errors?.[0]?.message;
    return typeof m === "string" ? m.slice(0, 300) : "";
  } catch {
    return "";
  }
}

export async function postJson(
  provider: HttpProvider,
  fetchImpl: typeof fetch,
  url: string,
  headers: Record<string, string>,
  body: unknown,
  signal?: AbortSignal,
): Promise<unknown> {
  const name = NAMES[provider];
  let res: Response;
  try {
    res = await fetchImpl(url, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal: withTimeout(signal),
    });
  } catch (e) {
    if (e instanceof DOMException && (e.name === "TimeoutError" || e.name === "AbortError")) {
      throw new AiError("timeout", `${name} tidak menjawab dalam ${REQUEST_TIMEOUT_MS / 1000} detik. Coba lagi.`);
    }
    throw new AiError("upstream", `Tidak bisa menghubungi ${name}. Periksa koneksi server lalu coba lagi.`);
  }

  if (!res.ok) {
    const detail = await providerMessage(res);
    const suffix = detail ? ` (${detail})` : "";
    if (res.status === 401 || res.status === 403) throw new AiError("auth", `Kunci API ${name} ditolak. Periksa nilainya di environment variable.${suffix}`, res.status);
    if (res.status === 429) throw new AiError("rate_limit", `Batas permintaan atau kuota ${name} tercapai. Tunggu sebentar atau periksa tagihanmu.${suffix}`, res.status);
    if (res.status >= 500) throw new AiError("upstream", `${name} sedang bermasalah (status ${res.status}). Coba lagi nanti.`, res.status);
    throw new AiError("bad_request", `${name} menolak permintaan (status ${res.status}). Periksa nama model di Pengaturan AI.${suffix}`, res.status);
  }

  try {
    return await res.json();
  } catch {
    throw new AiError("bad_response", `Respons ${name} bukan JSON yang valid.`);
  }
}

/** Keluaran model kadang dibungkus ```json ... ```. Buang pembungkusnya lalu parse. */
export function parseModelJson(text: string, provider: AiProviderId): unknown {
  const trimmed = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try {
    return JSON.parse(trimmed);
  } catch {
    throw new AiError("bad_response", `${NAMES[provider]} mengembalikan jawaban yang bukan JSON. Coba lagi atau ganti model.`);
  }
}

export const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
