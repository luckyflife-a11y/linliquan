-- 照片自动删除，再加三种情况：修改帖子或活动时拿掉的照片、换掉的商家照片、删除商家或广告时的照片
create or replace function public.linli_image_after_delete() returns trigger language plpgsql security definer set search_path to '' as $$
declare o jsonb := to_jsonb(old); nw text := case when tg_op = 'UPDATE' then to_jsonb(new)::text else '' end;
  owner text := coalesce(o ->> 'user_id', o ->> 'created_by', o ->> 'owner_id'); n int;
begin
  insert into public.linli_image_trash(path)
    select distinct substring(u from '/object/public/linli-images/([^?#]+)')
    from (select o ->> 'image_url' as u union all select o ->> 'cover_url'
      union all select jsonb_array_elements_text(case when jsonb_typeof(o -> 'image_urls') = 'array' then o -> 'image_urls' else '[]' end)
      union all select jsonb_array_elements_text(case when jsonb_typeof(o -> 'photo_urls') = 'array' then o -> 'photo_urls' else '[]' end)) x
    where u like 'https://vthuysxkirpaewgudaok.supabase.co/storage/v1/object/public/linli-images/' || owner || '/%' and position(u in nw) = 0
  on conflict do nothing;
  get diagnostics n = row_count;
  if n > 0 then perform public.linli_image_kick(); end if;
  return null;
exception when others then return null; -- 照片没排上队，也不能让删除或修改失败
end $$;
drop trigger if exists linli_image_clean on public.linli_businesses;
create trigger linli_image_clean after delete on public.linli_businesses for each row execute function public.linli_image_after_delete();
drop trigger if exists linli_image_clean on public.linli_campaigns;
create trigger linli_image_clean after delete on public.linli_campaigns for each row execute function public.linli_image_after_delete();
drop trigger if exists linli_image_edit on public.linli_posts;
create trigger linli_image_edit after update of image_urls on public.linli_posts for each row when (old.image_urls is distinct from new.image_urls) execute function public.linli_image_after_delete();
drop trigger if exists linli_image_edit on public.linli_events;
create trigger linli_image_edit after update of image_url on public.linli_events for each row when (old.image_url is distinct from new.image_url) execute function public.linli_image_after_delete();
drop trigger if exists linli_image_edit on public.linli_businesses;
create trigger linli_image_edit after update of cover_url, photo_urls on public.linli_businesses for each row when (old.cover_url is distinct from new.cover_url or old.photo_urls is distinct from new.photo_urls) execute function public.linli_image_after_delete();
