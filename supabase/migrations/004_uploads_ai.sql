-- Fase 2 (bagian 1): unggahan, bukti file tryout, kuota AI.

-- 1) Bucket privat. Batas ukuran dan tipe file ditegakkan oleh Storage, bukan hanya oleh browser.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('uploads', 'uploads', false, 15728640,
        array['image/png', 'image/jpeg', 'image/webp', 'application/pdf'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Setiap pengguna hanya boleh menyentuh objek di folder bernama user id-nya sendiri.
create policy "uploads_select_own" on storage.objects for select to authenticated
  using (bucket_id = 'uploads' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "uploads_insert_own" on storage.objects for insert to authenticated
  with check (bucket_id = 'uploads' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "uploads_delete_own" on storage.objects for delete to authenticated
  using (bucket_id = 'uploads' and (storage.foldername(name))[1] = auth.uid()::text);

-- Baris uploaded_files tidak boleh menunjuk ke folder pengguna lain.
alter table uploaded_files
  add constraint uploaded_files_path_own_folder
  check (storage_path like user_id::text || '/%');

-- 2) Satu tryout bisa punya banyak file bukti (skema lama hanya menyimpan satu screenshot_file_id).
create table tryout_files (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tryout_id uuid not null references tryouts(id) on delete cascade,
  file_id uuid not null references uploaded_files(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (tryout_id, file_id)
);
create index on tryout_files (user_id, file_id);
alter table tryout_files enable row level security;
create policy "owner" on tryout_files for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create trigger tryout_files_same_owner_tryout
  before insert or update on tryout_files
  for each row execute function enforce_same_owner('tryouts', 'tryout_id');
create trigger tryout_files_same_owner_file
  before insert or update on tryout_files
  for each row execute function enforce_same_owner('uploaded_files', 'file_id');

-- 3) Kuota permintaan AI. Dicatat SEBELUM memanggil penyedia, jadi panggilan yang gagal pun terhitung.
create table ai_request_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null,
  created_at timestamptz not null default now()
);
create index on ai_request_log (user_id, created_at desc);
alter table ai_request_log enable row level security;
-- Hanya boleh membaca. Penulisan lewat reserve_ai_request() agar kuota tidak bisa dilewati.
create policy "owner_read" on ai_request_log for select using (user_id = auth.uid());

-- Mengembalikan true dan mencatat bila kuota hari ini (zona Jakarta) masih ada.
-- Kunci advisory per pengguna mencegah dua permintaan serentak sama-sama lolos di batas.
create or replace function reserve_ai_request(p_kind text, p_daily_limit int)
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_day_start timestamptz := date_trunc('day', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta';
  v_used int;
begin
  if v_uid is null then
    raise exception 'tidak terautentikasi' using errcode = '28000';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text, 0));
  select count(*) into v_used from ai_request_log where user_id = v_uid and created_at >= v_day_start;
  if v_used >= p_daily_limit then
    return false;
  end if;
  insert into ai_request_log (user_id, kind) values (v_uid, p_kind);
  return true;
end $$;
revoke all on function reserve_ai_request(text, int) from public;
grant execute on function reserve_ai_request(text, int) to authenticated;

create or replace function ai_requests_today() returns int
language sql stable security invoker set search_path = public as $$
  select count(*)::int from ai_request_log
  where user_id = auth.uid()
    and created_at >= date_trunc('day', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta'
$$;
grant execute on function ai_requests_today() to authenticated;

-- 4) save_tryout v2: menerima file bukti dan keyakinan ekstraksi per subtes.
drop function save_tryout(text, date, text, numeric, text, jsonb);

create function save_tryout(
  p_title text,
  p_taken_on date,
  p_source_name text,
  p_total_score numeric,
  p_notes text,
  p_results jsonb,           -- [{subject_id, score, correct, incorrect, unanswered, extraction_confidence}, ...]
  p_file_ids uuid[] default '{}'
) returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  v_source_id uuid;
  v_tryout_id uuid;
begin
  if auth.uid() is null then
    raise exception 'tidak terautentikasi' using errcode = '28000';
  end if;

  if nullif(trim(p_source_name), '') is not null then
    insert into tryout_sources (name) values (trim(p_source_name))
    on conflict (user_id, name) do update set name = excluded.name
    returning id into v_source_id;
  end if;

  insert into tryouts (source_id, title, taken_on, total_score, notes, screenshot_file_id)
  values (v_source_id, trim(p_title), p_taken_on, p_total_score, nullif(trim(p_notes), ''),
          case when coalesce(array_length(p_file_ids, 1), 0) > 0 then p_file_ids[1] end)
  returning id into v_tryout_id;

  insert into tryout_results (tryout_id, subject_id, score, correct, incorrect, unanswered, extraction_confidence, verified)
  select v_tryout_id, r.subject_id, r.score, r.correct, r.incorrect, r.unanswered, r.extraction_confidence, true
  from jsonb_to_recordset(coalesce(p_results, '[]'::jsonb))
    as r(subject_id uuid, score numeric, correct int, incorrect int, unanswered int, extraction_confidence numeric);

  insert into tryout_files (tryout_id, file_id)
  select v_tryout_id, f from unnest(coalesce(p_file_ids, '{}')) as f
  on conflict do nothing;

  return v_tryout_id;
end $$;

grant execute on function save_tryout(text, date, text, numeric, text, jsonb, uuid[]) to authenticated;
