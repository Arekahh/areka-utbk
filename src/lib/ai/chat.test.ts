import { describe, expect, it, vi } from "vitest";
import { chatModel, chatProviders, chatReply, toBubbles } from "./chat";

const env = { CLOUDFLARE_ACCOUNT_ID: "acc", CLOUDFLARE_API_TOKEN: "tok", GEMINI_API_KEY: "g" };
const turns = [{ role: "stella" as const, text: "halo" }, { role: "user" as const, text: "gimana progresku" }];

describe("chat Stella", () => {
  it("memecah jawaban per baris jadi bubble", () => {
    expect(toBubbles("Stella: yayaya\n\n- **gas** dlu\n")).toEqual(["yayaya", "gas dlu"]);
    const long = toBubbles("1\n2\n3\n4\n5\n6\n7\n8");
    expect(long).toHaveLength(6);
    expect(long[5]).toBe("6\n7\n8");
  });
  it("hanya menawarkan penyedia yang kuncinya lengkap", () => {
    expect(chatProviders({ CLOUDFLARE_ACCOUNT_ID: "a" })).toEqual([]);
    expect(chatProviders(env)).toEqual(["cloudflare", "gemini"]);
  });
  it("memakai model Gemini dari pengaturan", () => {
    expect(chatModel("gemini", { ai_provider: "gemini", ai_model: "m" }, {})).toBe("m");
    expect(() => chatModel("gemini", { ai_provider: "openai", ai_model: "x" }, {})).toThrow("belum dipilih");
  });
  it("mengirim ke Cloudflare dan Gemini, diawali pesan pengguna", async () => {
    const cf = vi.fn(async () => Response.json({ choices: [{ message: { content: "a\nb" } }] }));
    expect(await chatReply("cloudflare", "@cf/x", "sys", turns, env, cf as never)).toEqual(["a", "b"]);
    const [url, init] = cf.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.cloudflare.com/client/v4/accounts/acc/ai/v1/chat/completions");
    expect(JSON.parse(init.body as string).messages.map((m: { role: string }) => m.role)).toEqual(["system", "user"]);

    const g = vi.fn(async () => Response.json({ candidates: [{ content: { parts: [{ text: "c" }] } }] }));
    expect(await chatReply("gemini", "m", "sys", turns, env, g as never)).toEqual(["c"]);
  });
});
