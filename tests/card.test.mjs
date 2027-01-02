import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { FESTIVALS, openFestivals, windowOf } from '../modules/card/data.js';
const keys = (y, m, d, h = 12) => openFestivals(new Date(y, m - 1, d, h)).map((f) => f.k).join();
test('节日提前 20 天出现，过完就收起，生日一直在', () => {
  assert.equal(keys(2026, 12, 4), 'bd'); assert.equal(keys(2026, 12, 5, 0), 'xmas,bd');
  assert.equal(keys(2026, 12, 26, 23), 'xmas,ny,bd'); assert.equal(keys(2026, 12, 27), 'ny,bd');
  assert.equal(keys(2027, 1, 2), 'ny,bd'); assert.equal(keys(2027, 1, 3), 'bd'); assert.equal(keys(2027, 1, 16), 'bd'); assert.equal(keys(2027, 1, 17, 0), 'cny,bd');
});
test('春节留到元宵节；农历和第几个星期日每年重新算', () => {
  assert.equal(keys(2027, 2, 20), 'cny,yx,bd'); assert.equal(keys(2027, 2, 22), 'bd');
  assert.deepEqual(windowOf('cny', new Date(2028, 0, 10)).day, new Date(2028, 0, 26));
  assert.deepEqual(windowOf('mom', new Date(2027, 3, 1)).day, new Date(2027, 4, 9)); assert.deepEqual(windowOf('dad', new Date(2027, 5, 1)).day, new Date(2027, 5, 20));
});
test('感恩节：加拿大和美国两次都显示', () => {
  assert.match(keys(2027, 10, 11), /tg/); assert.doesNotMatch(keys(2027, 10, 20), /tg/); assert.match(keys(2027, 11, 25), /tg/);
});
test('每个节日至少 10 张背景、10 条祝福语，图片都在', () => {
  for (const f of FESTIVALS) { assert.ok(f.bg.length >= 10 && f.say.length >= 10, f.k); for (const k of [...f.bg.map((b) => b[0]), f.k + '-all']) assert.ok(existsSync(new URL(`../modules/card/bg/${k}.webp`, import.meta.url)), k); }
});
