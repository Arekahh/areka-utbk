"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { MathText } from "@/components/math-text";
import { createBrowserSupabase } from "@/lib/supabase/client";
import { type Course, type KuliahData, isLate, newId, upcoming } from "@/lib/kuliah";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const box = "space-y-3 border-2 border-ink bg-card p-4 shadow-card";
const today = () => new Date().toLocaleDateString("sv-SE");

export default function KuliahPage() {
  const [db] = useState(() => (url && anon ? createBrowserSupabase(url, anon) : null));
  const [data, setData] = useState<KuliahData | null>(null);
  const [path, setPath] = useState("");
  const [tab, setTab] = useState<"matkul" | "tugas">("matkul");
  const [open, setOpen] = useState<string | null>(null);
  const [draft, setDraft] = useState({ name: "", lecturer: "" });
  const [msg, setMsg] = useState("Memuat...");

  useEffect(() => {
    if (!db) return;
    (async () => {
      const { data: auth } = await db.auth.getUser();
      if (!auth.user) return setMsg("Sesi habis, login ulang.");
      const own = `${auth.user.id}/kuliah`;
      const row = await db.from("module_answers").select("data").eq("path", own).maybeSingle();
      if (row.error) return setMsg(`Gagal memuat: ${row.error.message}`);
      setPath(own);
      setData({ courses: [], ...row.data?.data });
      setMsg("");
    })();
  }, [db]);

  async function save(next: KuliahData) {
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
  const courses = data.courses;
  const changeCourse = (next: Course) => save({ courses: courses.map((c) => (c.id === next.id ? next : c)) });
  const tabBtn = (id: typeof tab, label: string) => (
    <button aria-pressed={tab === id} onClick={() => setTab(id)}
      className={`border-2 border-ink px-4 py-2 font-bold ${tab === id ? "bg-primary text-white" : "bg-card text-ink"}`}>{label}</button>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-display text-3xl font-bold text-ink">Kuliah</h1>
        <Link href="/elektro" className="text-sm underline">Elektro →</Link>
      </div>
      <div className="flex flex-wrap gap-2">{tabBtn("matkul", "Matkul")}{tabBtn("tugas", "Tugas & ujian")}</div>
      <p role="status" className="text-muted">{msg}</p>

      {tab === "matkul" && (
        <>
          <section className={box}>
            <h2 className="font-display text-xl">Tambah matkul</h2>
            <div className="flex flex-wrap gap-2">
              <input aria-label="Nama matkul" placeholder="Nama matkul" className="bg-card px-3 py-2" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
              <input aria-label="Dosen" placeholder="Dosen (opsional)" className="bg-card px-3 py-2" value={draft.lecturer} onChange={(e) => setDraft({ ...draft, lecturer: e.target.value })} />
              <button className="bg-soft px-4 py-2 font-bold" disabled={!draft.name.trim()}
                onClick={async () => {
                  const c: Course = { id: newId(), name: draft.name.trim(), lecturer: draft.lecturer.trim(), notes: "", tasks: [], exams: [] };
                  if (await save({ courses: [...courses, c] })) setDraft({ name: "", lecturer: "" });
                }}>Tambah</button>
            </div>
          </section>
          {courses.length === 0 && <p className="text-muted">Belum ada matkul. Tambah yang semester ini di atas.</p>}
          {courses.map((c) => (
            <article key={c.id} className={box}>
              <button className="flex w-full items-center justify-between text-left" aria-expanded={open === c.id} onClick={() => setOpen(open === c.id ? null : c.id)}>
                <span><span className="font-display text-lg font-bold text-ink">{c.name}</span>{c.lecturer && <span className="text-muted"> · {c.lecturer}</span>}</span>
                <span className="text-sm text-muted">{c.tasks.filter((t) => !t.done).length} tugas · {c.exams.length} ujian</span>
              </button>
              {open === c.id && <CourseDetail key={c.id} course={c} onChange={changeCourse}
                onDelete={async () => { if (confirm(`Hapus ${c.name} beserta catatannya?`) && (await save({ courses: courses.filter((x) => x.id !== c.id) }))) setOpen(null); }} />}
            </article>
          ))}
        </>
      )}

      {tab === "tugas" && <Agenda courses={courses} onChange={changeCourse} />}
    </div>
  );
}

function CourseDetail({ course, onChange, onDelete }: { course: Course; onChange: (c: Course) => Promise<boolean> | unknown; onDelete: () => void }) {
  const [text, setText] = useState(course.notes);
  const [task, setTask] = useState({ title: "", due: "" });
  const [exam, setExam] = useState({ title: "", date: "" });
  const sorted = [...course.tasks].sort((a, b) => a.due.localeCompare(b.due));

  return (
    <div className="space-y-4 border-t-2 border-ink pt-4">
      <div>
        <h3 className="font-display text-base font-bold">Catatan</h3>
        <textarea aria-label={`Catatan ${course.name}`} placeholder="Catatan kuliah. Rumus di antara tanda dolar, misal $E=mc^2$. Tersimpan saat kursor keluar."
          className="block h-40 w-full bg-card px-3 py-2" value={text} onChange={(e) => setText(e.target.value)}
          onBlur={() => text !== course.notes && onChange({ ...course, notes: text })} />
        {text.trim() && <details className="mt-2"><summary className="cursor-pointer text-sm text-muted">Pratinjau rumus</summary><p className="whitespace-pre-wrap"><MathText text={text} /></p></details>}
      </div>

      <div>
        <h3 className="font-display text-base font-bold">Tugas</h3>
        {sorted.length === 0 && <p className="text-sm text-muted">Belum ada tugas.</p>}
        <ul className="m-0 list-none space-y-2 p-0">
          {sorted.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center gap-3">
              <input type="checkbox" aria-label={`Selesai: ${t.title}`} checked={t.done}
                onChange={() => onChange({ ...course, tasks: course.tasks.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)) })} />
              <span className={`flex-1 ${t.done ? "text-muted line-through" : ""}`}>{t.title}</span>
              <span className={`text-sm ${!t.done && t.due < today() ? "font-bold text-danger" : "text-muted"}`}>{t.due}{!t.done && t.due < today() && " · lewat"}</span>
              <button className="text-sm underline" onClick={() => onChange({ ...course, tasks: course.tasks.filter((x) => x.id !== t.id) })}>Hapus</button>
            </li>
          ))}
        </ul>
        <div className="mt-2 flex flex-wrap gap-2">
          <input aria-label="Judul tugas" placeholder="Judul tugas" className="bg-card px-3 py-2" value={task.title} onChange={(e) => setTask({ ...task, title: e.target.value })} />
          <input aria-label="Tenggat" type="date" className="bg-card px-3 py-2" value={task.due} onChange={(e) => setTask({ ...task, due: e.target.value })} />
          <button className="bg-soft px-3 py-2 font-bold" disabled={!task.title.trim() || !task.due}
            onClick={async () => { if (await onChange({ ...course, tasks: [...course.tasks, { id: newId(), title: task.title.trim(), due: task.due, done: false }] })) setTask({ title: "", due: "" }); }}>Tambah tugas</button>
        </div>
      </div>

      <div>
        <h3 className="font-display text-base font-bold">Ujian</h3>
        <ul className="m-0 list-none space-y-2 p-0">
          {course.exams.map((e) => (
            <li key={e.id} className="flex flex-wrap items-center gap-3">
              <span className="flex-1">{e.title}</span><span className="text-sm text-muted">{e.date}</span>
              <button className="text-sm underline" onClick={() => onChange({ ...course, exams: course.exams.filter((x) => x.id !== e.id) })}>Hapus</button>
            </li>
          ))}
        </ul>
        <div className="mt-2 flex flex-wrap gap-2">
          <input aria-label="Nama ujian" placeholder="UTS / UAS / kuis" className="bg-card px-3 py-2" value={exam.title} onChange={(e) => setExam({ ...exam, title: e.target.value })} />
          <input aria-label="Tanggal ujian" type="date" className="bg-card px-3 py-2" value={exam.date} onChange={(e) => setExam({ ...exam, date: e.target.value })} />
          <button className="bg-soft px-3 py-2 font-bold" disabled={!exam.title.trim() || !exam.date}
            onClick={async () => { if (await onChange({ ...course, exams: [...course.exams, { id: newId(), title: exam.title.trim(), date: exam.date }] })) setExam({ title: "", date: "" }); }}>Tambah ujian</button>
        </div>
      </div>

      <button className="text-sm underline text-danger" onClick={onDelete}>Hapus matkul ini</button>
    </div>
  );
}

function Agenda({ courses, onChange }: { courses: Course[]; onChange: (c: Course) => unknown }) {
  const items = upcoming(courses);
  const now = today();
  if (items.length === 0) return <p className="text-muted">Belum ada tugas atau ujian. Tambahkan lewat tab Matkul.</p>;
  return (
    <ul className="m-0 list-none space-y-2 p-0">
      {items.map((i) => {
        const course = courses.find((c) => c.id === i.courseId)!;
        return (
          <li key={`${i.kind}-${i.id}`} className={`flex flex-wrap items-center gap-3 border-2 border-ink bg-card p-3 shadow-card ${i.done ? "opacity-60" : ""}`}>
            {i.kind === "task"
              ? <input type="checkbox" aria-label={`Selesai: ${i.title}`} checked={i.done}
                  onChange={() => onChange({ ...course, tasks: course.tasks.map((x) => (x.id === i.id ? { ...x, done: !x.done } : x)) })} />
              : <span aria-hidden className="w-4 text-center">📝</span>}
            <div className="min-w-0 flex-1">
              <div className={`font-bold ${i.done ? "line-through" : ""}`}>{i.title}</div>
              <div className="text-sm text-muted">{i.courseName} · {i.kind === "exam" ? "Ujian" : "Tugas"}</div>
            </div>
            <span className={`text-sm ${isLate(i, now) ? "font-bold text-danger" : "text-muted"}`}>{i.date}{isLate(i, now) && " · lewat"}</span>
          </li>
        );
      })}
    </ul>
  );
}
