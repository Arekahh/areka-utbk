import { parseModelJson, postJson, num } from "./http";
import { AiError, type AiJsonRequest, type AiJsonResponse, type AiProvider, type FetchLike } from "./types";

type GeminiResponse = {
  candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number };
};

// 503 = server Google penuh, biasanya sebentar: coba lagi dua kali sebelum menyerah.
const retry503 = (f: FetchLike): FetchLike => async (input, init) => {
  let res = await f(input, init);
  for (const ms of [800, 2500]) {
    if (res.status !== 503) break;
    await new Promise((r) => setTimeout(r, ms));
    res = await f(input, init);
  }
  return res;
};

export function createGemini(model: string, apiKey: string | undefined, fetchImpl: FetchLike = fetch): AiProvider {
  return {
    id: "gemini",
    model,
    async generateJson(req: AiJsonRequest): Promise<AiJsonResponse> {
      if (!apiKey) throw new AiError("config", "GEMINI_API_KEY belum diisi di environment variable server.");

      const data = (await postJson(
        "gemini",
        retry503(fetchImpl),
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        { "x-goog-api-key": apiKey },
        {
          systemInstruction: { parts: [{ text: req.system }] },
          contents: [
            {
              role: "user",
              parts: [
                { text: req.prompt },
                ...req.images.map((img) => ({
                  inline_data: { mime_type: img.mimeType, data: Buffer.from(img.data).toString("base64") },
                })),
              ],
            },
          ],
          generationConfig: { responseMimeType: "application/json", temperature: 0 },
        },
        req.signal,
      )) as GeminiResponse;

      if (data.promptFeedback?.blockReason) {
        throw new AiError("blocked", `Gemini memblokir permintaan (${data.promptFeedback.blockReason}).`);
      }
      const cand = data.candidates?.[0];
      if (cand?.finishReason === "MAX_TOKENS") {
        throw new AiError("bad_response", "Jawaban Gemini terpotong karena terlalu panjang. Unggah lebih sedikit gambar sekaligus.");
      }
      const text = (cand?.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text ?? "").join("");
      if (!text.trim()) throw new AiError("bad_response", "Gemini tidak mengembalikan jawaban.");

      const u = data.usageMetadata;
      const out = (num(u?.candidatesTokenCount) ?? 0) + (num(u?.thoughtsTokenCount) ?? 0); // token berpikir ditagih sebagai keluaran
      return {
        json: parseModelJson(text, "gemini"),
        usage: { inputTokens: num(u?.promptTokenCount), outputTokens: u ? out : null },
      };
    },
  };
}
