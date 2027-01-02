import test from 'node:test';
import assert from 'node:assert/strict';
import { blendHome, mixLocal, parseReply, replyPrefix, threadComments, deriveTitle, titleRepeats, imgRatio, placeInColumns, readPending, PENDING_MS } from '../modules/feed-logic.js';
const now = Date.parse('2026-12-22T12:00:00Z'), ago = (h) => new Date(now - h * 36e5).toISOString();
const P = (id, h, topic = null, category = '动态', neighborhood = 'Guelph') => ({ id, topic, category, neighborhood, created_at: ago(h) });
const N = (id, h, topic = '国际新闻') => P(id, h, topic, '动态', '全国');
const ids = (l) => l.map((p) => p.id);

test('邻居内容排在旧新闻前面，一条都不丢', () => {
  const out = ids(blendHome([P(1, 30, '本地新闻'), P(2, 50), P(3, 32, '公共服务'), P(4, 5)], { now }));
  assert.deepEqual(out, [4, 2, 1, 3]);
});
test('6 小时内的新闻排在最上面，最新的第一', () => {
  const out = ids(blendHome([P(1, 0.5), P(2, 3, '本地新闻'), P(3, 0.2, '安全提醒'), P(4, 30, '本地新闻')], { now }));
  assert.deepEqual(out, [3, 2, 1, 4]);
});
test('每 3 条邻居内容穿插 1 条新闻', () => {
  const l = [1, 2, 3, 4, 5, 6].map((i) => P(i, i)).concat([P(11, 27, '本地新闻'), P(12, 28, '本地新闻'), P(13, 29, '本地新闻')]);
  assert.deepEqual(ids(blendHome(l, { now })), [1, 2, 3, 11, 4, 5, 6, 12, 13]);
});
test('本地新闻优先：每 2 条本地穿插 1 条全国国际', () => {
  assert.deepEqual(ids(mixLocal([N(1, 1), N(2, 2), N(3, 3), P(4, 10, '本地新闻'), P(5, 11, '安全提醒'), P(6, 12, '公共服务')])), [4, 5, 1, 6, 2, 3]);
});
test('首页最上面：今天的本地新闻不会被 6 小时内的全国国际挤掉，最多 6 条', () => {
  const l = [N(1, 1), N(2, 2), N(3, 3), N(4, 4), N(5, 5), P(6, 11, '本地新闻'), P(7, 12, '安全提醒'), P(8, 0.5)];
  assert.deepEqual(ids(blendHome(l, { now })).slice(0, 7), [6, 7, 1, 2, 3, 4, 8]);
});
test('超过 30 天的旧帖不会压住今天的新闻', () => assert.deepEqual(ids(blendHome([P(1, 24 * 40), P(2, 1, '本地新闻')], { now })), [2, 1]));
test('感兴趣的话题稍微靠前', () => assert.deepEqual(ids(blendHome([P(1, 1), P(2, 5, '宠物')], { now, topics: ['宠物'] })), [2, 1]));

const C = (id, n, content) => ({ id, content, linli_profiles: { nickname: n } });
test('回复归到同一串，找不到人就当普通评论', () => {
  const t = threadComments([C(1, '甲', '你好'), C(2, '乙', '在吗'), C(3, '乙', replyPrefix('甲') + '好'), C(4, '甲', '回复 @乙：谢谢'), C(5, '丙', '回复 @没这个人：嗯')]);
  assert.deepEqual(t.map((x) => [x.c.id, x.replies.map((r) => r.c.id)]), [[1, [3, 4]], [2, []], [5, []]]);
  assert.deepEqual(parseReply('回复 @甲：好'), { to: '甲', text: '好' });
  assert.deepEqual(parseReply('普通 @甲：好').to, '');
});
test('自动标题', () => {
  assert.equal(deriveTitle('请问哪里能修自行车？链条断了'), '请问哪里能修自行车？');
  assert.equal(deriveTitle('周末去河边散步。有人一起吗'), '周末去河边散步');
  assert.equal([...deriveTitle('长'.repeat(80))].length, 40);
  assert.equal(titleRepeats('长长…', '长长长长'), true);
  assert.equal(titleRepeats('出沙发', '九成新'), false);
});
test('图片比例写在文件名里', () => { assert.equal(imgRatio('https://x/a_1200x900.jpg'), 1200 / 900); assert.equal(imgRatio('https://x/a.jpg', 1), 1); });
test('瀑布流放进最矮的一列', () => { const h = [0, 0]; assert.deepEqual(placeInColumns([3, 1, 1, 1], h, (x) => x), [0, 1, 1, 1]); assert.deepEqual(h, [3, 3]); });
test('登录前的动作半小时后作废，地址必须是站内路径', () => {
  assert.equal(readPending(JSON.stringify({ path: '/post/1', t: now }), now + 1000).path, '/post/1');
  assert.equal(readPending(JSON.stringify({ path: '/post/1', t: now }), now + PENDING_MS + 1), null);
  assert.equal(readPending(JSON.stringify({ path: 'https://x', t: now }), now), null);
  assert.equal(readPending('坏数据', now), null);
});
