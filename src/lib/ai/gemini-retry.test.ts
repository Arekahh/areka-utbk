import { expect, it, vi } from "vitest";
import { createGemini } from "./gemini";

it("mencoba lagi setelah 503", async () => {
  const ok = { candidates: [{ content: { parts: [{ text: "{}" }] } }] };
  const f = vi.fn()
    .mockResolvedValueOnce(new Response("{}", { status: 503 }))
    .mockResolvedValueOnce(new Response(JSON.stringify(ok), { status: 200 }));
  await createGemini("m", "k", f).generateJson({ system: "s", prompt: "p", images: [] });
  expect(f).toHaveBeenCalledTimes(2);
});
