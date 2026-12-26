export type Bookmark = { path: string; page: number };

/** Daftar pembatas, terlama dulu. Akun lama hanya punya satu di `bookmark`. */
export function bookmarksOf(meta: { bookmarks?: Bookmark[]; bookmark?: Bookmark | null } | undefined): Bookmark[] {
  return meta?.bookmarks ?? (meta?.bookmark ? [meta.bookmark] : []);
}

/**
 * Satu pembatas per buku. Menaruh pembatas baru di buku yang sudah punya pembatas
 * akan menggantikan yang lama; mengetuk halaman yang sama akan mencabutnya.
 */
export function toggleBookmark(list: Bookmark[], mark: Bookmark) {
  const current = list.find((b) => b.path === mark.path);
  const others = list.filter((b) => b.path !== mark.path);
  const bookmarks = current?.page === mark.page ? others : [...others, mark];
  return { bookmarks: bookmarks.slice(-20), bookmark: bookmarks.at(-1) ?? null };
}
