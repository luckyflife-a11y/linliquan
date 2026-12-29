#!/usr/bin/env bash
# 在本机用 Docker 开一套独立的测试后台（数据库 + 登录 + 接口 + 图片），和正式网站完全分开。
# 用法：tests/backend/up.sh          关掉：docker rm -f llt-db llt-auth llt-rest llt-storage; docker network rm llt
set -euo pipefail
cd "$(dirname "$0")/../.."
PW=local-test-only; export JWT="local-test-only-secret-with-at-least-32-chars"
docker rm -f llt-db llt-auth llt-rest llt-storage >/dev/null 2>&1 || true
docker network inspect llt >/dev/null 2>&1 || docker network create llt >/dev/null
docker run -d --name llt-db --network llt -p 127.0.0.1:55432:5432 -e POSTGRES_PASSWORD=$PW -e JWT_SECRET="$JWT" -e JWT_EXP=3600 supabase/postgres:17.6.1.063 >/dev/null
sql() { docker exec -i -e PGPASSWORD=$PW llt-db psql -h 127.0.0.1 -v ON_ERROR_STOP=1 -q "$@"; }
for _ in $(seq 60); do sql -U supabase_admin -d postgres -c 'select 1' >/dev/null 2>&1 && break; sleep 1; done
sql -U supabase_admin -d postgres -c "alter role authenticator password '$PW'; alter role supabase_auth_admin password '$PW'; alter role supabase_storage_admin password '$PW';"
URL="http://127.0.0.1:8150"
docker run -d --name llt-auth --network llt -p 127.0.0.1:59999:9999 -e GOTRUE_API_HOST=0.0.0.0 -e GOTRUE_API_PORT=9999 -e API_EXTERNAL_URL="$URL/auth/v1" -e GOTRUE_DB_DRIVER=postgres \
  -e GOTRUE_DB_DATABASE_URL="postgres://supabase_auth_admin:$PW@llt-db:5432/postgres" -e GOTRUE_SITE_URL="http://other-site.test" -e GOTRUE_URI_ALLOW_LIST="$URL/**" -e GOTRUE_JWT_SECRET="$JWT" -e GOTRUE_JWT_EXP=3600 -e GOTRUE_JWT_AUD=authenticated \
  -e GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated -e GOTRUE_JWT_ADMIN_ROLES=service_role -e GOTRUE_DISABLE_SIGNUP=false -e GOTRUE_EXTERNAL_EMAIL_ENABLED=true -e GOTRUE_MAILER_AUTOCONFIRM=false -e GOTRUE_PASSWORD_MIN_LENGTH=6 \
  -e GOTRUE_SMTP_HOST=host.docker.internal -e GOTRUE_SMTP_PORT=52525 -e GOTRUE_SMTP_ADMIN_EMAIL=test@example.com -e GOTRUE_SMTP_MAX_FREQUENCY=1s -e GOTRUE_RATE_LIMIT_EMAIL_SENT=1000 \
  -e GOTRUE_MAILER_URLPATHS_CONFIRMATION=/verify -e GOTRUE_MAILER_URLPATHS_RECOVERY=/verify --add-host host.docker.internal:host-gateway supabase/gotrue:v2.186.0 >/dev/null
docker run -d --name llt-storage --network llt -p 127.0.0.1:55000:5000 -e ANON_KEY=x -e SERVICE_KEY=x -e AUTH_JWT_SECRET="$JWT" -e PGRST_JWT_SECRET="$JWT" -e DATABASE_URL="postgres://supabase_storage_admin:$PW@llt-db:5432/postgres" \
  -e FILE_SIZE_LIMIT=52428800 -e STORAGE_BACKEND=file -e FILE_STORAGE_BACKEND_PATH=/tmp/storage -e TENANT_ID=t -e REGION=x -e GLOBAL_S3_BUCKET=x -e ENABLE_IMAGE_TRANSFORMATION=false supabase/storage-api:v1.33.0 >/dev/null
for _ in $(seq 60); do sql -U postgres -d postgres -c 'select id, email from auth.identities limit 1; select id, public from storage.buckets limit 1; select name, bucket_id from storage.objects limit 1' >/dev/null 2>&1 && break; sleep 1; done
{ cat tests/backend/base.sql supabase/migrations/20261215_linli_settings.sql supabase/migrations/20261217_group_admin.sql supabase/migrations/20261217_biz_claims.sql
  cat supabase/migrations/20261222_report_group.sql
  # 官方发帖账号是正式网站的，测试环境里没有
  sed '/^insert into public.linli_bot_profiles/,/;$/d' supabase/migrations/20261218_post_drafts.sql
  [ -n "${OLD_DB:-}" ] || { cat supabase/migrations/20261223_social.sql; echo 'create table if not exists public.linli_private_config(k text primary key, v text not null); alter table public.linli_private_config enable row level security; create extension if not exists pg_net with schema extensions;'; cat supabase/migrations/20261228_event_place.sql supabase/migrations/20261229_event_online.sql supabase/migrations/20261229_share_and_offer.sql supabase/migrations/20261229_image_clean.sql supabase/migrations/20261229_dm_media.sql supabase/migrations/20261229_phone_verify.sql; }; } | sql -U postgres -d postgres
sql -U postgres -d postgres <<'S'
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types) values ('linli-images','linli-images',true,5242880,'{image/jpeg,image/png,image/webp,image/gif}');
create policy "upload own" on storage.objects for insert to authenticated with check (bucket_id = 'linli-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "delete own" on storage.objects for delete to authenticated using (bucket_id = 'linli-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
S
docker run -d --name llt-rest --network llt -p 127.0.0.1:53000:3000 -e PGRST_DB_URI="postgres://authenticator:$PW@llt-db:5432/postgres" -e PGRST_DB_SCHEMAS=public -e PGRST_DB_ANON_ROLE=anon -e PGRST_JWT_SECRET="$JWT" -e PGRST_DB_MAX_ROWS=1000 postgrest/postgrest:v14.1 >/dev/null
echo "测试后台已就绪"
