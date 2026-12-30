// 底部「关注我们 / 手机 App」：没有的账号绝不显示，App 里不叫人下载 App
import test from 'node:test'; import assert from 'node:assert/strict';
import { followHTML } from '../modules/follow.js';
const none = { follow: [{ id: 'x', name: 'X', url: '' }, { id: 'mp', name: '公众号', wx: '' }], apps: { ios: '', iosSoon: false, android: '' } };
test('什么都没填，整块不显示', () => assert.equal(followHTML(none), ''));
test('只显示填了的；即将上线不能点', () => { const h = followHTML({ follow: [{ id: 'channels', name: '视频号', wx: '邻里圈' }, { id: 'x', name: 'X', url: '' }], apps: { ios: '', iosSoon: true, android: '' } }); assert.match(h, /视频号/); assert.doesNotMatch(h, /<a |>X</); assert.match(h, /即将上线/); });
test('App 里不显示下载', () => assert.doesNotMatch(followHTML({ ...none, inApp: true, follow: [{ id: 'x', name: 'X', url: 'https://x.com/a' }], apps: { ios: 'https://apps.apple.com/x', iosSoon: false, android: '' } }), /App Store/));
