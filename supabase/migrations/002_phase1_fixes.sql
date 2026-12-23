-- Fase 1: perbaikan kecil di atas 001_init.sql (001 tidak diubah).

-- 1) Deteksi duplikat tryout harus bekerja walau sumber kosong.
--    Constraint lama memperlakukan NULL sebagai berbeda, jadi duplikat tanpa sumber lolos.
alter table tryouts drop constraint tryouts_user_id_source_id_title_taken_on_key;
create unique index tryouts_unique_entry
  on tryouts (user_id, source_id, title, taken_on) nulls not distinct;

-- 2) updated_at otomatis.
create or replace function set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

create trigger tryouts_set_updated_at
  before update on tryouts
  for each row execute function set_updated_at();

-- 3) Pengguna baru otomatis punya profil dan 6 subtes UTBK-SNBT.
--    Nama subtes mengikuti mockup; bisa diubah pengguna lewat tabel subjects.
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)));

  insert into subjects (user_id, name) values
    (new.id, 'Penalaran Umum'),
    (new.id, 'Pengetahuan dan Pemahaman Umum'),
    (new.id, 'Pemahaman Bacaan dan Menulis'),
    (new.id, 'Pengetahuan Kuantitatif'),
    (new.id, 'Literasi Bahasa Indonesia'),
    (new.id, 'Literasi Bahasa Inggris'),
    (new.id, 'Penalaran Matematika');
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- 4) Integritas lintas pemilik: baris anak tidak boleh menunjuk tryout milik pengguna lain.
--    RLS hanya memeriksa user_id baris itu sendiri, bukan pemilik baris yang direferensikan.
create or replace function enforce_same_owner() returns trigger
language plpgsql as $$
declare
  parent_owner uuid;
begin
  execute format('select user_id from %I where id = $1', tg_argv[0])
    into parent_owner using (to_jsonb(new)->>tg_argv[1])::uuid;
  if parent_owner is distinct from new.user_id then
    raise exception 'referensi % bukan milik pengguna yang sama', tg_argv[0];
  end if;
  return new;
end $$;

create trigger tryout_results_same_owner_tryout
  before insert or update on tryout_results
  for each row execute function enforce_same_owner('tryouts', 'tryout_id');
create trigger tryout_results_same_owner_subject
  before insert or update on tryout_results
  for each row execute function enforce_same_owner('subjects', 'subject_id');
create trigger tryouts_same_owner_source
  before insert or update on tryouts
  for each row when (new.source_id is not null)
  execute function enforce_same_owner('tryout_sources', 'source_id');
