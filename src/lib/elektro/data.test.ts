import { expect, it } from "vitest";
import { analyze } from "./data";

it("menghitung statistik dan regresi dari tabel praktikum", () => {
  const r = analyze({ cols: ["V", "I"], rows: [["1", "0,002"], ["2", "0,004"], ["3", "0,006"], ["", ""]] });
  expect(r.cols[0].n).toBe(3);
  expect(r.fits[0].slope).toBeCloseTo(0.002);
  expect(r.fits[0].r2).toBeCloseTo(1);
});
