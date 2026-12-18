-- 推送：新私信 / 新通知时调用 Edge Function linli-push（pg_net，异步，不影响发帖速度）
create table if not exists public.linli_private_config (k text primary key, v text not null);
alter table public.linli_private_config enable row level security;
revoke all on public.linli_private_config from anon, authenticated;
insert into public.linli_private_config (k, v)
  values ('push_hook_secret', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
  on conflict (k) do nothing;

create or replace function public.linli_push_hook() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare s text; uid uuid;
begin
  uid := (to_jsonb(new) ->> case when tg_table_name = 'linli_messages' then 'recipient_id' else 'user_id' end)::uuid;
  if not exists (select 1 from public.linli_push_tokens where user_id = uid) then return new; end if; -- 没装 App 的人不用推
  select v into s from public.linli_private_config where k = 'push_hook_secret';
  if s is null then return new; end if;
  perform net.http_post(
    url := 'https://vthuysxkirpaewgudaok.supabase.co/functions/v1/linli-push',
    body := jsonb_build_object('table', tg_table_name, 'record', to_jsonb(new)),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', s),
    timeout_milliseconds := 5000);
  return new;
exception when others then
  return new; -- 推送失败绝不影响发消息
end $$;
revoke execute on function public.linli_push_hook() from public, anon, authenticated;

create trigger linli_push_msg after insert on public.linli_messages
  for each row execute function public.linli_push_hook();
create trigger linli_push_notif after insert on public.linli_notifications
  for each row execute function public.linli_push_hook();
