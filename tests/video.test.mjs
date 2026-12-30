// 贴 YouTube 网址就能播放；新闻用的 [文字](网址) 仍然只是链接
import test from 'node:test'; import assert from 'node:assert/strict';
import { parseYouTube, splitVideos, videosIn, withoutVideos, playerHTML } from '../modules/video.js';
import { deriveTitle } from '../modules/feed-logic.js';
const I = 'aqz-KE-bpKQ';
test('认得各种 YouTube 网址', () => {
  for (const u of [`https://youtu.be/${I}?si=abc`, `https://www.youtube.com/watch?v=${I}`, `https://m.youtube.com/watch?app=desktop&v=${I}&feature=share`, `https://youtube.com/shorts/${I}?feature=share`, `https://www.youtube.com/live/${I}`, `youtu.be/${I}`]) assert.equal(videosIn(`看这个 ${u} 很好`)[0]?.id, I, u);
  assert.equal(parseYouTube(`https://youtu.be/${I}?t=1m30s`).start, 90); assert.equal(parseYouTube(`https://youtu.be/${I}?t=95`).start, 95);
  assert.ok(parseYouTube(`https://youtube.com/shorts/${I}`).tall);
});
test('不是单个视频、或冒充的网址，不放播放器', () => {
  for (const u of ['https://www.youtube.com/@someone', 'https://www.youtube.com/playlist?list=PL123', 'https://www.youtube.com/results?search_query=x', `https://evil-youtube.com/watch?v=${I}`, `https://youtube.com.evil.test/watch?v=${I}`, `https://evil.test/?u=https://youtu.be/${I}`, 'https://youtu.be/"><script>']) assert.equal(videosIn(u).length, 0, u);
});
test('新闻的 [文字](网址) 不嵌入', () => {
  const s = `正文。\n查看英文原文：[CTV 新闻视频 ▶](https://www.youtube.com/watch?v=${I})`;
  assert.deepEqual(splitVideos(s), [{ text: s }]); assert.equal(withoutVideos(s), s);
});
test('视频放在贴网址的位置，中文标点紧跟也行', () => {
  const p = splitVideos(`前面\nhttps://youtu.be/${I}。后面`); assert.equal(p[0].text, '前面'); assert.equal(p[1].video.id, I); assert.equal(p[2].text, '后面');
  assert.equal(videosIn(['a', 'b', 'c', 'd'].map((x) => `https://youtu.be/${x.repeat(11)}`).join('\n')).length, 3);
});
test('没写标题时，不拿网址当标题', () => { assert.equal(deriveTitle(`https://youtu.be/${I}`), '分享一个视频'); assert.equal(deriveTitle(`https://youtu.be/${I}\n我家的猫`), '我家的猫'); assert.equal(deriveTitle(''), ''); });
test('播放器带来源信息，避免错误 153', () => assert.match(playerHTML({ id: I, start: 0 }), /referrerpolicy="strict-origin-when-cross-origin"/));
