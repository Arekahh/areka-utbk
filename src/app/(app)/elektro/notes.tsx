"use client";
import { useState } from "react";
import { MathText } from "@/components/math-text";
import { type ElektroData, type Formula, type Part } from "@/lib/elektro/data";
import { newId } from "@/lib/kuliah";

const box = "space-y-3 border-2 border-ink bg-card p-4 shadow-card";

export function FormulaPanel({ data, save }: { data: ElektroData; save: (n: ElektroData) => Promise<boolean> }) {
  const [course, setCourse] = useState(""), [name, setName] = useState(""), [expr, setExpr] = useState(""), [q, setQ] = useState("");
  const list = data.formulas.filter((f) => `${f.course} ${f.name} ${f.expr}`.toLowerCase().includes(q.trim().toLowerCase()));
  const groups = [...new Set(list.map((f) => f.course || "Umum"))];

  async function add() {
    const f: Formula = { id: newId(), course: course.trim(), name: name.trim(), expr: expr.trim() };
    if (await save({ ...data, formulas: [...data.formulas, f] })) { setName(""); setExpr(""); }
  }

  return (
    <div className="space-y-4">
      <section className={box}>
        <h2 className="font-display text-lg">Tambah rumus</h2>
        <div className="flex flex-wrap gap-2">
          <input aria-label="Matkul" placeholder="Matkul, misal Rangkaian Listrik" className="bg-card px-3 py-2" value={course} onChange={(e) => setCourse(e.target.value)} />
          <input aria-label="Nama rumus" placeholder="Nama, misal Hukum Ohm" className="bg-card px-3 py-2" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <textarea aria-label="Rumus" placeholder="Tulis dalam LaTeX tanpa tanda dolar, misal V = I \cdot R" className="block h-16 w-full bg-card px-3 py-2" value={expr} onChange={(e) => setExpr(e.target.value)} />
        {expr.trim() && <p className="m-0"><MathText text={`$${expr.trim()}$`} /></p>}
        <button className="bg-soft px-4 py-2 font-bold" disabled={!name.trim() || !expr.trim()} onClick={add}>Simpan rumus</button>
      </section>
      <input type="search" aria-label="Cari rumus" placeholder="Cari matkul, nama, atau rumus" className="w-full bg-card px-3 py-2" value={q} onChange={(e) => setQ(e.target.value)} />
      {groups.map((g) => (
        <section key={g} className="space-y-2">
          <h2 className="font-display text-lg">{g}</h2>
          {list.filter((f) => (f.course || "Umum") === g).map((f) => (
            <article key={f.id} className="flex flex-wrap items-center gap-3 border-2 border-ink bg-card p-3 shadow-card">
              <div className="min-w-0 flex-1">
                <div className="font-bold">{f.name}</div>
                <MathText text={`$${f.expr}$`} />
              </div>
              <button className="text-sm underline" onClick={() => save({ ...data, formulas: data.formulas.filter((x) => x.id !== f.id) })}>Hapus</button>
            </article>
          ))}
        </section>
      ))}
      {data.formulas.length === 0 && <p className="text-muted">Belum ada rumus. Tambahkan yang sering lu lupa.</p>}
    </div>
  );
}

export function PartPanel({ data, save }: { data: ElektroData; save: (n: ElektroData) => Promise<boolean> }) {
  const [name, setName] = useState(""), [value, setValue] = useState(""), [count, setCount] = useState("1");
  const total = data.parts.reduce((a, p) => a + p.count, 0);
  const update = (id: string, patch: Partial<Part>) => save({ ...data, parts: data.parts.map((p) => (p.id === id ? { ...p, ...patch } : p)) });

  async function add() {
    const p: Part = { id: newId(), name: name.trim(), value: value.trim(), count: Math.max(1, Math.floor(Number(count)) || 1) };
    if (await save({ ...data, parts: [...data.parts, p] })) { setName(""); setValue(""); setCount("1"); }
  }

  return (
    <div className="space-y-4">
      <section className={box}>
        <h2 className="font-display text-lg">Tambah komponen</h2>
        <div className="flex flex-wrap gap-2">
          <input aria-label="Nama komponen" placeholder="Misal Resistor, LED, Op-amp" className="bg-card px-3 py-2" value={name} onChange={(e) => setName(e.target.value)} />
          <input aria-label="Nilai" placeholder="Nilai, misal 4.7k" className="bg-card px-3 py-2" value={value} onChange={(e) => setValue(e.target.value)} />
          <input aria-label="Jumlah" type="number" min={1} className="w-24 bg-card px-3 py-2" value={count} onChange={(e) => setCount(e.target.value)} />
          <button className="bg-soft px-4 py-2 font-bold" disabled={!name.trim()} onClick={add}>Tambah</button>
        </div>
      </section>
      <p className="text-muted">{data.parts.length} jenis, total {total} buah.</p>
      <ul className="m-0 list-none space-y-2 p-0">
        {data.parts.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-3 border-2 border-ink bg-card p-3">
            <input aria-label={`Nama ${p.name}`} defaultValue={p.name} className="min-w-0 flex-1 bg-card px-2 py-1" onBlur={(e) => e.target.value.trim() && e.target.value !== p.name && update(p.id, { name: e.target.value.trim() })} />
            <input aria-label={`Nilai ${p.name}`} defaultValue={p.value} className="w-28 bg-card px-2 py-1" onBlur={(e) => e.target.value !== p.value && update(p.id, { value: e.target.value.trim() })} />
            <input aria-label={`Jumlah ${p.name}`} type="number" min={1} defaultValue={p.count} className="w-20 bg-card px-2 py-1" onBlur={(e) => { const n = Math.max(1, Math.floor(Number(e.target.value)) || 1); if (n !== p.count) update(p.id, { count: n }); }} />
            <button className="text-sm underline" onClick={() => save({ ...data, parts: data.parts.filter((x) => x.id !== p.id) })}>Hapus</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
