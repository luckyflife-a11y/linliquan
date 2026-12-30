import test from 'node:test'; import assert from 'node:assert/strict';
import { splitPics, withoutPics, dropPic, putPic } from '../modules/post-pics.js';
const S = '一\n\n[图1]\n\n二\n[图2]\n三';
test('切成文字和图片', () => assert.deepEqual(splitPics(S, 2), [{ text: '一' }, { pic: 0 }, { text: '二' }, { pic: 1 }, { text: '三' }]));
test('没有这张图、或者写在句子里，就当普通文字', () => { assert.deepEqual(splitPics('看[图1]吧', 2), [{ text: '看[图1]吧' }]); assert.match(splitPics('一\n[图3]', 2).map((x) => x.text).join(''), /图3/); assert.deepEqual(splitPics('', 2), []); });
test('同一张图只放一次', () => { const seen = new Set(); assert.equal(splitPics('[图1]\n一\n[图1]', 1, seen).filter((x) => 'pic' in x).length, 1); assert.ok(seen.has(0)); });
test('列表里不显示标记', () => { assert.equal(withoutPics(S), '一\n\n二\n\n三'); assert.equal(withoutPics('没有图'), '没有图'); assert.equal(withoutPics(null), ''); });
test('删图后重新编号', () => assert.equal(dropPic('一\n\n[图1]\n\n二\n\n[图2]', 0), '一\n\n二\n\n[图1]'));
test('插到光标那一段后面；再插一次就是搬家', () => {
  const a = putPic('第一段\n\n第二段', 1, 0); assert.equal(a.text, '第一段\n\n[图1]\n\n第二段');
  assert.equal(putPic(a.text, a.text.length, 0).text, '第一段\n\n第二段\n\n[图1]'); assert.equal(putPic('', 0, 1).text, '[图2]'); assert.equal(putPic('一', null, 0).text, '一\n\n[图1]');
});
