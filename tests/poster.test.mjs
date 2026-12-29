import test from 'node:test';
import assert from 'node:assert/strict';
import { wrapText, posterTime, posterWhy } from '../modules/poster.js';
const fits = (n) => (t) => [...t.trim()].length <= n;
test('换行：中文逐字，英文单词不拆，标点不放行首', () => {
  assert.deepEqual(wrapText('周末河边散步', fits(4)), ['周末河边', '散步']);
  assert.deepEqual(wrapText('周末河边，散步', fits(4)), ['周末河边，', '散步']);
  assert.deepEqual(wrapText('来 Guelph 散步', fits(6)), ['来', 'Guelph', '散步']);
  assert.equal(wrapText('Supercalifragilistic', fits(8)).join(''), 'Supercalifragilistic');
  assert.deepEqual(wrapText('', fits(4)), []);
});
test('时间写法', () => {
  assert.equal(posterTime('2027-05-16T16:00'), '5月16日 周日 下午4:00');
  assert.equal(posterTime('2027-05-16T12:05'), '5月16日 周日 中午12:05');
  assert.equal(posterTime('2027-05-16T00:30'), '5月16日 周日 凌晨12:30');
  assert.equal(posterTime(''), '');
});
test('不认识的错误也有说明', () => assert.ok(posterWhy('xx') && posterWhy()));
