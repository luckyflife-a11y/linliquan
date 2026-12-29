// 手机验证：真的数据库和真的网页，短信公司是假的（验证码固定 246810）。
// 运行：tests/backend/up.sh && node tests/backend/phone.mjs
import { createClient } from '@supabase/supabase-js';
import { gateway, BASE, sql, user, PASS, ANON, SERVICE } from './gateway.mjs';
import { ok, run } from './runner.mjs';
import { phone, close, at, go, text, login } from './browser.mjs';
import { handle } from '../../supabase/functions/linli-phone/core.ts';
const ROOT = new URL('../../', import.meta.url).pathname.replace(/\/$/, ''); await gateway(ROOT);
const db = createClient(BASE, SERVICE, { auth: { persistSession: false } }), sent = [];
const tw = { lookup: async (p) => (p.startsWith('+1876') ? { country: 'JM' } : p.startsWith('+1500') ? { country: 'US', type: 'nonFixedVoip' } : { country: 'CA' }), send: async (p) => { sent.push(p); return ''; }, check: async (p, c) => (c === '246810' ? '' : 'code') };
const tag = Date.now().toString(36).slice(-5), one = (q) => sql(q).split('\n')[0], gate = (m) => sql(`update linli_settings set value='"${m}"' where key='phone_gate'`);
const make = async (n) => { const name = n + tag, id = await user(name, { nick: n + tag }), c = createClient(BASE, ANON, { auth: { persistSession: false } }); await c.auth.signInWithPassword({ email: name + '@example.com', password: PASS }); return { name, id, c }; };
const fn = (u, b) => handle(b, u.id, db, tw), later = (u) => sql(`update linli_phone_sends set created_at = created_at - interval '2 minutes' where user_id='${u.id}'`);
let num = 1000 + Math.floor(Math.random() * 8000); const fresh = () => `416555${num++}`;
const verify = async (u, p = fresh()) => { await fn(u, { act: 'send', phone: p }); return fn(u, { act: 'check', phone: p, code: '246810' }); };
const post = (u, category = '求助') => u.c.from('linli_posts').insert({ user_id: u.id, category, title: 't', content: 'c', neighborhood: 'Guelph' }).select('id').single();
const need = (r) => /need_phone/.test(r.error?.message || '');
const show = async (u, h) => { const p = await phone(); await p.context().route('**/functions/v1/linli-phone', async (r) => (r.request().method() === 'OPTIONS' ? r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } }) : r.fulfill({ json: await fn(u, r.request().postDataJSON()) }))); await login(p, u.name); await go(p, h, 900); return p; };
const T = {
  async '开关关着：什么都不变'() {
    gate('off'); const a = await make('off'), b = await make('offb');
    ok(!(await post(a)).error, '关着能发求助'); ok(!(await a.c.from('linli_messages').insert({ recipient_id: b.id, body: 'hi' })).error, '关着能私信'); ok((await fn(a, { act: 'send', phone: fresh() })).err === 'off', '关着不能发短信');
  },
  async '规则：哪些要验证'() {
    gate('on'); const a = await make('ra'), b = await make('rb'), ev = { title: 't', type: '聚会交友', starts_at: new Date(Date.now() + 9e7).toISOString(), location: 'x', neighborhood: 'Guelph' };
    ok(need(await post(a, '二手')) && need(await post(a, '求助')), '二手和求助要验证'); const n = await post(a, '动态'); ok(!n.error, '普通帖子不用 ' + n.error?.message);
    ok(need(await a.c.from('linli_posts').update({ category: '二手' }).eq('id', n.data.id).select()), '不能先发普通帖再改成二手');
    ok(!(await a.c.from('linli_comments').insert({ post_id: n.data.id, content: 'c' })).error, '评论不用');
    ok(need(await a.c.from('linli_events').insert(ev)), '活动要验证'); ok(need(await a.c.from('linli_businesses').insert({ name: 'x', category: '其他服务', neighborhood: 'Guelph' })), '添加店铺要验证');
    const biz = one(`insert into linli_businesses(name, category, neighborhood) values ('店${tag}','其他服务','Guelph') returning id`), cl = { business_id: +biz, contact_name: 'a', contact_phone: '4165550000', role: '店主' };
    ok(need(await a.c.from('linli_biz_claims').insert(cl)), '认领要验证'); ok(need(await a.c.from('linli_messages').insert({ recipient_id: b.id, body: 'hi' })), '私信陌生人要验证');
    ok((await verify(b)).ok, 'b 验证成功'); ok(!(await b.c.from('linli_messages').insert({ recipient_id: a.id, body: 'hi' })).error, 'b 能私信'); ok(!(await a.c.from('linli_messages').insert({ recipient_id: b.id, body: '回复' })).error, '回复别人不用验证');
    ok((await verify(a)).ok, 'a 验证成功'); const rs = [await post(a, '二手'), await a.c.from('linli_events').insert(ev), await a.c.from('linli_businesses').insert({ name: 'x', category: '其他服务', neighborhood: 'Guelph' }), await a.c.from('linli_biz_claims').insert(cl)]; ok(rs.every((r) => !r.error), '验证后都能做 ' + rs.map((r) => r.error?.message));
  },
  async '保密和防作弊'() {
    gate('on'); const a = await make('pa'), b = await make('pb'), p = fresh();
    const up = await a.c.from('linli_profiles').update({ phone_ok: true }).eq('id', a.id).select('phone_ok').single(); ok(up.data?.phone_ok === false, '不能自己标成已验证');
    for (const t of ['linli_phones', 'linli_phone_sends', 'linli_phone_bans', 'linli_private_config']) ok((await a.c.from(t).select('*')).error || !(await a.c.from(t).select('*')).data?.length, '读不到 ' + t);
    for (const [f, x] of [['linli_phone_done', { uid: a.id, p_phone: '+14165550123' }], ['linli_phone_take', { uid: a.id, p_phone: 'x', per_user: 9, per_phone: 9, per_site: 9 }], ['linli_phone_mark', { p_phone: 'x' }], ['linli_admin_set_phone', { target: a.id, pass: true }], ['linli_admin_phones', {}]]) ok((await a.c.rpc(f, x)).error, '普通用户不能调用 ' + f);
    ok((await verify(a, p)).ok, 'a 验证'); ok((await verify(b, p)).err === 'used', '同一个号码不能给第二个账号'); ok(need(await post(b)), 'b 仍然没验证');
    ok(one(`select phone_ok from linli_profiles where id='${a.id}'`) === 't', '标记已更新'); const me = await a.c.rpc('linli_my_phone'); ok(me.data?.last2 === p.slice(-2) && Object.keys(me.data).length === 2, '自己只看到最后两位');
    ok(!sql('select row_to_json(x) from linli_phones x union all select row_to_json(x) from linli_phone_sends x').includes(p), '数据库里没有完整号码');
    sql(`update linli_profiles set banned_at=now() where id='${a.id}'`); await a.c.rpc('linli_delete_my_account'); ok(one(`select count(*) from linli_phones where user_id='${a.id}'`) === '0', '删号后记录没了');
    const c = await make('pc'); ok((await verify(c, p)).err === 'used', '被封过的号码不能再用');
    const d = await make('pd'), q = fresh(); await verify(d, q); await d.c.rpc('linli_delete_my_account'); const e = await make('pe'); ok((await verify(e, q)).ok, '正常删号后号码可以再用');
  },
  async '次数限制'() {
    gate('on'); const a = await make('la'), p = fresh(); ok((await fn(a, { act: 'send', phone: p })).ok, '第一次'); ok((await fn(a, { act: 'send', phone: p })).err === 'wait', '一分钟内不能重发');
    ok((await fn(a, { act: 'check', phone: fresh(), code: '246810' })).err === 'old', '不能核对没发过的号码'); for (let i = 0; i < 5; i++) ok((await fn(a, { act: 'check', phone: p, code: '111111' })).err === 'code', '错的验证码'); ok((await fn(a, { act: 'check', phone: p, code: '246810' })).err === 'tries', '错 5 次后要重发');
    for (let i = 0; i < 4; i++) { later(a); ok((await fn(a, { act: 'send', phone: p })).ok, '重发' + i); } later(a); ok((await fn(a, { act: 'send', phone: p })).err === 'user', '每天最多 5 次');
    const b = await make('lb'); ok((await fn(b, { act: 'send', phone: p })).err === 'phone', '同一个号码每天最多 5 条'); ok((await fn(b, { act: 'send', phone: '8764555123' })).err === 'country', '加勒比海号码不行'); later(b); ok((await fn(b, { act: 'send', phone: '5004555123' })).err === 'type', '虚拟号码不行');
    const s = one('select count(*) from linli_phone_sends'); sql(`insert into linli_phone_sends(user_id, phone_mark) select '${b.id}', 'x' || i from generate_series(1, 100) i`); const c = await make('lc'); ok((await fn(c, { act: 'send', phone: fresh() })).err === 'site', '全站每天上限'); sql(`delete from linli_phone_sends where phone_mark like 'x%'`); ok(+s > 0, '');
    sql(`insert into linli_admins values ('${c.id}')`); ok(!(await post(c)).error, '打开时管理员不用'); gate('test'); ok(need(await post(c)), '测试时管理员要验证'); ok(!(await post(b)).error, '测试时普通用户不用'); ok((await fn(b, { act: 'send', phone: fresh() })).err === 'off', '测试时普通用户发不了短信'); ok((await verify(c)).ok && !(await post(c)).error, '测试时管理员验证后能发');
    ok((await c.c.rpc('linli_admin_set_phone', { target: b.id, pass: true })).error === null && one(`select phone_ok from linli_profiles where id='${b.id}'`) === 't', '管理员手动通过'); await c.c.rpc('linli_admin_set_phone', { target: b.id, pass: false }); ok(one(`select phone_ok from linli_profiles where id='${b.id}'`) === 'f', '管理员取消');
    sql(`delete from linli_admins where user_id='${c.id}'`);
  },
  async '网页：发求助时弹出，验证后自动发布'() {
    gate('on'); const a = await make('wa'), p = await show(a, '#/new/help'), num = fresh();
    if (!await p.locator('#cpC').count()) { await go(p, '#/new/ask', 900); } await p.fill('#cpC', '（测试）找装修师傅' + tag); await p.click('#cpGo'); await p.waitForSelector('.sheet-phone.in'); await p.waitForTimeout(400); await p.screenshot({ path: '/tmp/pv1.png' });
    await p.fill('#pvN', '12345'); await p.click('.pv button'); ok(/10 位/.test(await text(p, '.pv-err')), '号码不对有提示'); await p.fill('#pvN', num); await p.click('.pv form button'); await p.waitForSelector('#pvC'); await p.waitForTimeout(300); await p.screenshot({ path: '/tmp/pv2.png' });
    ok(await p.locator('#pvAgain').isDisabled(), '一分钟内不能重发'); await p.fill('#pvC', '111111'); await p.waitForTimeout(700); ok(/不对/.test(await text(p, '.pv-err')), '验证码错有提示'); await p.fill('#pvC', '246810'); await p.waitForTimeout(1800);
    ok(/^#\/post\//.test(await at(p)), '自动发布 ' + await at(p)); ok(one(`select count(*) from linli_posts where user_id='${a.id}'`) === '1', '只发了一条'); ok(/已验证手机/.test(await text(p, 'article.full .p-head')), '名字旁边有标记'); await p.screenshot({ path: '/tmp/pv3.png' });
    await go(p, '#/settings', 900); ok((await text(p, '.st-ph')).includes(num.slice(-2)), '设置里看到最后两位'); await p.screenshot({ path: '/tmp/pv4.png' }); await go(p, '#/u/' + a.id, 900); ok(/已验证手机/.test(await text(p, '.prof')), '个人主页有标记'); ok(!p.errors.length, '没有报错 ' + p.errors);
  },
  async '网页：私信时关掉窗口，文字还在'() {
    gate('on'); const a = await make('da'), b = await make('db'), p = await show(a, '#/messages/' + b.id); await p.fill('#chatText', '你好，请问'); await p.click('#chatBtn'); await p.waitForSelector('.sheet-phone.in'); await p.click('.sheet-phone .sheet-x'); await p.waitForTimeout(500);
    ok(await p.inputValue('#chatText') === '你好，请问', '文字没丢'); ok(!await p.locator('#chatBtn').isDisabled(), '可以再点'); await p.click('#chatBtn'); await p.waitForSelector('.sheet-phone.in'); const n = fresh(); await p.fill('#pvN', n); await p.click('.pv form button'); await p.waitForSelector('#pvC'); await p.fill('#pvC', '246810'); await p.waitForTimeout(1500);
    ok(one(`select count(*) from linli_messages where sender_id='${a.id}'`) === '1', '验证后自动发出一条'); ok(!p.errors.length, '没有报错 ' + p.errors);
  },
  async '后台：开关和手动通过'() {
    gate('off'); const a = await make('adm'), b = await make('usr'); sql(`insert into linli_admins values ('${a.id}')`); const p = await show(a, '#/admin/features'); await p.waitForSelector('[name=ftPhone]'); await p.locator('[name=ftPhone][value=test]').scrollIntoViewIfNeeded(); await p.screenshot({ path: '/tmp/pv5.png' }); await p.click('[name=ftPhone][value=test]'); await p.waitForTimeout(600); ok(one(`select value #>> '{}' from linli_settings where key='phone_gate'`) === 'test', '开关存进去了');
    await go(p, '#/admin/users', 1000); await p.fill('#auQ', b.name); await p.waitForTimeout(300); await p.click('[data-ph="1"]'); await p.waitForTimeout(700); ok(one(`select method from linli_phones where user_id='${b.id}'`) === 'manual', '手动通过'); ok(!p.errors.length, '没有报错 ' + p.errors); sql(`delete from linli_admins where user_id='${a.id}'`);
  },
};
const bad = await run(T, { n: 1 }); gate('off'); await close(); process.exit(bad);
