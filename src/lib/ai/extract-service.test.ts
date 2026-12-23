import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { runExtraction, ServiceError, type ExtractDeps, type FileRow } from "./extract-service";
import { AiError } from "./types";

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
const sha = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");
const ID1 = "11111111-1111-4111-8111-111111111111";
const ID2 = "22222222-2222-4222-8222-222222222222";
const row = (id: string, bytes = PNG, over: Partial<FileRow> = {}): FileRow => ({
  id, storage_path: `u/${id}.png`, mime_type: "image/png", size_bytes: bytes.length, sha256: sha(bytes), ...over,
});
const MODEL_JSON = {
  title: { value: "TO 7", confidence: 0.95 }, source: { value: "Platform A", confidence: 0.9 },
  taken_on: { value: "2026-12-01", confidence: 0.9 }, total_score: { value: 634, confidence: 0.95 },
  subjects: [{ name: "PK", score: { value: 640, confidence: 0.9 }, correct: { value: 20, confidence: 0.9 }, incorrect: { value: 8, confidence: 0.9 }, unanswered: { value: 2, confidence: 0.9 } }],
  warnings: [],
};

function makeDeps(over: Partial<ExtractDeps> = {}) {
  const generateJson = vi.fn().mockResolvedValue({ json: MODEL_JSON, usage: { inputTokens: 1000, outputTokens: 200 } });
  const deps = {
    provider: { id: "gemini", model: "m1", generateJson },
    today: "2026-12-08",
    pricing: { m1: { inPerM: 1, outPerM: 2 } },
    loadFiles: vi.fn().mockResolvedValue([row(ID1)]),
    loadSubjects: vi.fn().mockResolvedValue([{ id: "pk", name: "Pengetahuan Kuantitatif" }]),
    download: vi.fn().mockResolvedValue(PNG),
    getCached: vi.fn().mockResolvedValue(null),
    reserveQuota: vi.fn().mockResolvedValue(true),
    saveResult: vi.fn().mockResolvedValue(undefined),
    findDuplicates: vi.fn().mockResolvedValue([]),
    findLinkedTryouts: vi.fn().mockResolvedValue([]),
    ...over,
  } as unknown as ExtractDeps & { provider: { generateJson: typeof generateJson } };
  return { deps, generateJson };
}

describe("runExtraction", () => {
  it("jalur normal: memanggil AI sekali, menyimpan cache, menghitung biaya", async () => {
    const { deps, generateJson } = makeDeps();
    const r = await runExtraction(deps, [ID1]);

    expect(generateJson).toHaveBeenCalledTimes(1);
    expect(generateJson.mock.calls[0][0].images[0]).toMatchObject({ mimeType: "image/png" });
    expect(r.cached).toBe(false);
    expect(r.extraction.subjects[0]).toMatchObject({ subjectId: "pk" });
    expect(r.usage).toEqual({ inputTokens: 1000, outputTokens: 200, estCostUsd: (1000 * 1 + 200 * 2) / 1_000_000 });
    expect(deps.saveResult).toHaveBeenCalledOnce();
  });

  it("cache hit: tidak mengunduh, tidak memakai kuota, tidak memanggil AI", async () => {
    const { deps, generateJson } = makeDeps({ getCached: vi.fn().mockResolvedValue(MODEL_JSON) });
    const r = await runExtraction(deps, [ID1]);
    expect(r.cached).toBe(true);
    expect(r.usage).toBeNull();
    expect(generateJson).not.toHaveBeenCalled();
    expect(deps.reserveQuota).not.toHaveBeenCalled();
    expect(deps.download).not.toHaveBeenCalled();
  });

  it("kuota habis: 429 dan AI tidak dipanggil", async () => {
    const { deps, generateJson } = makeDeps({ reserveQuota: vi.fn().mockResolvedValue(false) });
    await expect(runExtraction(deps, [ID1])).rejects.toMatchObject({ status: 429 });
    expect(generateJson).not.toHaveBeenCalled();
  });

  it("isi file tidak cocok dengan hash: ditolak SEBELUM kuota dipakai", async () => {
    const { deps, generateJson } = makeDeps({ loadFiles: vi.fn().mockResolvedValue([row(ID1, PNG, { sha256: "0".repeat(64) })]) });
    await expect(runExtraction(deps, [ID1])).rejects.toMatchObject({ status: 400, message: expect.stringContaining("tidak cocok") });
    expect(deps.reserveQuota).not.toHaveBeenCalled();
    expect(generateJson).not.toHaveBeenCalled();
  });

  it("file yang diklaim PNG tetapi isinya HTML ditolak (cek byte sebenarnya)", async () => {
    const html = new TextEncoder().encode("<html>x</html>");
    const { deps } = makeDeps({ loadFiles: vi.fn().mockResolvedValue([row(ID1, html)]), download: vi.fn().mockResolvedValue(html) });
    await expect(runExtraction(deps, [ID1])).rejects.toMatchObject({ status: 400, message: expect.stringContaining("bukan gambar") });
    expect(deps.reserveQuota).not.toHaveBeenCalled();
  });

  it("menolak PDF, jumlah file salah, dan file yang tidak ditemukan", async () => {
    await expect(runExtraction(makeDeps({ loadFiles: vi.fn().mockResolvedValue([row(ID1, PNG, { mime_type: "application/pdf" })]) }).deps, [ID1])).rejects.toMatchObject({ status: 400 });
    await expect(runExtraction(makeDeps().deps, [])).rejects.toMatchObject({ status: 400 });
    await expect(runExtraction(makeDeps().deps, Array.from({ length: 6 }, (_, i) => `${i}`))).rejects.toMatchObject({ status: 400 });
    await expect(runExtraction(makeDeps().deps, [ID1, ID2])).rejects.toMatchObject({ status: 404 }); // hanya 1 dari 2 ditemukan
  });

  it("memetakan AiError ke status HTTP dengan pesan aman", async () => {
    const { deps } = makeDeps();
    deps.provider.generateJson.mockRejectedValue(new AiError("rate_limit", "Batas tercapai"));
    await expect(runExtraction(deps, [ID1])).rejects.toMatchObject({ status: 429, message: "Batas tercapai" });
    deps.provider.generateJson.mockRejectedValue(new Error("rahasia internal"));
    const err = await runExtraction(deps, [ID1]).catch((e) => e);
    expect(err).toBeInstanceOf(ServiceError);
    expect(err.status).toBe(500);
    expect(err.message).not.toContain("rahasia");
  });

  it("jawaban yang bentuknya salah tidak disimpan ke cache", async () => {
    const { deps } = makeDeps();
    deps.provider.generateJson.mockResolvedValue({ json: { halo: "dunia" }, usage: { inputTokens: 1, outputTokens: 1 } });
    await expect(runExtraction(deps, [ID1])).rejects.toMatchObject({ status: 502 });
    expect(deps.saveResult).not.toHaveBeenCalled();
    deps.provider.generateJson.mockResolvedValue({ json: [1, 2], usage: { inputTokens: 1, outputTokens: 1 } });
    await expect(runExtraction(deps, [ID1])).rejects.toMatchObject({ status: 502 });
  });

  it("file duplikat dalam daftar dihitung sekali; peringatan duplikat diteruskan", async () => {
    const dup = [{ id: "t1", title: "TO 7", takenOn: "2026-12-01" }];
    const { deps } = makeDeps({ findDuplicates: vi.fn().mockResolvedValue(dup), findLinkedTryouts: vi.fn().mockResolvedValue(["TO 6"]) });
    const r = await runExtraction(deps, [ID1, ID1]);
    expect(deps.loadFiles).toHaveBeenCalledWith([ID1]);
    expect(r.possibleDuplicates).toEqual(dup);
    expect(r.alreadyLinkedTo).toEqual(["TO 6"]);
  });

  it("biaya null bila harga model tidak dikonfigurasi", async () => {
    const { deps } = makeDeps({ pricing: {} });
    expect((await runExtraction(deps, [ID1])).usage?.estCostUsd).toBeNull();
  });
});
