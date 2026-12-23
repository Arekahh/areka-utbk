create table if not exists module_strokes (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  path text not null check (split_part(path, '/', 1) = user_id::text),
  page int not null check (page > 0),
  strokes jsonb not null default '[]',
  primary key (user_id, path, page)
);
alter table module_strokes enable row level security;
create policy "module_strokes_own" on module_strokes for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on module_strokes to authenticated;
