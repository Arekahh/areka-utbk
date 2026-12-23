import { describe, expect, it } from "vitest";
import { accuracy, aggregateSubjects, overallAccuracy, statusFor, summarizeScores } from "./accuracy";

describe("accuracy", () => {
  it("menghitung benar / semua soal, kosong dianggap tidak benar", () => {
    expect(accuracy(15, 10, 5)).toBeCloseTo(0.5);
  });
  it("mengembalikan null bila belum ada soal", () => {
    expect(accuracy(0, 0, 0)).toBeNull();
  });
});

describe("statusFor", () => {
  it("tidak menetapkan status bila soal kurang dari 20", () => {
    expect(statusFor(0.1, 19)).toBe("belum-cukup");
    expect(statusFor(1, 19)).toBe("belum-cukup");
  });
  it("memakai ambang 60% dan 75%", () => {
    expect(statusFor(0.59, 20)).toBe("lemah");
    expect(statusFor(0.6, 20)).toBe("berkembang");
    expect(statusFor(0.749, 20)).toBe("berkembang");
    expect(statusFor(0.75, 20)).toBe("kuat");
  });
});

describe("aggregateSubjects", () => {
  it("menjumlahkan lintas tryout dan mengurutkan dari lemah ke kuat", () => {
    const out = aggregateSubjects([
      { subject: "PU", correct: 10, incorrect: 5, unanswered: 0 },
      { subject: "PU", correct: 10, incorrect: 5, unanswered: 0 },
      { subject: "PM", correct: 6, incorrect: 12, unanswered: 2 },
    ]);
    expect(out.map((s) => s.subject)).toEqual(["PM", "PU"]);
    expect(out[0]).toMatchObject({ total: 20, accuracy: 0.3, status: "lemah" });
    expect(out[1]).toMatchObject({ total: 30, status: "berkembang" });
  });
  it("melewati baris yang hitungannya tidak lengkap, bukan menganggapnya nol", () => {
    const out = aggregateSubjects([
      { subject: "PU", correct: 20, incorrect: null, unanswered: null },
      { subject: "PU", correct: 5, incorrect: 5, unanswered: 10 },
    ]);
    expect(out[0].total).toBe(20);
    expect(out[0].correct).toBe(5);
  });
  it("menaruh subtes yang datanya belum cukup di akhir", () => {
    const out = aggregateSubjects([
      { subject: "kecil", correct: 0, incorrect: 5, unanswered: 0 },
      { subject: "besar", correct: 20, incorrect: 10, unanswered: 0 },
    ]);
    expect(out.map((s) => s.subject)).toEqual(["besar", "kecil"]);
    expect(out[1].status).toBe("belum-cukup");
  });
  it("kosong bila tidak ada data", () => {
    expect(aggregateSubjects([])).toEqual([]);
    expect(overallAccuracy([])).toBeNull();
  });
});

describe("summarizeScores", () => {
  it("null bila belum ada skor", () => {
    expect(summarizeScores([])).toBeNull();
    expect(summarizeScores([{ takenOn: "2026-01-01", title: "a", score: null }])).toBeNull();
  });
  it("menghitung terakhir, sebelumnya, selisih, rata-rata, tertinggi, terendah", () => {
    const s = summarizeScores([
      { takenOn: "2026-11-29", title: "TO 6", score: 634 },
      { takenOn: "2026-11-15", title: "TO 5", score: 618 },
      { takenOn: "2026-10-18", title: "TO 4", score: 602 },
      { takenOn: "2026-10-01", title: "tanpa skor", score: null },
    ])!;
    expect(s.count).toBe(3);
    expect(s.latest.score).toBe(634);
    expect(s.previous?.score).toBe(618);
    expect(s.delta).toBe(16);
    expect(s.average).toBeCloseTo(618);
    expect(s.highest).toBe(634);
    expect(s.lowest).toBe(602);
    expect(s.series.map((x) => x.title)).toEqual(["TO 4", "TO 5", "TO 6"]);
  });
  it("satu tryout: tanpa pembanding", () => {
    const s = summarizeScores([{ takenOn: "2026-11-29", title: "TO 1", score: 500 }])!;
    expect(s.previous).toBeNull();
    expect(s.delta).toBeNull();
  });
});
