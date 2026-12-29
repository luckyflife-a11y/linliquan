-- 同一个 Resend 账号还要发注册邮件和 FongBee 的抓取报警（每天约 16 封），提醒邮件每天最多 55 封
create or replace function public.linli_mail_left() returns int language sql stable security definer set search_path to '' as $$
  select greatest(0, 55 - (select count(*) from public.linli_mail_log where ok and created_at > now() - interval '24 hours'))::int
$$;
