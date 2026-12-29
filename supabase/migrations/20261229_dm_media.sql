-- 私信可以发照片、位置、语音。文件放在不公开的 linli-dm 里，只有对话的两个人能打开。
-- body 始终有一句文字（例如“[图片]”），所以旧版网页、对话列表和手机推送不用改也能看懂。
alter table public.linli_messages add column if not exists kind text not null default 'text';
alter table public.linli_messages add column if not exists media jsonb;
-- 文件必须在“发信人/收信人/”文件夹里，不能引用别人的文件
alter table public.linli_messages add constraint linli_messages_media_ok check (coalesce(case kind
  when 'text' then media is null
  when 'image' then starts_with(media ->> 'path', sender_id || '/' || recipient_id || '/') and pg_column_size(media) < 1000
  when 'voice' then starts_with(media ->> 'path', sender_id || '/' || recipient_id || '/') and pg_column_size(media) < 1000
    and jsonb_typeof(media -> 'sec') = 'number' and (media ->> 'sec')::numeric between 1 and 60
  when 'location' then jsonb_typeof(media -> 'lat') = 'number' and jsonb_typeof(media -> 'lon') = 'number'
    and (media ->> 'lat')::numeric between -90 and 90 and (media ->> 'lon')::numeric between -180 and 180 and pg_column_size(media) < 2000
  else false end, false));

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
  values ('linli-dm', 'linli-dm', false, 10485760, '{image/jpeg,image/png,image/webp,image/gif,audio/mp4,audio/webm,audio/ogg,audio/aac,audio/mpeg}')
  on conflict (id) do nothing;
create policy "linli 私信文件只有两个人能看" on storage.objects for select to authenticated
  using (bucket_id = 'linli-dm' and (select auth.uid())::text in ((storage.foldername(name))[1], (storage.foldername(name))[2]));
create policy "linli 私信文件只能发给没屏蔽你的人" on storage.objects for insert to authenticated
  with check (bucket_id = 'linli-dm' and (storage.foldername(name))[1] = (select auth.uid())::text and array_length(storage.foldername(name), 1) = 2
    and not public.linli_is_banned() and not public.linli_is_blocked_by(((storage.foldername(name))[2])::uuid));
create policy "linli 私信文件自己能删" on storage.objects for delete to authenticated
  using (bucket_id = 'linli-dm' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- 私信被删除时（例如有人删除账号），文件也从服务器删掉。排队时前面加“dm:”，清理程序据此去 linli-dm 里删
create or replace function public.linli_dm_after_delete() returns trigger language plpgsql security definer set search_path to '' as $$
begin
  insert into public.linli_image_trash(path) values ('dm:' || (old.media ->> 'path')) on conflict do nothing;
  perform public.linli_image_kick();
  return null;
exception when others then return null; -- 文件没排上队，也不能让删除失败
end $$;
revoke all on function public.linli_dm_after_delete() from public, anon, authenticated;
create or replace trigger linli_dm_clean after delete on public.linli_messages for each row when (old.media ? 'path') execute function public.linli_dm_after_delete();
