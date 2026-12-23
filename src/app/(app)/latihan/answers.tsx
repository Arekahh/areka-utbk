"use client";
import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { StellaHead } from "@/components/mascot/stella";
import { parseKey, sameAnswer } from "@/lib/answer-key";

type Data = { answers: string; key: string; done: boolean };
const area = "h-48 w-full rounded-btn border border-line bg-card p-3";
const btn = "rounded-btn border border-line bg-card px-4 py-2 disabled:opacity-50";

export function Answers({ db, path }: { db: SupabaseClient; path: string }) {
  const [d, setD] = useState<Data | null>(null);
  const [msg, setMsg] = useState("Memuat jawaban...");

  useEffect(() => {
    (async () => {
      const { data, error } = await db.from("module_answers").select("data").eq("path", path).maybeSingle();
      if (error) return setMsg(`Gagal memuat jawaban: ${error.message}`);
      setD((data?.data as Data) ?? { answers: "", key: "", done: false });
      setMsg("");
    })();
  }, [db, path]);

  if (!d) return <p role="status">{msg}</p>;

  async function save(next: Data) {
    setD(next);
    setMsg("Menyimpan...");
    const { error } = await db.from("module_answers").upsert({ path, data: next }, { onConflict: "user_id,path" });
    setMsg(error ? `Belum tersimpan: ${error.message}` : "Tersimpan");
  }
  // Jawabanmu memakai format yang sama dengan kunci: "1 | C"
  const mine = parseKey(d.answers);
  const keys = [...parseKey(d.key).values()].sort((a, b) => a.number - b.number);
  const graded = keys.filter((k) => !k.unsure);
  const wrong = graded.filter((k) => !sameAnswer(mine.get(k.number)?.answer ?? "", k.answer));
  const right = graded.length - wrong.length;
  const ratio = graded.length ? right / graded.length : 0;

  return (
    <section className="space-y-3">
      <h2 className="font-display text-xl text-ink">Jawaban dan kunci</h2>
      <p className="text-muted">Satu baris per nomor, contoh: 1 | C. Jawabanmu dan kunci disimpan saat kamu pindah kotak.</p>
      <div className="grid gap-3 md:grid-cols-2">
        <label>Jawabanmu
          <textarea className={area} value={d.answers} onChange={(e) => setD({ ...d, answers: e.target.value, done: false })} onBlur={() => save(d)} />
        </label>
        <label>Kunci jawaban
          <textarea className={area} value={d.key} onChange={(e) => setD({ ...d, key: e.target.value, done: false })} onBlur={() => save(d)} />
        </label>
      </div>
      <button className={btn} disabled={!graded.length} onClick={() => save({ ...d, done: true })}>Nilai</button>
      <span role="status" className="ml-3 text-muted">{msg}</span>
      {d.done && graded.length > 0 && (
        <div className="flex gap-4">
          <StellaHead mood={ratio >= 0.85 ? "excited" : ratio >= 0.6 ? "happy" : "sad"} className="w-24 self-start" />
          <div>
            <p className="font-display text-xl text-ink">{right} benar dari {graded.length} soal</p>
            {wrong.map((k) => (
              <p key={k.number}>No. {k.number}: {mine.get(k.number)?.answer ?? "kosong"}, kunci {k.answer}{k.note && `. ${k.note}`}</p>
            ))}
            {keys.length > graded.length && <p className="text-muted">{keys.length - graded.length} soal bertanda ragu tidak dinilai.</p>}
          </div>
        </div>
      )}
    </section>
  );
}
