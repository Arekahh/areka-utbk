import { expect, it } from "vitest";
import { bookmarksOf, toggleBookmark } from "./bookmarks";

it("menyimpan lebih dari satu dan membaca data lama", () => {
  const old = bookmarksOf({ bookmark: { path: "a", page: 2 } });
  const two = toggleBookmark(old, { path: "a", page: 5 });
  expect(two.bookmarks).toHaveLength(2);
  expect(toggleBookmark(two.bookmarks, { path: "a", page: 5 }).bookmark).toEqual({ path: "a", page: 2 });
  expect(bookmarksOf({ bookmarks: [], bookmark: { path: "a", page: 1 } })).toEqual([]);
});
