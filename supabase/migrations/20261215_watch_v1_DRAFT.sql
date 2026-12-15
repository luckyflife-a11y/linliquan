-- =====================================================================
-- 邻里守望 Community Watch · 数据库迁移草案 v1（DRAFT，未执行）
-- 只能先在测试库（Supabase 分支或本地）执行并跑完权限测试，禁止直接在生产执行。
-- 增量迁移：只新增表 / 视图 / 函数，不修改、不删除现有 linli_* 表。
-- 回退：关闭前端开关即可停止使用；表保留数据，不做 DROP（见文末注释）。
-- =====================================================================

-- ---------- 角色 ----------
create table if not exists watch_staff (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('editor','reviewer','referral_partner')),
  org_name text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table watch_staff enable row level security;
create policy watch_staff_self on watch_staff for select using (user_id = auth.uid());

create or replace function watch_role() returns text language sql stable security definer set search_path = public as $$
  select role from watch_staff where user_id = auth.uid() and active
$$;
create or replace function watch_is_editor() returns boolean language sql stable as $$ select watch_role() in ('editor','reviewer') $$;
create or replace function watch_is_reviewer() returns boolean language sql stable as $$ select watch_role() = 'reviewer' $$;

-- ---------- 地区（稳定 ID，不用中文名做键） ----------
create table if not exists watch_regions (
  key text primary key,                       -- 'CA' / 'CA-ON' / 'CA-ON-toronto'
  country char(2) not null, region_code text, city_slug text,
  name_zh text not null, name_en text, aliases text[] default '{}',
  tz text not null,                           -- IANA 时区
  parent_key text references watch_regions(key)
);
alter table watch_regions enable row level security;
create policy watch_regions_read on watch_regions for select using (true);

-- ---------- 居民私下投稿（首期关闭；开放前需审核值班） ----------
create table if not exists watch_submissions (
  id bigint generated always as identity primary key,
  submitter uuid not null default auth.uid() references auth.users(id) on delete cascade,
  private_text text not null check (length(private_text) <= 4000),
  source_url text, region_key text references watch_regions(key),
  status text not null default 'received' check (status in ('received','assigned','closed','deleted')),
  assigned_to uuid references auth.users(id),
  retain_until date not null default (current_date + 180),
  created_at timestamptz not null default now()
);
alter table watch_submissions enable row level security;
create policy watch_sub_own_read on watch_submissions for select using (submitter = auth.uid() or assigned_to = auth.uid());
create policy watch_sub_own_insert on watch_submissions for insert with check (submitter = auth.uid());
create policy watch_sub_own_delete on watch_submissions for delete using (submitter = auth.uid());

-- ---------- 事件 ----------
create table if not exists watch_events (
  id text primary key default ('ev-' || substr(md5(random()::text), 1, 10)),
  status text not null default 'draft' check (status in ('draft','pending','published','archived','rejected','retracted','takedown')),
  version int not null default 1,
  title text not null check (length(title) <= 120),
  summary text not null default '' check (length(summary) <= 2000),
  region_key text not null references watch_regions(key),
  place_label text not null default '',      -- 不写精确住址
  occurred_at timestamptz, tz text not null,
  verify text not null default 'developing' check (verify in ('verified','partial','developing')),
  stage text not null default 'none' check (stage in ('none','reported','investigating','charged','convicted','closed')),
  sources jsonb not null default '[]',
  sensitive jsonb not null default '{}',     -- {minors, allegation, casualty}
  approvals uuid[] not null default '{}',
  private_notes text not null default '',    -- 永不进入公开视图
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), published_at timestamptz
);
alter table watch_events enable row level security;
-- 只有编辑能直接读表；访客与居民只能读下面的公开视图
create policy watch_events_staff_read on watch_events for select using (watch_is_editor());
create policy watch_events_staff_insert on watch_events for insert with check (watch_is_editor() and created_by = auth.uid() and status = 'draft');
create policy watch_events_staff_update_draft on watch_events for update using (watch_is_editor() and status = 'draft') with check (status = 'draft');
-- 状态迁移只能通过 watch_transition()

create table if not exists watch_reviews (
  id bigint generated always as identity primary key,
  event_id text not null references watch_events(id),
  decision text not null, actor uuid not null, reason text not null default '', version int not null,
  at timestamptz not null default now()
);
alter table watch_reviews enable row level security;
create policy watch_reviews_staff on watch_reviews for select using (watch_is_editor());

create table if not exists watch_updates (
  id bigint generated always as identity primary key,
  event_id text not null references watch_events(id),
  type text not null check (type in ('official','media','family','government','correction','action')),
  status text not null default 'draft' check (status in ('draft','pending','published','rejected')),
  text text not null check (length(text) <= 1000),
  source_name text, source_url text check (source_url is null or source_url like 'https://%'),
  occurred_at timestamptz, published_at timestamptz,
  new_title text, new_summary text, new_stage text,
  unverified_allegation boolean not null default false,
  superseded_by bigint references watch_updates(id),
  created_by uuid not null default auth.uid(), reviewed_by uuid,
  created_at timestamptz not null default now()
);
alter table watch_updates enable row level security;
create policy watch_updates_staff_read on watch_updates for select using (watch_is_editor());
create policy watch_updates_staff_insert on watch_updates for insert with check (watch_is_editor() and created_by = auth.uid() and status = 'draft');

create table if not exists watch_event_history (   -- 更正前的旧文本，仅内部
  id bigint generated always as identity primary key,
  event_id text not null references watch_events(id), version int not null,
  title text, summary text, at timestamptz not null default now()
);
alter table watch_event_history enable row level security;
create policy watch_hist_staff on watch_event_history for select using (watch_is_editor());

create table if not exists watch_corrections (       -- 公开的更正说明
  id bigint generated always as identity primary key,
  event_id text not null references watch_events(id), version int not null, note text not null, at timestamptz not null default now()
);
alter table watch_corrections enable row level security;
create policy watch_corr_staff on watch_corrections for select using (watch_is_editor());

-- ---------- 声援活动 / 诉求 ----------
create table if not exists watch_actions (
  id bigint generated always as identity primary key,
  event_id text references watch_events(id),
  type text not null check (type in ('vigil','rally','hearing','volunteer','petition','official_channel')),
  title text not null, organizer text not null, purpose text, url text check (url like 'https://%'),
  starts_at timestamptz not null, tz text not null, region_key text not null references watch_regions(key),
  place text, accessibility text,
  status text not null default 'scheduled' check (status in ('scheduled','changed','cancelled')),
  change_note text, version int not null default 1, valid_until date,
  created_by uuid not null default auth.uid()
);
alter table watch_actions enable row level security;
create policy watch_actions_staff on watch_actions for all using (watch_is_editor()) with check (watch_is_editor());

create table if not exists watch_demands (
  id bigint generated always as identity primary key,
  event_id text not null references watch_events(id),
  item text not null, agency text not null, submitted_on date, basis_url text not null,
  status text not null default 'no_response' check (status in ('no_response','acknowledged','responded','implemented')),
  response_quote text, response_url text, promised_date date, next_review date not null, outcome text, maintainer text not null,
  constraint responded_needs_source check (status not in ('responded','implemented') or response_url is not null),
  constraint implemented_needs_outcome check (status <> 'implemented' or coalesce(outcome,'') <> '')
);
alter table watch_demands enable row level security;
create policy watch_demands_staff on watch_demands for all using (watch_is_editor()) with check (watch_is_editor());

-- ---------- 关注 / 通知 ----------
create table if not exists watch_follows (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('event','region')),
  target text not null,
  muted boolean not null default false, digest boolean not null default false,
  created_at timestamptz not null default now(), unsubscribed_at timestamptz,
  primary key (user_id, kind, target)
);
alter table watch_follows enable row level security;
create policy watch_follows_own on watch_follows for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create table if not exists watch_outbox (            -- 只有后端（security definer 函数 / service role）可写
  id bigint generated always as identity primary key,
  user_id uuid not null, event_id text not null, version text not null, type text not null,
  channel text not null default 'inapp', place_key text,
  status text not null default 'queued' check (status in ('queued','sent','skipped','needs_review')),
  attempts int not null default 0, next_try timestamptz not null default now(), skip_reason text,
  created_at timestamptz not null default now(),
  unique (user_id, event_id, version, type, channel)    -- 幂等键
);
alter table watch_outbox enable row level security;   -- 无任何客户端策略 = 客户端不可读写

create table if not exists watch_inbox (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  event_id text not null, type text not null, body text not null, link text not null,
  read_at timestamptz, created_at timestamptz not null default now()
);
alter table watch_inbox enable row level security;
create policy watch_inbox_own_read on watch_inbox for select using (user_id = auth.uid());
create policy watch_inbox_own_update on watch_inbox for update using (user_id = auth.uid()) with check (user_id = auth.uid());

create table if not exists watch_correction_requests (
  id bigint generated always as identity primary key,
  event_id text not null, by_user uuid default auth.uid(), text text not null check (length(text) between 5 and 2000),
  status text not null default 'open', at timestamptz not null default now()
);
alter table watch_correction_requests enable row level security;
create policy watch_cr_insert on watch_correction_requests for insert with check (by_user is null or by_user = auth.uid());
create policy watch_cr_staff on watch_correction_requests for select using (watch_is_editor());

-- ---------- 公开视图：白名单字段 ----------
-- 视图以所有者身份运行（绕过底表 RLS），所以只暴露明确列出的列和公开状态。
create or replace view watch_events_public as
  select id, title, summary, region_key, place_label, occurred_at, tz, verify, stage, sources, published_at, updated_at, version, status
  from watch_events where status in ('published','archived')
  union all
  select id, null, '该事件专题已撤回。原内容不再公开。', null, null, null, null, null, null, '[]'::jsonb, null, updated_at, version, status
  from watch_events where status = 'retracted';
create or replace view watch_updates_public as
  select u.id, u.event_id, u.type, u.text, u.source_name, u.source_url, u.occurred_at, u.published_at
  from watch_updates u join watch_events e on e.id = u.event_id
  where u.status = 'published' and not u.unverified_allegation and u.superseded_by is null and e.status in ('published','archived');
create or replace view watch_corrections_public as
  select c.event_id, c.version, c.note, c.at from watch_corrections c join watch_events e on e.id = c.event_id where e.status in ('published','archived');
create or replace view watch_actions_public as
  select a.id, a.event_id, a.type, a.title, a.organizer, a.purpose, a.url, a.starts_at, a.tz, a.region_key, a.place, a.accessibility, a.status, a.change_note
  from watch_actions a left join watch_events e on e.id = a.event_id where a.event_id is null or e.status in ('published','archived');
create or replace view watch_demands_public as
  select d.id, d.event_id, d.item, d.agency, d.submitted_on, d.basis_url, d.status, d.response_quote, d.response_url, d.promised_date, d.next_review, d.outcome
  from watch_demands d join watch_events e on e.id = d.event_id where e.status in ('published','archived');
grant select on watch_events_public, watch_updates_public, watch_corrections_public, watch_actions_public, watch_demands_public to anon, authenticated;

-- ---------- 状态迁移（服务端规则，与 features/watch/incidents.js 一致） ----------
create or replace function watch_transition(p_event text, p_decision text, p_reason text default '')
returns watch_events language plpgsql security definer set search_path = public as $$
declare e watch_events; me uuid := auth.uid(); need int;
begin
  select * into e from watch_events where id = p_event for update;
  if not found then raise exception 'not_found'; end if;
  if not watch_is_editor() then raise exception 'forbidden'; end if;
  if p_decision in ('return','reject','takedown','retract') and coalesce(trim(p_reason),'') = '' then raise exception 'reason_required'; end if;
  if p_decision = 'submit' then
    if e.status <> 'draft' or jsonb_array_length(e.sources) = 0 then raise exception 'bad_state'; end if;
    update watch_events set status = 'pending', approvals = '{}' where id = p_event;
  elsif p_decision = 'approve' then
    if e.status <> 'pending' or not watch_is_reviewer() then raise exception 'forbidden'; end if;
    if e.created_by = me then raise exception 'self_review'; end if;
    if me = any(e.approvals) then raise exception 'dup_review'; end if;
    need := case when (e.sensitive ? 'minors' and (e.sensitive->>'minors')::boolean) or (e.sensitive ? 'allegation' and (e.sensitive->>'allegation')::boolean)
                   or (e.sensitive ? 'casualty' and (e.sensitive->>'casualty')::boolean) then 2 else 1 end;
    update watch_events set approvals = array_append(approvals, me),
      status = case when array_length(array_append(approvals, me), 1) >= need then 'published' else 'pending' end,
      published_at = case when array_length(array_append(approvals, me), 1) >= need then coalesce(published_at, now()) else published_at end
      where id = p_event;
  elsif p_decision in ('return','reject') then
    if e.status <> 'pending' or not watch_is_reviewer() then raise exception 'forbidden'; end if;
    update watch_events set status = case when p_decision = 'return' then 'draft' else 'rejected' end, approvals = '{}' where id = p_event;
  elsif p_decision = 'archive' then
    if e.status <> 'published' then raise exception 'bad_state'; end if;
    update watch_events set status = 'archived' where id = p_event;
  elsif p_decision = 'takedown' then
    if e.status not in ('published','archived') then raise exception 'bad_state'; end if;
    update watch_events set status = 'takedown' where id = p_event;
  elsif p_decision = 'retract' then
    if e.status not in ('published','archived') or not watch_is_reviewer() then raise exception 'forbidden'; end if;
    update watch_events set status = 'retracted' where id = p_event;
    update watch_inbox set body = '该事件专题已撤回或下架，原内容不再显示。' where event_id = p_event;
  else raise exception 'bad_decision'; end if;
  update watch_events set version = version + 1, updated_at = now() where id = p_event returning * into e;
  insert into watch_reviews(event_id, decision, actor, reason, version) values (p_event, p_decision, me, coalesce(p_reason,''), e.version);
  return e;
end $$;

-- 发布时间线条目：更新事件版本 + 写 outbox 在同一事务内完成
create or replace function watch_publish_update(p_update bigint) returns void language plpgsql security definer set search_path = public as $$
declare u watch_updates; e watch_events; me uuid := auth.uid(); t text;
begin
  select * into u from watch_updates where id = p_update for update;
  if u.status <> 'pending' or not watch_is_reviewer() or u.created_by = me or u.unverified_allegation then raise exception 'forbidden'; end if;
  select * into e from watch_events where id = u.event_id for update;
  if u.type = 'correction' then
    insert into watch_event_history(event_id, version, title, summary) values (e.id, e.version, e.title, e.summary);
    update watch_events set title = coalesce(nullif(u.new_title,''), title), summary = coalesce(nullif(u.new_summary,''), summary),
      stage = coalesce(nullif(u.new_stage,''), stage) where id = e.id;
  end if;
  update watch_events set version = version + 1, updated_at = now() where id = e.id returning * into e;
  if u.type = 'correction' then insert into watch_corrections(event_id, version, note) values (e.id, e.version, u.text); end if;
  update watch_updates set status = 'published', published_at = now(), reviewed_by = me where id = p_update;
  t := case when u.type = 'correction' then 'correction' else 'update' end;
  if e.status in ('published','archived') then
    insert into watch_outbox(user_id, event_id, version, type, place_key)
    select distinct f.user_id, e.id, e.version::text, t, e.region_key from watch_follows f
    where f.unsubscribed_at is null and ((f.kind = 'event' and f.target = e.id)
       or (f.kind = 'region' and (e.region_key = f.target or e.region_key like f.target || '-%')))
    on conflict do nothing;
  end if;
end $$;
-- 投递（outbox → watch_inbox）由定时任务（Edge Function + pg_cron，service role）执行：
-- 投递前再次检查订阅、静音、事件可见性与当前版本；失败最多重试 3 次后转 needs_review。

-- ---------- 回退说明 ----------
-- 1) 前端 flags.js 关闭对应开关；2) revoke select on watch_*_public from anon, authenticated;
-- 3) 保留所有表与数据，不执行 DROP。
