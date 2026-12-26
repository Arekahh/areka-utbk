import { expect, it } from "vitest";
import { bookmarksOf, toggleBookmark } from "./bookmarks";

it("satu pembatas per buku: pembatas baru menggantikan yang lama", () => {
  const old = bookmarksOf({ bookmark: { path: "a", page: 2 } });
  const moved = toggleBookmark(old, { path: "a", page: 5 });
  expect(moved.bookmarks).toEqual([{ path: "a", page: 5 }]);
  expect(toggleBookmark(moved.bookmarks, { path: "a", page: 5 }).bookmarks).toEqual([]);
  expect(toggleBookmark(moved.bookmarks, { path: "b", page: 1 }).bookmarks).toHaveLength(2);
});
