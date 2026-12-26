export const PREFIX: Record<string, number> = { p: 1e-12, n: 1e-9, µ: 1e-6, m: 1e-3, "": 1, k: 1e3, M: 1e6, G: 1e9 };
export const UNITS = ["V", "A", "Ω", "F", "H", "Hz", "W", "VA"];
const STEPS: [string, number][] = [["G", 1e9], ["M", 1e6], ["k", 1e3], ["", 1], ["m", 1e-3], ["µ", 1e-6], ["n", 1e-9], ["p", 1e-12]];

/** "4.7k" -> 4700, "10m" -> 0.01, "220" -> 220. Satuan di belakang angka boleh ditulis, diabaikan. */
export function parseValue(s: string): number | null {
  const m = s.trim().match(/^(\d*[.,]?\d+(?:[eE][-+]?\d+)?)\s*([pnµmkMG]?)\s*(?:Ω|ohm|V|A|F|H|Hz|W|VA)?$/);
  if (!m) return null;
  return Number(m[1].replace(",", ".")) * PREFIX[m[2]];
}

/** Notasi teknik: 4700 Ω -> "4.7 kΩ". */
export function format(v: number, unit = "") {
  if (!Number.isFinite(v)) return "–";
  if (v === 0) return `0 ${unit}`;
  const a = Math.abs(v);
  const [p, f] = STEPS.find(([, f]) => a >= f) ?? STEPS[STEPS.length - 1];
  return `${Number((v / f).toPrecision(4))} ${p}${unit}`;
}
