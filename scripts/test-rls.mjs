// Menguji migrasi dan RLS di Postgres lokal (PGlite) dengan stub skema auth Supabase.
// Jalankan: npm run test:db
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";

const db = new PGlite();
let failed = 0;
const ok = (name, cond) => {
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}`);
  if (!cond) failed++;
};
const rejects = async (name, sql, params) => {
  try { await db.query(sql, params); ok(name, false); } catch { ok(name, true); }
};

// Stub minimal skema auth Supabase
await db.exec(`
  create schema auth;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create role authenticated nologin;
  create role anon nologin;

  -- Stub skema storage Supabase (cukup untuk menguji teks kebijakan RLS)
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean default false,
    file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as
    $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
`);
for (const f of ["001_init.sql", "002_phase1_fixes.sql", "003_save_tryout.sql", "004_uploads_ai.sql"]) {
  // PGlite tidak punya pgcrypto; gen_random_uuid() sudah bawaan inti Postgres 13+.
  const sql = readFileSync(new URL(`../supabase/migrations/${f}`, import.meta.url), "utf8")
    .replace(/create extension if not exists pgcrypto;/i, "");
  await db.exec(sql);
}
await db.exec(`
  grant usage on schema public, auth, storage to authenticated, anon;
  grant all on all tables in schema public to authenticated;
  grant all on all tables in schema storage to authenticated;
  grant execute on function auth.uid() to authenticated, anon;
`);

const A = "11111111-1111-1111-1111-111111111111";
const B = "22222222-2222-2222-2222-222222222222";
await db.query("insert into auth.users (id, email) values ($1,'a@x.id'), ($2,'b@x.id')", [A, B]);

const asUser = async (uid) => {
  await db.exec("reset role");
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${uid}', false);`);
};

// Pemicu pengguna baru
await db.exec("reset role");
const prof = await db.query("select count(*)::int n from profiles");
ok("profil dibuat otomatis untuk 2 pengguna", prof.rows[0].n === 2);
const subj = await db.query("select count(*)::int n from subjects where user_id=$1", [A]);
ok("7 subtes UTBK terisi untuk pengguna baru", subj.rows[0].n === 7);

// Isolasi RLS
await asUser(A);
const src = await db.query("insert into tryout_sources (name) values ('Platform A') returning id");
const srcA = src.rows[0].id;
const t = await db.query(
  "insert into tryouts (source_id, title, taken_on, total_score) values ($1,'TO 1','2026-11-29',600) returning id", [srcA]);
const tryoutA = t.rows[0].id;

await asUser(B);
const seen = await db.query("select count(*)::int n from tryouts");
ok("pengguna B tidak melihat tryout pengguna A", seen.rows[0].n === 0);
const upd = await db.query("update tryouts set title='diubah' returning id");
ok("pengguna B tidak bisa mengubah tryout A", upd.rows.length === 0);
await rejects("pengguna B tidak bisa menyisipkan baris atas nama A",
  "insert into tryout_sources (user_id, name) values ($1,'curang')", [A]);
await rejects("pengguna B tidak bisa memakai tryout A sebagai induk hasil subtes",
  "insert into tryout_results (tryout_id, subject_id, score) select $1, id, 500 from subjects limit 1", [tryoutA]);

// Duplikat tryout, termasuk saat sumber kosong
await asUser(A);
await rejects("duplikat dengan sumber sama ditolak",
  "insert into tryouts (source_id, title, taken_on) values ($1,'TO 1','2026-11-29')", [srcA]);
await db.query("insert into tryouts (title, taken_on) values ('TO X','2026-10-01')");
await rejects("duplikat tanpa sumber (NULL) tetap ditolak",
  "insert into tryouts (title, taken_on) values ('TO X','2026-10-01')");

// updated_at
const before = await db.query("select updated_at from tryouts where id=$1", [tryoutA]);
await new Promise((r) => setTimeout(r, 20));
await db.query("update tryouts set notes='x' where id=$1", [tryoutA]);
const after = await db.query("select updated_at from tryouts where id=$1", [tryoutA]);
ok("updated_at berubah saat update", after.rows[0].updated_at > before.rows[0].updated_at);

// save_tryout: atomik, duplikat, dan RLS
await asUser(A);
const subjRows = (await db.query("select id from subjects order by name limit 2")).rows;
const results = JSON.stringify([
  { subject_id: subjRows[0].id, score: 640, correct: 20, incorrect: 8, unanswered: 2 },
  { subject_id: subjRows[1].id, score: 600, correct: 15, incorrect: 10, unanswered: 5 },
]);
const saved = await db.query("select save_tryout('TO 2','2026-12-01','Platform B',620,null,$1::jsonb) as id", [results]);
const savedId = saved.rows[0].id;
const cnt = await db.query("select count(*)::int n from tryout_results where tryout_id=$1", [savedId]);
ok("save_tryout menyimpan tryout dan 2 hasil subtes", cnt.rows[0].n === 2);
await rejects("save_tryout menolak duplikat",
  "select save_tryout('TO 2','2026-12-01','Platform B',620,null,$1::jsonb)", [results]);
const srcCount = await db.query("select count(*)::int n from tryout_sources where name='Platform B'");
ok("sumber dipakai ulang, tidak digandakan", srcCount.rows[0].n === 1);
const badResults = JSON.stringify([{ subject_id: subjRows[0].id, score: 500, correct: -1, incorrect: 0, unanswered: 0 }]);
await rejects("hasil tidak valid membatalkan seluruh transaksi",
  "select save_tryout('TO 3','2026-12-02',null,500,null,$1::jsonb)", [badResults]);
const orphan = await db.query("select count(*)::int n from tryouts where title='TO 3'");
ok("tidak ada tryout yatim setelah kegagalan", orphan.rows[0].n === 0);
await asUser(B);
const leak = await db.query("select count(*)::int n from tryout_results");
ok("pengguna B tidak melihat hasil subtes A", leak.rows[0].n === 0);


// ---- Fase 2: storage, bukti file, kuota AI, save_tryout v2 ----
await db.exec("reset role");
const bucket = await db.query("select public, file_size_limit, allowed_mime_types from storage.buckets where id='uploads'");
ok("bucket uploads privat, batas 15 MB, hanya gambar/PDF",
  bucket.rows[0].public === false && Number(bucket.rows[0].file_size_limit) === 15728640 &&
  !bucket.rows[0].allowed_mime_types.includes("text/html"));

await asUser(A);
await db.query(`insert into storage.objects (bucket_id, name) values ('uploads', '${A}/a.png')`);
await rejects("pengguna A tidak bisa menaruh objek di folder B",
  `insert into storage.objects (bucket_id, name) values ('uploads', '${B}/a.png')`);
await asUser(B);
const objSeen = await db.query("select count(*)::int n from storage.objects");
ok("pengguna B tidak melihat objek A", objSeen.rows[0].n === 0);

await asUser(A);
const f1 = await db.query(
  "insert into uploaded_files (kind, storage_path, mime_type, size_bytes, sha256) values ('tryout_screenshot', $1, 'image/png', 100, 'h1') returning id",
  [`${A}/h1.png`]);
await rejects("uploaded_files menolak path di folder pengguna lain",
  "insert into uploaded_files (kind, storage_path, mime_type, size_bytes, sha256) values ('tryout_screenshot', $1, 'image/png', 100, 'h2')",
  [`${B}/h2.png`]);
await rejects("sha256 yang sama tidak bisa diunggah dua kali",
  "insert into uploaded_files (kind, storage_path, mime_type, size_bytes, sha256) values ('tryout_screenshot', $1, 'image/png', 100, 'h1')",
  [`${A}/h1-lagi.png`]);

const r2 = await db.query(
  "select save_tryout('TO 9','2026-12-02','Platform A',610,null,$1::jsonb,$2::uuid[]) as id",
  [JSON.stringify([{ subject_id: subjRows[0].id, score: 610, correct: 10, incorrect: 5, unanswered: 5, extraction_confidence: 0.82 }]),
   `{${f1.rows[0].id}}`]);
const tf = await db.query("select count(*)::int n from tryout_files where tryout_id=$1", [r2.rows[0].id]);
ok("save_tryout v2 menautkan file bukti", tf.rows[0].n === 1);
const conf = await db.query("select extraction_confidence c, verified from tryout_results where tryout_id=$1", [r2.rows[0].id]);
ok("keyakinan ekstraksi tersimpan dan hasil ditandai terverifikasi", Number(conf.rows[0].c) === 0.82 && conf.rows[0].verified === true);
const shot = await db.query("select screenshot_file_id from tryouts where id=$1", [r2.rows[0].id]);
ok("file pertama menjadi screenshot_file_id", shot.rows[0].screenshot_file_id === f1.rows[0].id);

await asUser(B);
await rejects("pengguna B tidak bisa menautkan file milik A ke tryout-nya",
  "select save_tryout('TO B','2026-12-02',null,500,null,'[]'::jsonb,$1::uuid[])", [`{${f1.rows[0].id}}`]);

// Kuota AI
await db.exec("reset role");
await db.query("insert into ai_request_log (user_id, kind, created_at) values ($1,'extract_result', now() - interval '2 days')", [A]);
await asUser(A);
const q1 = await db.query("select reserve_ai_request('extract_result', 2) as ok");
const q2 = await db.query("select reserve_ai_request('extract_result', 2) as ok");
const q3 = await db.query("select reserve_ai_request('extract_result', 2) as ok");
ok("kuota: dua permintaan pertama lolos, ketiga ditolak (log kemarin tidak dihitung)",
  q1.rows[0].ok === true && q2.rows[0].ok === true && q3.rows[0].ok === false);
const used = await db.query("select ai_requests_today() as n");
ok("ai_requests_today menghitung hanya hari ini", used.rows[0].n === 2);
await rejects("pengguna tidak bisa menulis ai_request_log langsung",
  "insert into ai_request_log (kind) values ('curang')");
await asUser(B);
const qb = await db.query("select reserve_ai_request('extract_result', 2) as ok");
ok("kuota dihitung per pengguna", qb.rows[0].ok === true);

console.log(failed ? `\n${failed} pengujian gagal` : "\nSemua pengujian lolos");
process.exit(failed ? 1 : 0);
