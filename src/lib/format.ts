const TZ = "Asia/Jakarta";

/** "2026-11-29" -> "29 Nov 2026" tanpa pergeseran zona waktu. */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** "2026-11-29" -> "29 Nov" */
export function formatDateShort(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("id-ID", { day: "numeric", month: "short", timeZone: "UTC" });
}

export function greeting(now = new Date()): string {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: TZ }).format(now));
  if (hour < 4) return "Selamat malam";
  if (hour < 11) return "Selamat pagi";
  if (hour < 15) return "Selamat siang";
  if (hour < 18) return "Selamat sore";
  return "Selamat malam";
}

/** Selisih hari kalender (zona Jakarta) dari hari ini ke tanggal target. Null bila tanggal tidak valid. */
export function daysUntil(targetIso: string | undefined, now = new Date()): number | null {
  if (!targetIso || !/^\d{4}-\d{2}-\d{2}$/.test(targetIso)) return null;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(now); // YYYY-MM-DD
  const toUtc = (s: string) => {
    const [y, m, d] = s.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((toUtc(targetIso) - toUtc(today)) / 86_400_000);
}

export const pct = (n: number) => `${Math.round(n * 100)}%`;
export const num = (n: number) => Math.round(n).toLocaleString("id-ID");
