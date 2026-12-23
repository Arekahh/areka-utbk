import { describe, expect, it } from "vitest";
import { extractionInputHash } from "./cache";
import { estimateCostUsd, parsePricing } from "./cost";
import { matchSubject, normalizeExtraction, parseDate, subjectConfidence } from "./extraction";
import { sniffImageMime } from "./image";

const SUBJECTS = [
  { id: "pu", name: "Penalaran Umum" },
  { id: "ppu", name: "Pengetahuan dan Pemahaman Umum" },
  { id: "pbm", name: "Pemahaman Bacaan dan Menulis" },
  { id: "pk", name: "Pengetahuan Kuantitatif" },
  { id: "lbi", name: "Literasi Bahasa Indonesia" },
  { id: "lbe", name: "Literasi Bahasa Inggris" },
  { id: "pm", name: "Penalaran Matematika" },
];
const TODAY = "2026-12-08";
const f = (value: unknown, confidence: unknown = 0.95) => ({ value, confidence });

describe("matchSubject", () => {
  it("cocok persis tanpa peduli huruf besar, tanda baca, dan kata 'Subtes'", () => {
    expect(matchSubject("PENALARAN  UMUM", SUBJECTS)).toEqual({ id: "pu", via: "exact" });
    expect(matchSubject("Subtes Literasi Bahasa Inggris", SUBJECTS)).toEqual({ id: "lbe", via: "exact" });
  });
  it("memahami singkatan UTBK", () => {
    expect(matchSubject("PK", SUBJECTS)).toEqual({ id: "pk", via: "abbr" });
    expect(matchSubject("LBI", SUBJECTS)).toEqual({ id: "lbi", via: "abbr" });
  });
  it("singkatan tidak dipakai bila nama tujuan tidak ada di daftar pengguna", () => {
    expect(matchSubject("PK", SUBJECTS.filter((s) => s.id !== "pk"))).toBeNull();
  });
  it("tidak menebak bila ambigu atau tidak dikenal", () => {
    expect(matchSubject("Penalaran", SUBJECTS)).toBeNull(); // cocok ke dua subtes
    expect(matchSubject("Biologi", SUBJECTS)).toBeNull();
    expect(matchSubject("", SUBJECTS)).toBeNull();
  });
});

describe("parseDate", () => {
  it("menerima ISO dan 'd Mon yyyy', menolak yang tidak pasti", () => {
    expect(parseDate("2026-11-29")).toBe("2026-11-29");
    expect(parseDate("29 Nov 2026")).toBe("2026-11-29");
    expect(parseDate("1 Agustus 2026")).toBe("2026-08-01");
    expect(parseDate("29 Nov")).toBeNull(); // tanpa tahun: tidak ditebak
    expect(parseDate("2026-02-30")).toBeNull();
    expect(parseDate("11/12/2026")).toBeNull(); // ambigu dd/mm vs mm/dd
  });
});

describe("normalizeExtraction", () => {
  const good = {
    title: f("TO 7"), source: f("Platform A"), taken_on: f("2026-12-01"), total_score: f(634),
    subjects: [{ name: "PK", score: f(640), correct: f(20), incorrect: f(8), unanswered: f(2) }],
    warnings: ["Gambar agak buram"],
  };

  it("menormalkan hasil baik dan mencocokkan subtes", () => {
    const e = normalizeExtraction(good, SUBJECTS, TODAY);
    expect(e.title).toMatchObject({ value: "TO 7", uncertain: false });
    expect(e.takenOn.value).toBe("2026-12-01");
    expect(e.subjects[0]).toMatchObject({ subjectId: "pk", matchedBy: "abbr" });
    expect(e.subjects[0].correct).toMatchObject({ value: 20, uncertain: false });
    expect(e.warnings).toEqual(["Gambar agak buram"]);
  });

  it("nilai null tetap null dan ditandai tidak pasti (tidak diisi tebakan)", () => {
    const e = normalizeExtraction({ ...good, total_score: f(null, 0.1), taken_on: f(null) }, SUBJECTS, TODAY);
    expect(e.totalScore).toMatchObject({ value: null, uncertain: true });
    expect(e.takenOn).toMatchObject({ value: null, uncertain: true });
  });

  it("keyakinan rendah atau tidak dilaporkan menandai tidak pasti, dan skala 0-100 dipahami", () => {
    const e = normalizeExtraction({ ...good, total_score: f(634, 0.5), title: f("TO 7", 90), source: "Platform A" }, SUBJECTS, TODAY);
    expect(e.totalScore.uncertain).toBe(true);
    expect(e.title).toMatchObject({ confidence: 0.9, uncertain: false });
    expect(e.source).toMatchObject({ value: "Platform A", confidence: null, uncertain: true }); // nilai polos tanpa keyakinan
  });

  it("menolak nilai tidak masuk akal alih-alih menyimpannya", () => {
    const e = normalizeExtraction(
      { ...good, total_score: f(5000), subjects: [{ name: "PK", score: f("abc"), correct: f(-3), incorrect: f(1.5), unanswered: f(9999) }] },
      SUBJECTS, TODAY,
    );
    expect(e.totalScore).toMatchObject({ value: null, uncertain: true });
    const s = e.subjects[0];
    expect([s.score.value, s.correct.value, s.incorrect.value, s.unanswered.value]).toEqual([null, null, null, null]);
    expect(s.correct.note).toBeTruthy();
  });

  it("tanggal di masa depan dipertahankan tetapi ditandai", () => {
    const e = normalizeExtraction({ ...good, taken_on: f("2027-01-05") }, SUBJECTS, TODAY);
    expect(e.takenOn).toMatchObject({ value: "2027-01-05", uncertain: true });
  });

  it("dua baris yang cocok ke subtes sama: yang kedua tidak dicocokkan", () => {
    const e = normalizeExtraction(
      { ...good, subjects: [good.subjects[0], { ...good.subjects[0], name: "Pengetahuan Kuantitatif" }] },
      SUBJECTS, TODAY,
    );
    expect(e.subjects.map((s) => s.subjectId)).toEqual(["pk", null]);
    expect(e.warnings.some((w) => w.includes("sudah terisi"))).toBe(true);
  });

  it("tahan terhadap sampah: bukan objek, subtes bukan larik, elemen aneh", () => {
    expect(normalizeExtraction("teks", SUBJECTS, TODAY).warnings[0]).toMatch(/tidak bisa dipahami/);
    expect(normalizeExtraction(null, SUBJECTS, TODAY).subjects).toEqual([]);
    const e = normalizeExtraction({ subjects: [1, null, { name: "" }, "x", { name: "PU" }] }, SUBJECTS, TODAY);
    expect(e.subjects).toHaveLength(1);
    expect(e.subjects[0].subjectId).toBe("pu");
    expect(e.subjects[0].score.value).toBeNull();
  });

  it("subjectConfidence merata-ratakan hanya nilai yang terisi", () => {
    const e = normalizeExtraction({ subjects: [{ name: "PU", score: f(600, 0.9), correct: f(10, 0.7), incorrect: f(null, 0.1), unanswered: f(null, 0.1) }] }, SUBJECTS, TODAY);
    expect(subjectConfidence(e.subjects[0])).toBe(0.8);
    expect(subjectConfidence(normalizeExtraction({ subjects: [{ name: "PU" }] }, SUBJECTS, TODAY).subjects[0])).toBeNull();
  });
});

describe("cache hash, biaya, tipe gambar", () => {
  it("hash tidak bergantung urutan file dan berubah bila versi prompt berubah", () => {
    expect(extractionInputHash(["b", "a"])).toBe(extractionInputHash(["a", "b"]));
    expect(extractionInputHash(["a"])).not.toBe(extractionInputHash(["a", "b"]));
    expect(extractionInputHash(["a"], "v1")).not.toBe(extractionInputHash(["a"], "v2"));
  });
  it("biaya hanya dihitung bila harga model dikonfigurasi", () => {
    const pricing = parsePricing('{"m":{"in":0.5,"out":2},"rusak":{"in":"x"}}');
    expect(estimateCostUsd("m", { inputTokens: 1_000_000, outputTokens: 500_000 }, pricing)).toBeCloseTo(1.5);
    expect(estimateCostUsd("lain", { inputTokens: 1, outputTokens: 1 }, pricing)).toBeNull();
    expect(estimateCostUsd("m", { inputTokens: null, outputTokens: 1 }, pricing)).toBeNull();
    expect(parsePricing("bukan json")).toEqual({});
    expect(parsePricing(undefined)).toEqual({});
  });
  it("sniffImageMime membaca byte sebenarnya", () => {
    expect(sniffImageMime(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))).toBe("image/png");
    expect(sniffImageMime(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
    expect(sniffImageMime(webp)).toBe("image/webp");
    expect(sniffImageMime(new TextEncoder().encode("<html><script>alert(1)</script>"))).toBeNull();
    expect(sniffImageMime(new Uint8Array([]))).toBeNull();
  });
});
