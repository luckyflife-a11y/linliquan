-- 邻里圈 数据库结构（放在已有项目中，表名都以 linli_ 开头）
create table public.linli_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null default '新邻居',
  neighborhood text not null default '未填写',
  created_at timestamptz not null default now()
);

create table public.linli_posts (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.linli_profiles(id) on delete cascade,
  category text not null check (category in ('动态','二手','商家推荐','求助')),
  title text not null check (char_length(title) between 1 and 100),
  content text not null check (char_length(content) between 1 and 5000),
  price numeric(10,2),
  neighborhood text not null,
  created_at timestamptz not null default now()
);
create index linli_posts_created_idx on public.linli_posts (created_at desc);
create index linli_posts_user_idx on public.linli_posts (user_id);

create table public.linli_comments (
  id bigint generated always as identity primary key,
  post_id bigint not null references public.linli_posts(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.linli_profiles(id) on delete cascade,
  content text not null check (char_length(content) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index linli_comments_post_idx on public.linli_comments (post_id, created_at);
create index linli_comments_user_idx on public.linli_comments (user_id);

alter table public.linli_profiles enable row level security;
alter table public.linli_posts enable row level security;
alter table public.linli_comments enable row level security;

create policy "任何人可查看资料" on public.linli_profiles for select using (true);
create policy "只能创建自己的资料" on public.linli_profiles for insert to authenticated
  with check ((select auth.uid()) = id);
create policy "只能修改自己的资料" on public.linli_profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "任何人可看帖子" on public.linli_posts for select using (true);
create policy "登录后可发帖" on public.linli_posts for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "只能删除自己的帖子" on public.linli_posts for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy "任何人可看评论" on public.linli_comments for select using (true);
create policy "登录后可评论" on public.linli_comments for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "只能删除自己的评论" on public.linli_comments for delete to authenticated
  using ((select auth.uid()) = user_id);

