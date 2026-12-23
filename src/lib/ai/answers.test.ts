import { describe, expect, it } from "vitest";
import { normalizeAnswers } from "./answers";

const a = (number: unknown, status: string, chosen_label: string | null = "A", confidence = 0.95) =>
  ({ number, status, chosen_label, confidence });

describe("normalizeAnswers", () => {
  it("menerima baris yang jelas", () => {
    expect(normalizeAnswers({ answers: [a(1, "correct", " b ")] }).rows[0])
      .toMatchObject({ status: "correct", chosenLabel: "B", needsReview: false });
  });
  it("menandai yang ragu, bukan menebak", () => {
    const { rows } = normalizeAnswers({ answers: [a(1, "benar?"), a(2, "incorrect", "A", 0.4)] });
    expect(rows.map((r) => [r.status, r.needsReview])).toEqual([["unknown", true], ["incorrect", true]]);
  });
  it("bacaan bertentangan menjadi unknown", () => {
    const { rows } = normalizeAnswers({ answers: [a(3, "correct"), a(3, "incorrect"), a(3, "correct")] });
    expect(rows).toHaveLength(1);
    expect(rows[0].status).toBe("unknown");
  });
  it("melaporkan nomor hilang dan baris tidak sah", () => {
    const out = normalizeAnswers({ answers: [a(4, "correct"), a(1, "correct"), a("2", "correct")] });
    expect(out.missing).toEqual([2, 3]);
    expect(out.rejected).toBe(1);
  });
  it("aman untuk keluaran rusak", () => {
    expect(normalizeAnswers(null).rows).toEqual([]);
  });
});
