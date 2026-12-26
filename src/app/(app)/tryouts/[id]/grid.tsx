"use client";
import { useFocus } from "@/lib/focus";
import { MathText } from "@/components/math-text";
import { useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cleanTopic } from "@/lib/analytics/topic-name";

type Mark = "B" | "S" | "K"; // benar, salah, kosong
type Question = { number: number; status: Mark; question: string; options: string[]; key: string; mine: string; topic: string };
type Saved = { questions?: Question[]; marks: Mark[]; to: { tryoutId: string; subject: string; items: [string, boolean][] } };
const next: Record<Mark, Mark> = { B: "S", S: "K", K: "B" };
const look: Record<Mark, string> = { B: "bg-[#BFEBC4]", S: "bg-[#F4A9BE]", K: "bg-card" };

export function Grid({ db, tryoutId, refresh = 0 }: { db: SupabaseClient; tryoutId: string; refresh?: number }) {
  const [subjects, setSubjects] = useState<{ id: string; name: string }[]>([]);
  const [subject, setSubject] = useState("");
  const [marks, setMarks] = useState<Mark[] | null>(null);
  const [msg, setMsg] = useState("");
  const [filled, setFilled] = useState<Set<string> | null>(null); // subtes yang sudah punya hasil
  const [writes, setWrites] = useState(0);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [seen, setSeen] = useState<number | null>(null);
  const q = questions.find((x) => x.number === seen);
  const picked = subjects.find((s) => s.id === subject)?.name;
  useFocus(!picked ? "" : `Melihat hasil tryout subtes ${picked}: ${marks?.filter((m) => m === "B").length ?? 0} benar dari ${marks?.length ?? 0}. ` +
    (q ? `Soal no ${q.number} (${q.topic}): ${q.question} Pilihan: ${q.options.map((o, i) => `${"ABCDE"[i]}. ${o}`).join(" | ")} Kunci ${q.key || "?"}, jawaban user ${q.mine || "kosong"}.`
      : `Nomor salah/kosong: ${questions.filter((x) => x.status !== "B").map((x) => `${x.number} ${x.topic}`).join(", ")}`));
  const latest = useRef(""); // abaikan balasan dari subtes yang sudah ditinggalkan

  useEffect(() => {
    db.from("subjects").select("id, name").order("name").then(({ data, error }) => {
      if (error) setMsg(`Gagal memuat subtes: ${error.message}`);
      setSubjects(data ?? []);
    });
  }, [db]);

  useEffect(() => {
    db.from("tryout_results").select("subject_id, score, correct, incorrect, unanswered").eq("tryout_id", tryoutId).then(({ data, error }) => {
      if (error) return setMsg(`Gagal memuat status subtes: ${error.message}`);
      setFilled(new Set(data.filter((r) => [r.score, r.correct, r.incorrect, r.unanswered].some((v) => v != null)).map((r) => r.subject_id)));
    });
  }, [db, tryoutId, refresh, writes]);

  const pathFor = async (id: string) => `${(await db.auth.getUser()).data.user?.id}/grid/${tryoutId}/${id}`;

  async function choose(id: string) {
    latest.current = id;
    setSubject(id);
    setMarks(null);
    setQuestions([]);
    setMsg("Memuat...");
    const { data, error } = await db.from("module_answers").select("data").eq("path", await pathFor(id)).maybeSingle();
    if (latest.current !== id) return;
    if (error) return setMsg(`Gagal memuat: ${error.message}`);
    setMarks((data?.data as Saved | undefined)?.marks ?? Array<Mark>(20).fill("B"));
    setQuestions((data?.data as Saved | undefined)?.questions ?? []);
    setMsg("");
  }

  async function importFile(file?: File) {
    if (!file) return;
    let parsed: { subject: string; questions: Question[] };
    try {
      parsed = JSON.parse(await file.text());
      if (!parsed.questions?.length || !parsed.questions.every((q) => ["B", "S", "K"].includes(q.status) && Array.isArray(q.options))) throw new Error();
    } catch {
      return setMsg("Bukan file ekspor Pahamify yang valid.");
    }
    const clean = (t: string) => t.toLowerCase().replace(/[^a-z]/g, "");
    const match = subjects.find((s) => clean(s.name) === clean(parsed.subject ?? "")) ?? subjects.find((s) => s.id === subject);
    if (!match) return setMsg(`Subtes "${parsed.subject}" tidak dikenali. Pilih subtesnya dulu, lalu impor lagi.`);
    const list = parsed.questions;
    const count = (m: Mark) => list.filter((q) => q.status === m).length;
    if (!confirm(`Simpan ${list.length} soal ke ${match.name}: ${count("B")} benar, ${count("S")} salah, ${count("K")} kosong? Hasil lama subtes ini diganti.`)) return;
    setMsg("Menyimpan...");
    const result = await db.from("tryout_results").upsert(
      { tryout_id: tryoutId, subject_id: match.id, correct: count("B"), incorrect: count("S"), unanswered: count("K"), verified: true },
      { onConflict: "tryout_id,subject_id" },
    );
    if (result.error) return setMsg(`Gagal menyimpan: ${result.error.message}`);
    setWrites((w) => w + 1);
    const next = list.map((q) => q.status);
    const data: Saved = { marks: next, questions: list, to: { tryoutId, subject: match.name, items: list.map((q) => [q.topic, q.status === "B"]) } };
    const { error } = await db.from("module_answers").upsert({ path: await pathFor(match.id), data }, { onConflict: "user_id,path" });
    if (error) return setMsg(`Skor tersimpan, soal belum: ${error.message}`);
    latest.current = match.id;
    setSubject(match.id);
    setMarks(next);
    setQuestions(list);
    setMsg(`${match.name}: ${list.length} soal terimpor.`);
  }

  async function save() {
    const name = subjects.find((s) => s.id === subject)?.name;
    if (!marks || !name) return;
    const count = (m: Mark) => marks.filter((x) => x === m).length;
    const old = await db.from("tryout_results").select("correct, incorrect, unanswered").eq("tryout_id", tryoutId).eq("subject_id", subject).maybeSingle();
    if (old.error) return setMsg(`Gagal memeriksa hasil lama: ${old.error.message}`);
    if (old.data && !confirm(`${name} sudah punya hasil (${old.data.correct} benar, ${old.data.incorrect} salah, ${old.data.unanswered} kosong). Ganti dengan isian ini?`)) return;
    setMsg("Menyimpan...");
    const result = await db.from("tryout_results").upsert(
      { tryout_id: tryoutId, subject_id: subject, correct: count("B"), incorrect: count("S"), unanswered: count("K"), verified: true },
      { onConflict: "tryout_id,subject_id" },
    );
    if (result.error) return setMsg(`Gagal menyimpan: ${result.error.message}`);
    setWrites((w) => w + 1);
    const kept = questions.map((q, i) => ({ ...q, status: marks[i] ?? q.status }));
    const data: Saved = { marks, questions: kept, to: { tryoutId, subject: name, items: marks.map((m, i) => [kept[i]?.topic ?? "", m === "B"]) } };
    const { error } = await db.from("module_answers").upsert({ path: await pathFor(subject), data }, { onConflict: "user_id,path" });
    setMsg(error ? `Skor tersimpan, rekomendasi belum: ${error.message}` : `${name} tersimpan: ${count("B")} benar, ${count("S")} salah, ${count("K")} kosong.`);
  }

  return (
    <section className="space-y-3 border-2 border-ink bg-card p-4 shadow-card">
      <h2 className="font-display text-xl text-ink">Isi cepat benar/salah</h2>
      <p className="text-muted">Pilih subtes, lalu ketuk nomornya: hijau benar, pink salah, putih kosong. Tidak perlu screenshot.</p>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label>Impor dari Pahamify (.json) <input type="file" accept=".json,application/json" onChange={(e) => { importFile(e.target.files?.[0]); e.target.value = ""; }} /></label>
        <a className="underline" href="/pahamify-export.js" download>Unduh skrip pengambil soal</a>
      </div>
      {filled && subjects.length > 0 && (
        <p className="text-sm font-bold text-ink">
          Skor terisi {subjects.filter((s) => filled.has(s.id)).length} dari {subjects.length} subtes (yang bertanda ✓).
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {subjects.map((s) => (
          <button key={s.id} aria-pressed={subject === s.id} onClick={() => choose(s.id)}
            className={`border-2 border-ink px-3 py-1 ${subject === s.id ? "bg-primary text-white" : "bg-card"}`}>{filled ? (filled.has(s.id) ? `✓ ${s.name}` : `${s.name} · belum`) : s.name}</button>
        ))}
      </div>
      {marks && (
        <>
          <label className="block">Jumlah soal{" "}
            <input type="number" min={1} max={100} value={marks.length} className="w-20 border-2 border-ink px-2"
              onChange={(e) => {
                const n = Math.min(100, Math.max(1, Number(e.target.value) || 1));
                setMarks(Array.from({ length: n }, (_, i) => marks[i] ?? "B"));
              }} />
          </label>
          <div className="grid grid-cols-6 gap-2 sm:grid-cols-10">
            {marks.map((m, i) => (
              <button key={i} className={`border-2 border-ink py-2 ${look[m]}`}
                aria-label={`Nomor ${i + 1}: ${{ B: "benar", S: "salah", K: "kosong" }[m]}`}
                onClick={() => setMarks(marks.map((x, j) => (j === i ? next[x] : x)))}>
                {i + 1} {{ B: "✓", S: "✕", K: "–" }[m]}
              </button>
            ))}
          </div>
          <button className="bg-primary px-4 py-2 text-white" onClick={save}>Simpan subtes ini</button>
        </>
      )}
      <p role="status">{msg}</p>
      {questions.map((q) => (
        <details key={q.number} onToggle={(e) => e.currentTarget.open && setSeen(q.number)} className="border-2 border-ink p-2">
          <summary>No. {q.number} {{ B: "✓ benar", S: "✕ salah", K: "– kosong" }[q.status]}{q.topic && ` · ${cleanTopic(q.topic)}`}</summary>
          <p className="mt-2 whitespace-pre-wrap"><MathText text={q.question} /></p>
          {q.options.map((o, i) => (
            <p key={i} className={`mt-1 px-2 py-1 ${"ABCDE"[i] === q.key ? look.B : "ABCDE"[i] === q.mine ? look.S : ""}`}>
              {"ABCDE"[i]}. <MathText text={o} />{"ABCDE"[i] === q.key && " (kunci)"}{"ABCDE"[i] === q.mine && " (jawabanmu)"}
            </p>
          ))}
          {!q.key && <p className="mt-1 text-muted">Kunci tidak terambil (bukan pilihan ganda biasa). Cek di Pahamify.</p>}
        </details>
      ))}
    </section>
  );
}
