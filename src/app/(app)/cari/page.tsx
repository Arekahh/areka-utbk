"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { MathText } from "@/components/math-text";
import { createBrowserSupabase } from "@/lib/supabase/client";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
type Item = { kind: string; title: string; text: string; href: string };

export default function CariPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [term, setTerm] = useState("");
  const [msg, setMsg] = useState("Memuat...");

  useEffect(() => {
    if (!url || !anon) return;
    const db = createBrowserSupabase(url, anon);
    (async () => {
      const { data: auth } = await db.auth.getUser();
      if (!auth.user) return setMsg("Sesi habis, login ulang.");
      const uid = auth.user.id;
      const [tryouts, files, rows] = await Promise.all([
        db.from("tryouts").select("id, title, taken_on, notes"),
        db.storage.from("uploads").list(`${uid}/modules`, { limit: 100 }),
        db.from("module_answers").select("path, data"),
      ]);
      if (tryouts.error || files.error || rows.error) return setMsg("Gagal memuat. Coba muat ulang.");
      const found: Item[] = tryouts.data.map((t) => ({ kind: "Tryout", title: t.title, text: `${t.taken_on} ${t.notes ?? ""}`, href: `/tryouts/${t.id}` }));
      for (const f of files.data)
        found.push({ kind: "PDF", title: f.name.replace(/^\d+-/, "").replace(/_/g, " "), text: auth.user.user_metadata.placed?.[`${uid}/modules/${f.name}`] ?? "", href: `/latihan?buka=${encodeURIComponent(f.name)}` });
      for (const { data } of rows.data) {
        for (const n of data?.notes ?? []) found.push({ kind: "Catatan", title: n.title, text: n.body, href: "/belajar" });
        const to = data?.to;
        if (!to || !tryouts.data.some((t) => t.id === to.tryoutId)) continue;
        for (const q of data.questions ?? [])
          found.push({ kind: "Soal", title: `${to.subject} no. ${q.number}${q.topic ? ` · ${q.topic}` : ""}`, text: `${q.question} ${q.options?.join(" | ") ?? ""}`, href: `/tryouts/${to.tryoutId}` });
      }
      setItems(found);
      setMsg("");
    })();
  }, []);

  const words = term.toLowerCase().split(/\s+/).filter(Boolean);
  const hits = words.length ? items.filter((i) => words.every((w) => `${i.kind} ${i.title} ${i.text}`.toLowerCase().includes(w))) : [];

  return (
    <div className="space-y-3">
      <h1 className="font-display text-3xl font-bold text-ink">Cari semua</h1>
      <input type="search" autoFocus aria-label="Cari" placeholder="Tryout, nama PDF, materi, soal, catatan" className="w-full bg-card px-3 py-3" value={term} onChange={(e) => setTerm(e.target.value)} />
      <p role="status" className="text-muted">{msg || (words.length ? `${hits.length} hasil` : "Isi PDF belum ikut dicari.")}</p>
      {hits.slice(0, 50).map((h, i) => (
        <article key={i} className="border-2 border-ink bg-card p-3">
          <Link href={h.href} className="font-bold underline">{h.kind}: {h.title}</Link>
          {h.kind === "Soal" || h.kind === "Catatan"
            ? <details><summary>Lihat isi</summary><p className="whitespace-pre-wrap"><MathText text={h.text} /></p></details>
            : <p className="text-sm text-muted">{h.text}</p>}
        </article>
      ))}
    </div>
  );
}
