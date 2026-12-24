import { expect, it } from "vitest";
import { parseKey, sameAnswer } from "./answer-key";

it("membaca kunci dan menandai yang ragu", () => {
  const k = parseKey("Kunci:\n1 | C | yakin | Fungsi | a | b\n2. | ? | ragu\n3 | 8 | ragu");
  expect([...k.values()].map((r) => [r.number, r.unsure])).toEqual([[1, false], [2, true], [3, true]]);
  expect(k.get(1)?.note).toBe("a | b");
});
it("membandingkan jawaban", () => {
  expect(sameAnswer("bsb", "B-S-B")).toBe(true);
  expect(sameAnswer("37,5", "37.5")).toBe(true);
  expect(sameAnswer("5", "-5")).toBe(false);
});

it("membaca deretan huruf", () => {
  const rows = parseKey("CAd-E B");
  expect([...rows.keys()]).toEqual([1, 2, 3, 5, 6]);
  expect(rows.get(3)?.answer).toBe("D");
});
