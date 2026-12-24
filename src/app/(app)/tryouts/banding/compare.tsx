"use client";
import { useState } from "react";

type Result = { subject_id: string; score: number | null; correct: number | null; incorrect: number | null; unanswered: number | null };
type Tryout = { id: string; title: string; tryout_results: Result[] };

export function Compare({ tryouts, subjects }: { tryouts: Tryout[]; subjects: { id: string; name: string }[] }) {
  const [a, setA] = useState(tryouts.at(-2)?.id ?? "");
  const [b, setB] = useState(tryouts.at(-1)?.id ?? "");
  const find = (id: string, subject: string) => tryouts.find((t) => t.id === id)?.tryout_results.find((r) => r.subject_id === subject);
  const show = (r?: Result) => {
    const parts: string[] = [];
    if (r?.score != null) parts.push(`skor ${r.score}`);
    if (r?.correct != null) parts.push(`${r.correct} benar`);
    return parts.join(" · ") || "–";
  };
  // Selisih hanya dihitung bila kedua tryout punya angkanya.
  const diff = (x: number | null | undefined, y: number | null | undefined, unit: string) =>
    x == null || y == null ? null : `${y - x > 0 ? "▲ +" : y - x < 0 ? "▼ " : "= "}${Math.round((y - x) * 100) / 100} ${unit}`;

  if (tryouts.length < 2) return <p>Butuh minimal dua tryout untuk dibandingkan.</p>;
  const pick = (value: string, set: (v: string) => void, label: string) => (
    <label className="block">{label}{" "}
      <select className="bg-card px-3 py-2" value={value} onChange={(e) => set(e.target.value)}>
        {tryouts.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
      </select>
    </label>
  );
  return (
    <div className="space-y-4">
      <h1 className="font-display text-3xl font-bold text-ink">Bandingkan tryout</h1>
      <div className="flex flex-wrap gap-4">{pick(a, setA, "Sebelum")}{pick(b, setB, "Sesudah")}</div>
      <div className="overflow-x-auto">
        <table className="w-full border-2 border-ink bg-card text-left">
          <thead><tr>{["Subtes", "Sebelum", "Sesudah", "Selisih"].map((h) => <th key={h} className="border-b-2 border-ink p-2">{h}</th>)}</tr></thead>
          <tbody>
            {subjects.map((s) => {
              const x = find(a, s.id);
              const y = find(b, s.id);
              return (
                <tr key={s.id}>
                  <td className="p-2">{s.name}</td><td className="p-2">{show(x)}</td><td className="p-2">{show(y)}</td>
                  <td className="p-2">{diff(x?.score, y?.score, "skor") ?? diff(x?.correct, y?.correct, "benar") ?? "–"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
