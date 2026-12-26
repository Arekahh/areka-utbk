import { useEffect } from "react";

// Apa yang sedang dibuka pengguna, dibaca Stella saat pesan dikirim.
let current = "";
export const getFocus = () => current;
export function useFocus(text: string) {
  useEffect(() => {
    if (!text) return;
    current = text.slice(0, 8000);
    return () => { current = ""; };
  }, [text]);
}

export type Mood = "happy" | "sad" | "excited" | "calm";
export function moodOf(text: string): Mood {
  if (/😭|sedih|maaf|capek|cape|salah|susah|huu|gagal/i.test(text)) return "sad";
  if (/!|gas|keren|mantap|hebat|naik|akwo|yeay/i.test(text)) return "excited";
  if (/yaya|hehe|halo|semangat|bagus|🙏|✌/i.test(text)) return "happy";
  return "calm";
}
