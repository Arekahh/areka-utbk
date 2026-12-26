import { expect, it } from "vitest";
import { acPower, currentSplit, divider, impedance, parallel, resistorOhm, resonance, series, tauRC } from "./calc";

it("seri, paralel, dan pembagi", () => {
  expect(series([10, 20])).toBe(30);
  expect(parallel([10, 10])).toBe(5);
  expect(divider(12, 1000, 2000)).toBeCloseTo(8);
  expect(currentSplit(3, 1000, 2000)).toBeCloseTo(2);
});

it("rangkaian RC, LC, dan impedansi", () => {
  expect(tauRC(1000, 1e-6)).toBeCloseTo(1e-3);
  expect(resonance(1e-3, 1e-6)).toBeCloseTo(5032.9, 0);
  expect(impedance("C", 1e-6, 50).im).toBeLessThan(0);
});

it("daya AC dan kode warna resistor", () => {
  const p = acPower(100, 2, 60);
  expect(p.S).toBe(200);
  expect(p.P).toBeCloseTo(100);
  expect(resistorOhm(["kuning", "ungu", "merah"])).toBe(4700);
  expect(resistorOhm(["merah", "merah", "merah", "merah"])).toBe(22200);
  expect(() => resistorOhm(["emas", "merah", "merah"])).toThrow();
});
