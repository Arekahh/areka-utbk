import { parseModelJson, postJson, num } from "./http";
import { AiError, type AiJsonRequest, type AiJsonResponse, type AiProvider, type FetchLike } from "./types";

type OpenAiResponse = {
  status?: string;
  incomplete_details?: { reason?: string } | null;
  output?: { type?: string; content?: { type?: string; text?: string; refusal?: string }[] }[];
  usage?: { input_tokens?: number; output_tokens?: number };
};

export function createOpenAi(model: string, apiKey: string | undefined, fetchImpl: FetchLike = fetch): AiProvider {
  return {
    id: "openai",
    model,
    async generateJson(req: AiJsonRequest): Promise<AiJsonResponse> {
      if (!apiKey) throw new AiError("config", "OPENAI_API_KEY belum diisi di environment variable server.");

      const data = (await postJson(
        "openai",
        fetchImpl,
        "https://api.openai.com/v1/responses",
        { authorization: `Bearer ${apiKey}` },
        {
          model,
          instructions: req.system,
          input: [
            {
              role: "user",
              content: [
                { type: "input_text", text: req.prompt },
                ...req.images.map((img) => ({
                  type: "input_image",
                  image_url: `data:${img.mimeType};base64,${Buffer.from(img.data).toString("base64")}`,
                })),
              ],
            },
          ],
          text: { format: { type: "json_object" } },
          store: false, // jangan simpan permintaan di sisi OpenAI
        },
        req.signal,
      )) as OpenAiResponse;

      if (data.status === "incomplete") {
        throw new AiError("bad_response", `Jawaban OpenAI terpotong (${data.incomplete_details?.reason ?? "tidak diketahui"}). Unggah lebih sedikit gambar sekaligus.`);
      }
      const parts = (data.output ?? []).filter((o) => o.type === "message").flatMap((o) => o.content ?? []);
      if (parts.some((p) => p.type === "refusal")) throw new AiError("blocked", "OpenAI menolak memproses gambar ini.");
      const text = parts.filter((p) => p.type === "output_text").map((p) => p.text ?? "").join("");
      if (!text.trim()) throw new AiError("bad_response", "OpenAI tidak mengembalikan jawaban.");

      return {
        json: parseModelJson(text, "openai"),
        usage: { inputTokens: num(data.usage?.input_tokens), outputTokens: num(data.usage?.output_tokens) },
      };
    },
  };
}
