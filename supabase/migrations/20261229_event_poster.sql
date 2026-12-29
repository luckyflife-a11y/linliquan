-- 活动海报 AI 画图：记录谁在什么时候画过，用来限制次数（免费额度每天约 95 张，UTC 0 点重置）
create table if not exists public.linli_poster_uses (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.linli_profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists linli_poster_uses_at on public.linli_poster_uses (created_at);
create index if not exists linli_poster_uses_user on public.linli_poster_uses (user_id);
alter table public.linli_poster_uses enable row level security; -- 没有任何规则：网页读写不了，只有后台程序能用
revoke all on public.linli_poster_uses from anon, authenticated;

-- 先占一个名额再画。返回 {id, left} 或 {err: 'user' | 'site' | 'ban'}
create or replace function public.linli_poster_take(uid uuid, per_user int, per_site int)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare day0 timestamptz := date_trunc('day', now() at time zone 'utc') at time zone 'utc'; mine int; allp int; nid bigint;
begin
  perform pg_advisory_xact_lock(hashtext('linli_poster_take'));
  if not exists (select 1 from linli_profiles where id = uid and banned_at is null) then return jsonb_build_object('err', 'ban'); end if;
  select count(*) filter (where user_id = uid), count(*) into mine, allp from linli_poster_uses where created_at >= day0;
  if mine >= per_user then return jsonb_build_object('err', 'user'); end if;
  if allp >= per_site then return jsonb_build_object('err', 'site'); end if;
  insert into linli_poster_uses (user_id) values (uid) returning id into nid;
  return jsonb_build_object('id', nid, 'left', per_user - mine - 1);
end $$;
revoke all on function public.linli_poster_take(uuid, int, int) from public, anon, authenticated;
grant execute on function public.linli_poster_take(uuid, int, int) to service_role;
