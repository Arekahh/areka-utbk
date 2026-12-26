/** Antarmuka tunggal untuk penyedia AI. Kode aplikasi hanya bergantung pada ini, bukan pada Gemini/OpenAI. */

export type AiProviderId = "gemini" | "openai";
export const AI_PROVIDERS: readonly AiProviderId[] = ["gemini", "openai"];

export type AiImage = { mimeType: string; data: Uint8Array };
export type AiUsage = { inputTokens: number | null; outputTokens: number | null };

export type AiJsonRequest = {
  system: string;
  prompt: string;
  images: AiImage[];
  signal?: AbortSignal;
};

export type AiJsonResponse = { json: unknown; usage: AiUsage };

export interface AiProvider {
  readonly id: AiProviderId;
  readonly model: string;
  /** Meminta keluaran JSON. Tidak ada percobaan ulang otomatis: setiap panggilan berbiaya dan masuk kuota. */
  generateJson(req: AiJsonRequest): Promise<AiJsonResponse>;
}

export type AiErrorCode = "config" | "auth" | "rate_limit" | "bad_request" | "blocked" | "bad_response" | "upstream" | "timeout";

/** Pesan di sini aman ditampilkan ke pengguna: tidak pernah memuat kunci API, isi gambar, atau isi permintaan. */
export class AiError extends Error {
  constructor(
    public readonly code: AiErrorCode,
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = "AiError";
  }
}

export type FetchLike = typeof fetch;
