import { expect, it } from "vitest";
import { upcoming } from "./kuliah";

it("menaruh yang belum selesai di atas, lalu urut tanggal", () => {
  const courses = [{ id: "c", name: "Kalkulus", lecturer: "", notes: "", exams: [{ id: "e", title: "UTS", date: "2027-01-10" }],
    tasks: [{ id: "t1", title: "Tugas 1", due: "2027-01-05", done: true }, { id: "t2", title: "Tugas 2", due: "2027-01-08", done: false }] }];
  expect(upcoming(courses).map((i) => i.id)).toEqual(["t2", "e", "t1"]);
});

import { slotsOn, validSlot } from "./kuliah";
it("jadwal: urut jam dan jam harus valid", () => {
  const s = [
    { id: "a", courseId: "c", day: 1, start: "13:00", end: "14:40", room: "" },
    { id: "b", courseId: "c", day: 1, start: "08:00", end: "09:40", room: "" },
    { id: "c", courseId: "c", day: 2, start: "08:00", end: "09:40", room: "" },
  ];
  expect(slotsOn(s, 1).map((x) => x.id)).toEqual(["b", "a"]);
  expect(validSlot("08:00", "09:40")).toBe(true);
  expect(validSlot("10:00", "09:00")).toBe(false);
});
