-- Menyimpan tryout + skor per subtes dalam satu transaksi.
-- SECURITY INVOKER: berjalan sebagai pengguna pemanggil, jadi RLS tetap berlaku.
-- Duplikat memunculkan unique_violation (23505) dari indeks tryouts_unique_entry.
create or replace function save_tryout(
  p_title text,
  p_taken_on date,
  p_source_name text,
  p_total_score numeric,
  p_notes text,
  p_results jsonb  -- [{subject_id, score, correct, incorrect, unanswered}, ...]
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

  insert into tryouts (source_id, title, taken_on, total_score, notes)
  values (v_source_id, trim(p_title), p_taken_on, p_total_score, nullif(trim(p_notes), ''))
  returning id into v_tryout_id;

  insert into tryout_results (tryout_id, subject_id, score, correct, incorrect, unanswered, verified)
  select v_tryout_id, r.subject_id, r.score, r.correct, r.incorrect, r.unanswered, true
  from jsonb_to_recordset(coalesce(p_results, '[]'::jsonb))
    as r(subject_id uuid, score numeric, correct int, incorrect int, unanswered int);

  return v_tryout_id;
end $$;

grant execute on function save_tryout(text, date, text, numeric, text, jsonb) to authenticated;
