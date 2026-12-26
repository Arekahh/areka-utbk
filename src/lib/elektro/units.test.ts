import { expect, it } from "vitest";
import { format, parseValue } from "./units";

it("membaca dan menulis awalan", () => {
  expect(parseValue("4.7k")).toBeCloseTo(4700);
  expect(parseValue("10m")).toBeCloseTo(0.01);
  expect(parseValue("2,2")).toBeCloseTo(2.2);
  expect(parseValue("abc")).toBeNull();
  expect(format(4700, "Ω")).toBe("4.7 kΩ");
  expect(format(0.0047, "A")).toBe("4.7 mA");
});
