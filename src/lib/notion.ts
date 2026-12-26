export type Export = {
  title: string; platform: string | null; date: string; total: number | null; pageId: string | null;
  rows: { subject: string; score: number | null; correct: number | null; incorrect: number | null; unanswered: number | null }[];
};
type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const MARK = "Hasil dari Areka";
// Urutan penting: pola yang lebih khusus diperiksa dulu.
const CODES: [string, RegExp][] = [
  ["pm", /matematika|^pm$/i], ["litbe", /inggris|^litbe$|^lbe$/i], ["litbi", /indonesia|^litbi$|^lbi$/i], ["pk", /kuantitatif|^pk$/i],
  ["pbm", /bacaan|menulis|^pbm$/i], ["ppu", /pengetahuan.*umum|pemahaman umum|^ppu$/i], ["pu", /penalaran umum|^pu$/i],
];
const codeOf = (name: string) => CODES.find(([, re]) => re.test(name.trim()))?.[0];
const plain = (t?: Json[]) => (t ?? []).map((x) => x.plain_text ?? x.text?.content ?? "").join("");
const text = (content: string) => [{ type: "text", text: { content: content.slice(0, 1900) } }];

/** Kirim satu tryout. Hanya judul, tanggal, skor total, dan blok "Hasil dari Areka" yang ditulis; catatan lain tidak disentuh. */
export async function exportTryout(token: string, target: string, data: Export, fetchImpl: typeof fetch = fetch): Promise<{ id: string; filled: string[] }> {
  async function call(method: string, path: string, body?: Json): Promise<Json> {
    const res = await fetchImpl(`https://api.notion.com/v1/${path}`, {
      method,
      headers: { authorization: `Bearer ${token}`, "notion-version": "2025-09-03", "content-type": "application/json" },
      body: body && JSON.stringify(body),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`Notion: ${json.message ?? res.status}`);
    return json;
  }

  // Tujuan boleh berupa nama persis, atau tautan/ID database (dipakai untuk tabel di dalam halaman).
  const linked = target.split("?")[0].match(/[0-9a-f]{32}|[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/i)?.[0];
  let home: Json | undefined;
  if (linked) {
    const source = (await call("GET", `databases/${linked}`)).data_sources?.[0];
    if (source) home = { object: "data_source", id: source.id };
  } else {
    const found = (await call("POST", "search", { query: target, page_size: 50 })).results as Json[];
    const nameOf = (o: Json) => plain(o.title ?? (Object.values(o.properties ?? {}) as Json[]).find((p) => p.type === "title")?.title);
    const same = found.filter((o) => nameOf(o).trim().toLowerCase() === target.trim().toLowerCase());
    // Tabel didahulukan: pembungkus tabel bisa muncul sebagai halaman bernama sama.
    home = same.find((o) => o.object === "data_source") ?? same[0];
  }
  if (!home) throw new Error("Tujuan Notion tidak ditemukan. Cek koneksi sudah ditambahkan, lalu isi NOTION_TARGET dengan tautan tabelnya.");

  const properties: Json = {};
  const filled: string[] = [];
  const scores = new Map(data.rows.flatMap((r) => (r.score != null && codeOf(r.subject) ? [[codeOf(r.subject)!, r.score] as const] : [])));
  let titleName = "title";
  let existing: string | null = null;
  let nextTitle = data.title;
  if (home.object === "data_source") {
    const schema = (await call("GET", `data_sources/${home.id}`)).properties as Record<string, Json>;
    let dateName = "";
    let platformName = "";
    for (const [name, p] of Object.entries(schema)) {
      const code = codeOf(name);
      if (p.type === "title") titleName = name;
      else if (p.type === "date" && /tanggal|date|tgl|waktu/i.test(name)) { dateName = name; properties[name] = { date: { start: data.date } }; }
      else if (p.type === "select" && /platform|sumber/i.test(name) && data.platform) {
        platformName = name;
        const option = (p.select.options as Json[]).find((o) => o.name.toLowerCase() === data.platform!.toLowerCase());
        properties[name] = { select: { name: option?.name ?? data.platform } };
      } else if (p.type === "number" && code && scores.has(code)) { properties[name] = { number: scores.get(code) }; filled.push(name); }
      else if (p.type === "number" && /^(skor|nilai|total)( (total|rata.?rata|to))?$/i.test(name.trim()) && data.total != null) properties[name] = { number: data.total };
    }
    // Baca seluruh baris: untuk nomor TO berikutnya dan mengenali baris yang sudah diketik manual.
    const rows: Json[] = [];
    let cursor: string | undefined;
    do {
      const page = await call("POST", `data_sources/${home.id}/query`, { page_size: 100, start_cursor: cursor });
      rows.push(...page.results);
      cursor = page.has_more ? page.next_cursor : undefined;
    } while (cursor);
    const titles = rows.map((r) => plain(r.properties[titleName]?.title).trim());
    // Kolom TO berisi nomor urut: lanjutkan penomorannya.
    if (titles.length && titles.every((t) => /^\d*$/.test(t))) nextTitle = String(Math.max(0, ...titles.map(Number)) + 1);
    existing = (filled.length ? rows.find((r) =>
      r.properties[dateName]?.date?.start?.slice(0, 10) === data.date &&
      (!platformName || r.properties[platformName]?.select?.name?.toLowerCase() === data.platform?.toLowerCase()) &&
      filled.every((n) => r.properties[n]?.number === properties[n].number))?.id : null) ?? null;
  } else properties.title = { title: text(data.title) };

  const cell = (v: unknown) => text(v == null ? "-" : String(v));
  const table = [["Subtes", "Skor", "Benar", "Salah", "Kosong"], ...data.rows.map((r) => [r.subject, r.score, r.correct, r.incorrect, r.unanswered])];
  const block = {
    type: "toggle",
    toggle: {
      rich_text: text(MARK),
      children: [
        { type: "paragraph", paragraph: { rich_text: text(`Tanggal ${data.date} · Skor total ${data.total ?? "-"}`) } },
        { type: "table", table: { table_width: 5, has_column_header: true, children: table.map((row) => ({ type: "table_row", table_row: { cells: row.map(cell) } })) } },
      ],
    },
  };

  // Halaman lama dipakai lagi kecuali sudah dihapus di Notion.
  let id = data.pageId ?? existing;
  if (id) {
    const old = await call("GET", `pages/${id}`).catch((e) => { if (/could not find/i.test(e.message)) return null; throw e; });
    if (!old || old.archived || old.in_trash) id = null;
  }
  if (!id) {
    const parent = home.object === "data_source" ? { type: "data_source_id", data_source_id: home.id } : { type: "page_id", page_id: home.id };
    // Judul hanya diisi saat baris dibuat, supaya nomor lama tidak berubah.
    if (home.object === "data_source") properties[titleName] = { title: text(nextTitle) };
    const page = await call("POST", "pages", { parent, properties });
    await call("PATCH", `blocks/${page.id}/children`, { children: [block] });
    return { id: page.id, filled };
  }
  await call("PATCH", `pages/${id}`, { properties });
  const children = (await call("GET", `blocks/${id}/children?page_size=100`)).results as Json[];
  // Tambah yang baru dulu, baru hapus yang lama, supaya kegagalan tidak menghilangkan data.
  await call("PATCH", `blocks/${id}/children`, { children: [block] });
  for (const old of children.filter((c) => c.type === "toggle" && plain(c.toggle.rich_text) === MARK)) await call("DELETE", `blocks/${old.id}`);
  return { id, filled };
}
