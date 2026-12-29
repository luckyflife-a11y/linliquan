import test from 'node:test'; import assert from 'node:assert/strict'; import * as A from '../supabase/functions/linli-notify/areas.js'; import * as B from '../modules/areas.js';
import { digestDue, digestSince, pickPosts, digestPush, digestMail, unreadMail } from '../supabase/functions/linli-notify/mail.js';
const T = '11111111-1111-4111-8111-111111111111', at = (s) => new Date(s);
test('地区列表和网站的一样', () => {
  assert.deepEqual(A.AREA_GROUPS, B.AREA_GROUPS);
  for (const v of [...B.AREA_GROUPS.flatMap((g) => g.items.map(([a]) => a)), 'Devonshire', '']) assert.deepEqual([A.areaName(v), A.provOf(v), A.metroOf(v)], [B.areaName(v), B.provOf(v), B.metroOf(v)]);
});
test('App 汇总：当地中午以后，每天一次', () => {
  assert.equal(digestDue('push', 'Guelph', null, at('2026-12-30T16:50:00Z')), false); // 11:50
  assert.equal(digestDue('push', 'Guelph', null, at('2026-12-30T17:07:00Z')), true);
  assert.equal(digestDue('push', 'Guelph', '2026-12-30T17:07:00Z', at('2026-12-30T18:07:00Z')), false);
  assert.equal(digestDue('push', 'Guelph', '2026-12-29T17:07:09Z', at('2026-12-30T17:07:00Z')), true);
  assert.equal(digestDue('push', 'Vancouver', null, at('2026-12-30T17:07:00Z')), false);
  assert.equal(digestDue('push', 'Guelph', null, at('2026-12-31T01:07:00Z')), false); // 晚上 8 点
});
test('邮件汇总：周六，每周一封', () => {
  assert.equal(digestDue('mail', 'Guelph', null, at('2027-01-01T17:00:00Z')), false);
  assert.equal(digestDue('mail', 'Guelph', null, at('2027-01-02T15:07:00Z')), true);
  assert.equal(digestDue('mail', 'Guelph', '2027-01-02T15:07:00Z', at('2027-01-02T16:07:00Z')), false);
  assert.equal(digestDue('mail', 'Guelph', '2027-01-02T16:07:00Z', at('2027-01-09T15:07:00Z')), true);
});
test('汇总从上次以后算起', () => assert.equal(+digestSince('push', '2026-12-30T10:00:00Z', at('2026-12-30T17:00:00Z')), +at('2026-12-30T10:00:00Z')));
const P = (id, o = {}) => ({ id, user_id: 'x', title: '帖子' + id, content: '内容', topic: null, neighborhood: 'Toronto', created_at: '2026-12-30T0' + id + ':00:00Z', sold: false, group_id: null, ...o });
test('只挑自己城市的，新闻看整个城市圈', () => {
  const r = pickPosts([P(1), P(2, { neighborhood: 'Markham' }), P(3, { neighborhood: 'Markham', topic: '本地新闻' }), P(4, { user_id: 'me' }), P(5, { sold: true }), P(6, { group_id: 9 }), P(7, { user_id: 'bad' }), P(8, { neighborhood: 'Guelph', topic: '本地新闻' })], 'Toronto', 'me', new Set(['bad']));
  assert.deepEqual([r.talk.map((p) => p.id), r.news.map((p) => p.id)], [[1], [3]]);
  assert.equal(digestPush('Toronto', r).title, '多伦多市区今天有 2 条新内容');
  assert.equal(digestPush('Toronto', { talk: [], news: [] }), null); assert.equal(digestMail({ neighborhood: 'Toronto', unsub_token: T }, { talk: [], news: [] }), null);
});
test('私信邮件不带内容，网页代码要转义', () => {
  const m = unreadMail({ nickname: '小王', unsub_token: T, items: [{ type: 'dm', who: '<b>李</b>', actor: 'u1', text: '秘密' }, { type: 'dm', who: '<b>李</b>', actor: 'u1' }] });
  assert.equal(m.subject, '<b>李</b> 给你发了 2 条私信'); assert.equal(m.kind, 'dm');
  assert.ok(!m.html.includes('<b>李') && !m.html.includes('秘密') && !m.text.includes('秘密') && m.html.includes('unsub.html?t=' + T + '&amp;k=dm'));
});
test('多条合并', () => {
  const m = unreadMail({ nickname: '', unsub_token: T, items: [{ type: 'dm', who: '甲', actor: 'u1' }, { type: 'comment', who: '乙', post: 5, title: '沙发', text: '还在吗' }, { type: 'claim_ok', biz: 3, title: '面馆' }] });
  assert.equal(m.subject, '你有 3 条新消息'); assert.equal(m.kind, 'all'); assert.ok(m.html.includes('还在吗') && m.text.includes('#/b/3/edit'));
});
