import { expect, it } from "vitest";
import { linfit, sem, stdev } from "./stats";

it("regresi dan statistik dasar", () => {
  const f = linfit([1, 2, 3], [2, 4, 6]);
  expect(f.slope).toBeCloseTo(2);
  expect(f.intercept).toBeCloseTo(0);
  expect(f.r2).toBeCloseTo(1);
  expect(stdev([2, 4, 6])).toBeCloseTo(2);
  expect(sem([2, 4, 6])).toBeCloseTo(2 / Math.sqrt(3));
});
