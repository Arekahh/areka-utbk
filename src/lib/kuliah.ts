export type Task = { id: string; title: string; due: string; done: boolean };
export type Exam = { id: string; title: string; date: string };
export type Course = { id: string; name: string; lecturer: string; notes: string; tasks: Task[]; exams: Exam[] };
export type KuliahData = { courses: Course[] };
export type Item = { courseId: string; courseName: string; kind: "task" | "exam"; id: string; title: string; date: string; done: boolean };

export const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

/** Semua tugas dan ujian, yang belum selesai dulu, lalu urut tanggal. */
export function upcoming(courses: Course[]): Item[] {
  const items: Item[] = courses.flatMap((c) => [
    ...c.tasks.map((t) => ({ courseId: c.id, courseName: c.name, kind: "task" as const, id: t.id, title: t.title, date: t.due, done: t.done })),
    ...c.exams.map((e) => ({ courseId: c.id, courseName: c.name, kind: "exam" as const, id: e.id, title: e.title, date: e.date, done: false })),
  ]);
  return items.sort((a, b) => Number(a.done) - Number(b.done) || a.date.localeCompare(b.date));
}

/** Tugas belum selesai yang tenggatnya sudah lewat. */
export const isLate = (item: Item, today: string) => item.kind === "task" && !item.done && item.date < today;
