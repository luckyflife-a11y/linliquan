// 往刚建好的本机测试数据库放测试数据：账号、帖子、二手、活动、商家（商家名单是仓库里已有的公开资料）。全部标明“测试”。
// 要从头再来：重新运行 up.sh，会得到一个全新的空数据库。
import { readFileSync } from 'node:fs';
import { sql, user } from './gateway.mjs';

export async function seed() {
  const A = await user('lin', { nick: '测试用户小林' });
  const B = await user('wang', { nick: '测试用户王阿姨' });
  const biz = await user('shop', { nick: '测试店主' });
  const admin = await user('admin', { nick: '测试管理员' });
  sql(`insert into linli_admins values ('${admin}'); insert into linli_settings(key, value) values ('watch_enabled', 'false') on conflict do nothing;`);
  for (const [f, city] of [['guelph', 'Guelph'], ['flushing', 'Flushing']]) {
    const j = readFileSync(new URL(`../../supabase/seed/${f}_businesses.json`, import.meta.url), 'utf8');
    sql(`insert into linli_businesses(owner_id, name, category, categories, address, phone, website, lat, lon, neighborhood, source, source_id)
      select null, left(x->>'name', 60), x->>'category', array[x->>'category'], x->>'address', left(x->>'phone', 40), left(x->>'website', 200), (x->>'lat')::float, (x->>'lon')::float, '${city}', 'test', x->>'source_id'
      from jsonb_array_elements($j$${j}$j$::jsonb) x;`);
  }
  sql(`
    insert into linli_groups(name, topic, description, icon, created_by) values
      ('测试·徒步小组', '户外运动', '（测试）周末一起走走', '🥾', '${B}'), ('测试·审核小组', '读书', '（测试）需要审核', '📚', '${B}');
    update linli_groups set join_mode = 'approval' where name = '测试·审核小组';
    insert into linli_posts(user_id, category, title, content, neighborhood, created_at, topic)
      select '${B}', '动态', '【测试】第 ' || i || ' 条', '（测试内容）' || repeat('这是用来检查列表位置的文字。', 1 + i % 5), 'Guelph', now() - i * interval '7 minutes', case when i % 6 = 0 then '本地新闻' end
      from generate_series(1, 90) i;
    insert into linli_posts(user_id, category, title, content, neighborhood, price, market_cat) values
      ('${B}', '二手', '【测试】双人沙发', '（测试）九成新', 'Guelph', 120, '家具'), ('${B}', '二手', '【测试】一箱旧书', '（测试）送给邻居', 'Guelph', 0, '图书文具'),
      ('${B}', '求助', '【测试】哪里可以办驾照翻译？', '（测试内容）', 'Guelph', null, null);
    insert into linli_events(created_by, title, description, type, starts_at, location, neighborhood) values
      ('${B}', '【测试】周末河边散步', '（测试）', '聚会交友', now() + interval '3 days', '测试公园', 'Guelph');`);
  return { A, B, biz, admin };
}
