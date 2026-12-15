-- 网站功能开关（管理后台 → 功能开关）。只新增表，不改动已有数据。
create table if not exists public.linli_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);
alter table public.linli_settings enable row level security;
create policy "settings readable by all" on public.linli_settings for select to anon, authenticated using (true);
create policy "settings update by admins" on public.linli_settings for update to authenticated using (public.linli_is_admin()) with check (public.linli_is_admin());
create policy "settings insert by admins" on public.linli_settings for insert to authenticated with check (public.linli_is_admin());
grant select on public.linli_settings to anon, authenticated;
grant insert, update on public.linli_settings to authenticated;
insert into public.linli_settings(key, value) values ('watch_enabled', 'false'::jsonb) on conflict (key) do nothing;
