import { expect, it } from "vitest";
import { exportTryout } from "./notion";

const data = { title: "TO 1", platform: "pahamify", date: "2026-12-24", total: 600, pageId: null as string | null, rows: [{ subject: "Kemampuan Penalaran Umum", score: 527, correct: 19, incorrect: 11, unanswered: 0 }] };
function fake(log: string[]) {
  return (async (url: string, init: RequestInit) => {
    const path = String(url).split("/v1/")[1];
    log.push(`${init.method} ${path} ${init.body ?? ""}`);
    const json =
      path === "search" ? { results: [{ object: "data_source", id: "ds", title: [{ plain_text: "Catatan TO UTBK" }] }] }
      : path === "data_sources/ds" ? { properties: { Nama: { type: "title" }, Tanggal: { type: "date" }, Skor: { type: "number" }, PU: { type: "number" }, PPU: { type: "number" }, Platform: { type: "select", select: { options: [{ name: "Pahamify" }] } }, "Target skor": { type: "number" } } }
      : path === "data_sources/ds/query" ? { results: [{ id: "r32", properties: { Nama: { title: [{ plain_text: "32" }] } } }], has_more: false }
      : path.endsWith("page_size=100") ? { results: [{ id: "lama", type: "toggle", toggle: { rich_text: [{ plain_text: "Hasil dari Areka" }] } }, { id: "catatan", type: "paragraph" }] }
      : { id: "p1" };
    return { ok: true, json: async () => json };
  }) as unknown as typeof fetch;
}

it("membuat baris baru dan hanya mengisi kolom yang cocok", async () => {
  const log: string[] = [];
  expect(await exportTryout("t", "catatan TO UTBK", data, fake(log))).toEqual({ id: "p1", filled: ["PU"] });
  expect(log.find((l) => l.startsWith("POST pages "))).toContain('"content":"33"');
  expect(log.find((l) => l.startsWith("POST pages "))).toContain('"name":"Pahamify"');
  const create = log.find((l) => l.startsWith("POST pages "))!;
  expect(create).toContain("Skor");
  expect(create).not.toContain("Target skor");
});

it("memperbarui tanpa menghapus catatan pengguna", async () => {
  const log: string[] = [];
  await exportTryout("t", "catatan TO UTBK", { ...data, pageId: "p1" }, fake(log));
  expect(log.filter((l) => l.startsWith("DELETE"))).toEqual(["DELETE blocks/lama "]);
  expect(log.some((l) => l.startsWith("POST pages "))).toBe(false);
});
