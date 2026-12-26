"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase/client";
import { type ElektroData, emptyElektro } from "@/lib/elektro/data";
import { ReportPanel } from "./report";
import { CalcPanel, UnitPanel } from "./tools";
import { FormulaPanel, PartPanel } from "./notes";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const TABS = [["laporan", "Laporan"], ["kalkulator", "Kalkulator"], ["satuan", "Satuan"], ["rumus", "Rumus"], ["komponen", "Komponen"]] as const;
type Tab = (typeof TABS)[number][0];

export default function ElektroPage() {
  const [db] = useState(() => (url && anon ? createBrowserSupabase(url, anon) : null));
  const [data, setData] = useState<ElektroData | null>(null);
  const [path, setPath] = useState("");
  const [tab, setTab] = useState<Tab>("laporan");
  const [msg, setMsg] = useState("Memuat...");

  useEffect(() => {
    if (!db) return;
    (async () => {
      const { data: auth } = await db.auth.getUser();
      if (!auth.user) return setMsg("Sesi habis, login ulang.");
      const own = `${auth.user.id}/elektro`;
      const row = await db.from("module_answers").select("data").eq("path", own).maybeSingle();
      if (row.error) return setMsg(`Gagal memuat: ${row.error.message}`);
      setPath(own);
      setData({ ...emptyElektro, ...row.data?.data });
      setMsg("");
    })();
  }, [db]);

  async function save(next: ElektroData) {
    const prev = data;
    setData(next);
    const { error } = await db!.from("module_answers").upsert({ path, data: next }, { onConflict: "user_id,path" });
    if (error) {
      setData(prev);
      setMsg(`Gagal menyimpan: ${error.message}`);
      return false;
    }
    setMsg("");
    return true;
  }

  if (!data) return <p role="status">{msg}</p>;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-display text-3xl font-bold text-ink">Elektro</h1>
        <Link href="/kuliah" className="text-sm underline">← Kuliah</Link>
      </div>
      <div role="tablist" className="flex flex-wrap gap-2">
        {TABS.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
            className={`border-2 border-ink px-4 py-2 font-bold ${tab === id ? "bg-primary text-white" : "bg-card text-ink"}`}>{label}</button>
        ))}
      </div>
      <p role="status" className="text-muted">{msg}</p>
      {tab === "laporan" && <ReportPanel data={data} save={save} />}
      {tab === "kalkulator" && <CalcPanel />}
      {tab === "satuan" && <UnitPanel />}
      {tab === "rumus" && <FormulaPanel data={data} save={save} />}
      {tab === "komponen" && <PartPanel data={data} save={save} />}
    </div>
  );
}
