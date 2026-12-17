-- 待认领商家 + 认领申请（2026-12-17）
-- 1) 导入的商家没有店主：owner_id 可以为空；source/source_id 记录资料来源，claimed_at 记录认领时间
alter table public.linli_businesses alter column owner_id drop not null;
alter table public.linli_businesses add column if not exists source text;
alter table public.linli_businesses add column if not exists source_id text;
alter table public.linli_businesses add column if not exists claimed_at timestamptz;
create unique index if not exists linli_businesses_source_uq on public.linli_businesses(source, source_id) where source_id is not null;
-- 注意：linli_businesses 用的是按列授权（address 不能直接读），新列要单独授权
grant select (source, claimed_at) on public.linli_businesses to anon, authenticated;

-- 2) 认领申请
create table if not exists public.linli_biz_claims (
  id bigserial primary key,
  business_id bigint not null references public.linli_businesses(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.linli_profiles(id) on delete cascade,
  contact_name text not null check (char_length(contact_name) between 1 and 60),
  contact_phone text not null check (char_length(contact_phone) between 7 and 40),
  role text not null check (role in ('店主', '经理', '其他')),
  note text check (char_length(note) <= 500),
  proof_url text check (char_length(proof_url) <= 500),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  admin_note text,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create unique index if not exists linli_biz_claims_one_pending on public.linli_biz_claims(business_id, user_id) where status = 'pending';
create index if not exists linli_biz_claims_status on public.linli_biz_claims(status, created_at desc);
alter table public.linli_biz_claims enable row level security;

drop policy if exists "claim insert own" on public.linli_biz_claims;
create policy "claim insert own" on public.linli_biz_claims for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'pending' and admin_note is null and decided_at is null
    and not linli_is_banned()
    and exists (select 1 from public.linli_businesses b where b.id = business_id and b.owner_id is null));
drop policy if exists "claim read own or admin" on public.linli_biz_claims;
create policy "claim read own or admin" on public.linli_biz_claims for select to authenticated
  using (user_id = (select auth.uid()) or (select linli_is_admin()));
-- 用户不能改、不能删；审核只能通过下面的函数

drop trigger if exists linli_rl on public.linli_biz_claims;
create trigger linli_rl before insert on public.linli_biz_claims for each row execute function linli_rate_limit('user_id', '3', '5');

-- 通知类型加上 claim_ok / claim_no（保留现有类型）
do $$ declare cn text; begin
  select conname into cn from pg_constraint where conrelid = 'public.linli_notifications'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%type%';
  if cn is not null then execute format('alter table public.linli_notifications drop constraint %I', cn); end if;
end $$;
alter table public.linli_notifications add constraint linli_notifications_type_check check (type in
  ('comment','reaction','fave','rsvp','message','group_request','group_approved','claim_ok','claim_no'));

-- 3) 审核：管理员（网页后台）或 AI 管理接口（service_role）调用
create or replace function public.linli_claim_decide(cid bigint, approve boolean, p_note text default null)
returns text language plpgsql security definer set search_path = public as $$
declare c public.linli_biz_claims; n int;
begin
  if not (linli_is_admin() or coalesce(auth.role(), '') = 'service_role') then raise exception '只有管理员可以审核'; end if;
  select * into c from public.linli_biz_claims where id = cid for update;
  if c.id is null then raise exception '找不到这条认领申请'; end if;
  if c.status <> 'pending' then raise exception '这条申请已经处理过了'; end if;
  if approve then
    update public.linli_businesses set owner_id = c.user_id, claimed_at = now() where id = c.business_id and owner_id is null;
    get diagnostics n = row_count;
    if n = 0 then raise exception '这家店已经有店主了'; end if;
    update public.linli_biz_claims set status = 'approved', admin_note = p_note, decided_at = now() where id = cid;
    insert into public.linli_notifications(user_id, actor_id, type, business_id)
      select user_id, null, 'claim_no', business_id from public.linli_biz_claims where business_id = c.business_id and status = 'pending' and id <> cid;
    update public.linli_biz_claims set status = 'rejected', admin_note = '已由其他人认领', decided_at = now()
      where business_id = c.business_id and status = 'pending' and id <> cid;
    insert into public.linli_notifications(user_id, actor_id, type, business_id) values (c.user_id, null, 'claim_ok', c.business_id);
    return '已通过';
  else
    update public.linli_biz_claims set status = 'rejected', admin_note = p_note, decided_at = now() where id = cid;
    insert into public.linli_notifications(user_id, actor_id, type, business_id) values (c.user_id, null, 'claim_no', c.business_id);
    return '已拒绝';
  end if;
end $$;
revoke all on function public.linli_claim_decide(bigint, boolean, text) from public, anon;
grant execute on function public.linli_claim_decide(bigint, boolean, text) to authenticated, service_role;
