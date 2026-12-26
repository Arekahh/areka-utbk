import { describe, expect, it } from "vitest";
import { normalizeExtraction } from "@/lib/ai/extraction";
import { toFormInitial } from "./extraction-form";

const SUBJ = [{ id: "pk", name: "Pengetahuan Kuantitatif" }];
const f = (value: unknown, confidence: unknown = 0.95) => ({ value, confidence });

describe("toFormInitial", () => {
  it("mengisi hanya yang terbaca, mengosongkan yang tidak (tanggal tidak jatuh ke hari ini)", () => {
    const e = normalizeExtraction({ title: f("TO 7"), taken_on: f(null, 0.2), total_score: f(634, 0.5), subjects: [] }, SUBJ, "2026-12-08");
    const i = toFormInitial(e, ["f1"]);
    expect(i.values.title).toBe("TO 7");
    expect(i.values.taken_on).toBe(""); // "" bukan undefined
    expect(i.values.total_score).toBe("634");
    expect(i.flags.taken_on).toMatch(/Tidak terbaca/);
    expect(i.flags.total_score).toMatch(/50%/);
    expect(i.flags.title).toBeUndefined();
    expect(i.fileIds).toEqual(["f1"]);
  });

  it("subtes cocok diisikan dengan keyakinan; yang tidak cocok hanya ditampilkan", () => {
    const e = normalizeExtraction(
      { subjects: [
        { name: "PK", score: f(640), correct: f(20), incorrect: f(8), unanswered: f(2, 0.5) },
        { name: "Fisika", score: f(500), correct: f(null, 0.1), incorrect: f(3), unanswered: f(1) },
      ] },
      SUBJ, "2026-12-08",
    );
    const i = toFormInitial(e, []);
    expect(i.values.correct_pk).toBe("20");
    expect(i.flags.unanswered_pk).toMatch(/50%/);
    expect(i.confidence.pk).toBeCloseTo(0.84);
    expect(i.unmatched).toEqual([{ rawName: "Fisika", summary: "skor 500, benar –, salah 3, kosong 1" }]);
    expect(Object.keys(i.values).some((k) => k.includes("Fisika"))).toBe(false);
  });
});
