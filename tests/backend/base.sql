-- 本地测试数据库的基础结构：照正式数据库（2026-12-22）的表、权限规则和触发器写成，只含结构，没有任何真实用户数据。
-- 小组管理、商家认领、草稿、功能开关这几块直接用 supabase/migrations 里的文件，见 up.sh。
set check_function_bodies = off;

create table linli_profiles (id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null default '新邻居' check (char_length(nickname) between 1 and 20),
  neighborhood text not null default '未填写' check (char_length(neighborhood) between 1 and 40),
  created_at timestamptz not null default now(), bio text check (char_length(bio) <= 300), avatar_url text check (char_length(avatar_url) <= 500),
  topics text[] not null default '{}' check (cardinality(topics) <= 40), guidelines_accepted_at timestamptz, banned_at timestamptz, ban_reason text check (char_length(ban_reason) <= 200));
create table linli_groups (id bigint generated always as identity primary key, name text not null check (char_length(name) between 2 and 40),
  topic text check (char_length(topic) <= 20), description text check (char_length(description) <= 300), icon text check (char_length(icon) <= 8),
  color text check (color ~ '^#[0-9a-fA-F]{6}$'), created_by uuid default auth.uid() references linli_profiles(id) on delete set null, created_at timestamptz not null default now());
create table linli_group_members (group_id bigint not null references linli_groups(id) on delete cascade,
  user_id uuid not null default auth.uid() references linli_profiles(id) on delete cascade, joined_at timestamptz not null default now(), primary key (group_id, user_id));
create table linli_businesses (id bigserial primary key, owner_id uuid not null default auth.uid() references linli_profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60), category text, description text check (char_length(description) <= 2000), address text check (char_length(address) <= 200),
  neighborhood text, phone text check (char_length(phone) <= 40), website text check (char_length(website) <= 200), cover_url text, views int not null default 0, created_at timestamptz not null default now(),
  categories text[] not null default '{}' check (cardinality(categories) <= 10), show_address boolean not null default true, travels boolean not null default false,
  service_km int check (service_km between 1 and 500), lat double precision, lon double precision);
create table linli_posts (id bigint generated always as identity primary key, user_id uuid not null default auth.uid() references linli_profiles(id) on delete cascade,
  category text not null check (category in ('动态','二手','商家推荐','求助')), title text not null check (char_length(title) between 1 and 100),
  content text not null check (char_length(content) between 1 and 5000), price numeric(10,2) check (price >= 0), neighborhood text not null check (char_length(neighborhood) between 1 and 40),
  created_at timestamptz not null default now(), image_urls text[] not null default '{}' check (cardinality(image_urls) <= 6), topic text check (char_length(topic) <= 20),
  group_id bigint references linli_groups(id) on delete set null, business_id bigint references linli_businesses(id) on delete set null,
  sold boolean not null default false, orig_price numeric(10,2) check (orig_price >= 0), market_cat text);
create table linli_comments (id bigint generated always as identity primary key, post_id bigint not null references linli_posts(id) on delete cascade,
  user_id uuid not null default auth.uid() references linli_profiles(id) on delete cascade, content text not null check (char_length(content) between 1 and 2000), created_at timestamptz not null default now());
create table linli_reactions (post_id bigint not null references linli_posts(id) on delete cascade, user_id uuid not null default auth.uid() references linli_profiles(id) on delete cascade,
  emoji text not null check (emoji in ('👍','❤️','😂','😮','🙏')), created_at timestamptz not null default now(), primary key (post_id, user_id));
create table linli_saved_posts (post_id bigint not null references linli_posts(id) on delete cascade, user_id uuid not null default auth.uid() references linli_profiles(id) on delete cascade,
  created_at timestamptz not null default now(), primary key (post_id, user_id));
create table linli_business_faves (business_id bigint not null references linli_businesses(id) on delete cascade, user_id uuid not null default auth.uid() references linli_profiles(id) on delete cascade,
  created_at timestamptz not null default now(), primary key (business_id, user_id));
create table linli_campaigns (id bigserial primary key, business_id bigint not null references linli_businesses(id) on delete cascade, owner_id uuid not null default auth.uid() references linli_profiles(id) on delete cascade,
  name text check (char_length(name) <= 80), special_category boolean not null default false, objective text not null check (objective in ('promote','website','leads')),
  status text not null default 'draft' check (status in ('draft','pending','active','paused','ended','rejected')), created_at timestamptz not null default now(),
  headline text check (char_length(headline) <= 70), body text check (char_length(body) <= 1700), image_url text, cta text not null default 'message' check (cta in ('message','call','website')),
  area_km int not null default 5 check (area_km between 1 and 100), daily_budget numeric(8,2) check (daily_budget between 1 and 10000), start_date date, end_date date, submitted_at timestamptz, approved_at timestamptz);
create table linli_ad_events (id bigint generated always as identity primary key, campaign_id bigint not null references linli_campaigns(id) on delete cascade,
  user_id uuid not null default auth.uid() references linli_profiles(id) on delete cascade, kind text not null check (kind in ('view','click')), created_at timestamptz not null default now());
create table linli_events (id bigserial primary key, created_by uuid not null default auth.uid() references linli_profiles(id) on delete cascade, title text not null check (char_length(title) between 1 and 100),
  description text check (char_length(description) <= 3000), type text, starts_at timestamptz not null, location text check (char_length(location) <= 200), neighborhood text, image_url text, created_at timestamptz not null default now());
create table linli_event_rsvps (event_id bigint not null references linli_events(id) on delete cascade, user_id uuid not null default auth.uid() references linli_profiles(id) on delete cascade,
  created_at timestamptz not null default now(), primary key (event_id, user_id));
create table linli_messages (id bigserial primary key, sender_id uuid not null default auth.uid() references linli_profiles(id) on delete cascade, recipient_id uuid not null references linli_profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000), post_id bigint references linli_posts(id) on delete set null, business_id bigint references linli_businesses(id) on delete set null,
  read_at timestamptz, created_at timestamptz not null default now(), check (sender_id <> recipient_id));
create table linli_notifications (id bigserial primary key, user_id uuid not null references linli_profiles(id) on delete cascade, actor_id uuid references linli_profiles(id) on delete cascade,
  type text not null constraint linli_notifications_type_check check (type in ('comment','reaction','fave','rsvp','message')), post_id bigint references linli_posts(id) on delete cascade,
  business_id bigint references linli_businesses(id) on delete cascade, event_id bigint references linli_events(id) on delete cascade, read_at timestamptz, created_at timestamptz not null default now());
create table linli_blocks (blocker_id uuid not null default auth.uid() references linli_profiles(id) on delete cascade, blocked_id uuid not null references linli_profiles(id) on delete cascade,
  created_at timestamptz not null default now(), primary key (blocker_id, blocked_id), check (blocker_id <> blocked_id));
create table linli_admins (user_id uuid primary key references auth.users(id) on delete cascade, created_at timestamptz not null default now());
create table linli_reports (id bigint generated always as identity primary key, reporter_id uuid not null default auth.uid() references linli_profiles(id) on delete cascade,
  target_type text not null constraint linli_reports_target_type_check check (target_type in ('post','comment','user','business','event','message')), target_id text not null,
  target_user uuid references linli_profiles(id) on delete set null, reason text not null check (char_length(reason) <= 40), details text check (char_length(details) <= 1000), snapshot text check (char_length(snapshot) <= 2000),
  status text not null default 'open' check (status in ('open','resolved','dismissed')), handled_at timestamptz, created_at timestamptz not null default now());
create table linli_push_tokens (token text primary key, user_id uuid not null references auth.users(id) on delete cascade, platform text not null default 'ios', updated_at timestamptz not null default now());
create table linli_ai_actions (id bigserial primary key, at timestamptz default now(), tool text not null, args jsonb, ok boolean, summary text, result jsonb, key_label text);

create function linli_is_admin() returns boolean language sql stable security definer set search_path = public as $$ select exists (select 1 from linli_admins where user_id = auth.uid()); $$;
create function linli_is_banned() returns boolean language sql stable security definer set search_path = public as $$ select exists (select 1 from linli_profiles where id = auth.uid() and banned_at is not null); $$;
create function linli_is_blocked_by(other uuid) returns boolean language sql stable security definer set search_path = public as $$ select exists (select 1 from linli_blocks where blocker_id = other and blocked_id = auth.uid()); $$;
create function linli_admin_set_ban(target uuid, banned boolean, reason text default null) returns void language plpgsql security definer set search_path = public as $$
begin
  if not linli_is_admin() then raise exception '只有管理员可以操作'; end if;
  if target = auth.uid() then raise exception '不能封禁自己'; end if;
  update linli_profiles set banned_at = case when banned then now() else null end, ban_reason = case when banned then left(reason, 200) else null end where id = target;
end $$;
create function linli_admin_users() returns table (id uuid, nickname text, email text, neighborhood text, avatar_url text, created_at timestamptz, last_sign_in_at timestamptz, posts bigint, comments bigint, businesses bigint, business_names text, reports bigint, banned_at timestamptz, ban_reason text, is_admin boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not linli_is_admin() then raise exception '只有管理员可以查看'; end if;
  return query select p.id, p.nickname, u.email::text, p.neighborhood, p.avatar_url, p.created_at, u.last_sign_in_at,
    (select count(*) from linli_posts x where x.user_id = p.id), (select count(*) from linli_comments x where x.user_id = p.id), (select count(*) from linli_businesses x where x.owner_id = p.id),
    (select string_agg(x.name, '、') from linli_businesses x where x.owner_id = p.id), (select count(*) from linli_reports x where x.target_user = p.id), p.banned_at, p.ban_reason, exists (select 1 from linli_admins a where a.user_id = p.id)
  from linli_profiles p left join auth.users u on u.id = p.id order by p.created_at desc;
end $$;
create function linli_biz_address(bid bigint) returns text language sql stable security definer set search_path = public as $$
  select address from linli_businesses where id = bid and (show_address or owner_id = auth.uid() or linli_is_admin()); $$;
create function linli_biz_view(bid bigint) returns void language sql security definer set search_path = '' as $$ update public.linli_businesses set views = views + 1 where id = bid; $$;
create function linli_biz_coord_guard() returns trigger language plpgsql as $$
begin
  if new.lat is not null and (new.lat < -90 or new.lat > 90) then new.lat := null; new.lon := null; end if;
  if new.lon is not null and (new.lon < -180 or new.lon > 180) then new.lat := null; new.lon := null; end if;
  if coalesce(new.show_address, true) = false and new.lat is not null then new.lat := round(new.lat::numeric, 2); new.lon := round(new.lon::numeric, 2); end if;
  return new;
end $$;
create function linli_campaign_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(auth.role(),'') <> 'authenticated' or linli_is_admin() then return new; end if;
  if new.approved_at is distinct from old.approved_at then raise exception '不能修改审核状态'; end if;
  if new.status <> old.status then
    if new.status = 'active' and not (old.status = 'paused' and old.approved_at is not null) then raise exception '广告需要审核通过后才能投放'; end if;
    if new.status = 'rejected' then raise exception '不能修改审核状态'; end if;
  end if;
  if old.status in ('active','paused','rejected') and (new.headline is distinct from old.headline or new.body is distinct from old.body or new.image_url is distinct from old.image_url) then new.status := 'draft'; new.approved_at := null; end if;
  return new;
end $$;
create function linli_profile_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(auth.role(),'') = 'authenticated' and not linli_is_admin() and (new.banned_at is distinct from old.banned_at or new.ban_reason is distinct from old.ban_reason) then raise exception '不能修改封禁状态'; end if;
  return new;
end $$;
create function linli_notify() returns trigger language plpgsql security definer set search_path = '' as $$
declare target uuid;
begin
  if tg_table_name = 'linli_comments' then select user_id into target from public.linli_posts where id = new.post_id;
    if target <> new.user_id then insert into public.linli_notifications(user_id, actor_id, type, post_id) values (target, new.user_id, 'comment', new.post_id); end if;
  elsif tg_table_name = 'linli_reactions' then select user_id into target from public.linli_posts where id = new.post_id;
    if target <> new.user_id then insert into public.linli_notifications(user_id, actor_id, type, post_id) values (target, new.user_id, 'reaction', new.post_id); end if;
  elsif tg_table_name = 'linli_business_faves' then select owner_id into target from public.linli_businesses where id = new.business_id;
    if target <> new.user_id then insert into public.linli_notifications(user_id, actor_id, type, business_id) values (target, new.user_id, 'fave', new.business_id); end if;
  elsif tg_table_name = 'linli_event_rsvps' then select created_by into target from public.linli_events where id = new.event_id;
    if target <> new.user_id then insert into public.linli_notifications(user_id, actor_id, type, event_id) values (target, new.user_id, 'rsvp', new.event_id); end if;
  end if;
  return new;
end $$;
create function linli_rate_limit() returns trigger language plpgsql security definer set search_path = public as $$
declare n10 int; nday int;
begin
  if auth.uid() is null or coalesce(auth.role(),'') <> 'authenticated' or linli_is_admin() then return new; end if;
  execute format('select count(*) filter (where created_at > now() - interval ''10 minutes''), count(*) from %I where %I = $1 and created_at > now() - interval ''1 day''', tg_table_name, tg_argv[0]) into n10, nday using auth.uid();
  if n10 >= tg_argv[1]::int or nday >= tg_argv[2]::int then raise exception '发得太快了，请稍后再试' using errcode = 'P0001'; end if;
  return new;
end $$;
create function linli_delete_my_account() returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception '请先登录'; end if;
  delete from linli_push_tokens where user_id = uid; delete from linli_reports where target_user = uid;
  update linli_groups set created_by = null where created_by = uid; delete from linli_profiles where id = uid;
end $$;
revoke all on function linli_delete_my_account() from public, anon; grant execute on function linli_delete_my_account() to authenticated;

create trigger linli_notify_comment after insert on linli_comments for each row execute function linli_notify();
create trigger linli_notify_reaction after insert on linli_reactions for each row execute function linli_notify();
create trigger linli_notify_fave after insert on linli_business_faves for each row execute function linli_notify();
create trigger linli_notify_rsvp after insert on linli_event_rsvps for each row execute function linli_notify();
create trigger linli_campaign_guard before update on linli_campaigns for each row execute function linli_campaign_guard();
create trigger linli_profile_guard before update on linli_profiles for each row execute function linli_profile_guard();
create trigger linli_biz_coord_guard before insert or update on linli_businesses for each row execute function linli_biz_coord_guard();
create trigger linli_rl before insert on linli_posts for each row execute function linli_rate_limit('user_id','10','50');
create trigger linli_rl before insert on linli_comments for each row execute function linli_rate_limit('user_id','30','300');
create trigger linli_rl before insert on linli_messages for each row execute function linli_rate_limit('sender_id','60','500');
create trigger linli_rl before insert on linli_reports for each row execute function linli_rate_limit('reporter_id','10','50');
create trigger linli_rl before insert on linli_events for each row execute function linli_rate_limit('created_by','5','10');
create trigger linli_rl before insert on linli_businesses for each row execute function linli_rate_limit('owner_id','3','5');
create trigger linli_rl before insert on linli_campaigns for each row execute function linli_rate_limit('owner_id','10','30');
create trigger linli_rl before insert on linli_groups for each row execute function linli_rate_limit('created_by','3','10');

do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' and tablename like 'linli%' loop execute format('alter table %I enable row level security; grant all on %I to anon, authenticated, service_role', t, t); end loop;
end $$;
grant usage on all sequences in schema public to anon, authenticated, service_role;
revoke all on linli_ai_actions from anon, authenticated; grant select on linli_ai_actions to authenticated;
revoke update on linli_messages from authenticated; grant update (read_at) on linli_messages to authenticated;
revoke insert, update on linli_notifications from anon, authenticated; grant update (read_at) on linli_notifications to authenticated;
revoke select on linli_businesses from anon, authenticated;
grant select (category, cover_url, created_at, description, id, lat, lon, name, neighborhood, owner_id, phone, service_km, categories, show_address, travels, views, website) on linli_businesses to anon, authenticated;

-- 谁都能看
do $$ declare t text; begin
  foreach t in array array['linli_profiles','linli_posts','linli_comments','linli_reactions','linli_groups','linli_group_members','linli_businesses','linli_business_faves','linli_events','linli_event_rsvps'] loop
    execute format('create policy "read all" on %I for select using (true)', t); end loop; end $$;
-- 自己的才能加 / 改 / 删
do $$ declare r record; begin
  for r in select * from (values ('linli_profiles','id','iu'),('linli_posts','user_id','iud'),('linli_comments','user_id','id'),('linli_reactions','user_id','iud'),('linli_groups','created_by','iu'),('linli_group_members','user_id','d'),
    ('linli_businesses','owner_id','iud'),('linli_business_faves','user_id','id'),('linli_campaigns','owner_id','sud'),('linli_saved_posts','user_id','sid'),('linli_events','created_by','iud'),('linli_event_rsvps','user_id','id'),
    ('linli_messages','sender_id','i'),('linli_messages','recipient_id','u'),('linli_notifications','user_id','sud'),('linli_admins','user_id','s'),('linli_reports','reporter_id','i'),('linli_blocks','blocker_id','siud'),('linli_push_tokens','user_id','siud')) v(t, c, ops) loop
    if r.ops like '%s%' then execute format('create policy "own s %s" on %I for select to authenticated using ((select auth.uid()) = %I)', r.c, r.t, r.c); end if;
    if r.ops like '%i%' then execute format('create policy "own i %s" on %I for insert to authenticated with check ((select auth.uid()) = %I)', r.c, r.t, r.c); end if;
    if r.ops like '%u%' then execute format('create policy "own u %s" on %I for update to authenticated using ((select auth.uid()) = %I) with check ((select auth.uid()) = %I)', r.c, r.t, r.c, r.c); end if;
    if r.ops like '%d%' then execute format('create policy "own d %s" on %I for delete to authenticated using ((select auth.uid()) = %I)', r.c, r.t, r.c); end if;
  end loop; end $$;
create policy "camp insert own" on linli_campaigns for insert to authenticated with check (owner_id = (select auth.uid()) and exists (select 1 from linli_businesses b where b.id = business_id and b.owner_id = (select auth.uid())));
create policy "camp read active" on linli_campaigns for select to authenticated using (status = 'active' and (start_date is null or start_date <= current_date) and (end_date is null or end_date >= current_date));
create policy "admin read campaigns" on linli_campaigns for select to authenticated using ((select linli_is_admin()));
create policy "admin update campaigns" on linli_campaigns for update to authenticated using ((select linli_is_admin())) with check ((select linli_is_admin()));
create policy "ad events insert" on linli_ad_events for insert to authenticated with check (user_id = (select auth.uid()) and exists (select 1 from linli_campaigns c where c.id = campaign_id and c.status = 'active'));
create policy "ad events owner read" on linli_ad_events for select to authenticated using (exists (select 1 from linli_campaigns c where c.id = campaign_id and c.owner_id = (select auth.uid())));
create policy "msg read mine" on linli_messages for select to authenticated using (sender_id = (select auth.uid()) or recipient_id = (select auth.uid()));
create policy "msg not blocked" on linli_messages as restrictive for insert to authenticated with check (not linli_is_blocked_by(recipient_id));
create policy "report read own or admin" on linli_reports for select to authenticated using (reporter_id = (select auth.uid()) or (select linli_is_admin()));
create policy "report admin update" on linli_reports for update to authenticated using ((select linli_is_admin())) with check ((select linli_is_admin()));
create policy "ai log admin read" on linli_ai_actions for select to authenticated using (linli_is_admin());
do $$ declare t text; begin
  foreach t in array array['linli_posts','linli_comments','linli_messages','linli_businesses','linli_events','linli_reactions','linli_campaigns'] loop execute format('create policy "not banned" on %I as restrictive for insert to authenticated with check (not linli_is_banned())', t); end loop;
  foreach t in array array['linli_posts','linli_comments','linli_businesses','linli_events'] loop execute format('create policy "admin delete" on %I for delete to authenticated using ((select linli_is_admin()))', t); end loop;
end $$;
