import test from 'node:test';
import assert from 'node:assert/strict';
import { picBox, tiles, dmHTML, voiceWidth, audioExt } from '../modules/dm.js';
const kit = { esc: (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), icon: (n) => `<svg data-i="${n}"></svg>` };
test('照片大小：不变形，不超出聊天框；宽高不对时有默认值', () => {
  assert.deepEqual(picBox(1600, 1200), [220, 165]); assert.deepEqual(picBox(1200, 1600), [195, 260]); assert.deepEqual(picBox(0, 0), [180, 180]); assert.deepEqual(picBox('"><b>', 5), [180, 180]);
  const [w, h] = picBox(100, 9000); assert.ok(w >= 90 && h <= 260);
});
test('小地图：图片铺满整个框，中心就是那个位置', () => {
  for (const [a, o] of [[43.5448, -80.2482], [40.7, -73.8], [-85, 179.99], [0, 0]]) {
    const t = tiles(a, o); assert.ok(t.length >= 1 && t.length <= 6);
    if (a > -85) for (const [x, y] of [[0, 0], [239, 0], [0, 119], [239, 119]]) assert.ok(t.some((k) => x >= k.x - 1 && x < k.x + 257 && y >= k.y - 1 && y < k.y + 257), `${a},${o} ${x},${y}`);
  }
  assert.ok(tiles(43.5448, -80.2482).some((t) => /\/15\/9079\/\d+\.png$/.test(t.url)));
});
test('别人写进来的内容不会变成网页代码；认不出的类型显示文字', () => {
  const bad = '"><img src=x onerror=alert(1)>';
  for (const m of [{ kind: 'image', media: { path: bad, w: bad, h: 1 } }, { kind: 'voice', media: { path: bad, sec: bad } }, { kind: 'location', media: { lat: 1, lon: 1, name: bad, addr: bad } }, { kind: 'x', body: bad }]) assert.ok(!dmHTML(m, kit).includes('<img src=x'));
  assert.match(dmHTML({ kind: 'location', body: '[位置] 家', media: { lat: '1', lon: 2 } }, kit), /\[位置\] 家/); assert.match(dmHTML({ body: '你好' }, kit), /你好/);
});
test('语音长短和文件名', () => { assert.ok(voiceWidth(60) < 230 && voiceWidth(1) < voiceWidth(30)); assert.equal(audioExt('audio/mp4'), 'm4a'); assert.equal(audioExt('audio/webm'), 'webm'); });
