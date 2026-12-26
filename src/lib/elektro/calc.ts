export const series = (rs: number[]) => rs.reduce((a, b) => a + b, 0);
export const parallel = (rs: number[]) => 1 / rs.reduce((a, r) => a + 1 / r, 0);
/** Tegangan di R2 pada pembagi tegangan. */
export const divider = (vin: number, r1: number, r2: number) => (vin * r2) / (r1 + r2);
/** Arus yang lewat R1 pada pembagi arus paralel. */
export const currentSplit = (itot: number, r1: number, r2: number) => (itot * r2) / (r1 + r2);
export const tauRC = (r: number, c: number) => r * c;
export const tauRL = (l: number, r: number) => l / r;
export const resonance = (l: number, c: number) => 1 / (2 * Math.PI * Math.sqrt(l * c));

export function impedance(kind: "R" | "L" | "C", value: number, f: number) {
  const w = 2 * Math.PI * f;
  const re = kind === "R" ? value : 0;
  const im = kind === "L" ? w * value : kind === "C" ? -1 / (w * value) : 0;
  return { re, im, mag: Math.hypot(re, im), phase: (Math.atan2(im, re) * 180) / Math.PI };
}

/** Daya AC: S semu, P aktif, Q reaktif. `deg` = sudut fase tegangan terhadap arus. */
export function acPower(v: number, i: number, deg: number) {
  const phi = (deg * Math.PI) / 180;
  return { S: v * i, P: v * i * Math.cos(phi), Q: v * i * Math.sin(phi), pf: Math.cos(phi) };
}

export const dbPower = (ratio: number) => 10 * Math.log10(ratio);
export const dbVoltage = (ratio: number) => 20 * Math.log10(ratio);

export const COLORS = ["hitam", "coklat", "merah", "oranye", "kuning", "hijau", "biru", "ungu", "abu-abu", "putih"];
/** Gelang angka lalu pengali, tanpa gelang toleransi. 3 gelang: angka, angka, pengali. 4 gelang: angka x3, pengali. */
export function resistorOhm(bands: string[]) {
  if (bands.length !== 3 && bands.length !== 4) throw new Error("Pilih 3 atau 4 gelang");
  const idx = bands.map((b) => {
    const i = COLORS.indexOf(b);
    if (i < 0) throw new Error(`Warna ${b} tidak dikenal`);
    return i;
  });
  return Number(idx.slice(0, -1).join("")) * 10 ** idx[idx.length - 1];
}
