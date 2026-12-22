import { describe, expect, it, vi } from "vitest";
import { createProvider, keyStatus } from "./provider";
import { AiError } from "./types";

const IMG = { mimeType: "image/png", data: new Uint8Array([1, 2, 3]) };
const req = { system: "sys", prompt: "prompt JSON", images: [IMG] };
const jsonRes = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

describe("Gemini", () => {
  const ok = {
    candidates: [{ content: { parts: [{ text: '```json\n{"a":1}\n```' }] }, finishReason: "STOP" }],
    usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 20, thoughtsTokenCount: 5 },
  };

  it("mengirim permintaan sesuai format dan mem-parse JSON berpagar kode", async () => {
    const f = vi.fn().mockResolvedValue(jsonRes(ok));
    const p = createProvider("gemini", "model-x", { GEMINI_API_KEY: "KUNCI-RAHASIA" }, f);
    const r = await p.generateJson(req);

    expect(r.json).toEqual({ a: 1 });
    expect(r.usage).toEqual({ inputTokens: 100, outputTokens: 25 }); // 20 + 5 token berpikir
    const [url, init] = f.mock.calls[0];
    expect(url).toBe("https://generativelanguage.googleapis.com/v1beta/models/model-x:generateContent");
    expect(init.headers["x-goog-api-key"]).toBe("KUNCI-RAHASIA");
    expect(String(url)).not.toContain("KUNCI-RAHASIA"); // kunci tidak di URL
    const body = JSON.parse(init.body);
    expect(body.generationConfig.responseMimeType).toBe("application/json");
    expect(body.contents[0].parts[1].inline_data).toEqual({ mime_type: "image/png", data: "AQID" });
  });

  it("gagal jelas bila kunci belum diisi, tanpa memanggil jaringan", async () => {
    const f = vi.fn();
    const p = createProvider("gemini", "m", {}, f);
    await expect(p.generateJson(req)).rejects.toMatchObject({ code: "config", message: expect.stringContaining("GEMINI_API_KEY") });
    expect(f).not.toHaveBeenCalled();
  });

  it.each([
    [401, "auth"],
    [429, "rate_limit"],
    [503, "upstream"],
    [400, "bad_request"],
  ])("memetakan status %i ke kode %s dan tidak membocorkan kunci", async (status, code) => {
    const f = vi.fn().mockResolvedValue(jsonRes({ error: { message: "oops" } }, status));
    const p = createProvider("gemini", "m", { GEMINI_API_KEY: "KUNCI-RAHASIA" }, f);
    const err = await p.generateJson(req).catch((e) => e);
    expect(err).toBeInstanceOf(AiError);
    expect(err.code).toBe(code);
    expect(err.message).not.toContain("KUNCI-RAHASIA");
  });

  it("menolak jawaban yang diblokir, terpotong, kosong, atau bukan JSON", async () => {
    const run = (body: unknown) => createProvider("gemini", "m", { GEMINI_API_KEY: "k" }, vi.fn().mockResolvedValue(jsonRes(body))).generateJson(req);
    await expect(run({ promptFeedback: { blockReason: "SAFETY" } })).rejects.toMatchObject({ code: "blocked" });
    await expect(run({ candidates: [{ finishReason: "MAX_TOKENS", content: { parts: [{ text: "{" }] } }] })).rejects.toMatchObject({ code: "bad_response" });
    await expect(run({ candidates: [] })).rejects.toMatchObject({ code: "bad_response" });
    await expect(run({ candidates: [{ content: { parts: [{ text: "bukan json" }] } }] })).rejects.toMatchObject({ code: "bad_response" });
  });

  it("jaringan putus menjadi galat upstream yang ramah", async () => {
    const f = vi.fn().mockRejectedValue(new TypeError("fetch failed"));
    await expect(createProvider("gemini", "m", { GEMINI_API_KEY: "k" }, f).generateJson(req)).rejects.toMatchObject({ code: "upstream" });
  });
});

describe("OpenAI", () => {
  const ok = {
    status: "completed",
    output: [{ type: "message", content: [{ type: "output_text", text: '{"b":2}' }] }],
    usage: { input_tokens: 50, output_tokens: 10 },
  };

  it("memakai Responses API, store:false, dan data URL untuk gambar", async () => {
    const f = vi.fn().mockResolvedValue(jsonRes(ok));
    const r = await createProvider("openai", "model-y", { OPENAI_API_KEY: "SK-RAHASIA" }, f).generateJson(req);

    expect(r.json).toEqual({ b: 2 });
    expect(r.usage).toEqual({ inputTokens: 50, outputTokens: 10 });
    const [url, init] = f.mock.calls[0];
    expect(url).toBe("https://api.openai.com/v1/responses");
    expect(init.headers.authorization).toBe("Bearer SK-RAHASIA");
    const body = JSON.parse(init.body);
    expect(body.store).toBe(false);
    expect(body.model).toBe("model-y");
    expect(body.text.format.type).toBe("json_object");
    expect(body.input[0].content[1]).toEqual({ type: "input_image", image_url: "data:image/png;base64,AQID" });
  });

  it("menangani penolakan, jawaban tidak lengkap, dan kunci kosong", async () => {
    const run = (body: unknown) => createProvider("openai", "m", { OPENAI_API_KEY: "k" }, vi.fn().mockResolvedValue(jsonRes(body))).generateJson(req);
    await expect(run({ output: [{ type: "message", content: [{ type: "refusal", refusal: "no" }] }] })).rejects.toMatchObject({ code: "blocked" });
    await expect(run({ status: "incomplete", incomplete_details: { reason: "max_output_tokens" } })).rejects.toMatchObject({ code: "bad_response" });
    await expect(createProvider("openai", "m", {}, vi.fn()).generateJson(req)).rejects.toMatchObject({ code: "config" });
  });
});

describe("createProvider", () => {
  it("menolak model kosong", () => {
    expect(() => createProvider("gemini", "  ", { GEMINI_API_KEY: "k" })).toThrow(/Model AI belum dipilih/);
    expect(() => createProvider("gemini", null, {})).toThrow(AiError);
  });
  it("keyStatus hanya melaporkan ada/tidak, bukan nilainya", () => {
    expect(keyStatus({ GEMINI_API_KEY: "rahasia" })).toEqual({ gemini: true, openai: false });
  });
});
