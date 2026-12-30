-- 下架帖子：别人看不到，内容、图片、评论都保留，可以重新发布。
alter table public.linli_posts add column if not exists hidden_at timestamptz, add column if not exists hidden_by uuid;

-- 谁能看：没下架的照旧；下架的只有发帖人和网站管理员
create policy "hidden posts anon" on public.linli_posts as restrictive for select to anon using (hidden_at is null);
create policy "hidden posts members" on public.linli_posts as restrictive for select to authenticated
  using (hidden_at is null or user_id = (select auth.uid()) or (select public.linli_is_admin()));

-- 下架帖子的评论也不给别人看，也不能再评论
create or replace function public.linli_post_open(pid bigint) returns boolean language sql stable security definer set search_path to '' as $$
  select not exists (select 1 from public.linli_posts p where p.id = pid and p.hidden_at is not null
    and p.user_id is distinct from (select auth.uid()) and not public.linli_is_admin())
$$;
create policy "hidden post comments" on public.linli_comments as restrictive for select to public using (public.linli_post_open(post_id));
create policy "hidden post no comments" on public.linli_comments as restrictive for insert to authenticated with check (public.linli_post_open(post_id));

-- 只能通过下面的函数下架或重新发布，不能直接改这两列
create or replace function public.linli_post_hide_guard() returns trigger language plpgsql set search_path to '' as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then new.hidden_at := null; new.hidden_by := null;
    elsif new.hidden_at is distinct from old.hidden_at or new.hidden_by is distinct from old.hidden_by then raise exception '不能直接修改' using errcode = '42501'; end if;
  end if;
  return new;
end $$;
create trigger linli_post_hide_guard before insert or update on public.linli_posts for each row execute function public.linli_post_hide_guard();

create or replace function public.linli_post_hide(pid bigint, on_ boolean) returns void language plpgsql security definer set search_path to '' as $$
declare me uuid := auth.uid(); adm boolean := public.linli_is_admin(); p record;
begin
  if me is null then raise exception '请先登录' using errcode = '42501'; end if;
  select user_id, hidden_at, hidden_by into p from public.linli_posts where id = pid for update;
  if not found or not (adm or p.user_id = me) then raise exception '只能下架自己的帖子' using errcode = '42501'; end if;
  if not on_ and not adm and p.hidden_by is distinct from me then raise exception '这个帖子是管理员下架的，请联系管理员' using errcode = '42501'; end if;
  if on_ then update public.linli_posts set hidden_at = now(), hidden_by = me where id = pid and hidden_at is null;
  else update public.linli_posts set hidden_at = null, hidden_by = null where id = pid; end if;
end $$;
revoke all on function public.linli_post_hide(bigint, boolean) from public, anon;
grant execute on function public.linli_post_hide(bigint, boolean) to authenticated;

-- 下架后，转发用的网页也马上更新
create or replace trigger linli_pages after insert or delete or update of title, content, price, sold, negotiable, image_urls, neighborhood, topic, category, hidden_at
  on public.linli_posts for each statement execute function public.linli_pages_kick();
