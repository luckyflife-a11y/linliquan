-- 线上活动的链接单独存一张表：只有登录的人能看到，防止会议链接被陌生人和机器人拿到
create table if not exists public.linli_event_links (
  event_id bigint primary key references public.linli_events(id) on delete cascade,
  url text not null check (char_length(url) <= 1000 and url ~ '^https://[^\s<>"]+$')
);
alter table public.linli_event_links enable row level security;
revoke all on public.linli_event_links from anon, authenticated;
grant select, insert, update, delete on public.linli_event_links to authenticated;
create policy "links read signed in" on public.linli_event_links for select to authenticated using (true);
create policy "links insert own event" on public.linli_event_links for insert to authenticated
  with check (exists (select 1 from public.linli_events e where e.id = event_id and e.created_by = (select auth.uid())));
create policy "links update own event" on public.linli_event_links for update to authenticated
  using (exists (select 1 from public.linli_events e where e.id = event_id and e.created_by = (select auth.uid())))
  with check (exists (select 1 from public.linli_events e where e.id = event_id and e.created_by = (select auth.uid())));
create policy "links delete own event" on public.linli_event_links for delete to authenticated
  using (exists (select 1 from public.linli_events e where e.id = event_id and e.created_by = (select auth.uid())));
create policy "not banned insert" on public.linli_event_links as restrictive for insert to authenticated with check (not public.linli_is_banned());
create policy "not banned update" on public.linli_event_links as restrictive for update to authenticated using (not public.linli_is_banned());
