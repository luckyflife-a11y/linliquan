-- 邻里守望 · 数据库权限测试（只在测试库运行！会插入虚构测试用户与数据）
-- 2026-12-15 在测试库 linliquan-watch-test 运行：23 项全部符合预期（“访客读不到底表”需清空 JWT 后单独复查，结果 0 行）。
-- 前置：已执行 supabase/migrations/20261215_watch_v1.sql 与 regions_seed。
insert into auth.users(id, email, aud, role) values
 ('00000000-0000-0000-0000-00000000000a','test-res-a@example.com','authenticated','authenticated'),
 ('00000000-0000-0000-0000-00000000000b','test-res-b@example.com','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000e1','test-editor@example.com','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000a1','test-rev1@example.com','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000a2','test-rev2@example.com','authenticated','authenticated')
on conflict do nothing;
insert into watch_staff(user_id, role) values ('00000000-0000-0000-0000-0000000000e1','editor'),('00000000-0000-0000-0000-0000000000a1','reviewer'),('00000000-0000-0000-0000-0000000000a2','reviewer') on conflict do nothing;
create table if not exists zz_test_log(n serial, name text, ok boolean, info text);
grant all on zz_test_log to anon, authenticated; grant usage on sequence zz_test_log_n_seq to anon, authenticated;
create or replace function zz_as(uid text) returns void language sql set search_path = public as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, false), set_config('request.jwt.claim.sub', uid, false);
$$;
grant execute on function zz_as(text) to anon, authenticated;

select zz_as('00000000-0000-0000-0000-0000000000e1'); set role authenticated;
insert into watch_events(id,title,summary,region_key,tz,sources,private_notes) values ('t-nyc','测试事件（虚构）纽约','摘要A','US-NY-nyc','America/New_York','[{"name":"s","url":"https://example.org"}]','内部备注');
insert into watch_events(id,title,summary,region_key,tz,sources,sensitive) values ('t-min','测试事件（虚构）未成年人','摘要B','CA-ON-toronto','America/Toronto','[{"name":"s","url":"https://example.org"}]','{"minors":true}');
insert into watch_actions(event_id,type,title,organizer,url,starts_at,tz,region_key) values ('t-nyc','vigil','多伦多悼念（虚构）','示例协会','https://example.org/v','2026-12-20T23:00:00Z','America/Toronto','CA-ON-toronto');
insert into watch_demands(event_id,item,agency,basis_url,next_review,maintainer) values ('t-nyc','改善照明','示例交通局','https://example.org/b','2027-01-10','编辑');
select watch_transition('t-nyc','submit'); select watch_transition('t-min','submit');
do $$ begin perform watch_transition('t-nyc','approve'); insert into zz_test_log(name,ok) values ('编辑（非复核人）不能批准', false);
exception when others then insert into zz_test_log(name,ok,info) values ('编辑（非复核人）不能批准', true, sqlerrm); end $$;
do $$ begin update watch_demands set status='responded' where event_id='t-nyc'; insert into zz_test_log(name,ok) values ('无回应原文不能标“已回应”', false);
exception when others then insert into zz_test_log(name,ok,info) values ('无回应原文不能标“已回应”', true, sqlerrm); end $$;
reset role;

select zz_as('00000000-0000-0000-0000-00000000000a'); set role authenticated;
insert into watch_follows(kind,target) values ('region','CA-ON-toronto');
do $$ begin insert into watch_events(id,title,region_key,tz) values ('t-x','x','CA','UTC'); insert into zz_test_log(name,ok) values ('居民不能创建事件', false);
exception when others then insert into zz_test_log(name,ok,info) values ('居民不能创建事件', true, sqlerrm); end $$;
insert into zz_test_log(name,ok) select '居民读不到待审事件', (select count(*) from watch_events)=0 and (select count(*) from watch_events_public)=0;
do $$ begin perform watch_transition('t-nyc','approve'); insert into zz_test_log(name,ok) values ('居民不能调用审核函数', false);
exception when others then insert into zz_test_log(name,ok,info) values ('居民不能调用审核函数', true, sqlerrm); end $$;
insert into zz_test_log(name,ok) select '居民读不到 outbox', (select count(*) from watch_outbox)=0;
reset role;
select zz_as('00000000-0000-0000-0000-00000000000b'); set role authenticated;
insert into watch_follows(kind,target) values ('event','t-nyc'),('region','CA-ON-toronto');
insert into zz_test_log(name,ok) select '关注名单只有本人可见', (select count(*) from watch_follows)=2;
reset role;

select zz_as('00000000-0000-0000-0000-0000000000a1'); set role authenticated;
select watch_transition('t-nyc','approve'); select watch_transition('t-min','approve');
insert into zz_test_log(name,ok,info) select '涉及未成年人：一人批准后仍待审', status='pending', status from watch_events where id='t-min';
do $$ begin perform watch_transition('t-min','approve'); insert into zz_test_log(name,ok) values ('同一复核人不能批准两次', false);
exception when others then insert into zz_test_log(name,ok,info) values ('同一复核人不能批准两次', true, sqlerrm); end $$;
do $$ begin perform watch_transition('t-nyc','retract',''); insert into zz_test_log(name,ok) values ('撤回必须写原因', false);
exception when others then insert into zz_test_log(name,ok,info) values ('撤回必须写原因', true, sqlerrm); end $$;
reset role;
select zz_as('00000000-0000-0000-0000-0000000000a2'); set role authenticated; select watch_transition('t-min','approve'); reset role;

select set_config('request.jwt.claims', '{"role":"anon"}', false), set_config('request.jwt.claim.sub', '', false);
set role anon;
insert into zz_test_log(name,ok,info) select '访客能读到已发布事件', count(*)=2, count(*)::text from watch_events_public;
do $$ begin perform private_notes from watch_events_public; insert into zz_test_log(name,ok) values ('公开视图不含内部备注列', false);
exception when others then insert into zz_test_log(name,ok,info) values ('公开视图不含内部备注列', true, sqlerrm); end $$;
insert into zz_test_log(name,ok) select '访客读不到底表', (select count(*) from watch_events)=0;
insert into zz_test_log(name,ok) select '访客读不到别人的关注', (select count(*) from watch_follows)=0;
reset role;

select zz_as('00000000-0000-0000-0000-0000000000e1'); set role authenticated;
insert into watch_updates(event_id,type,text,source_url) values ('t-nyc','official','警方通报（虚构）','https://example.org/p');
insert into watch_updates(event_id,type,text,source_url,unverified_allegation) values ('t-nyc','media','（未核实）有人声称知道嫌疑人','https://example.org/r', true);
select watch_submit_update(id) from watch_updates where event_id='t-nyc';
do $$ begin perform watch_publish_update((select min(id) from watch_updates)); insert into zz_test_log(name,ok) values ('编辑不能发布自己的条目', false);
exception when others then insert into zz_test_log(name,ok,info) values ('编辑不能发布自己的条目', true, sqlerrm); end $$;
reset role;
select zz_as('00000000-0000-0000-0000-0000000000a1'); set role authenticated;
select watch_publish_update((select min(id) from watch_updates));
do $$ begin perform watch_publish_update((select max(id) from watch_updates)); insert into zz_test_log(name,ok) values ('未核实指控不能发布', false);
exception when others then insert into zz_test_log(name,ok,info) values ('未核实指控不能发布', true, sqlerrm); end $$;
select watch_cancel_action((select min(id) from watch_actions), '主办方公告取消（虚构）');
reset role;
select watch_deliver();
insert into zz_test_log(name,ok,info) select '跨境：只关注多伦多的居民 A 只收到活动取消', count(*)=1 and bool_and(type='action_cancelled'), string_agg(type, ',') from watch_inbox where user_id='00000000-0000-0000-0000-00000000000a';
insert into zz_test_log(name,ok,info) select '居民 B 收到进展 1 条 + 活动取消 1 条（不重复）', count(*)=2, string_agg(type, ',') from watch_inbox where user_id='00000000-0000-0000-0000-00000000000b';
select set_config('request.jwt.claims', '{"role":"anon"}', false); set role anon;
insert into zz_test_log(name,ok) select '公开时间线不含未核实指控', (select count(*) from watch_updates_public)=1;
reset role;

select zz_as('00000000-0000-0000-0000-0000000000a1'); set role authenticated; select watch_transition('t-nyc','retract','来源被证伪（演示）'); reset role;
select set_config('request.jwt.claims', '{"role":"anon"}', false); set role anon;
insert into zz_test_log(name,ok) select '撤回后公开视图只剩撤回说明', (select title is null and summary like '%已撤回%' from watch_events_public where id='t-nyc');
insert into zz_test_log(name,ok) select '撤回后时间线不再公开', (select count(*) from watch_updates_public where event_id='t-nyc')=0;
reset role;
insert into zz_test_log(name,ok) select '撤回后原通知不再显示旧标题', not exists(select 1 from watch_inbox where body like '%测试事件（虚构）纽约%');
select zz_as('00000000-0000-0000-0000-00000000000b'); set role authenticated; update watch_follows set unsubscribed_at = now() where kind='event'; reset role;
select watch_deliver();
insert into zz_test_log(name,ok,info) select '退订后撤回通知被跳过', bool_and(status='skipped'), string_agg(status||':'||coalesce(skip_reason,''), ',') from watch_outbox where type='retraction' and user_id='00000000-0000-0000-0000-00000000000b';
select name, ok, info from zz_test_log order by n;
-- 清理测试工具（测试数据保留在测试库，方便复查）
drop function if exists zz_as(text); drop table if exists zz_test_log;
