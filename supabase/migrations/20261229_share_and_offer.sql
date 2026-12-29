-- 二手“可议价”，以及有新内容时马上生成转发网页（只加东西，不改旧数据）
alter table public.linli_posts add column if not exists negotiable boolean not null default false;

insert into public.linli_private_config(k, v) values ('pages_secret', encode(extensions.gen_random_bytes(24), 'hex')) on conflict (k) do nothing;

-- 叫 linli-pages 去通知 GitHub 重新生成网页。出错也不能影响发帖，所以全部吞掉
create or replace function public.linli_pages_kick() returns trigger language plpgsql security definer set search_path to '' as $$
declare s text;
begin
  begin
    select v into s from public.linli_private_config where k = 'pages_secret';
    if exists (select 1 from public.linli_settings where key = 'fast_share' and value = 'true'::jsonb) then
      perform net.http_post(url := 'https://vthuysxkirpaewgudaok.supabase.co/functions/v1/linli-pages', body := '{}'::jsonb,
        headers := jsonb_build_object('Content-Type', 'application/json', 'x-pages-secret', s), timeout_milliseconds := 10000);
    end if;
  exception when others then raise warning 'linli_pages_kick: %', sqlerrm;
  end;
  return null;
end $$;
revoke all on function public.linli_pages_kick() from public, anon, authenticated;

-- 整句触发一次（一次导入很多家店也只通知一次）；浏览次数变化不算
create or replace trigger linli_pages after insert or delete or update of title, content, price, sold, negotiable, image_urls, neighborhood, topic, category on public.linli_posts for each statement execute function public.linli_pages_kick();
create or replace trigger linli_pages after insert or delete or update of title, description, type, starts_at, location, neighborhood, image_url on public.linli_events for each statement execute function public.linli_pages_kick();
create or replace trigger linli_pages after insert or delete or update of name, description, category, categories, neighborhood, cover_url, photo_urls on public.linli_businesses for each statement execute function public.linli_pages_kick();
create or replace trigger linli_pages after insert or delete or update of name, description, topic, join_mode on public.linli_groups for each statement execute function public.linli_pages_kick();
