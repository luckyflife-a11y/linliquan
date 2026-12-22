-- 评论互动、关注邻居、商家相册。只新增表和字段，不改动任何已有数据；现在的正式网站在执行后也照常使用。
-- 还没有在正式数据库执行，需要网站主人同意后再运行。整个文件一起成功或一起不生效。
begin;

-- 1) 回复某一条评论
alter table public.linli_comments add column if not exists parent_id bigint references public.linli_comments(id) on delete set null;
create index if not exists linli_comments_parent_idx on public.linli_comments(parent_id) where parent_id is not null;
create or replace function public.linli_comment_parent_guard() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.parent_id is not null and not exists (select 1 from public.linli_comments where id = new.parent_id and post_id = new.post_id) then
    raise exception '要回复的评论已经不在了';
  end if;
  return new;
end $$;
drop trigger if exists linli_comment_parent_guard on public.linli_comments;
create trigger linli_comment_parent_guard before insert on public.linli_comments for each row execute function public.linli_comment_parent_guard();

-- 2) 给评论点赞
-- 主键单独用编号：如果用（评论, 用户）做主键，接口会把它当成“评论和用户”的第二种关系，现有的评论查询就会报错。
create table if not exists public.linli_comment_likes (
  id bigint generated always as identity primary key,
  comment_id bigint not null references public.linli_comments(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.linli_profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (comment_id, user_id)
);
create index if not exists linli_comment_likes_user_idx on public.linli_comment_likes(user_id, created_at);
alter table public.linli_comment_likes enable row level security;
create policy "clike read" on public.linli_comment_likes for select using (true);
create policy "clike add own" on public.linli_comment_likes for insert to authenticated with check (user_id = (select auth.uid()));
create policy "clike remove own" on public.linli_comment_likes for delete to authenticated using (user_id = (select auth.uid()));
create policy "not banned" on public.linli_comment_likes as restrictive for insert to authenticated with check (not public.linli_is_banned());
revoke all on public.linli_comment_likes from anon, authenticated;
grant select on public.linli_comment_likes to anon, authenticated;
grant insert (comment_id), delete on public.linli_comment_likes to authenticated;

-- 3) 关注邻居：只有双方自己看得到，别人看不到谁关注了谁
create table if not exists public.linli_follows (
  id bigint generated always as identity primary key,
  follower_id uuid not null default auth.uid() references public.linli_profiles(id) on delete cascade,
  followed_id uuid not null references public.linli_profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (follower_id, followed_id), check (follower_id <> followed_id)
);
create index if not exists linli_follows_followed_idx on public.linli_follows(followed_id);
alter table public.linli_follows enable row level security;
create policy "follow read own" on public.linli_follows for select to authenticated using ((select auth.uid()) in (follower_id, followed_id));
create policy "follow add own" on public.linli_follows for insert to authenticated with check (follower_id = (select auth.uid()));
create policy "follow remove own" on public.linli_follows for delete to authenticated using (follower_id = (select auth.uid()));
create policy "not banned" on public.linli_follows as restrictive for insert to authenticated with check (not public.linli_is_banned());
create policy "not blocked" on public.linli_follows as restrictive for insert to authenticated with check (not public.linli_is_blocked_by(followed_id));
revoke all on public.linli_follows from anon, authenticated;
grant select, delete on public.linli_follows to authenticated;
grant insert (followed_id) on public.linli_follows to authenticated;

-- 屏蔽一个人时，双方的关注一起取消
create or replace function public.linli_block_unfollow() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.linli_follows where (follower_id = new.blocker_id and followed_id = new.blocked_id) or (follower_id = new.blocked_id and followed_id = new.blocker_id);
  return new;
end $$;
drop trigger if exists linli_block_unfollow on public.linli_blocks;
create trigger linli_block_unfollow after insert on public.linli_blocks for each row execute function public.linli_block_unfollow();

-- 防刷
drop trigger if exists linli_rl on public.linli_comment_likes;
create trigger linli_rl before insert on public.linli_comment_likes for each row execute function public.linli_rate_limit('user_id', '60', '500');
drop trigger if exists linli_rl on public.linli_follows;
create trigger linli_rl before insert on public.linli_follows for each row execute function public.linli_rate_limit('follower_id', '30', '100');

-- 4) 通知：回复了你的评论、赞了你的评论、关注了你
alter table public.linli_notifications add column if not exists comment_id bigint references public.linli_comments(id) on delete cascade;
create index if not exists linli_notifications_comment_idx on public.linli_notifications(comment_id) where comment_id is not null;
alter table public.linli_notifications drop constraint if exists linli_notifications_type_check;
alter table public.linli_notifications add constraint linli_notifications_type_check check (type in
  ('comment','reaction','fave','rsvp','message','group_request','group_approved','claim_ok','claim_no','reply','comment_like','follow'));

create or replace function public.linli_notify() returns trigger language plpgsql security definer set search_path = '' as $$
declare target uuid; replied uuid;
begin
  if tg_table_name = 'linli_comments' then
    if new.parent_id is not null then
      select user_id into replied from public.linli_comments where id = new.parent_id;
      if replied is not null and replied <> new.user_id and not exists (select 1 from public.linli_blocks where blocker_id = replied and blocked_id = new.user_id) then
        insert into public.linli_notifications(user_id, actor_id, type, post_id, comment_id) values (replied, new.user_id, 'reply', new.post_id, new.id);
      end if;
    end if;
    select user_id into target from public.linli_posts where id = new.post_id;
    -- 楼主自己的评论被回复时，只通知一次
    if target is not null and target <> new.user_id and target is distinct from replied then
      insert into public.linli_notifications(user_id, actor_id, type, post_id, comment_id) values (target, new.user_id, 'comment', new.post_id, new.id);
    end if;
  elsif tg_table_name = 'linli_reactions' then
    select user_id into target from public.linli_posts where id = new.post_id;
    if target is not null and target <> new.user_id then
      insert into public.linli_notifications(user_id, actor_id, type, post_id) values (target, new.user_id, 'reaction', new.post_id);
    end if;
  elsif tg_table_name = 'linli_business_faves' then
    select owner_id into target from public.linli_businesses where id = new.business_id;
    if target is not null and target <> new.user_id then
      insert into public.linli_notifications(user_id, actor_id, type, business_id) values (target, new.user_id, 'fave', new.business_id);
    end if;
  elsif tg_table_name = 'linli_event_rsvps' then
    select created_by into target from public.linli_events where id = new.event_id;
    if target is not null and target <> new.user_id then
      insert into public.linli_notifications(user_id, actor_id, type, event_id) values (target, new.user_id, 'rsvp', new.event_id);
    end if;
  end if;
  return new;
end $$;

-- 反复点赞又取消、关注又取消时，不重复通知；被对方屏蔽的人不发通知
create or replace function public.linli_notify_social() returns trigger language plpgsql security definer set search_path = '' as $$
declare target uuid; actor uuid; kind text; pid bigint; cid bigint;
begin
  if tg_table_name = 'linli_comment_likes' then
    select user_id, post_id into target, pid from public.linli_comments where id = new.comment_id;
    actor := new.user_id; kind := 'comment_like'; cid := new.comment_id;
  else
    target := new.followed_id; actor := new.follower_id; kind := 'follow';
  end if;
  if target is null or target = actor
    or exists (select 1 from public.linli_blocks where blocker_id = target and blocked_id = actor)
    or exists (select 1 from public.linli_notifications n where n.user_id = target and n.actor_id = actor and n.type = kind and n.comment_id is not distinct from cid) then return new; end if;
  insert into public.linli_notifications(user_id, actor_id, type, post_id, comment_id) values (target, actor, kind, pid, cid);
  return new;
end $$;
drop trigger if exists linli_notify_clike on public.linli_comment_likes;
create trigger linli_notify_clike after insert on public.linli_comment_likes for each row execute function public.linli_notify_social();
drop trigger if exists linli_notify_follow on public.linli_follows;
create trigger linli_notify_follow after insert on public.linli_follows for each row execute function public.linli_notify_social();
revoke all on function public.linli_notify_social(), public.linli_block_unfollow(), public.linli_comment_parent_guard() from public, anon, authenticated;

-- 5) 商家相册：店主最多放 9 张
alter table public.linli_businesses add column if not exists photo_urls text[] not null default '{}'
  constraint linli_businesses_photos_check check (cardinality(photo_urls) <= 9 and char_length(array_to_string(photo_urls, ' ')) <= 5000);
grant select (photo_urls), insert (photo_urls), update (photo_urls) on public.linli_businesses to authenticated;
grant select (photo_urls) on public.linli_businesses to anon;

-- 网页看到这个开关才显示上面这些新功能
insert into public.linli_settings(key, value) values ('social', 'true'::jsonb) on conflict (key) do update set value = 'true'::jsonb;
commit;
notify pgrst, 'reload schema';
