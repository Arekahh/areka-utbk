"use client";
import { useState } from "react";
import { type ElektroData, type Report, type Table, analyze } from "@/lib/elektro/data";
import { newId } from "@/lib/kuliah";
import { useFocus } from "@/lib/focus";

const box = "space-y-3 border-2 border-ink bg-card p-4 shadow-card";
const input = "bg-card px-2 py-1";
const today = () => new Date().toLocaleDateString("sv-SE");
const fmt = (v: number) => (Number.isFinite(v) ? String(Number(v.toPrecision(4))) : "–");

export function ReportPanel({ data, save }: { data: ElektroData; save: (n: ElektroData) => Promise<boolean> }) {
  const [sel, setSel] = useState<string | null>(null);
  const [draft, setDraft] = useState({ title: "", course: "", due: "" });
  const report = data.reports.find((r) => r.id === sel) ?? null;
  const sorted = [...data.reports].sort((a, b) => Number(a.done) - Number(b.done) || a.due.localeCompare(b.due));

  async function add() {
    const r: Report = { id: newId(), title: draft.title.trim(), course: draft.course.trim(), date: today(), due: draft.due, tools: "",
      table: { cols: ["x", "y"], rows: [["", ""]] }, conclusion: "", done: false };
    if (await save({ ...data, reports: [...data.reports, r] })) {
      setSel(r.id);
      setDraft({ title: "", course: "", due: "" });
    }
  }

  return (
    <div className="space-y-4">
      <section className={box}>
        <h2 className="font-display text-xl">Laporan praktikum baru</h2>
        <div className="flex flex-wrap gap-2">
          <input aria-label="Judul praktikum" placeholder="Judul, misal Hukum Ohm" className={`${input} py-2`} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
          <input aria-label="Matkul" placeholder="Matkul" className={`${input} py-2`} value={draft.course} onChange={(e) => setDraft({ ...draft, course: e.target.value })} />
          <input aria-label="Tenggat laporan" type="date" className={`${input} py-2`} value={draft.due} onChange={(e) => setDraft({ ...draft, due: e.target.value })} />
          <button className="bg-soft px-4 py-2 font-bold" disabled={!draft.title.trim()} onClick={add}>Buat</button>
        </div>
      </section>

      {sorted.length === 0 && <p className="text-muted">Belum ada laporan. Buat yang pertama di atas.</p>}
      <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
        {sorted.map((r) => (
          <li key={r.id}>
            <button onClick={() => setSel(r.id)} aria-pressed={sel === r.id}
              className={`border-2 border-ink px-3 py-2 text-left ${sel === r.id ? "bg-primary text-white" : "bg-card text-ink"} ${r.done ? "opacity-60" : ""}`}>
              <span className="block font-bold">{r.title}</span>
              <span className="block text-sm">{r.course || "Tanpa matkul"}{r.due && ` · tenggat ${r.due}`}{r.done && " · selesai"}</span>
            </button>
          </li>
        ))}
      </ul>

      {report && <ReportEditor key={report.id} report={report} onSave={(r) => save({ ...data, reports: data.reports.map((x) => (x.id === r.id ? r : x)) })}
        onDelete={async () => { if (confirm("Hapus laporan ini?") && (await save({ ...data, reports: data.reports.filter((x) => x.id !== report.id) }))) setSel(null); }} />}
    </div>
  );
}

function ReportEditor({ report, onSave, onDelete }: { report: Report; onSave: (r: Report) => Promise<boolean>; onDelete: () => void }) {
  const [d, setD] = useState<Report>(report);
  const [copied, setCopied] = useState(false);
  const dirty = JSON.stringify(d) !== JSON.stringify(report);
  const stats = analyze(d.table);
  const tsv = [d.table.cols, ...d.table.rows].map((r) => r.join("\t")).join("\n");

  useFocus(`Laporan praktikum "${d.title}" (${d.course}). Tabel data:\n${tsv}\nRegresi: ${stats.fits
    .map((f) => `${f.name} = ${fmt(f.slope)}·x + ${fmt(f.intercept)}, R² ${fmt(f.r2)}`).join("; ")}. Kesimpulan saat ini: ${d.conclusion || "belum ditulis"}`);

  const setTable = (t: Table) => setD({ ...d, table: t });
  const setCell = (r: number, c: number, v: string) =>
    setTable({ ...d.table, rows: d.table.rows.map((row, i) => (i === r ? row.map((x, j) => (j === c ? v : x)) : row)) });
  const setCol = (c: number, v: string) => setTable({ ...d.table, cols: d.table.cols.map((x, j) => (j === c ? v : x)) });
  const addRow = () => setTable({ ...d.table, rows: [...d.table.rows, d.table.cols.map(() => "")] });
  const delRow = (r: number) => setTable({ ...d.table, rows: d.table.rows.filter((_, i) => i !== r) });
  const addCol = () => setTable({ cols: [...d.table.cols, `k${d.table.cols.length + 1}`], rows: d.table.rows.map((row) => [...row, ""]) });
  const delCol = (c: number) => d.table.cols.length > 2 && setTable({ cols: d.table.cols.filter((_, j) => j !== c), rows: d.table.rows.map((row) => row.filter((_, j) => j !== c)) });

  return (
    <article className={box}>
      <div className="flex flex-wrap gap-2">
        <input aria-label="Judul" className={`${input} flex-1 py-2 font-bold`} value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} />
        <input aria-label="Matkul" className={`${input} py-2`} value={d.course} onChange={(e) => setD({ ...d, course: e.target.value })} />
        <input aria-label="Tenggat" type="date" className={`${input} py-2`} value={d.due} onChange={(e) => setD({ ...d, due: e.target.value })} />
      </div>
      <label className="block text-sm">Alat dan komponen<textarea className="mt-1 block h-16 w-full bg-card px-3 py-2" value={d.tools} onChange={(e) => setD({ ...d, tools: e.target.value })} /></label>

      <div>
        <h3 className="font-display text-base font-bold">Tabel data</h3>
        <div className="overflow-x-auto">
          <table className="border-2 border-ink text-sm">
            <thead>
              <tr>
                {d.table.cols.map((c, j) => (
                  <th key={j} className="border border-ink p-1">
                    <input aria-label={`Nama kolom ${j + 1}`} className="w-24 bg-card px-1" value={c} onChange={(e) => setCol(j, e.target.value)} />
                    <button className="ml-1 text-xs underline" aria-label={`Hapus kolom ${j + 1}`} onClick={() => delCol(j)}>×</button>
                  </th>
                ))}
                <th className="p-1"><button className="underline" onClick={addCol}>+ kolom</button></th>
              </tr>
            </thead>
            <tbody>
              {d.table.rows.map((row, r) => (
                <tr key={r}>
                  {row.map((v, c) => (
                    <td key={c} className="border border-ink p-1">
                      <input aria-label={`Baris ${r + 1} kolom ${c + 1}`} inputMode="decimal" className="w-24 bg-card px-1" value={v} onChange={(e) => setCell(r, c, e.target.value)} />
                    </td>
                  ))}
                  <td className="p-1"><button className="text-xs underline" aria-label={`Hapus baris ${r + 1}`} onClick={() => delRow(r)}>×</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-2 flex flex-wrap gap-3 text-sm">
          <button className="underline" onClick={addRow}>+ baris</button>
          <button className="underline" onClick={async () => { await navigator.clipboard.writeText(tsv); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
            {copied ? "Tersalin" : "Salin tabel (tempel ke Excel)"}
          </button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <h3 className="font-display text-base font-bold">Statistik</h3>
          <ul className="m-0 list-none space-y-1 p-0 text-sm">
            {stats.cols.map((c) => (
              <li key={c.name}>{c.name} (n={c.n}): rata-rata {fmt(c.mean)}, simpangan baku {fmt(c.sd)}, ralat {fmt(c.sem)}</li>
            ))}
          </ul>
          <h3 className="mt-3 font-display text-base font-bold">Regresi</h3>
          <ul className="m-0 list-none space-y-1 p-0 text-sm">
            {stats.fits.map((f) => (
              <li key={f.name}>{f.name} = {fmt(f.slope)} · x + {fmt(f.intercept)} (R² = {fmt(f.r2)})</li>
            ))}
            {stats.fits.length === 0 && <li className="text-muted">Tambah kolom kedua untuk regresi.</li>}
          </ul>
        </div>
        <div>
          {stats.fits[0] && <Scatter pts={stats.fits[0].pts} slope={stats.fits[0].slope} intercept={stats.fits[0].intercept} xName={d.table.cols[0]} yName={stats.fits[0].name} />}
        </div>
      </div>

      <label className="block text-sm">Kesimpulan dan pembahasan
        <textarea className="mt-1 block h-32 w-full bg-card px-3 py-2" value={d.conclusion} onChange={(e) => setD({ ...d, conclusion: e.target.value })} />
      </label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={d.done} onChange={(e) => setD({ ...d, done: e.target.checked })} /> Laporan sudah dikumpulkan</label>

      <div className="flex flex-wrap items-center gap-3">
        <button className="bg-soft px-4 py-2 font-bold" disabled={!dirty} onClick={() => onSave(d)}>{dirty ? "Simpan perubahan" : "Tersimpan"}</button>
        <button className="text-sm underline text-danger" onClick={onDelete}>Hapus laporan</button>
      </div>
    </article>
  );
}

function Scatter({ pts, slope, intercept, xName, yName }: { pts: [number, number][]; slope: number; intercept: number; xName: string; yName: string }) {
  if (pts.length < 2) return <p className="text-sm text-muted">Grafik muncul setelah ada minimal 2 baris angka.</p>;
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const W = 320, H = 220, P = 30;
  const sx = (x: number) => P + ((x - x0) / (x1 - x0 || 1)) * (W - 2 * P);
  const sy = (y: number) => H - P - ((y - y0) / (y1 - y0 || 1)) * (H - 2 * P);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Grafik ${yName} terhadap ${xName}`} className="w-full max-w-md border-2 border-ink bg-card">
      <line x1={P} y1={H - P} x2={W - P} y2={H - P} stroke="currentColor" />
      <line x1={P} y1={P} x2={P} y2={H - P} stroke="currentColor" />
      <text x={W / 2} y={H - 6} textAnchor="middle" fontSize="12" fill="currentColor">{xName}</text>
      <text x={8} y={P - 8} fontSize="12" fill="currentColor">{yName}</text>
      {Number.isFinite(slope) && <line x1={sx(x0)} y1={sy(slope * x0 + intercept)} x2={sx(x1)} y2={sy(slope * x1 + intercept)} stroke="var(--color-mid)" strokeWidth={2} strokeDasharray="6 4" />}
      {pts.map(([x, y], i) => <circle key={i} cx={sx(x)} cy={sy(y)} r={4} fill="var(--color-primary)" />)}
    </svg>
  );
}
