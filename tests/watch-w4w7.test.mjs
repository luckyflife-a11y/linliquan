import test from 'node:test';
import assert from 'node:assert/strict';
import { matchOrgs, preview, submit, orgAct, orgCanView, withdraw, isOverdue, TEST_ORGS } from '../features/watch/referrals.js';
import { newDossier, addEntry, addEvidence, confirmEntry, bilingualSummary, NEED_EN } from '../features/watch/dossier.js';
import * as SH from '../features/watch/safehome.js';
import { charityVisible } from '../features/watch/charity.js';
import { aggregate } from '../features/watch/stats.js';
import { watchGuard } from '../modules/route-guard.js';
import { DEMO_ACTORS as A } from '../features/watch/fixtures.js';

test('W4 私人页面需登录', () => {
  for (const p of ['/watch/referral', '/watch/dossier', '/watch/safe-home']) assert.equal(watchGuard(p, { signedIn: false }).action, 'login');
});
test('W4 转介：预览不含档案与精确住址；未同意不能提交；机构只看授权范围；撤回后不可见', () => {
  const org = matchOrgs({ need: 'legal', country: 'CA', region: 'ON' })[0];
  assert.ok(org);
  assert.equal(matchOrgs({ need: 'legal', country: 'US', region: 'NY' }).length, 0);
  const pv = preview({ need: 'legal', country: 'CA', region: 'ON', contact: { method: 'inapp' } }, org);
  assert.ok(pv.excluded.includes('个人档案') && pv.excluded.includes('精确住址'));
  assert.deepEqual(Object.keys(pv.fields), ['需求类别', '粗略地区', '联系方式']);
  const list = [];
  assert.throws(() => submit(list, A.resA, { need: 'legal', country: 'CA', region: 'ON' }, org, { consent: false }), /同意/);
  const r = submit(list, A.resA, { need: 'legal', country: 'CA', region: 'ON', contact: { method: 'inapp' } }, org, { consent: true });
  assert.equal(orgCanView(r, A.org), true);
  assert.equal(orgCanView(r, { ...A.org, org_id: 'other' }), false);
  assert.equal(orgCanView(r, A.editor), false, '编辑不自动获得转介访问权');
  orgAct(r, A.org, 'accept'); assert.equal(r.status, 'accepted');
  assert.throws(() => withdraw(r, A.resB), /自己/);
  withdraw(r, A.resA); assert.equal(orgCanView(r, A.org), false);
  assert.throws(() => orgAct(r, A.org, 'complete'), /权限/);
});
test('W4 超期未回应时提示其他渠道', () => {
  const r = { org_id: TEST_ORGS[0].id, status: 'submitted', submitted_at: '2026-12-01T00:00:00Z' };
  assert.equal(isOverdue(r, TEST_ORGS, new Date('2026-12-03T00:00:00Z')), false);
  assert.equal(isOverdue(r, TEST_ORGS, new Date('2026-12-10T00:00:00Z')), true);
});
test('W5 档案只有本人可访问；未确认或缺英文不能导出；不自动补全', () => {
  const d = newDossier(A.resA);
  addEntry(d, A.resA, { date: '2026-11-01', zh: '虚构经历' });
  addEvidence(d, A.resA, { name: '报警回执（虚构）', kind: '报警回执' });
  assert.throws(() => bilingualSummary(d, A.resB), /本人/);
  assert.throws(() => addEntry(d, A.editor, { zh: 'x' }), /本人/);
  let s = bilingualSummary(d, A.resA);
  assert.equal(s.ready, false); assert.equal(s.rows[0].en, NEED_EN);
  assert.equal(d.evidence[0].file, null);
  d.timeline[0].en = 'Fictional account'; confirmEntry(d, A.resA, d.timeline[0].id, true);
  s = bilingualSummary(d, A.resA); assert.equal(s.ready, true);
});
test('W6 平安到家：没有联系人接受或后台不可用时绝不显示“保护中”', () => {
  const now = new Date('2026-12-15T20:00:00Z');
  const t = SH.create(A.resA, { deadline: '2026-12-15T21:00:00Z', graceMin: 15, contacts: [{ name: '姐姐' }] }, now);
  assert.ok(!SH.label(t, { backendHealthy: true }).startsWith('保护中'));
  SH.contactRespond(t, 'c0', true, now);
  assert.equal(t.status, 'armed');
  assert.ok(!SH.label(t, { backendHealthy: false }).startsWith('保护中'));
  assert.ok(SH.label(t, { backendHealthy: true }).startsWith('保护中'));
  SH.contactRespond(t, 'c0', false, now);
  assert.equal(t.status, 'setup'); assert.ok(!SH.label(t, { backendHealthy: true }).startsWith('保护中'));
});
test('W6 到时先提醒本人，宽限期后才通知联系人；重复任务不重复发送；只有确认送达才算送达', () => {
  const now = new Date('2026-12-15T20:00:00Z');
  const t = SH.create(A.resA, { deadline: '2026-12-15T21:00:00Z', graceMin: 15, contacts: [{ name: 'A' }, { name: 'B' }] }, now);
  SH.contactRespond(t, 'c0', true, now); SH.contactRespond(t, 'c1', true, now);
  const sent = [];
  const notify = (m) => { sent.push(m); return m.to !== 'c1'; }; // c1 投递失败
  SH.tick(t, new Date('2026-12-15T20:59:00Z'), notify); assert.equal(sent.length, 0);
  SH.tick(t, new Date('2026-12-15T21:00:30Z'), notify); SH.tick(t, new Date('2026-12-15T21:01:00Z'), notify);
  assert.equal(sent.filter((m) => m.to === 'owner').length, 1); assert.equal(t.status, 'reminded');
  SH.tick(t, new Date('2026-12-15T21:16:00Z'), notify);
  assert.equal(t.status, 'alerted'); assert.deepEqual(t.delivered, ['c0']);
  SH.tick(t, new Date('2026-12-15T21:30:00Z'), notify);
  assert.equal(sent.filter((m) => m.kind === 'overdue').length, 2, '不会重复通知');
});
test('W6 截止时同时确认、延期、取消、全部失败', () => {
  const now = new Date('2026-12-15T20:00:00Z');
  const mk = () => { const t = SH.create(A.resA, { deadline: '2026-12-15T21:00:00Z', contacts: [{ name: 'A' }] }, now); SH.contactRespond(t, 'c0', true, now); return t; };
  let t = mk(); SH.tick(t, new Date('2026-12-15T21:00:01Z'), () => true); SH.confirmSafe(t, A.resA); SH.tick(t, new Date('2026-12-15T22:00:00Z'), () => { throw new Error('不应发送'); });
  assert.equal(t.status, 'confirmed');
  t = mk(); SH.extend(t, A.resA, 30, now); assert.equal(t.deadline, '2026-12-15T21:30:00.000Z');
  assert.throws(() => SH.extend(t, A.resB, 30), /本人/);
  t = mk(); SH.cancel(t, A.resA); SH.tick(t, new Date('2026-12-15T23:00:00Z'), () => { throw new Error('不应发送'); }); assert.equal(t.status, 'cancelled');
  t = mk(); SH.tick(t, new Date('2026-12-15T21:00:01Z'), () => false); SH.tick(t, new Date('2026-12-15T21:20:00Z'), () => false);
  assert.equal(t.status, 'failed');
  assert.throws(() => SH.create(A.resA, { deadline: '2026-12-15T19:00:00Z', contacts: [{ name: 'A' }] }, now), /截止时间/);
});
test('W7 募捐链接需家属授权、收款核验、复核且未过期未撤回', () => {
  const ok = { url: 'https://example.org/x', family_authorized: true, payee_verified: true, reviewed_by: 'r', expires_on: '2027-01-01' };
  assert.equal(charityVisible(ok, '2026-12-15'), true);
  assert.equal(charityVisible({ ...ok, family_authorized: false }, '2026-12-15'), false);
  assert.equal(charityVisible({ ...ok, expires_on: '2026-12-01' }, '2026-12-15'), false);
  assert.equal(charityVisible({ ...ok, withdrawn_at: '2026-12-10' }, '2026-12-15'), false);
  assert.equal(charityVisible({ ...ok, url: 'http://x' }, '2026-12-15'), false);
});
test('W7 统计：来源分开、跨来源去重、小样本不显示', () => {
  const rec = [];
  for (let i = 0; i < 6; i++) rec.push({ source: 'official', region: 'US-NY', dedupe_key: 'k' + i });
  for (let i = 0; i < 6; i++) rec.push({ source: 'media', region: 'US-NY', dedupe_key: 'k' + i }); // 与官方重复
  for (let i = 0; i < 3; i++) rec.push({ source: 'self_report', region: 'CA-BC' });
  const out = aggregate(rec);
  assert.deepEqual(out.find((c) => c.source === 'official').n, 6);
  assert.equal(out.find((c) => c.source === 'media'), undefined, '重复的报道不再计数');
  const sr = out.find((c) => c.source === 'self_report');
  assert.equal(sr.n, null); assert.ok(sr.suppressed); assert.match(sr.note, /不代表犯罪率/);
});
