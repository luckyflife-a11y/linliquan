-- 举报小组一直提交不成功：举报类型的限制里漏了“小组”。只放宽这一条限制，不改任何已有数据。
-- 还没有在正式数据库执行，需要网站主人同意后再运行。
alter table public.linli_reports drop constraint if exists linli_reports_target_type_check;
alter table public.linli_reports add constraint linli_reports_target_type_check
  check (target_type in ('post','comment','user','business','event','message','group'));
