"use client";
import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { StellaHead } from "@/components/mascot/stella";
import { parseKey, sameAnswer } from "@/lib/answer-key";
import { fadeOutTamatSong, playTamatSong } from "@/lib/tamat-song";

type To = { tryoutId: string; subject: string; items: [string, boolean][] };
type Data = { answers: string; key: string; done: boolean; tamat?: boolean; status?: "tamat" | "proses" | "belum"; to?: To };
const area = "h-48 w-full rounded-btn border border-line bg-card p-3";
const btn = "rounded-btn border border-line bg-card px-4 py-2 disabled:opacity-50";

export function Answers({ db, path, tryoutId, defaultSubject = "", onSaved }: { db: SupabaseClient; path: string; tryoutId?: string; defaultSubject?: string; onSaved?: (data: Data) => void }) {
  const [d, setD] = useState<Data | null>(null);
  const [msg, setMsg] = useState("Memuat jawaban...");

  const [subjects, setSubjects] = useState<{ id: string; name: string }[]>([]);
  const [subject, setSubject] = useState(defaultSubject);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    db.from("subjects").select("id, name").order("name").then(({ data }) => setSubjects(data ?? []));
  }, [db]);

  useEffect(() => {
    (async () => {
      const { data, error } = await db.from("module_answers").select("data").eq("path", path).maybeSingle();
      if (error) return setMsg(`Gagal memuat jawaban: ${error.message}`);
      setD((data?.data as Data) ?? { answers: "", key: "", done: false });
      setMsg("");
    })();
  }, [db, path]);

  // Keluar dari PDF ini (tutup, ganti modul, pindah halaman): lagunya meredup.
  useEffect(() => fadeOutTamatSong, [path]);

  if (!d) return <p role="status">{msg}</p>;

  async function save(next: Data) {
    setD(next);
    setMsg("Menyimpan...");
    const { error } = await db.from("module_answers").upsert({ path, data: next }, { onConflict: "user_id,path" });
    setMsg(error ? `Belum tersimpan: ${error.message}` : "Tersimpan");
    if (!error) onSaved?.(next);
  }
  async function fromPdf(file?: File) {
    if (!file || !d) return;
    try {
      const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
      pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
      const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
      let text = "";
      for (let i = 1; i <= doc.numPages; i++) {
        const c = await (await doc.getPage(i)).getTextContent();
        text += c.items.map((x) => ("str" in x ? x.str + (x.hasEOL ? "\n" : " ") : "")).join("") + "\n";
      }
      const found = text.includes("|")
        ? [...parseKey(text).values()].map((k) => `${k.number} | ${k.answer} | ${k.unsure ? "ragu" : "yakin"} | ${k.topic} | ${k.note}`)
        : [...text.matchAll(/(?<![\d,.])(\d{1,3})[.)]?\s+([A-E]|[BSYT](?:-[BSYT])+)(?=\s|$)/g)].map((m) => `${m[1]} | ${m[2]}`);
      if (!found.length) return setMsg("Kunci tidak terbaca dari PDF ini. Ketik manual.");
      await save({ ...d, key: found.join("\n"), done: false });
      setMsg(`${found.length} baris terbaca. Periksa sebelum menilai.`);
    } catch (e) {
      setMsg(`Gagal membaca PDF: ${(e as Error).message}`);
    }
  }
  // Jawabanmu memakai format yang sama dengan kunci: "1 | C"
  const mine = parseKey(d.answers);
  const keys = [...parseKey(d.key).values()].sort((a, b) => a.number - b.number);
  const graded = keys.filter((k) => !k.unsure);
  const wrong = graded.filter((k) => !sameAnswer(mine.get(k.number)?.answer ?? "", k.answer));
  const right = graded.length - wrong.length;
  const ratio = graded.length ? right / graded.length : 0;

  async function saveTo() {
    const sub = subjects.find((x) => x.id === subject);
    if (!d || !sub || !tryoutId) return;
    if (!confirm(`Ganti hasil ${sub.name} di tryout ini dengan ${right} benar dari ${graded.length}?`)) return;
    setBusy(true);
    const blank = graded.filter((k) => !mine.has(k.number)).length;
    const { error } = await db.from("tryout_results").upsert(
      { tryout_id: tryoutId, subject_id: sub.id, correct: right, incorrect: wrong.length - blank, unanswered: blank, verified: true },
      { onConflict: "tryout_id,subject_id" },
    );
    setBusy(false);
    if (error) return setMsg(`Gagal menyimpan hasil: ${error.message}`);
    const items = graded.map((k): [string, boolean] => [k.topic, !wrong.includes(k)]);
    await save({ ...d, done: true, to: { tryoutId, subject: sub.name, items } });
  }

  return (
    <section className="space-y-3">
      <h2 className="font-display text-xl text-ink">Jawaban dan kunci</h2>
      <p className="text-muted">Cara cepat: ketik deretan huruf, misalnya CADBE-A (- = kosong). Atau satu baris per nomor: 1 | C. Untuk kunci TO pakai: 1 | C | yakin | topik | pembahasan. Jawabanmu dan kunci disimpan saat kamu pindah kotak.</p>
      <div className="grid gap-3 md:grid-cols-2">
        <label>Jawabanmu
          <textarea className={area} value={d.answers} onChange={(e) => setD({ ...d, answers: e.target.value, done: false })} onBlur={() => save(d)} />
        </label>
        <label>Kunci jawaban
          <textarea className={area} value={d.key} onChange={(e) => setD({ ...d, key: e.target.value, done: false })} onBlur={() => save(d)} />
        </label>
      </div>
      <label className="block text-sm">Atau ambil kunci dari PDF (file berisi kunci saja){" "}
        <input type="file" accept="application/pdf" onChange={(e) => { fromPdf(e.target.files?.[0]); e.target.value = ""; }} />
      </label>
      <button className={btn} disabled={!graded.length} onClick={() => save({ ...d, done: true, status: undefined })}>Nilai</button>
      {!tryoutId && (d.tamat || !d.done) && (
        <button className={`${btn} ml-2`} aria-pressed={!!d.tamat} onClick={() => {
          if (d.tamat) fadeOutTamatSong();
          else playTamatSong();
          save({ ...d, tamat: !d.tamat, status: undefined });
        }}>
          {d.tamat ? "Batalkan tanda tamat" : "Tandai tamat"}
        </button>
      )}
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
      {tryoutId && d.done && graded.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <select className={btn} aria-label="Subtes" value={subject} onChange={(e) => setSubject(e.target.value)}>
            <option value="">Pilih subtes</option>
            {subjects.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
          <button className={btn} disabled={!subject || busy} onClick={saveTo}>Simpan hasil ke tryout ini</button>
          {d.to && <span>Terakhir disimpan: {d.to.subject}</span>}
        </div>
      )}
    </section>
  );
}
