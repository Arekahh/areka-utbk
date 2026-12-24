import { describe, expect, it } from "vitest";
import { moduleStatus, tryoutStatus } from "./progress";

const empty = { score: null, correct: null, incorrect: null, unanswered: null };

describe("moduleStatus", () => {
  it("belum disentuh", () => {
    expect(moduleStatus(undefined, false)).toBe("belum");
    expect(moduleStatus({ answers: "  \n", done: false }, false)).toBe("belum");
  });
  it("sedang dikerjakan", () => {
    expect(moduleStatus({ answers: "CAB" }, false)).toBe("proses");
    expect(moduleStatus(undefined, true)).toBe("proses");
  });
  it("tamat", () => {
    expect(moduleStatus({ done: true }, false)).toBe("tamat");
    expect(moduleStatus({ tamat: true }, true)).toBe("tamat");
  });
});

describe("tryoutStatus", () => {
  const done = (...args: Parameters<typeof tryoutStatus>) => tryoutStatus(...args).map((p) => p.done);
  it("skor saja tidak membuat PDF dan jawaban dianggap ada", () => {
    expect(done("t", [], 620, 7, false, [])).toEqual([true, false, false]);
    expect(done("t", [empty], null, 7, false, [])).toEqual([false, false, false]);
  });
  it("jawaban tanpa kunci belum dihitung", () => {
    const path = "u/to/t/soal.pdf";
    expect(done("t", [], null, 7, true, [{ path, data: { answers: "CAB", key: "" } }])).toEqual([false, true, false]);
    expect(done("t", [], null, 7, true, [{ path, data: { answers: "CAB", key: "CAB" } }])).toEqual([false, true, true]);
  });
  it("isi cepat dihitung, hanya untuk tryout yang sama", () => {
    const answers = [{ path: "u/grid/t/s", data: { marks: ["B"] } }];
    expect(done("t", [], null, 7, false, answers)[2]).toBe(true);
    expect(done("x", [], null, 7, false, answers)[2]).toBe(false);
  });
});
