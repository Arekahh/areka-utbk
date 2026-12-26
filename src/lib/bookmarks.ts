export type Bookmark = { path: string; page: number };

/** Daftar pembatas, terlama dulu. Akun lama hanya punya satu di `bookmark`. */
export function bookmarksOf(meta: { bookmarks?: Bookmark[]; bookmark?: Bookmark | null } | undefined): Bookmark[] {
  return meta?.bookmarks ?? (meta?.bookmark ? [meta.bookmark] : []);
}

/** Taruh atau cabut satu pembatas. `bookmark` tetap berisi yang terbaru untuk Stella. Maksimal 20. */
export function toggleBookmark(list: Bookmark[], mark: Bookmark) {
  const without = list.filter((b) => b.path !== mark.path || b.page !== mark.page);
  const bookmarks = without.length === list.length ? [...list, mark].slice(-20) : without;
  return { bookmarks, bookmark: bookmarks.at(-1) ?? null };
}
