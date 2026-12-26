create table if not exists module_answers (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  path text not null check (split_part(path, '/', 1) = user_id::text),
  data jsonb not null,
  primary key (user_id, path)
);
alter table module_answers enable row level security;
create policy "module_answers_own" on module_answers for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on module_answers to authenticated;
