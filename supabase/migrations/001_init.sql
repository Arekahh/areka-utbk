-- Areka UTBK Intelligence: skema awal (Supabase / PostgreSQL)
-- Jalankan sebagai supabase/migrations/001_init.sql

create extension if not exists pgcrypto;

create type answer_status as enum ('correct', 'incorrect', 'unanswered', 'unknown');
create type error_type as enum ('conceptual', 'calculation', 'misread', 'knowledge_gap', 'careless', 'time_management', 'other_uncertain');
create type verification_status as enum ('unverified', 'auto_matched', 'needs_review', 'verified');
create type explanation_source as enum ('source_pdf', 'ai_generated', 'manual');
create type file_kind as enum ('tryout_screenshot', 'answer_screenshot', 'question_pdf', 'other');
create type sync_status as enum ('pending', 'synced', 'conflict', 'error');

-- Profil dan pengaturan penyedia AI (satu baris per pengguna)
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  ai_provider text not null default 'gemini' check (ai_provider in ('gemini', 'openai')),
  ai_model text,
  created_at timestamptz not null default now()
);

-- Referensi yang bisa dikonfigurasi
create table tryout_sources (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

create table subjects (  -- subtes UTBK
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  unique (user_id, name)
);

create table topics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  subject_id uuid not null references subjects(id) on delete cascade,
  name text not null,
  unique (subject_id, name)
);

create table subtopics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  topic_id uuid not null references topics(id) on delete cascade,
  name text not null,
  unique (topic_id, name)
);

-- File asli (screenshot, PDF). Hash mencegah unggahan ganda dan pemrosesan ulang.
create table uploaded_files (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind file_kind not null,
  storage_path text not null,
  original_name text,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  sha256 text not null,
  created_at timestamptz not null default now(),
  unique (user_id, sha256)
);

create table tryouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  source_id uuid references tryout_sources(id) on delete set null,
  title text not null,
  taken_on date not null,
  total_score numeric,
  screenshot_file_id uuid references uploaded_files(id) on delete set null,
  pdf_file_id uuid references uploaded_files(id) on delete set null,
  notes text,
  notion_page_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, source_id, title, taken_on)  -- deteksi duplikat
);

create table tryout_results (  -- skor per subtes
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tryout_id uuid not null references tryouts(id) on delete cascade,
  subject_id uuid not null references subjects(id) on delete cascade,
  score numeric,
  correct int check (correct >= 0),
  incorrect int check (incorrect >= 0),
  unanswered int check (unanswered >= 0),
  extraction_confidence numeric check (extraction_confidence between 0 and 1),
  verified boolean not null default false,
  unique (tryout_id, subject_id)
);

create table questions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tryout_id uuid references tryouts(id) on delete set null,
  number int,
  body text not null,
  subject_id uuid references subjects(id) on delete set null,
  topic_id uuid references topics(id) on delete set null,
  subtopic_id uuid references subtopics(id) on delete set null,
  difficulty smallint check (difficulty between 1 and 5),
  origin text not null default 'imported' check (origin in ('imported', 'ai_generated')),
  validated boolean not null default true,
  source_file_id uuid references uploaded_files(id) on delete set null,
  source_page int,
  content_hash text,
  duplicate_of uuid references questions(id) on delete set null,  -- duplikat dikonfirmasi manual
  created_at timestamptz not null default now(),
  unique (tryout_id, number)
);

create table answer_choices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  question_id uuid not null references questions(id) on delete cascade,
  label text not null,
  body text not null,
  is_correct boolean,  -- null = kunci tidak diketahui
  unique (question_id, label)
);

create table explanations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  question_id uuid not null references questions(id) on delete cascade,
  source explanation_source not null,
  body text not null,
  created_at timestamptz not null default now()
);

create table review_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tryout_id uuid references tryouts(id) on delete set null,
  title text,
  status text not null default 'active' check (status in ('active', 'paused', 'finished')),
  time_limit_seconds int,
  remaining_seconds int,
  started_at timestamptz not null default now(),
  ended_at timestamptz
);

create table quiz_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  config jsonb not null default '{}',
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  score numeric
);

create table quiz_items (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  quiz_session_id uuid not null references quiz_sessions(id) on delete cascade,
  question_id uuid not null references questions(id) on delete cascade,
  position int not null,
  primary key (quiz_session_id, question_id)
);

create table question_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  question_id uuid not null references questions(id) on delete cascade,
  tryout_id uuid references tryouts(id) on delete set null,
  quiz_session_id uuid references quiz_sessions(id) on delete set null,
  review_session_id uuid references review_sessions(id) on delete set null,
  chosen_label text,
  status answer_status not null default 'unknown',
  error error_type,                 -- kosongkan kalau bukti belum cukup
  error_confidence numeric check (error_confidence between 0 and 1),
  verification verification_status not null default 'unverified',
  seconds_spent int,
  attempted_at timestamptz not null default now(),
  check (error is null or status = 'incorrect')
);

create table whiteboard_data (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  review_session_id uuid not null references review_sessions(id) on delete cascade,
  question_id uuid not null references questions(id) on delete cascade,
  strokes jsonb not null default '[]',
  updated_at timestamptz not null default now(),
  unique (review_session_id, question_id)
);

create table bookmarks (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  question_id uuid not null references questions(id) on delete cascade,
  kind text not null default 'bookmark' check (kind in ('bookmark', 'review_later')),
  created_at timestamptz not null default now(),
  primary key (user_id, question_id, kind)
);

-- Cache hasil AI + pencatatan biaya
create table ai_analysis_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tryout_id uuid references tryouts(id) on delete cascade,
  file_id uuid references uploaded_files(id) on delete set null,
  kind text not null,               -- misal: extract_result, parse_pdf, review_question
  provider text not null,
  model text not null,
  input_hash text not null,
  result jsonb not null,
  input_tokens int,
  output_tokens int,
  est_cost_usd numeric,
  created_at timestamptz not null default now(),
  unique (user_id, kind, provider, model, input_hash)
);

-- Notion
create table notion_connections (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  database_id text,
  field_mapping jsonb not null default '{}',
  last_synced_at timestamptz,
  enabled boolean not null default false
);

create table notion_sync_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tryout_id uuid references tryouts(id) on delete cascade,
  notion_page_id text not null,
  direction text not null check (direction in ('import', 'export')),
  status sync_status not null default 'pending',
  last_synced_at timestamptz,
  last_error text,
  conflict_payload jsonb,
  unique (user_id, notion_page_id)
);

-- Indeks untuk query dasbor dan analitik
create index on tryouts (user_id, taken_on desc);
create index on tryout_results (tryout_id);
create index on questions (user_id, subject_id, topic_id);
create index on questions (user_id, content_hash);
create index on question_attempts (user_id, question_id, attempted_at desc);
create index on question_attempts (user_id, status);
create index on ai_analysis_records (user_id, created_at desc);

-- Row Level Security: setiap tabel hanya bisa diakses pemiliknya
alter table profiles enable row level security;
create policy "owner" on profiles for all using (id = auth.uid()) with check (id = auth.uid());

do $$
declare t text;
begin
  foreach t in array array[
    'tryout_sources','subjects','topics','subtopics','uploaded_files','tryouts','tryout_results',
    'questions','answer_choices','explanations','review_sessions','quiz_sessions','quiz_items',
    'question_attempts','whiteboard_data','bookmarks','ai_analysis_records','notion_connections',
    'notion_sync_records'
  ] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy "owner" on %I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;
