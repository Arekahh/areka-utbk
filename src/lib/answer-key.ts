export type KeyRow = { number: number; answer: string; unsure: boolean; topic: string; note: string };

// Format per baris: nomor | jawaban | yakin atau ragu | topik | pembahasan
export function parseKey(text: string) {
  const rows = new Map<number, KeyRow>();
  // Cara cepat: deretan huruf "CADBE-A" = nomor 1 dst, "-" = kosong.
  const compact = text.replace(/\s/g, "").toUpperCase();
  if (/^[A-E-]{5,}$/.test(compact)) {
    [...compact].forEach((answer, i) => {
      if (answer !== "-") rows.set(i + 1, { number: i + 1, answer, unsure: false, topic: "", note: "" });
    });
    return rows;
  }
  for (const line of text.split("\n")) {
    const [no, answer = "", sure = "", topic = "", ...note] = line.split("|").map((s) => s.trim());
    const number = Number(no.replace(/\.$/, ""));
    if (!Number.isInteger(number) || number < 1 || !answer) continue;
    rows.set(number, { number, answer, unsure: answer === "?" || /ragu/i.test(sure), topic, note: note.join(" | ") });
  }
  return rows;
}

export function sameAnswer(given: string, key: string) {
  const norm = (s: string) => {
    const t = s.toLowerCase().replace(/\s/g, "").replace(/,/g, ".");
    return /^[bsyt](-?[bsyt])+$/.test(t) ? t.replace(/-/g, "") : t;
  };
  return norm(given) === norm(key);
}
