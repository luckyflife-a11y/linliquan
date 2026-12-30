// 测试工具：打开本地网站，把外部服务换成假的。REAL=公开数据快照（不进仓库）；没有就从空数据开始。
import { chromium, webkit } from 'playwright-core';
import { readFileSync, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
const HERE = new URL('.', import.meta.url).pathname;
const MIME = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/json' };
export function serve(root, port) {
  return new Promise((ok) => { const s = createServer((q, r) => { let p = normalize(decodeURIComponent(q.url.split('?')[0])); if (p.endsWith('/')) p += 'index.html'; const f = join(root, p); if (!f.startsWith(root) || !existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[extname(f)] || 'application/octet-stream' }); r.end(readFileSync(f)); }).listen(port, () => ok(s)); });
}
// 测试图片：纯色 + “测试图”字样，绝不冒充真实照片
export const pic = (label, w, h, c) => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="${c}"/><text x="50%" y="50%" text-anchor="middle" dominant-baseline="middle" font-family="sans-serif" font-size="${w / 10}" fill="#0005">测试图 ${label}</text></svg>`);
const BASE = () => ({ linli_posts: [], linli_profiles: [{ id: '8458d389', nickname: '测试邻居', neighborhood: 'Guelph', created_at: '2026-12-16T03:30:28Z', bio: null, avatar_url: null, topics: [] }], linli_businesses: [], linli_groups: [], linli_group_members: [], linli_comments: [], linli_reactions: [], linli_settings: [{ key: 'watch_enabled', value: false }], linli_events: [], linli_event_rsvps: [], linli_saved_posts: [], linli_business_faves: [], linli_messages: [], linli_notifications: [], linli_blocks: [], linli_campaigns: [], linli_reports: [] });
export const realDB = () => (process.env.REAL && existsSync(process.env.REAL) ? JSON.parse(readFileSync(process.env.REAL, 'utf8')) : BASE());
// 真实数据里还没有二手、活动、图片、评论，排版测试需要这些情况：全部标明是测试
export function testDB() {
  const d = realDB(), now = Date.now(), ago = (m) => new Date(now - m * 6e4).toISOString();
  d.linli_profiles.push(...[['t1', '测试用户甲'], ['t2', '测试用户乙'], ['t3', '测试用户丙，昵称特别特别特别长']].map(([id, nickname]) => ({ id, nickname, neighborhood: 'Guelph', created_at: ago(9e4), bio: '测试简介', avatar_url: null, topics: [] })));
  const P = (id, o) => ({ id, group_id: null, business_id: null, category: '动态', sold: false, orig_price: null, market_cat: null, topic: null, content: '（测试内容）', price: null, neighborhood: 'Guelph', image_urls: [], created_at: ago(id - 895), user_id: 't1', ...o });
  const C = ['#dfe8dc', '#eadfd0', '#d9e3ea', '#eadada', '#e4e0ee', '#dcebe6'];
  d.linli_posts.push(
    P(901, { title: '【测试】三张图片的动态', content: '（测试内容）用来检查多张图片左右滑动和全屏查看。', image_urls: [pic('1', 900, 900, C[0]), pic('2', 900, 1200, C[1]), pic('3', 1200, 800, C[2])] }),
    P(902, { title: '【测试】邻里互助：请问哪里可以办驾照翻译？', category: '求助', content: '（测试内容）' + '这是一段比较长的文字，用来检查展开和收起。'.repeat(14), user_id: 't2' }),
    P(903, { title: '【测试】一张竖图', image_urls: [pic('竖图', 900, 1400, C[4])], user_id: 't3', topic: '美食餐厅' }),
    ...['双人沙发', '婴儿车', '空气炸锅', '一箱旧书', '自行车', '台灯'].map((t, i) => P(910 + i, { title: `【测试】${t}${i === 1 ? '，标题比较长的时候要能自动换成两行再省略掉多出来的部分' : ''}`, category: '二手', price: [120, 45, 25, 0, 150, null][i], orig_price: i === 1 ? 90 : null, market_cat: ['家具', '母婴儿童', '厨房用品', '图书文具', '运动户外', '家居装饰'][i], image_urls: i === 5 ? [] : [pic(t, 800, [1000, 800, 700, 1100, 640][i], C[i])], sold: false, user_id: i % 2 ? 't1' : 't2' })));
  d.linli_comments.push(...[[51, 902, 't1', '（测试）市中心 Service 中心可以问问'], [52, 902, 't3', '（测试）我上个月刚办过，大概两天'], [53, 902, 't2', '回复 @测试用户甲：（测试）谢谢！需要预约吗？'], [54, 902, 't1', '回复 @测试用户乙：（测试）最好先打电话']].map(([id, post_id, user_id, content]) => ({ id, post_id, user_id, content, created_at: ago(60 - id) })));
  d.linli_reactions.push({ post_id: 901, user_id: 't2', emoji: '❤️' }, { post_id: 901, user_id: 't3', emoji: '😂' });
  const at = (days) => new Date(now + days * 864e5).toISOString();
  d.linli_events.push({ id: 71, created_by: 't1', title: '【测试】周末河边散步', description: '（测试内容）', type: '聚会交友', starts_at: at(3), location: '测试公园', neighborhood: 'Guelph', image_url: pic('活动', 1200, 700, C[0]) }, { id: 72, created_by: 't2', title: '【测试】亲子手工课', description: '', type: '亲子活动', starts_at: at(9), location: '测试社区中心', neighborhood: 'Guelph', image_url: null });
  d.linli_event_rsvps.push({ event_id: 71, user_id: 't2' });
  d.linli_messages.push({ id: 1, sender_id: 't1', recipient_id: '8458d389', body: '（测试）沙发还在吗？', post_id: 910, business_id: null, read_at: null, created_at: ago(12) }, { id: 2, sender_id: '8458d389', recipient_id: 't2', body: '（测试）好的，周六见', post_id: null, business_id: null, read_at: null, created_at: ago(300) });
  d.linli_notifications.push(...[['comment', 902], ['reaction', 901], ['rsvp', null], ['fave', null]].map(([type, post_id], i) => ({ id: i + 1, user_id: '8458d389', actor_id: ['t1', 't2', 't3', 't1'][i], type, post_id, business_id: type === 'fave' ? d.linli_businesses[0]?.id : null, event_id: type === 'rsvp' ? 71 : null, group_id: null, read_at: i > 1 ? ago(1) : null, created_at: ago(i * 90 + 5) })));
  return d;
}
let br;
export async function open({ base, width = 390, height = 844, db, uid = null, hash = '#/', delay, touch = width < 800, init, scale = 2, store = {}, ua }) {
  br ||= process.env.ENGINE === 'webkit' ? await webkit.launch() : await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await br.newContext({ viewport: { width, height }, deviceScaleFactor: scale, hasTouch: touch, isMobile: touch, locale: 'zh-CN', ...(ua && { userAgent: ua }), timezoneId: 'America/Toronto' });
  const js = (b) => (r) => r.fulfill({ body: b, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  await ctx.route('https://www.youtube-nocookie.com/**', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: '<body style="margin:0;background:#000;color:#fff;font:20px sans-serif;display:grid;place-items:center;height:100vh">测试播放器' })); // 不连真的 YouTube
  await ctx.route('**/vendor/supabase-js-*', js(readFileSync(HERE + 'fake-supabase.mjs', 'utf8')));
  await ctx.addInitScript(([d, u, dl, st]) => { window.__DB = d; window.__UID = sessionStorage.getItem('__uid') || u; window.__DELAY = dl; for (const k in st) if (localStorage.getItem(k) === null) localStorage.setItem(k, st[k]); }, [db || realDB(), uid, delay ?? 20, store]);
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage(); page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message)); page.on('dialog', (d) => d.accept());
  await page.goto(base + hash); await page.waitForTimeout(500);
  return { page, ctx };
}
export const closeAll = () => br?.close();
