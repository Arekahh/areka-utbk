import { describe, expect, it } from "vitest";
import { recommend } from "./recommend";
import { cleanTopic } from "./topic-name";

const t = (topic: string, accuracy: number, questions: number) => ({ topic, subject: "PU", accuracy, questions });

describe("recommend", () => {
  it("memisahkan materi yang soalnya masih sedikit", () => {
    const r = recommend([t("Semantik", 0.6, 10), t("Kata", 0.5, 2), t("Frasa", 0.25, 4), t("Kalimat", 0.9, 10)]);
    expect(r.recommendations.map((x) => x.topic)).toEqual(["Semantik"]);
    expect(r.insufficient.map((x) => x.topic)).toEqual(["Frasa", "Kata"]);
  });
});

describe("cleanTopic", () => {
  it("meringkas label yang berulang", () => {
    expect(cleanTopic("Semantik Semantik Semantik")).toBe("Semantik");
    expect(cleanTopic("Ide Pokok Ide Pokok")).toBe("Ide Pokok");
    expect(cleanTopic("  Kalimat\nKalimat ")).toBe("Kalimat");
  });
  it("tidak mengubah nama biasa", () => {
    expect(cleanTopic("Sikap & Tujuan Penulis")).toBe("Sikap & Tujuan Penulis");
    expect(cleanTopic("")).toBe("");
  });
});
