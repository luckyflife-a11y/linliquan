import test from 'node:test';
import assert from 'node:assert/strict';
import { pickLink, linkHost, isOnline } from '../modules/online.js';
test('找出会议链接', () => {
  assert.equal(pickLink('https://us02web.zoom.us/j/123?pwd=abc'), 'https://us02web.zoom.us/j/123?pwd=abc');
  assert.equal(pickLink('zoom.us/j/123'), 'https://zoom.us/j/123');
  assert.equal(pickLink('http://meet.google.com/abc-defg-hij'), 'https://meet.google.com/abc-defg-hij');
  assert.equal(pickLink('邀请您参加会议\n会议主题：读书会\nhttps://meeting.tencent.com/dm/AbCd\n会议号：123-456'), 'https://meeting.tencent.com/dm/AbCd');
  assert.equal(pickLink('链接：https://zoom.us/j/1，密码 88'), 'https://zoom.us/j/1');
  assert.equal(pickLink('Topic: 7.30 PM talk\nJoin Zoom Meeting\nhttps://zoom.us/j/9'), 'https://zoom.us/j/9');
});
test('不是链接就不收', () => { for (const x of ['', '晚点发', 'javascript:alert(1)', '123 456', 'https://a:b@evil.com/']) assert.equal(pickLink(x), '', x); });
test('网站名和线上判断', () => { assert.equal(linkHost('https://www.zoom.us/j/1'), 'zoom.us'); assert.ok(isOnline({ location: '线上' }) && !isOnline({ location: '公园' }) && !isOnline(null)); });
