import { linfit, mean, sem, stdev } from "./stats";

export type Table = { cols: string[]; rows: string[][] };
export type Report = { id: string; title: string; course: string; date: string; due: string; tools: string; table: Table; conclusion: string; done: boolean };
export type Formula = { id: string; course: string; name: string; expr: string };
export type Part = { id: string; name: string; value: string; count: number };
export type ElektroData = { reports: Report[]; formulas: Formula[]; parts: Part[] };
export const emptyElektro: ElektroData = { reports: [], formulas: [], parts: [] };

export const parseNum = (s: string) => {
  const t = s.trim().replace(",", ".");
  const v = Number(t);
  return t !== "" && Number.isFinite(v) ? v : null;
};

/** Statistik per kolom dan regresi tiap kolom terhadap kolom pertama (sebagai x). */
export function analyze(t: Table) {
  const col = (c: number) => t.rows.map((r) => parseNum(r[c] ?? "")).filter((v): v is number => v !== null);
  const cols = t.cols.map((name, c) => {
    const xs = col(c);
    return {
      name,
      n: xs.length,
      mean: xs.length ? mean(xs) : NaN,
      sd: xs.length > 1 ? stdev(xs) : NaN,
      sem: xs.length > 1 ? sem(xs) : NaN,
    };
  });
  const fits = t.cols.slice(1).map((name, i) => {
    const pts = t.rows
      .map((r) => [parseNum(r[0] ?? ""), parseNum(r[i + 1] ?? "")])
      .filter((p): p is [number, number] => p[0] !== null && p[1] !== null);
    return { name, pts, ...linfit(pts.map((p) => p[0]), pts.map((p) => p[1])) };
  });
  return { cols, fits };
}
