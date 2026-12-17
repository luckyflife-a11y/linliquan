-- 小组管理：组长 / 管理员 / 审核加入 / 禁止名单 / 管理记录（2026-12-17）
-- 规则：创建者 = 组长；created_by 为空的小组（网站预设的）由网站管理员当组长。
-- 网站管理员（linli_admins）对所有小组都有最终决定权。

alter table linli_groups add column if not exists join_mode text not null default 'open';
alter table linli_groups drop constraint if exists linli_groups_join_mode_chk;
alter table linli_groups add constraint linli_groups_join_mode_chk check (join_mode in ('open','approval'));
alter table linli_groups add column if not exists rules text check (char_length(rules) <= 2000);

alter table linli_group_members add column if not exists role text not null default 'member';
alter table linli_group_members drop constraint if exists linli_group_members_role_chk;
alter table linli_group_members add constraint linli_group_members_role_chk check (role in ('member','admin'));

create table if not exists linli_group_requests (
  group_id bigint not null references linli_groups(id) on delete cascade,
  user_id uuid not null references linli_profiles(id) on delete cascade,
  message text check (char_length(message) <= 300),
  created_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create table if not exists linli_group_bans (
  group_id bigint not null references linli_groups(id) on delete cascade,
  user_id uuid not null references linli_profiles(id) on delete cascade,
  banned_by uuid,
  reason text check (char_length(reason) <= 300),
  created_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create table if not exists linli_group_log (
  id bigint generated always as identity primary key,
  group_id bigint not null references linli_groups(id) on delete cascade,
  actor_id uuid,
  action text not null,
  target_user uuid,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists linli_group_log_g on linli_group_log(group_id, created_at desc);

alter table linli_notifications add column if not exists group_id bigint references linli_groups(id) on delete cascade;

-- ===== 身份判断 =====
-- 返回 'site'（网站管理员）/'owner'/'admin'/'member'/null
create or replace function linli_group_role(gid bigint, uid uuid default auth.uid())
returns text language sql stable security definer set search_path = public as $$
  select case
    when uid is null then null
    when exists (select 1 from linli_admins where user_id = uid) then 'site'
    when exists (select 1 from linli_groups where id = gid and created_by = uid) then 'owner'
    else (select role from linli_group_members where group_id = gid and user_id = uid)
  end;
$$;
create or replace function linli_group_can_manage(gid bigint)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(linli_group_role(gid) in ('site','owner','admin'), false);
$$;
create or replace function linli_group_is_member(gid bigint)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from linli_group_members where group_id = gid and user_id = auth.uid())
      or linli_group_can_manage(gid);
$$;
create or replace function linli_group_is_banned(gid bigint, uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from linli_group_bans where group_id = gid and user_id = uid);
$$;
grant execute on function linli_group_role(bigint, uuid), linli_group_can_manage(bigint), linli_group_is_member(bigint), linli_group_is_banned(bigint, uuid) to anon, authenticated;

-- ===== 权限 =====
alter table linli_group_requests enable row level security;
alter table linli_group_bans enable row level security;
alter table linli_group_log enable row level security;

-- 加入：只有公开小组、没被禁止才能自己直接加入（需审核的走申请）
drop policy if exists "linli 自己加入小组" on linli_group_members;
create policy "linli 自己加入公开小组" on linli_group_members for insert with check (
  (select auth.uid()) = user_id and role = 'member'
  and not linli_group_is_banned(group_id)
  and exists (select 1 from linli_groups g where g.id = group_id and g.join_mode = 'open'));

create policy "req read own or manager" on linli_group_requests for select using (user_id = (select auth.uid()) or linli_group_can_manage(group_id));
create policy "req insert own" on linli_group_requests for insert with check (
  user_id = (select auth.uid()) and not linli_group_is_banned(group_id) and not linli_is_banned()
  and exists (select 1 from linli_groups g where g.id = group_id and g.join_mode = 'approval'));
create policy "req delete own" on linli_group_requests for delete using (user_id = (select auth.uid()));

create policy "ban read own or manager" on linli_group_bans for select using (user_id = (select auth.uid()) or linli_group_can_manage(group_id));
create policy "log read manager" on linli_group_log for select using (linli_group_can_manage(group_id));

-- 小组资料：组长 + 网站管理员可改（原有“创建者可改”保留）
create policy "site admin edit groups" on linli_groups for update using ((select linli_is_admin())) with check ((select linli_is_admin()));
create policy "site admin delete groups" on linli_groups for delete using ((select linli_is_admin()) or created_by = (select auth.uid()));
create policy "not banned" on linli_groups as restrictive for insert with check (not linli_is_banned());

-- 帖子：需审核小组的帖子只有成员能看；只有成员能在小组里发帖；组长/管理员能删组里的帖子
create policy "group posts members only" on linli_posts as restrictive for select using (
  group_id is null or linli_group_is_member(group_id)
  or exists (select 1 from linli_groups g where g.id = group_id and g.join_mode = 'open'));
create policy "group posts need membership" on linli_posts as restrictive for insert with check (
  group_id is null or (linli_group_is_member(group_id) and not linli_group_is_banned(group_id)));
create policy "group managers delete posts" on linli_posts for delete using (group_id is not null and linli_group_can_manage(group_id));

-- ===== 创建小组：创建者自动成为成员 =====
create or replace function linli_group_after_create() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.created_by is not null then
    insert into linli_group_members(group_id, user_id, role) values (new.id, new.created_by, 'admin') on conflict do nothing;
    insert into linli_group_log(group_id, actor_id, action) values (new.id, new.created_by, 'create');
  end if;
  return new;
end $$;
drop trigger if exists linli_group_after_create on linli_groups;
create trigger linli_group_after_create after insert on linli_groups for each row execute function linli_group_after_create();

-- 申请时通知组长和管理员
create or replace function linli_group_req_notify() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into linli_notifications(user_id, actor_id, type, group_id)
  select distinct u, new.user_id, 'group_request', new.group_id from (
    select created_by u from linli_groups where id = new.group_id and created_by is not null
    union select user_id from linli_group_members where group_id = new.group_id and role = 'admin'
    union select user_id from linli_admins where not exists (select 1 from linli_groups where id = new.group_id and created_by is not null)
  ) x where u is not null and u <> new.user_id;
  return new;
end $$;
drop trigger if exists linli_group_req_notify on linli_group_requests;
create trigger linli_group_req_notify after insert on linli_group_requests for each row execute function linli_group_req_notify();

-- ===== 管理操作（一个入口，自动记录） =====
-- action: approve / reject / remove / ban / unban / make_admin / remove_admin / transfer
create or replace function linli_group_manage(gid bigint, target uuid, act text, why text default null)
returns text language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  myrole text := linli_group_role(gid, me);
  trole text := linli_group_role(gid, target);
begin
  if me is null or myrole is null or myrole not in ('site','owner','admin') then
    raise exception '你没有管理这个小组的权限' using errcode = '42501';
  end if;
  if target = me and act <> 'transfer' then raise exception '不能对自己操作'; end if;
  -- 管理员不能动组长、网站管理员和其他管理员
  if myrole = 'admin' and (trole in ('site','owner','admin') or act in ('make_admin','remove_admin','transfer')) then
    raise exception '只有组长可以管理其他管理员';
  end if;
  if myrole = 'owner' and trole = 'site' then raise exception '不能对网站管理员操作'; end if;
  if act = 'transfer' and myrole not in ('site','owner') then raise exception '只有组长可以转让小组'; end if;

  if act = 'approve' then
    if not exists (select 1 from linli_group_requests where group_id = gid and user_id = target) then raise exception '没有这个申请'; end if;
    delete from linli_group_requests where group_id = gid and user_id = target;
    insert into linli_group_members(group_id, user_id) values (gid, target) on conflict do nothing;
    insert into linli_notifications(user_id, actor_id, type, group_id) values (target, me, 'group_approved', gid);
  elsif act = 'reject' then
    delete from linli_group_requests where group_id = gid and user_id = target;
  elsif act = 'remove' then
    delete from linli_group_members where group_id = gid and user_id = target;
  elsif act = 'ban' then
    delete from linli_group_members where group_id = gid and user_id = target;
    delete from linli_group_requests where group_id = gid and user_id = target;
    insert into linli_group_bans(group_id, user_id, banned_by, reason) values (gid, target, me, why) on conflict do nothing;
  elsif act = 'unban' then
    delete from linli_group_bans where group_id = gid and user_id = target;
  elsif act = 'make_admin' then
    update linli_group_members set role = 'admin' where group_id = gid and user_id = target;
    if not found then raise exception '对方还不是小组成员'; end if;
  elsif act = 'remove_admin' then
    update linli_group_members set role = 'member' where group_id = gid and user_id = target;
  elsif act = 'transfer' then
    if not exists (select 1 from linli_group_members where group_id = gid and user_id = target) then raise exception '新组长必须先是小组成员'; end if;
    perform set_config('linli.group_op', '1', true);
    update linli_groups set created_by = target where id = gid;
    perform set_config('linli.group_op', '', true);
    update linli_group_members set role = 'admin' where group_id = gid and user_id = target;
  else
    raise exception '未知操作';
  end if;
  insert into linli_group_log(group_id, actor_id, action, target_user, note) values (gid, me, act, target, why);
  return 'ok';
end $$;
revoke all on function linli_group_manage(bigint, uuid, text, text) from public, anon;
grant execute on function linli_group_manage(bigint, uuid, text, text) to authenticated;

-- 组长和管理员不能改组长（created_by），只能通过“转让”
create or replace function linli_group_owner_guard() returns trigger language plpgsql as $$
begin
  if new.created_by is distinct from old.created_by and coalesce(current_setting('linli.group_op', true), '') <> '1'
     and coalesce(auth.role(), '') in ('authenticated', 'anon') then
    raise exception '请用“转让组长”来换组长';
  end if;
  return new;
end $$;
drop trigger if exists linli_group_owner_guard on linli_groups;
create trigger linli_group_owner_guard before update on linli_groups for each row execute function linli_group_owner_guard();


-- 组长/管理员删除组里别人的帖子时自动记录
create or replace function linli_group_post_del_log() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.group_id is not null and auth.uid() is not null and auth.uid() <> old.user_id then
    insert into linli_group_log(group_id, actor_id, action, target_user, note) values (old.group_id, auth.uid(), 'delete_post', old.user_id, left(old.title, 120));
  end if;
  return old;
end $$;
drop trigger if exists linli_group_post_del_log on linli_posts;
create trigger linli_group_post_del_log after delete on linli_posts for each row execute function linli_group_post_del_log();

alter table linli_notifications drop constraint linli_notifications_type_check;
alter table linli_notifications add constraint linli_notifications_type_check check (type = any (array['comment','reaction','fave','rsvp','message','group_request','group_approved']));
