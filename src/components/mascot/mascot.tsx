"use client";
import { usePathname } from "next/navigation";
import { StellaHead } from "@/components/mascot/stella";

// Ekspresi Toshi (mode Kuliah). Stella dipakai di mode UTBK.
type Head = Parameters<typeof StellaHead>[0]["mood"];
const TOSHI: Record<string, string> = { happy: "happy", sad: "sad", excited: "excited", calm: "calm", open: "calm" };

/** True di area kuliah (/kuliah dan /elektro). */
export function useToshi() {
  const p = usePathname();
  return p.startsWith("/kuliah") || p.startsWith("/elektro");
}

export function Mascot({ mood = "calm", className }: { mood?: Head; className?: string }) {
  const toshi = useToshi();
  if (!toshi) return <StellaHead mood={mood} className={className} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/toshi/${TOSHI[mood ?? "calm"] ?? "calm"}.png`} alt="Toshi" className={`h-auto ${className ?? ""}`} />;
}
