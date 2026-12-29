-- 通知设置 + 邮件提醒 + 新帖汇总。
-- 总开关在 linli_private_config：notify_mode = off（不发）/ test（只发给 notify_test_user）/ on（所有人）。
create table if not exists public.linli_notify_prefs (
  user_id uuid primary key references public.linli_profiles(id) on delete cascade,
  push_dm boolean not null default true, push_act boolean not null default true, push_new boolean not null default true,
  mail_dm boolean not null default true, mail_act boolean not null default true, mail_new boolean not null default true,
  unsub_token uuid not null default gen_random_uuid() unique,
  mail_upto timestamptz not null default now(),   -- 这个时间以前的未读，已经发过邮件或不用再发
  last_mail_at timestamptz, last_push_new timestamptz, last_mail_new timestamptz,
  created_at timestamptz not null default now()
);
alter table public.linli_notify_prefs enable row level security;
revoke all on public.linli_notify_prefs from anon, authenticated;
-- 用户只能看和改自己的六个开关；退订暗号和发送记录看不到
grant select (user_id, push_dm, push_act, push_new, mail_dm, mail_act, mail_new) on public.linli_notify_prefs to authenticated;
grant insert (user_id, push_dm, push_act, push_new, mail_dm, mail_act, mail_new) on public.linli_notify_prefs to authenticated;
grant update (user_id, push_dm, push_act, push_new, mail_dm, mail_act, mail_new) on public.linli_notify_prefs to authenticated;
grant select, insert, update, delete on public.linli_notify_prefs to service_role;
create policy "own prefs read" on public.linli_notify_prefs for select to authenticated using (user_id = (select auth.uid()));
create policy "own prefs insert" on public.linli_notify_prefs for insert to authenticated with check (user_id = (select auth.uid()));
create policy "own prefs update" on public.linli_notify_prefs for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- 发过的邮件（不存邮箱和内容），用来控制每天的数量
create table if not exists public.linli_mail_log (
  id bigint generated always as identity primary key,
  user_id uuid references public.linli_profiles(id) on delete set null,
  kind text not null, ok boolean not null, note text, created_at timestamptz not null default now()
);
create index if not exists linli_mail_log_time on public.linli_mail_log(created_at);
alter table public.linli_mail_log enable row level security;
revoke all on public.linli_mail_log from anon, authenticated;
grant select, insert, delete on public.linli_mail_log to service_role;

insert into public.linli_private_config(k, v) values ('notify_secret', encode(extensions.gen_random_bytes(24), 'hex')), ('notify_mode', 'off') on conflict (k) do nothing;

-- 总开关现在让不让发给这个人
create or replace function public.linli_notify_allowed(p_user uuid) returns boolean language sql stable security definer set search_path to '' as $$
  select case (select v from public.linli_private_config where k = 'notify_mode')
    when 'on' then true
    when 'test' then p_user::text = (select v from public.linli_private_config where k = 'notify_test_user')
    else false end
$$;

-- 今天还能发几封提醒邮件：免费额度每天 100 封，留 30 封给注册和找回密码
create or replace function public.linli_mail_left() returns int language sql stable security definer set search_path to '' as $$
  select greatest(0, 70 - (select count(*) from public.linli_mail_log where ok and created_at > now() - interval '24 hours'))::int
$$;

-- 该用邮件提醒的未读：App 收不到（没装、关了通知、或关了这一类）、最近两天、还没发过
create or replace function public.linli_mail_items() returns table(user_id uuid, kind text, item_id bigint, created_at timestamptz)
language sql stable security definer set search_path to '' as $$
  with who as (
    select f.*, exists (select 1 from public.linli_push_tokens t where t.user_id = f.user_id) as app
    from public.linli_notify_prefs f join public.linli_profiles p on p.id = f.user_id join auth.users u on u.id = f.user_id
    where p.banned_at is null and u.email_confirmed_at is not null and u.email not like 'news-%@fongbee.com'
      and (f.last_mail_at is null or f.last_mail_at < now() - interval '1 hour') and public.linli_notify_allowed(f.user_id)
  )
  select w.user_id, 'dm', m.id, m.created_at from who w join public.linli_messages m on m.recipient_id = w.user_id
    where w.mail_dm and not (w.app and w.push_dm) and m.read_at is null and m.created_at > w.mail_upto and m.created_at > now() - interval '2 days'
      and not exists (select 1 from public.linli_blocks b where b.blocker_id = w.user_id and b.blocked_id = m.sender_id)
  union all
  select w.user_id, 'act', n.id, n.created_at from who w join public.linli_notifications n on n.user_id = w.user_id
    where w.mail_act and not (w.app and w.push_act) and n.read_at is null and n.created_at > w.mail_upto and n.created_at > now() - interval '2 days'
      and n.type in ('comment', 'reply', 'rsvp', 'group_request', 'group_approved', 'claim_ok', 'claim_no')
      and not exists (select 1 from public.linli_blocks b where b.blocker_id = w.user_id and b.blocked_id = n.actor_id)
$$;

-- 领走要发的邮件：最早一条未读满 15 分钟，就把这个人所有未读合成一封。领走就记下时间，不会重复发。
create or replace function public.linli_mail_take() returns table(user_id uuid, email text, nickname text, unsub_token uuid, prev_upto timestamptz, prev_mail timestamptz, items jsonb)
language plpgsql security definer set search_path to '' as $$
#variable_conflict use_column
declare r record; f public.linli_notify_prefs;
begin
  for r in select i.user_id as uid from public.linli_mail_items() i group by i.user_id having min(i.created_at) < now() - interval '15 minutes' order by min(i.created_at) limit least(20, public.linli_mail_left()) loop
    select * into f from public.linli_notify_prefs x where x.user_id = r.uid for update skip locked;
    continue when not found;
    select jsonb_agg(z.j order by z.at) into items from (
      select i.created_at as at, jsonb_build_object('type', 'dm', 'who', p.nickname, 'actor', m.sender_id) as j
        from public.linli_mail_items() i join public.linli_messages m on i.kind = 'dm' and m.id = i.item_id join public.linli_profiles p on p.id = m.sender_id where i.user_id = r.uid
      union all
      select i.created_at, jsonb_build_object('type', n.type, 'who', p.nickname, 'post', n.post_id, 'event', n.event_id, 'group', n.group_id, 'biz', n.business_id,
          'title', coalesce(o.title, e.title, g.name, b.name), 'text', left(c.content, 300))
        from public.linli_mail_items() i join public.linli_notifications n on i.kind = 'act' and n.id = i.item_id left join public.linli_profiles p on p.id = n.actor_id
        left join public.linli_posts o on o.id = n.post_id left join public.linli_events e on e.id = n.event_id left join public.linli_groups g on g.id = n.group_id
        left join public.linli_businesses b on b.id = n.business_id left join public.linli_comments c on c.id = n.comment_id where i.user_id = r.uid) z;
    continue when items is null; -- 另一个进程刚发过
    select u.email::text, p.nickname into email, nickname from auth.users u join public.linli_profiles p on p.id = u.id where u.id = r.uid;
    user_id := r.uid; unsub_token := f.unsub_token; prev_upto := f.mail_upto; prev_mail := f.last_mail_at;
    update public.linli_notify_prefs x set mail_upto = now(), last_mail_at = now() where x.user_id = r.uid;
    return next;
  end loop;
end $$;

-- 新帖汇总该发给谁。程序再按每个人当地时间决定现在发不发。
create or replace function public.linli_digest_people() returns table(user_id uuid, email text, nickname text, neighborhood text, unsub_token uuid, via text, last_at timestamptz)
language sql stable security definer set search_path to '' as $$
  select f.user_id, u.email::text, p.nickname, p.neighborhood, f.unsub_token, x.via, case x.via when 'push' then f.last_push_new else f.last_mail_new end
  from public.linli_notify_prefs f join public.linli_profiles p on p.id = f.user_id join auth.users u on u.id = f.user_id
  cross join lateral (select case when f.push_new and exists (select 1 from public.linli_push_tokens t where t.user_id = f.user_id) then 'push' when f.mail_new then 'mail' end as via) x
  where x.via is not null and p.banned_at is null and p.neighborhood <> '未填写' and u.email_confirmed_at is not null and u.email not like 'news-%@fongbee.com'
    and public.linli_notify_allowed(f.user_id)
$$;

-- 邮件里的退订：不用登录，凭邮件里的暗号
create or replace function public.linli_unsubscribe(p_token uuid, p_kind text) returns boolean language plpgsql security definer set search_path to '' as $$
begin
  update public.linli_notify_prefs set mail_dm = mail_dm and p_kind not in ('dm', 'all'), mail_act = mail_act and p_kind not in ('act', 'all'), mail_new = mail_new and p_kind not in ('new', 'all')
    where unsub_token = p_token and p_kind in ('dm', 'act', 'new', 'all');
  return found;
end $$;

-- 每个用户都有一行设置（默认全开）
create or replace function public.linli_notify_prefs_fill() returns void language sql security definer set search_path to '' as $$
  insert into public.linli_notify_prefs(user_id) select id from public.linli_profiles p where not exists (select 1 from public.linli_notify_prefs f where f.user_id = p.id) on conflict do nothing
$$;

create or replace function public.linli_notify_call(p_job text) returns void language plpgsql security definer set search_path to '' as $$
declare s text;
begin
  select v into s from public.linli_private_config where k = 'notify_secret';
  perform net.http_post(url := 'https://vthuysxkirpaewgudaok.supabase.co/functions/v1/linli-notify', body := jsonb_build_object('job', p_job),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-notify-secret', s), timeout_milliseconds := 60000);
end $$;

-- 定时任务：每 5 分钟看有没有要发的未读邮件；每小时看有没有人到了收汇总的时间
create or replace function public.linli_notify_tick() returns void language plpgsql security definer set search_path to '' as $$
begin
  perform public.linli_notify_prefs_fill();
  if coalesce((select v from public.linli_private_config where k = 'notify_mode'), 'off') = 'off' then return; end if;
  if public.linli_mail_left() > 0 and exists (select 1 from public.linli_mail_items() i where i.created_at < now() - interval '15 minutes') then perform public.linli_notify_call('unread'); end if;
end $$;
create or replace function public.linli_notify_digest_tick() returns void language plpgsql security definer set search_path to '' as $$
begin
  delete from public.linli_mail_log where created_at < now() - interval '90 days';
  if exists (select 1 from public.linli_digest_people()) then perform public.linli_notify_call('digest'); end if;
end $$;

-- App 推送也听开关的
create or replace function public.linli_push_hook() returns trigger language plpgsql security definer set search_path to 'public', 'extensions' as $function$
declare s text; uid uuid; dm boolean := tg_table_name = 'linli_messages';
begin
  uid := (to_jsonb(new) ->> case when dm then 'recipient_id' else 'user_id' end)::uuid;
  if not exists (select 1 from public.linli_push_tokens where user_id = uid) then return new; end if;
  if exists (select 1 from public.linli_notify_prefs where user_id = uid and not case when dm then push_dm else push_act end) then return new; end if;
  select v into s from public.linli_private_config where k = 'push_hook_secret';
  if s is null then return new; end if;
  perform net.http_post(
    url := 'https://vthuysxkirpaewgudaok.supabase.co/functions/v1/linli-push',
    body := jsonb_build_object('table', tg_table_name, 'record', to_jsonb(new)),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', s),
    timeout_milliseconds := 5000);
  return new;
exception when others then
  return new;
end $function$;

revoke all on function public.linli_notify_allowed(uuid), public.linli_mail_left(), public.linli_mail_items(), public.linli_mail_take(), public.linli_digest_people(), public.linli_unsubscribe(uuid, text),
  public.linli_notify_prefs_fill(), public.linli_notify_call(text), public.linli_notify_tick(), public.linli_notify_digest_tick() from public, anon, authenticated;
grant execute on function public.linli_mail_left(), public.linli_mail_take(), public.linli_digest_people() to service_role;
grant execute on function public.linli_unsubscribe(uuid, text) to anon, authenticated, service_role;

select public.linli_notify_prefs_fill();
select cron.schedule('linli-notify-unread', '*/5 * * * *', 'select public.linli_notify_tick()');
select cron.schedule('linli-notify-digest', '7 * * * *', 'select public.linli_notify_digest_tick()');
