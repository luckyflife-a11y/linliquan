import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { FESTIVALS, openFestivals, windowOf } from '../modules/card/data.js';
const keys = (y, m, d, h = 12) => openFestivals(new Date(y, m - 1, d, h)).map((f) => f.k).join();
test('节日提前 20 天出现，过完就收起，每日问候和生日一直在', () => {
  assert.equal(keys(2026, 12, 4), 'hi,bd'); assert.equal(keys(2026, 12, 5, 0), 'xmas,hi,bd');
  assert.equal(keys(2026, 12, 26, 23), 'xmas,ny,hi,bd'); assert.equal(keys(2026, 12, 27), 'ny,hi,bd');
  assert.equal(keys(2027, 1, 2), 'ny,hi,bd'); assert.equal(keys(2027, 1, 3), 'hi,bd'); assert.equal(keys(2027, 1, 16), 'hi,bd'); assert.equal(keys(2027, 1, 17, 0), 'cny,hi,bd');
});
test('春节留到元宵节；农历和第几个星期日每年重新算', () => {
  assert.equal(keys(2027, 2, 20), 'cny,yx,hi,bd'); assert.equal(keys(2027, 2, 22), 'hi,bd');
  assert.deepEqual(windowOf('cny', new Date(2028, 0, 10)).day, new Date(2028, 0, 26));
  assert.deepEqual(windowOf('mom', new Date(2027, 3, 1)).day, new Date(2027, 4, 9)); assert.deepEqual(windowOf('dad', new Date(2027, 5, 1)).day, new Date(2027, 5, 20));
});
test('感恩节：加拿大和美国两次都显示', () => {
  assert.match(keys(2027, 10, 11), /tg/); assert.doesNotMatch(keys(2027, 10, 20), /tg/); assert.match(keys(2027, 11, 25), /tg/);
});
test('每个节日至少 20 张背景、10 条祝福语，图片都在', () => {
  for (const f of FESTIVALS) { assert.ok(f.bg.length >= 20 && f.say.length >= 10, f.k); for (const k of [...f.bg.map((b) => b[0]), f.k + '-all']) assert.ok(existsSync(new URL(`../modules/card/bg/${k}.webp`, import.meta.url)), k); }
});
test('美颜只认皮肤的颜色，深浅肤色都认，蓝衣服、绿叶、白墙不认', async () => {
  const { skinOf } = await import('../modules/card/retouch.js');
  for (const c of [[240, 200, 175], [205, 150, 120], [120, 80, 60], [190, 130, 95]]) assert.ok(skinOf(...c) > 0.4, c.join());
  for (const c of [[40, 70, 150], [60, 130, 60], [250, 250, 250], [20, 20, 24]]) assert.ok(skinOf(...c) < 0.1, c.join());
});
