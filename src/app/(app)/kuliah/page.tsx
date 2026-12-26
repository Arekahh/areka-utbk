"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { MathText } from "@/components/math-text";
import { Mascot } from "@/components/mascot/mascot";
import { createBrowserSupabase } from "@/lib/supabase/client";
import { DAYS, type Course, type KuliahData, type Slot, isLate, newId, slotsOn, upcoming, validSlot } from "@/lib/kuliah";
import type { Report } from "@/lib/elektro/data";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const box = "space-y-3 border-2 border-ink bg-card p-4 shadow-card";
const today = () => new Date().toLocaleDateString("sv-SE");
type Tab = "beranda" | "matkul" | "tugas" | "jadwal";

export default function KuliahPage() {
  const [db] = useState(() => (url && anon ? createBrowserSupabase(url, anon) : null));
  const [data, setData] = useState<KuliahData | null>(null);
  const [reports, setReports] = useState<Report[]>([]);
  const [path, setPath] = useState("");
  const [tab, setTab] = useState<Tab>("beranda");
  const [open, setOpen] = useState<string | null>(null);
  const [draft, setDraft] = useState({ name: "", lecturer: "" });
  const [msg, setMsg] = useState("Memuat...");

  useEffect(() => {
    if (!db) return;
    (async () => {
      const { data: auth } = await db.auth.getUser();
      if (!auth.user) return setMsg("Sesi habis, login ulang.");
      const own = `${auth.user.id}/kuliah`;
      const elektro = `${auth.user.id}/elektro`;
      const row = await db.from("module_answers").select("path, data").in("path", [own, elektro]);
      if (row.error) return setMsg(`Gagal memuat: ${row.error.message}`);
      setPath(own);
      setData({ courses: [], ...row.data.find((r) => r.path === own)?.data });
      setReports(row.data.find((r) => r.path === elektro)?.data?.reports ?? []);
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
  const tabBtn = (id: Tab, label: string) => (
    <button aria-pressed={tab === id} onClick={() => setTab(id)}
      className={`border-2 border-ink px-4 py-2 font-bold ${tab === id ? "bg-primary text-white" : "bg-card text-ink"}`}>{label}</button>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-display text-3xl font-bold text-ink">Kuliah</h1>
        <Link href="/elektro" className="text-sm underline">Elektro →</Link>
      </div>
      <div className="flex flex-wrap gap-2">{tabBtn("beranda", "Beranda")}{tabBtn("matkul", "Matkul")}{tabBtn("tugas", "Tugas & ujian")}{tabBtn("jadwal", "Jadwal")}</div>
      <p role="status" className="text-muted">{msg}</p>

      {tab === "beranda" && <Beranda courses={courses} reports={reports} schedule={data.schedule ?? []} />}

      {tab === "jadwal" && <Schedule courses={courses} schedule={data.schedule ?? []} save={(s) => save({ ...data, schedule: s })} />}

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

function Beranda({ courses, reports, schedule }: { courses: Course[]; reports: Report[]; schedule: Slot[] }) {
  const now = today();
  const classes = slotsOn(schedule, new Date().getDay());
  const courseName = (id: string) => courses.find((c) => c.id === id)?.name ?? "Matkul";
  const pending = upcoming(courses).filter((i) => !i.done);
  const late = pending.filter((i) => isLate(i, now));
  const nextUp = pending.slice(0, 4);
  const dueReports = reports.filter((r) => !r.done).sort((a, b) => a.due.localeCompare(b.due)).slice(0, 4);
  const stat = (label: string, value: number, warn = false) => (
    <div className={`border-2 border-ink p-4 shadow-card ${warn && value ? "bg-[#F9D5DD]" : "bg-card"}`}>
      <div className="font-display text-3xl font-bold text-ink">{value}</div>
      <div className="text-sm text-muted">{label}</div>
    </div>
  );
  return (
    <div className="space-y-4">
      <section className={`${box} flex flex-wrap items-center gap-4`}>
        <Mascot mood={late.length ? "sad" : nextUp.length ? "happy" : "calm"} className="w-24 shrink-0" />
        <div className="min-w-0 flex-[1_1_14rem]">
          <h2 className="font-display text-2xl text-ink">Halo!</h2>
          <p className="m-0 text-muted">
            {late.length ? `${late.length} tugas sudah lewat tenggat. Yuk dicek dulu.`
              : nextUp.length ? `${pending.length} hal belum selesai. Ini yang paling dekat.`
              : "Belum ada tugas atau ujian. Tambah dari tab Matkul."}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {stat("matkul", courses.length)}
        {stat("tugas belum selesai", pending.filter((i) => i.kind === "task").length)}
        {stat("tugas lewat tenggat", late.length, true)}
        {stat("laporan belum dikumpul", reports.filter((r) => !r.done).length, true)}
      </div>

      <section className={box}>
        <h2 className="font-display text-lg">Kuliah hari ini ({DAYS[new Date().getDay()]})</h2>
        {classes.length === 0 && <p className="m-0 text-sm text-muted">Tidak ada jadwal kuliah hari ini.</p>}
        <ul className="m-0 list-none space-y-2 p-0">
          {classes.map((s) => (
            <li key={s.id} className="flex flex-wrap justify-between gap-2 border-b border-line pb-2">
              <span className="font-bold">{courseName(s.courseId)}</span>
              <span className="text-sm text-muted">{s.start}–{s.end}{s.room && ` · ${s.room}`}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className={box}>
        <h2 className="font-display text-lg">Terdekat</h2>
        {nextUp.length === 0 && <p className="m-0 text-sm text-muted">Tidak ada yang mendesak.</p>}
        <ul className="m-0 list-none space-y-2 p-0">
          {nextUp.map((i) => (
            <li key={`${i.kind}-${i.id}`} className="flex flex-wrap justify-between gap-2 border-b border-line pb-2">
              <span><span className="font-bold">{i.title}</span> <span className="text-sm text-muted">· {i.courseName} · {i.kind === "exam" ? "ujian" : "tugas"}</span></span>
              <span className={`text-sm ${isLate(i, now) ? "font-bold text-danger" : "text-muted"}`}>{i.date}{isLate(i, now) && " · lewat"}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className={box}>
        <h2 className="font-display text-lg">Laporan praktikum belum dikumpulkan</h2>
        {dueReports.length === 0 && <p className="m-0 text-sm text-muted">Semua laporan sudah dikumpulkan.</p>}
        <ul className="m-0 list-none space-y-2 p-0">
          {dueReports.map((r) => (
            <li key={r.id} className="flex flex-wrap justify-between gap-2">
              <span className="font-bold">{r.title}{r.course && <span className="text-sm font-normal text-muted"> · {r.course}</span>}</span>
              <span className="text-sm text-muted">{r.due || "tanpa tenggat"}</span>
            </li>
          ))}
        </ul>
        <Link href="/elektro" className="text-sm underline">Buka Elektro →</Link>
      </section>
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

function Schedule({ courses, schedule, save }: { courses: Course[]; schedule: Slot[]; save: (s: Slot[]) => Promise<boolean> }) {
  const [form, setForm] = useState({ courseId: "", day: "1", start: "08:00", end: "09:40", room: "" });
  const ok = !!form.courseId && validSlot(form.start, form.end);

  async function add() {
    const slot: Slot = { id: newId(), courseId: form.courseId, day: Number(form.day), start: form.start, end: form.end, room: form.room.trim() };
    if (await save([...schedule, slot])) setForm({ ...form, room: "" });
  }

  if (courses.length === 0) return <p className="text-muted">Tambah matkul dulu di tab Matkul, baru bisa atur jadwalnya.</p>;
  return (
    <div className="space-y-4">
      <section className={box}>
        <h2 className="font-display text-lg">Tambah jadwal</h2>
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col text-sm">Matkul
            <select className="bg-card px-3 py-2" value={form.courseId} onChange={(e) => setForm({ ...form, courseId: e.target.value })}>
              <option value="">Pilih matkul</option>
              {courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label className="flex flex-col text-sm">Hari
            <select className="bg-card px-3 py-2" value={form.day} onChange={(e) => setForm({ ...form, day: e.target.value })}>
              {DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}
            </select>
          </label>
          <label className="flex flex-col text-sm">Mulai<input type="time" className="bg-card px-3 py-2" value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} /></label>
          <label className="flex flex-col text-sm">Selesai<input type="time" className="bg-card px-3 py-2" value={form.end} onChange={(e) => setForm({ ...form, end: e.target.value })} /></label>
          <label className="flex flex-col text-sm">Ruang<input className="w-32 bg-card px-3 py-2" placeholder="opsional" value={form.room} onChange={(e) => setForm({ ...form, room: e.target.value })} /></label>
          <button className="bg-soft px-4 py-2 font-bold" disabled={!ok} onClick={add}>Tambah</button>
        </div>
        {form.start && form.end && !validSlot(form.start, form.end) && <p role="alert" className="m-0 text-sm text-danger">Jam selesai harus setelah jam mulai.</p>}
      </section>

      {DAYS.map((d, i) => {
        const list = slotsOn(schedule, i);
        if (list.length === 0) return null;
        return (
          <section key={d} className="space-y-2">
            <h2 className="font-display text-lg">{d}</h2>
            {list.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 border-2 border-ink bg-card p-3 shadow-card">
                <span><span className="font-bold">{courses.find((c) => c.id === s.courseId)?.name ?? "Matkul"}</span> <span className="text-sm text-muted">{s.start}–{s.end}{s.room && ` · ${s.room}`}</span></span>
                <button className="text-sm underline" onClick={() => save(schedule.filter((x) => x.id !== s.id))}>Hapus</button>
              </div>
            ))}
          </section>
        );
      })}
      {schedule.length === 0 && <p className="text-muted">Belum ada jadwal.</p>}
    </div>
  );
}
