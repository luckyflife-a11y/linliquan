-- 手机短信验证：发二手/求助、第一次私信陌生人、发起活动、认领或添加店铺之前，验证一次手机号。
-- 开关 phone_gate：off 关着（默认）/ test 只有管理员会被要求验证（用来自己测试）/ on 所有人（管理员除外）
-- 不保存完整号码：只存一段认不出原号码的标记（用来保证一个号码只能用一次）和最后两位数字。
create table if not exists public.linli_phones (
  user_id uuid primary key references public.linli_profiles(id) on delete cascade,
  phone_mark text unique,          -- 管理员手动通过的没有
  last2 text,
  method text not null default 'sms' check (method in ('sms', 'manual')),
  verified_at timestamptz not null default now(),
  verified_by uuid
);
create table if not exists public.linli_phone_sends (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.linli_profiles(id) on delete cascade,
  phone_mark text not null,
  checks int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists linli_phone_sends_at on public.linli_phone_sends (created_at);
create index if not exists linli_phone_sends_user on public.linli_phone_sends (user_id, id desc);
-- 被封的账号删号后，号码标记留在这里，不能再用来开新号
create table if not exists public.linli_phone_bans (phone_mark text primary key, created_at timestamptz not null default now());
alter table public.linli_phones enable row level security;
alter table public.linli_phone_sends enable row level security;
alter table public.linli_phone_bans enable row level security; -- 三张表都没有规则：网页读写不了
revoke all on public.linli_phones, public.linli_phone_sends, public.linli_phone_bans from anon, authenticated;

insert into public.linli_private_config(k, v) values ('phone_pepper', encode(extensions.gen_random_bytes(32), 'hex')) on conflict (k) do nothing;
insert into public.linli_settings(key, value) values ('phone_gate', '"off"'::jsonb) on conflict (key) do nothing;

create or replace function public.linli_phone_mark(p_phone text) returns text
language sql stable security definer set search_path = public as $$
  select encode(extensions.hmac(p_phone, (select v from linli_private_config where k = 'phone_pepper'), 'sha256'), 'hex');
$$;

-- 这个人现在要不要先验证
create or replace function public.linli_phone_needed() returns boolean
language plpgsql stable security definer set search_path = public as $$
declare m text; adm boolean;
begin
  if auth.uid() is null or coalesce(auth.role(), '') <> 'authenticated' then return false; end if;
  select value #>> '{}' into m from linli_settings where key = 'phone_gate';
  if coalesce(m, 'off') not in ('on', 'test') then return false; end if;
  adm := linli_is_admin();
  if (m = 'on' and adm) or (m = 'test' and not adm) then return false; end if;
  return not exists (select 1 from linli_phones where user_id = auth.uid());
end $$;

create or replace function public.linli_phone_gate() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'linli_posts' then
    if new.category not in ('二手', '求助') then return new; end if;
    if tg_op = 'UPDATE' and old.category in ('二手', '求助') then return new; end if;
  elsif tg_table_name = 'linli_messages' then
    if exists (select 1 from linli_messages where (sender_id = new.recipient_id and recipient_id = new.sender_id)
      or (sender_id = new.sender_id and recipient_id = new.recipient_id)) then return new; end if; -- 已经聊过，不是陌生人
  end if;
  if linli_phone_needed() then raise exception 'need_phone' using errcode = 'P0001'; end if;
  return new;
end $$;
drop trigger if exists linli_phone_gate on public.linli_posts;
create trigger linli_phone_gate before insert or update of category on public.linli_posts for each row execute function public.linli_phone_gate();
drop trigger if exists linli_phone_gate on public.linli_messages;
create trigger linli_phone_gate before insert on public.linli_messages for each row execute function public.linli_phone_gate();
drop trigger if exists linli_phone_gate on public.linli_events;
create trigger linli_phone_gate before insert on public.linli_events for each row execute function public.linli_phone_gate();
drop trigger if exists linli_phone_gate on public.linli_businesses;
create trigger linli_phone_gate before insert on public.linli_businesses for each row execute function public.linli_phone_gate();
drop trigger if exists linli_phone_gate on public.linli_biz_claims;
create trigger linli_phone_gate before insert on public.linli_biz_claims for each row execute function public.linli_phone_gate();

-- “已验证手机”标记。值永远按 linli_phones 算，用户自己改不了
alter table public.linli_profiles add column if not exists phone_ok boolean not null default false;
create or replace function public.linli_phone_ok_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin new.phone_ok := exists (select 1 from linli_phones where user_id = new.id); return new; end $$;
drop trigger if exists linli_phone_ok_guard on public.linli_profiles;
create trigger linli_phone_ok_guard before insert or update on public.linli_profiles for each row execute function public.linli_phone_ok_guard();
create or replace function public.linli_phone_sync() returns trigger
language plpgsql security definer set search_path = public as $$
begin update linli_profiles set phone_ok = phone_ok where id = coalesce(new.user_id, old.user_id); return null; end $$;
drop trigger if exists linli_phone_sync on public.linli_phones;
create trigger linli_phone_sync after insert or delete on public.linli_phones for each row execute function public.linli_phone_sync();

create or replace function public.linli_phone_keep_ban() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.banned_at is not null then
    insert into linli_phone_bans(phone_mark) select phone_mark from linli_phones where user_id = old.id and phone_mark is not null on conflict do nothing;
  end if;
  return old;
end $$;
drop trigger if exists linli_phone_keep_ban on public.linli_profiles;
create trigger linli_phone_keep_ban before delete on public.linli_profiles for each row execute function public.linli_phone_keep_ban();

-- ---------- 下面三个只有后台程序能调用 ----------
-- 发短信前先占名额：{id} 或 {err: off|ban|done|wait|user|phone|site}
create or replace function public.linli_phone_take(uid uuid, p_phone text, per_user int, per_phone int, per_site int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m text; adm boolean; mark text := linli_phone_mark(p_phone); mine int; same int; allp int; last_at timestamptz; nid bigint;
begin
  perform pg_advisory_xact_lock(hashtext('linli_phone_take'));
  select value #>> '{}' into m from linli_settings where key = 'phone_gate';
  adm := exists (select 1 from linli_admins where user_id = uid);
  if not (coalesce(m, 'off') = 'on' or (coalesce(m, 'off') = 'test' and adm)) then return '{"err":"off"}'; end if;
  if not exists (select 1 from linli_profiles where id = uid and banned_at is null) then return '{"err":"ban"}'; end if;
  if exists (select 1 from linli_phones where user_id = uid) then return '{"err":"done"}'; end if;
  delete from linli_phone_sends where created_at < now() - interval '2 days';
  select count(*) filter (where user_id = uid), count(*) filter (where phone_mark = mark), count(*), max(created_at) filter (where user_id = uid)
    into mine, same, allp, last_at from linli_phone_sends where created_at > now() - interval '1 day';
  if last_at > now() - interval '50 seconds' then return '{"err":"wait"}'; end if;
  if mine >= per_user then return '{"err":"user"}'; end if;
  if same >= per_phone then return '{"err":"phone"}'; end if;
  if allp >= per_site then return '{"err":"site"}'; end if;
  insert into linli_phone_sends(user_id, phone_mark) values (uid, mark) returning id into nid;
  return jsonb_build_object('id', nid);
end $$;
-- 核对验证码前：只能核对自己刚刚发过的号码，每条短信最多试 5 次
create or replace function public.linli_phone_try(uid uuid, p_phone text) returns text
language plpgsql security definer set search_path = public as $$
declare s linli_phone_sends;
begin
  select * into s from linli_phone_sends where user_id = uid order by id desc limit 1 for update;
  if s.id is null or s.phone_mark <> linli_phone_mark(p_phone) or s.created_at < now() - interval '10 minutes' then return 'old'; end if;
  if s.checks >= 5 then return 'tries'; end if;
  update linli_phone_sends set checks = checks + 1 where id = s.id;
  return 'ok';
end $$;
-- 验证码对了：记下来。号码已经用过或被封过，返回 used
create or replace function public.linli_phone_done(uid uuid, p_phone text) returns text
language plpgsql security definer set search_path = public as $$
declare mark text := linli_phone_mark(p_phone);
begin
  if exists (select 1 from linli_phones where user_id = uid) then return 'ok'; end if;
  if exists (select 1 from linli_phone_bans where phone_mark = mark) then return 'used'; end if;
  insert into linli_phones(user_id, phone_mark, last2) values (uid, mark, right(p_phone, 2));
  return 'ok';
exception when unique_violation then return 'used';
end $$;

-- ---------- 用户自己和管理员 ----------
create or replace function public.linli_my_phone() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('last2', last2, 'method', method) from linli_phones where user_id = auth.uid();
$$;
create or replace function public.linli_admin_phones() returns table (user_id uuid, method text, verified_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not linli_is_admin() then raise exception '只有管理员可以查看'; end if;
  return query select p.user_id, p.method, p.verified_at from linli_phones p;
end $$;
create or replace function public.linli_admin_set_phone(target uuid, pass boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not linli_is_admin() then raise exception '只有管理员可以操作'; end if;
  if pass then insert into linli_phones(user_id, method, verified_by) values (target, 'manual', auth.uid()) on conflict (user_id) do nothing;
  else delete from linli_phones where user_id = target; end if;
end $$;

revoke all on function public.linli_phone_mark(text), public.linli_phone_needed(), public.linli_phone_gate(), public.linli_phone_ok_guard(), public.linli_phone_sync(), public.linli_phone_keep_ban(),
  public.linli_phone_take(uuid, text, int, int, int), public.linli_phone_try(uuid, text), public.linli_phone_done(uuid, text),
  public.linli_my_phone(), public.linli_admin_phones(), public.linli_admin_set_phone(uuid, boolean) from public, anon, authenticated;
grant execute on function public.linli_phone_take(uuid, text, int, int, int), public.linli_phone_try(uuid, text), public.linli_phone_done(uuid, text) to service_role;
grant execute on function public.linli_my_phone(), public.linli_admin_phones(), public.linli_admin_set_phone(uuid, boolean) to authenticated;
