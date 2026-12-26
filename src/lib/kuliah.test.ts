import { expect, it } from "vitest";
import { upcoming } from "./kuliah";

it("menaruh yang belum selesai di atas, lalu urut tanggal", () => {
  const courses = [{ id: "c", name: "Kalkulus", lecturer: "", notes: "", exams: [{ id: "e", title: "UTS", date: "2027-01-10" }],
    tasks: [{ id: "t1", title: "Tugas 1", due: "2027-01-05", done: true }, { id: "t2", title: "Tugas 2", due: "2027-01-08", done: false }] }];
  expect(upcoming(courses).map((i) => i.id)).toEqual(["t2", "e", "t1"]);
});
