import { describe, expect, it } from "vitest";
import { parseTryoutInput } from "./tryout-input";

const S1 = "s1";
const S2 = "s2";
const base = { title: "TO 7", taken_on: "2026-12-05" };
const parse = (raw: Record<string, string>) => parseTryoutInput({ ...base, ...raw }, [S1, S2], "2026-12-06");

describe("parseTryoutInput", () => {
  it("menerima tryout minimal tanpa skor", () => {
    const r = parse({});
    expect(r).toMatchObject({ ok: true, data: { title: "TO 7", totalScore: null, source: null, results: [] } });
  });
  it("menolak judul kosong dan tanggal tidak valid", () => {
    const r = parseTryoutInput({ title: "  ", taken_on: "2026-02-30" }, [], "2026-12-06");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["taken_on", "title"]);
  });
  it("menolak tanggal di masa depan, menerima hari ini", () => {
    expect(parse({ taken_on: "2026-12-07" }).ok).toBe(false);
    expect(parse({ taken_on: "2026-12-06" }).ok).toBe(true);
  });
  it("menerima koma desimal pada skor", () => {
    const r = parse({ total_score: "634,5" });
    expect(r.ok && r.data.totalScore).toBe(634.5);
  });
  it("menolak skor di luar 0-1000 dan bukan angka", () => {
    expect(parse({ total_score: "1001" }).ok).toBe(false);
    expect(parse({ total_score: "abc" }).ok).toBe(false);
    expect(parse({ total_score: "-1" }).ok).toBe(false);
  });
  it("subtes kosong dilewati, subtes terisi lengkap diterima", () => {
    const r = parse({ [`score_${S1}`]: "640", [`correct_${S1}`]: "20", [`incorrect_${S1}`]: "8", [`unanswered_${S1}`]: "0" });
    expect(r.ok && r.data.results).toEqual([{ subject_id: S1, score: 640, correct: 20, incorrect: 8, unanswered: 0, extraction_confidence: null }]);
  });
  it("hanya skor subtes tanpa jumlah soal diterima, jumlah disimpan null (bukan nol)", () => {
    const r = parse({ [`score_${S2}`]: "600" });
    expect(r.ok && r.data.results[0]).toEqual({ subject_id: S2, score: 600, correct: null, incorrect: null, unanswered: null, extraction_confidence: null });
  });
  it("jumlah soal harus lengkap bertiga", () => {
    const r = parse({ [`correct_${S1}`]: "20", [`incorrect_${S1}`]: "8" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[`subject_${S1}`]).toMatch(/ketiga/);
  });
  it("menolak jumlah soal desimal atau negatif", () => {
    expect(parse({ [`correct_${S1}`]: "1.5", [`incorrect_${S1}`]: "0", [`unanswered_${S1}`]: "0" }).ok).toBe(false);
    expect(parse({ [`correct_${S1}`]: "-1", [`incorrect_${S1}`]: "0", [`unanswered_${S1}`]: "0" }).ok).toBe(false);
  });
  it("membawa keyakinan ekstraksi 0..1 dan mengabaikan nilai di luar rentang", () => {
    const ok = parse({ [`score_${S1}`]: "640", [`conf_${S1}`]: "0.82" });
    expect(ok.ok && ok.data.results[0].extraction_confidence).toBe(0.82);
    const bad = parse({ [`score_${S1}`]: "640", [`conf_${S1}`]: "7" });
    expect(bad.ok && bad.data.results[0].extraction_confidence).toBeNull();
  });
  it("mengabaikan id subtes yang bukan milik pengguna", () => {
    const r = parse({ "score_orang-lain": "999" });
    expect(r.ok && r.data.results).toEqual([]);
  });
});
