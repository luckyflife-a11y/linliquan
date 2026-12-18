-- 内容草稿：AI（在 Claude 里）写好的帖子先放在这里，管理员在后台看、改，点「发布」才出现在网站上。
-- 只有管理员能看、能改。发布 = 用选定的作者账号插入一条正式帖子。

create table if not exists public.linli_post_drafts (
  id bigint generated always as identity primary key,
  title text not null check (char_length(title) between 1 and 100),
  content text not null check (char_length(content) between 1 and 5000),
  category text not null default '动态' check (category in ('动态','二手','商家推荐','求助')),
  topic text check (topic is null or char_length(topic) <= 20),
  neighborhood text not null default 'Guelph' check (char_length(neighborhood) between 1 and 40),
  image_urls text[] not null default '{}' check (cardinality(image_urls) <= 6),
  author_id uuid references public.linli_profiles(id) on delete set null,   -- 用哪个账号发；空 = 发布的管理员自己
  wechat_text text check (wechat_text is null or char_length(wechat_text) <= 1000), -- 转发微信群用的文字（可空，后台会自动生成）
  note text,                                    -- 给管理员看的备注（比如"信息来自某某装修师傅"）
  source text not null default 'ai',            -- ai / manual
  status text not null default 'draft' check (status in ('draft','published','discarded')),
  post_id bigint references public.linli_posts(id) on delete set null,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz
);
create index if not exists linli_post_drafts_status_idx on public.linli_post_drafts (status, created_at desc);

alter table public.linli_post_drafts enable row level security;
create policy "drafts admin select" on public.linli_post_drafts for select to authenticated using (public.linli_is_admin());
create policy "drafts admin insert" on public.linli_post_drafts for insert to authenticated with check (public.linli_is_admin());
create policy "drafts admin update" on public.linli_post_drafts for update to authenticated using (public.linli_is_admin()) with check (public.linli_is_admin());
create policy "drafts admin delete" on public.linli_post_drafts for delete to authenticated using (public.linli_is_admin());
revoke all on public.linli_post_drafts from anon;
grant select, insert, update, delete on public.linli_post_drafts to authenticated;

-- 可以选来发帖的"官方账号"（比如「Guelph 本地新闻」「邻里圈小编」）。管理员自己的账号不用登记。
create table if not exists public.linli_bot_profiles (
  profile_id uuid primary key references public.linli_profiles(id) on delete cascade,
  label text not null
);
alter table public.linli_bot_profiles enable row level security;
create policy "bots admin select" on public.linli_bot_profiles for select to authenticated using (public.linli_is_admin());
revoke all on public.linli_bot_profiles from anon;
grant select on public.linli_bot_profiles to authenticated;
insert into public.linli_bot_profiles (profile_id, label)
  values ('454be43a-4810-47fc-b174-da096388920c', 'Guelph 本地新闻') on conflict do nothing;

-- 发布草稿：只有管理员能用；作者只能是管理员自己或登记过的官方账号。
create or replace function public.linli_publish_draft(did bigint)
returns bigint language plpgsql security definer set search_path = public as $$
declare d public.linli_post_drafts; who uuid; pid bigint;
begin
  if not public.linli_is_admin() then raise exception '只有管理员可以发布' using errcode = '42501'; end if;
  select * into d from public.linli_post_drafts where id = did for update;
  if not found then raise exception '找不到这份草稿'; end if;
  if d.status = 'published' then return d.post_id; end if;
  who := coalesce(d.author_id, auth.uid());
  if who <> auth.uid() and not exists (select 1 from public.linli_bot_profiles where profile_id = who) then
    raise exception '这个账号不能用来发帖';
  end if;
  if not exists (select 1 from public.linli_profiles where id = who) then raise exception '发帖账号还没有个人资料'; end if;
  insert into public.linli_posts (user_id, category, topic, title, content, neighborhood, image_urls)
    values (who, d.category, d.topic, d.title, d.content, d.neighborhood, d.image_urls)
    returning id into pid;
  update public.linli_post_drafts set status = 'published', post_id = pid, published_at = now(), updated_at = now() where id = did;
  return pid;
end $$;
revoke all on function public.linli_publish_draft(bigint) from public, anon;
grant execute on function public.linli_publish_draft(bigint) to authenticated;
