-- 删帖子或活动时，照片也从服务器删掉。
-- 只删发布的人自己文件夹里的照片，而且别处（帖子、活动、商家、广告、头像、草稿、私信）没有再用到。
create table if not exists public.linli_image_trash (path text primary key, queued_at timestamptz not null default now());
alter table public.linli_image_trash enable row level security;
revoke all on public.linli_image_trash from anon, authenticated;
insert into public.linli_private_config(k, v) values ('image_clean_secret', encode(extensions.gen_random_bytes(24), 'hex')) on conflict (k) do nothing;

create or replace function public.linli_image_kick() returns void language plpgsql security definer set search_path to '' as $$
declare s text;
begin
  select v into s from public.linli_private_config where k = 'image_clean_secret';
  perform net.http_post(url := 'https://vthuysxkirpaewgudaok.supabase.co/functions/v1/linli-image-clean', body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-clean-secret', s), timeout_milliseconds := 10000);
end $$;

create or replace function public.linli_image_after_delete() returns trigger language plpgsql security definer set search_path to '' as $$
declare r jsonb := to_jsonb(old); owner text := coalesce(r ->> 'user_id', r ->> 'created_by'); n int;
begin
  insert into public.linli_image_trash(path)
    select distinct substring(u from '/object/public/linli-images/([^?#]+)')
    from (select r ->> 'image_url' as u union all select jsonb_array_elements_text(case when jsonb_typeof(r -> 'image_urls') = 'array' then r -> 'image_urls' else '[]' end)) x
    where u like 'https://vthuysxkirpaewgudaok.supabase.co/storage/v1/object/public/linli-images/' || owner || '/%'
  on conflict do nothing;
  get diagnostics n = row_count;
  if n > 0 then perform public.linli_image_kick(); end if;
  return old;
exception when others then return old; -- 照片没排上队，也不能让删除失败
end $$;
drop trigger if exists linli_image_clean on public.linli_posts;
create trigger linli_image_clean after delete on public.linli_posts for each row execute function public.linli_image_after_delete();
drop trigger if exists linli_image_clean on public.linli_events;
create trigger linli_image_clean after delete on public.linli_events for each row execute function public.linli_image_after_delete();

-- 给清理程序：还在用的移出队伍，其余的交出去（最多 50 张）
create or replace function public.linli_image_trash_take() returns setof text language plpgsql security definer set search_path to '' as $$
begin
  delete from public.linli_image_trash t where
       exists (select 1 from public.linli_posts p where position(t.path in array_to_string(p.image_urls, ' ')) > 0)
    or exists (select 1 from public.linli_post_drafts p where position(t.path in array_to_string(p.image_urls, ' ')) > 0)
    or exists (select 1 from public.linli_events p where position(t.path in p.image_url) > 0)
    or exists (select 1 from public.linli_businesses p where position(t.path in p.cover_url) > 0 or position(t.path in array_to_string(p.photo_urls, ' ')) > 0)
    or exists (select 1 from public.linli_campaigns p where position(t.path in p.image_url) > 0)
    or exists (select 1 from public.linli_profiles p where position(t.path in p.avatar_url) > 0)
    or exists (select 1 from public.linli_messages p where position(t.path in p.body) > 0);
  return query select path from public.linli_image_trash order by queued_at limit 50;
end $$;
revoke all on function public.linli_image_kick(), public.linli_image_after_delete(), public.linli_image_trash_take() from public, anon, authenticated;
grant execute on function public.linli_image_trash_take() to service_role;
grant select, delete on public.linli_image_trash to service_role;
