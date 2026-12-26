export const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
export const stdev = (xs: number[]) => {
  const m = mean(xs);
  return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1));
};
/** Galat standar rata-rata: s / sqrt(n). */
export const sem = (xs: number[]) => stdev(xs) / Math.sqrt(xs.length);

/** Regresi linear least-squares y = a x + b dan R². NaN bila data tidak cukup. */
export function linfit(x: number[], y: number[]) {
  const n = x.length;
  if (n < 2) return { slope: NaN, intercept: NaN, r2: NaN };
  const mx = mean(x), my = mean(y);
  const sxy = x.reduce((a, xi, i) => a + (xi - mx) * (y[i] - my), 0);
  const sxx = x.reduce((a, xi) => a + (xi - mx) ** 2, 0);
  const syy = y.reduce((a, yi) => a + (yi - my) ** 2, 0);
  if (sxx === 0) return { slope: NaN, intercept: NaN, r2: NaN };
  return { slope: sxy / sxx, intercept: my - (sxy / sxx) * mx, r2: syy === 0 ? 1 : (sxy * sxy) / (sxx * syy) };
}
