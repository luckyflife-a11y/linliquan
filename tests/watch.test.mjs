import test from 'node:test';
import assert from 'node:assert/strict';
import { watchGuard, isPublicWatch } from '../modules/route-guard.js';
import { findResources, RESOURCES } from '../features/watch/resources.js';
import { transition, projectEvent, projectUpdates, newEventDraft, reviewUpdate } from '../features/watch/incidents.js';
import { enqueue, recipientsFor, deliverAll } from '../features/watch/subscriptions.js';
import { covers, CITIES } from '../features/watch/regions.js';
import { validateDemand } from '../features/watch/responses.js';
import { WatchStore } from '../features/watch/store.js';
import { DEMO_ACTORS as A } from '../features/watch/fixtures.js';
import { flags } from '../features/watch/flags.js';

// ---------- W0 路由与开关 ----------
test('W0 公开守望页绕过引导与登录跳转，私有页继续鉴权', () => {
  for (const p of ['/watch', '/watch/help', '/watch/actions', '/watch/events/demo-nyc-1']) {
    assert.equal(watchGuard(p, { signedIn: false }).action, 'watch', p);
    assert.equal(watchGuard(p, { signedIn: true }).action, 'watch', p);
  }
  assert.deepEqual(watchGuard('/watch/following', { signedIn: false }), { action: 'login', target: '/watch/following' });
  assert.equal(watchGuard('/watch/following', { signedIn: true }).action, 'watch');
});
test('W0 不把 #/watch/* 整体放进白名单', () => {
  for (const p of ['/watch/admin', '/watch/dossier', '/watch/events/../x', '/watch/events/', '/watchx', '/reset', '/admin/watch']) {
    assert.equal(isPublicWatch(p), false, p);
  }
});
test('W0 正式域名不出现虚构数据，敏感模块默认关闭', () => {
  const prod = flags('luckyflife-a11y.github.io');
  assert.equal(prod.demo, false);
  assert.equal(prod.incidents, false);
  assert.equal(prod.publicHelp, true);
  for (const k of ['dossier', 'safeHome', 'referrals', 'charityLinks', 'residentSubmissions', 'emailChannel', 'follows', 'actions']) assert.equal(prod[k], false, k);
  const pv = flags('raw.githack.com');
  for (const k of ['residentSubmissions', 'emailChannel']) assert.equal(pv[k], false, k);
});

// ---------- W1 资源目录 ----------
test('W1 所在地优先，没有本地条目时回退国家目录', () => {
  const on = findResources({ country: 'CA', region: 'ON' });
  assert.ok(on.local.some((r) => r.id === 'on-lao'));
  assert.ok(on.national.every((r) => r.country === 'CA'));
  assert.equal(on.fallback, false);
  const ak = findResources({ country: 'US', region: 'AK' });
  assert.equal(ak.local.length, 0); assert.equal(ak.fallback, true);
  assert.ok(ak.national.length > 0);
});
test('W1 暂不确定国家时两国目录都给，911 永远在前', () => {
  const r = findResources({ country: 'unsure', cat: 'fraud' });
  assert.ok(r.national.some((x) => x.country === 'CA') && r.national.some((x) => x.country === 'US'));
  assert.ok(r.national[0].emergency);
});
test('W1 资源不含个人联系方式；未知信息写“请向机构确认”', () => {
  for (const r of RESOURCES) {
    assert.ok(!/微信|wechat|venmo|zelle|e-?transfer/i.test(JSON.stringify(r)), r.id);
    if (r.phone) assert.ok(/^\d{3}$/.test(r.phone), r.id + ' 只放全国短号');
    assert.ok(r.lang && r.cost, r.id);
    if (r.url) assert.ok(r.url.startsWith('https://'), r.id);
  }
});
test('C 同名城市 Richmond BC / Richmond VA 是不同地区', () => {
  const bc = CITIES.find((c) => c.key === 'CA-BC-richmond'), va = CITIES.find((c) => c.key === 'US-VA-richmond');
  assert.ok(bc && va && bc.key !== va.key);
  assert.equal(covers('CA-BC', 'US-VA-richmond'), false);
  assert.equal(covers('CA', 'CA-BC-richmond'), true);
  assert.equal(covers('CA-ON', 'CA-ONX-foo'), false);
});

// ---------- W2 审核与公开投影 ----------
const ed = A.editor, r1 = A.rev1, r2 = A.rev2, res = A.resA;
test('W2 居民和投稿人不能自行发布；提交人不能复核自己', () => {
  assert.throws(() => newEventDraft(res, { title: 'x', region_key: 'CA-ON-toronto' }), /守望编辑/);
  let e = newEventDraft(ed, { title: '虚构事件', region_key: 'CA-ON-toronto', sources: [{ name: 's', url: 'https://example.org' }] });
  e = transition(e, ed, 'submit');
  assert.throws(() => transition(e, ed, 'approve'), /复核人/);
  const selfRev = { ...r1, id: e.created_by };
  assert.throws(() => transition(e, selfRev, 'approve'), /提交人不能复核/);
  e = transition(e, r1, 'approve');
  assert.equal(e.status, 'published');
});
test('W2 涉及未成年人 / 伤亡需两位不同复核人', () => {
  let e = newEventDraft(ed, { title: '虚构', region_key: 'US-NY-nyc', sources: [{ url: 'https://example.org' }], sensitive: { minors: true } });
  e = transition(e, ed, 'submit');
  e = transition(e, r1, 'approve'); assert.equal(e.status, 'pending');
  assert.throws(() => transition(e, r1, 'approve'), /另一位复核人/);
  e = transition(e, r2, 'approve'); assert.equal(e.status, 'published');
});
test('W2 草稿直链不泄露；公开投影不含内部字段；撤回只留说明', () => {
  let e = newEventDraft(ed, { title: '虚构', region_key: 'US-NY-nyc', sources: [{ url: 'https://example.org' }], private_notes: '内部备注' });
  assert.equal(projectEvent(e), null);
  e = transition(transition(e, ed, 'submit'), r1, 'approve');
  const p = projectEvent(e);
  for (const k of ['private_notes', 'reviews', 'approvals', 'created_by', 'history', 'sensitive']) assert.equal(p[k], undefined, k);
  assert.throws(() => transition(e, r1, 'retract'), /原因/);
  e = transition(e, r1, 'retract', { reason: '来源被证伪' });
  const pr = projectEvent(e);
  assert.equal(pr.status, 'retracted'); assert.equal(pr.title, undefined); assert.equal(pr.summary, undefined);
});
test('W2 未核实的个人指控不能公开', () => {
  const u = { id: 'x', event_id: 'e', status: 'pending', created_by: ed.id, unverified_allegation: true, source_url: 'https://example.org' };
  assert.throws(() => reviewUpdate(u, r1, 'approve'), /指控/);
  const ev = { id: 'e', status: 'published' };
  assert.equal(projectUpdates([{ ...u, status: 'published' }], ev).length, 0);
});
test('W2 更正生成新版本，公开页不复现旧文字', () => {
  const s = new WatchStore();
  const u = s.addUpdate(ed, 'demo-van-1', { type: 'correction', text: '更正：地点描述调整', new_summary: '新的摘要' });
  s.actUpdate(ed, u.id, 'submit'); s.actUpdate(r1, u.id, 'approve');
  const p = s.publicEvent('demo-van-1');
  assert.equal(p.summary, '新的摘要');
  assert.equal(p.version, 3);
  assert.ok(!JSON.stringify(p).includes('物业已清除涂鸦'));
  assert.ok(p.corrections.some((c) => c.note.includes('更正')));
});

// ---------- W3 关注与通知 ----------
test('W3 跨境：只关注多伦多的人收到活动取消，不会自动订阅纽约案件；双重关注只收一次', () => {
  const s = new WatchStore();
  s.follow(A.resA, 'region', 'CA-ON-toronto');           // 只关注多伦多
  s.follow(A.resB, 'event', 'demo-nyc-1');               // 关注纽约事件
  s.follow(A.resB, 'region', 'CA-ON-toronto');           // 也关注多伦多
  s.cancelAction(ed, 'a1', '主办方因天气取消');
  assert.equal(s.inbox(A.resA).length, 1);
  assert.equal(s.inbox(A.resB).length, 1, '两种关注范围只收一次');
  assert.equal(s.isFollowing(A.resA, 'event', 'demo-nyc-1'), false);
  // 纽约事件的新进展：A 不应收到
  const u = s.addUpdate(ed, 'demo-nyc-1', { type: 'official', text: '警方补充通报', source_url: 'https://example.org/x' });
  s.actUpdate(ed, u.id, 'submit'); s.actUpdate(r1, u.id, 'approve');
  assert.equal(s.inbox(A.resA).length, 1);
  assert.equal(s.inbox(A.resB).length, 2);
});
test('W3 退订后不再收到；撤回后原通知改为说明', () => {
  const s = new WatchStore();
  s.follow(A.resB, 'event', 'demo-nyc-1');
  const u = s.addUpdate(ed, 'demo-nyc-1', { type: 'media', text: '媒体跟进', source_url: 'https://example.org/y' });
  s.actUpdate(ed, u.id, 'submit'); s.actUpdate(r1, u.id, 'approve');
  assert.equal(s.inbox(A.resB).length, 1);
  s.act(r1, 'demo-nyc-1', 'retract', '演示撤回');
  const box = s.inbox(A.resB);
  assert.ok(box.every((n) => !n.body.includes('媒体跟进')));
  assert.ok(box.some((n) => n.type === 'retraction'));
  s.unfollow(A.resB, 'event', 'demo-nyc-1');
  const before = s.inbox(A.resB).length;
  s.notify({ event_id: 'demo-nyc-1', version: 99, type: 'update', place_key: 'US-NY-nyc' });
  assert.equal(s.inbox(A.resB).length, before);
  assert.equal(s.publicEvent('demo-nyc-1').status, 'retracted');
  assert.equal(s.publicEvents().some((e) => e.id === 'demo-nyc-1'), false);
});
test('W3 outbox 去重、失败有限重试后转人工', () => {
  const ob = [], follows = [{ user_id: 'u1', kind: 'event', target: 'e1' }];
  enqueue(ob, follows, { event_id: 'e1', version: 2, type: 'update', place_key: 'US-NY-nyc' }, '2026-12-15T00:00:00.000Z');
  enqueue(ob, follows, { event_id: 'e1', version: 2, type: 'update', place_key: 'US-NY-nyc' }, '2026-12-15T00:00:00.000Z');
  assert.equal(ob.length, 1);
  const ctx = { follows, eventStatus: 'published', currentVersion: 2 };
  let t = new Date('2026-12-15T00:00:00Z');
  for (let i = 0; i < 5; i++) { deliverAll(ob, ctx, () => false, t); t = new Date(t.getTime() + 3600e3); }
  assert.equal(ob[0].status, 'needs_review'); assert.equal(ob[0].attempts, 3);
  assert.deepEqual(recipientsFor(follows, { event_id: 'other', place_key: 'US-NY-nyc' }), []);
});
test('W3 静音时普通进展不送达，更正仍送达', () => {
  const s = new WatchStore();
  s.follow(A.resB, 'event', 'demo-nyc-1');
  s.setFollowPref(A.resB, 'event', 'demo-nyc-1', { muted: true });
  s.notify({ event_id: 'demo-nyc-1', version: 50, type: 'update', place_key: 'US-NY-nyc' });
  assert.equal(s.inbox(A.resB).length, 0);
  s.notify({ event_id: 'demo-nyc-1', version: 51, type: 'correction', place_key: 'US-NY-nyc' });
  assert.equal(s.inbox(A.resB).length, 1);
});
test('W3 政府回应：没有证据不能标为已落实', () => {
  const base = { item: 'x', agency: 'y', basis_url: 'https://example.org', maintainer: 'm', next_review: '2027-01-01' };
  assert.deepEqual(validateDemand({ ...base, status: 'no_response' }), []);
  assert.ok(validateDemand({ ...base, status: 'implemented', response_url: 'https://example.org' }).some((e) => e.includes('实际结果')));
  const s = new WatchStore();
  assert.throws(() => s.setDemand(ed, 'd2', { status: 'responded' }), /回应原文/);
  assert.throws(() => s.setDemand(res, 'd2', { status: 'acknowledged' }), /守望编辑/);
});
test('W2 访客读取不到待审事件和内部条目', () => {
  const s = new WatchStore();
  assert.equal(s.publicEvent('demo-draft-1'), null);
  assert.ok(!s.publicEvents().some((e) => e.id === 'demo-draft-1'));
  assert.ok(!s.publicUpdates('demo-nyc-1').some((u) => u.id === 'u5'));
  assert.throws(() => s.allEvents(res), /守望编辑/);
  assert.throws(() => s.follow(A.visitor, 'event', 'demo-nyc-1'), /登录/);
});
