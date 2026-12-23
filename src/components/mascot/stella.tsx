/* eslint-disable @next/next/no-img-element */
/** Stella: ilustrasi milik pemilik proyek, di public/mascot. */
export function Stella({ className }: { className?: string }) {
  return <img src="/mascot/full.png" alt="Stella menyapa" className={`object-contain ${className ?? ""}`} />;
}

export type Mood = "happy" | "sad" | "excited" | "calm" | "open";
const alt = { happy: "Stella senang", sad: "Stella sedih", excited: "Stella antusias", calm: "Stella tersenyum" };

export function StellaHead({ mood = "calm", className }: { mood?: Mood; className?: string }) {
  const m = mood === "open" ? "calm" : mood;
  return <img src={`/mascot/${m}.png`} alt={alt[m]} className={`h-auto ${className ?? ""}`} />;
}
