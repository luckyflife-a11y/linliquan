// 转发用的网页：标题、图片、介绍都要有，不带危险内容，链接打开的是对应的页面
import test from 'node:test'; import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, cpSync, writeFileSync, readFileSync, existsSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { execFileSync } from 'node:child_process';
import { noContact, noteText } from '../modules/feed-logic.js';
const R = new URL('..', import.meta.url).pathname, D = mkdtempSync(tmpdir() + '/pages-');
for (const d of ['tools', 'modules']) mkdirSync(`${D}/${d}`); for (const f of ['tools/build_pages.mjs', 'modules/areas.js', 'modules/follow.js', 'modules/video.js', 'modules/post-pics.js', 'config.js', 'package.json']) cpSync(R + f, `${D}/${f}`);
const at = '2027-01-15T23:00:00Z', P = { category: '二手', created_at: at, neighborhood: 'Guelph', image_urls: [], content: '九成新', topic: null, group_id: null };
writeFileSync(D + '/f.json', JSON.stringify({
  posts: [{ ...P, id: 1, title: '冰箱', price: 1400, negotiable: true, image_urls: ['https://x.test/a_s.jpg'] }, { ...P, id: 2, title: '书', price: 0 }, { ...P, id: 3, title: '桌子', price: null }, { ...P, id: 4, title: '"><script>x</script>', category: '动态', price: null }, { ...P, id: 5, title: '组里的帖子', category: '动态', group_id: 9 }],
  events: [{ id: 1, title: '散步', starts_at: at, location: '公园', neighborhood: 'Vancouver', description: '带水' }, { id: 2, title: '读书会', starts_at: at, location: '线上', neighborhood: 'Toronto' }, { id: 3, title: '不认识的城市', starts_at: at, location: '某地', neighborhood: 'Nowhere', lon: -86 }],
  shops: [{ id: 7, name: '小店', categories: ['餐馆'], neighborhood: 'Flushing' }], groups: [{ id: 9, name: '羽毛球', description: '每周打球', join_mode: 'approval' }] }));
execFileSync('node', [D + '/tools/build_pages.mjs', D + '/f.json']);
const og = (p) => { const h = readFileSync(`${D}/${p}/index.html`, 'utf8'), g = (k) => h.match(new RegExp(`og:${k}" content="([^"]*)`))?.[1]; return { h, t: g('title'), d: g('description'), i: g('image') }; };
test('二手：价格和可议价写在介绍里，用小图', () => { const x = og('p/1'); assert.equal(x.t, '冰箱'); assert.equal(x.d, '$1,400（可议价） · 贵湖 · 九成新'); assert.equal(x.i, 'https://x.test/a_s.sm.jpg'); assert.match(og('p/2').d, /^免费 /); assert.match(og('p/3').d, /^价格面议 /); assert.match(og('p/2').i, /share\/market\.jpg$/); });
test('活动写当地时间；分不清时区就不写', () => { assert.match(og('e/1').d, /^1月15日 周五 15:00 · 公园 · 温哥华 · 带水/); assert.match(og('e/2').d, /18:00（北美东部时间） · 线上活动/); assert.doesNotMatch(og('e/3').d, /\d+:\d+/); assert.match(og('e/1').h, /location\.replace\('\/#\/e\/1'\)/); });
test('店铺、小组、小组里的帖子', () => { assert.equal(og('b/7').d, '餐馆 · 法拉盛 · 在邻里圈看电话、位置和邻居的推荐'); assert.match(og('g/9').d, /每周打球 · 需审核加入/); assert.match(og('p/5').h, /noindex/); assert.match(og('p/5').h, /\/#\/post\/5'/); assert.ok(!readFileSync(D + '/sitemap.xml', 'utf8').includes('/p/5/')); });
test('标题里的代码不会运行；图都在', () => { assert.doesNotMatch(og('p/4').h, /<script>x/); for (const k of ['post', 'news', 'safe', 'help', 'market', 'shop', 'event', 'group', 'home']) assert.ok(existsSync(`${R}icons/share/${k}.jpg`), k); });
test('小红书文字：去掉网址和电话，数字和日期留着', () => { assert.equal(noContact('九成新，电话：519-555-0188，见 https://a.test/x。2026-12-29 18:00 $1400'), '九成新，，见 。2026-12-29 18:00 $1400'); assert.match(noteText({ title: 'A', price: '$5', facts: ['贵湖'], text: 'B', tags: ['伦敦（安省）', '二手', '二手'] }), /^A\n\n\$5\n贵湖\n\nB\n\n#伦敦 #二手$/); });
