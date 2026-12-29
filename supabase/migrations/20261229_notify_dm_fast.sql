-- 私信邮件要快：未读 1 分钟就发（正在看聊天的人几秒内就会标成已读，不会收到）。评论等仍是 15 分钟、每小时最多一封。
-- 上一封邮件里的私信还没看：10 分钟内的新私信合并到下一封；看过了：新私信照样 1 分钟就发。
create or replace function public.linli_mail_items() returns table(user_id uuid, kind text, item_id bigint, created_at timestamptz)
language sql stable security definer set search_path to '' as $$
  with who as (
    select f.*, exists (select 1 from public.linli_push_tokens t where t.user_id = f.user_id) as app
    from public.linli_notify_prefs f join public.linli_profiles p on p.id = f.user_id join auth.users u on u.id = f.user_id
    where p.banned_at is null and u.email_confirmed_at is not null and u.email not like 'news-%@fongbee.com' and public.linli_notify_allowed(f.user_id)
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

-- 现在该给谁发
create or replace function public.linli_mail_ready() returns table(user_id uuid, since timestamptz) language sql stable security definer set search_path to '' as $$
  select i.user_id, min(i.created_at) from public.linli_mail_items() i join public.linli_notify_prefs f on f.user_id = i.user_id
  group by i.user_id, f.last_mail_at
  having (min(i.created_at) filter (where i.kind = 'dm') < now() - interval '1 minute'
      and (f.last_mail_at is null or f.last_mail_at < now() - interval '10 minutes'
        or not exists (select 1 from public.linli_messages m where m.recipient_id = i.user_id and m.read_at is null and m.created_at <= f.last_mail_at and m.created_at > now() - interval '2 days')))
    or (min(i.created_at) filter (where i.kind = 'act') < now() - interval '15 minutes' and (f.last_mail_at is null or f.last_mail_at < now() - interval '1 hour'))
$$;

create or replace function public.linli_mail_take() returns table(user_id uuid, email text, nickname text, unsub_token uuid, prev_upto timestamptz, prev_mail timestamptz, items jsonb)
language plpgsql security definer set search_path to '' as $$
#variable_conflict use_column
declare r record; f public.linli_notify_prefs;
begin
  for r in select i.user_id as uid from public.linli_mail_ready() i order by i.since limit least(20, public.linli_mail_left()) loop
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

create or replace function public.linli_notify_tick() returns void language plpgsql security definer set search_path to '' as $$
begin
  perform public.linli_notify_prefs_fill();
  if coalesce((select v from public.linli_private_config where k = 'notify_mode'), 'off') = 'off' then return; end if;
  if public.linli_mail_left() > 0 and exists (select 1 from public.linli_mail_ready()) then perform public.linli_notify_call('unread'); end if;
end $$;
revoke all on function public.linli_mail_ready() from public, anon, authenticated;
select cron.schedule('linli-notify-unread', '* * * * *', 'select public.linli_notify_tick()');
