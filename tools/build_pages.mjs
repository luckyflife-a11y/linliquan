// 给每条公开帖子生成一个真正的网页 /p/<id>/index.html，再生成 sitemap.xml 和 robots.txt。
// 活动 /e/<id>/、店铺 /b/<id>/、小组 /g/<id>/ 是很小的转发网页：微信等读得到标题、图片和介绍，人点开就直接进网站。
// 线上活动的会议链接不能写进来（那张表要登录才能读，这里也读不到）。
// 目的：Google 能收录每条帖子；转发到微信时能显示帖子的标题和图片。
// 用法：node tools/build_pages.mjs            （从 Supabase 读公开帖子）
//       node tools/build_pages.mjs fixture.json （用本地测试数据）
// 只用网站本来就公开的钥匙，只能读到任何人都能看到的帖子（审核小组里的帖子读不到）。
import { readFile, writeFile, mkdir, rm, readdir } from 'node:fs/promises';
import { SUPABASE_URL, SUPABASE_KEY } from '../config.js';
import { splitVideos, videosIn, videoHTML, videoThumb, VIDEO_CSS } from '../modules/video.js';
import { splitPics, withoutPics } from '../modules/post-pics.js';
import { followHTML, FOLLOW_CSS } from '../modules/follow.js';

const SITE = 'https://fongbee.com';
const ROOT = new URL('..', import.meta.url).pathname;
const OUT = ROOT + 'p/';
const fl = followHTML();
const DEFAULT_IMG = SITE + '/icons/icon-512.png';
const cover = (k) => `${SITE}/icons/share/${k}.jpg`; // 没有照片时用的图

const FIELDS = 'id,category,topic,title,content,price,sold,negotiable,neighborhood,image_urls,created_at,group_id,linli_profiles!linli_posts_user_id_fkey(nickname),linli_comments(count)';

const headers = { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` };
// 数据库一次最多给 1000 行：先问总数，再把每一批同时取回来
async function loadAll(table, select) {
  const get = async (from) => {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${table}?select=${encodeURIComponent(select)}&order=id.desc`, { headers: { ...headers, Range: `${from}-${from + 999}`, Prefer: 'count=exact' } });
    if (!r.ok) throw new Error(`读取 ${table} 失败 ${r.status}: ${await r.text()}`);
    return [await r.json(), Number((r.headers.get('content-range') || '').split('/')[1]) || 0];
  };
  const [first, total] = await get(0);
  const rest = await Promise.all(Array.from({ length: Math.max(0, Math.ceil(total / 1000) - 1) }, (_, i) => get((i + 1) * 1000)));
  const rows = [...new Map([first, ...rest.map((x) => x[0])].flat().map((x) => [x.id, x])).values()];
  if (rows.length < total * 0.98) throw new Error(`${table} 只读到 ${rows.length} / ${total}，先不更新，免得误删网页`);
  return rows;
}
async function loadData() {
  if (process.argv[2]) { const d = JSON.parse(await readFile(process.argv[2], 'utf8')); return Array.isArray(d) ? { posts: d } : d; }
  const [posts, events, shops, groups] = await Promise.all([loadAll('linli_posts', FIELDS),
    loadAll('linli_events', 'id,title,description,type,starts_at,location,neighborhood,image_url,lat,lon'),
    loadAll('linli_businesses', 'id,name,category,categories,description,neighborhood,cover_url,photo_urls'),
    loadAll('linli_groups', 'id,name,topic,description,join_mode')]);
  return { posts, events, shops, groups };
}

const PROV = {};
async function loadAreas() {
  try {
    const src = await readFile(ROOT + 'modules/areas.js', 'utf8');
    const map = {};
    for (const m of src.matchAll(/\['([^']+)',\s*'([^']+)'(?:,\s*'([^']+)')?/g)) { map[m[1]] = m[2]; if (m[3]) PROV[m[1]] = m[3]; }
    for (const g of src.split(/\{\s*g:/).slice(1)) { const pr = g.match(/^[^\[]*?p:\s*'(\w+)'/)?.[1]; if (pr) for (const m of g.matchAll(/\['([^']+)',\s*'[^']+'/g)) PROV[m[1]] ||= pr; }
    return map;
  } catch { return {}; }
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = (u) => /^https?:\/\/[^\s"'<>]+$/i.test(u) ? u : null;
const plain = (s) => withoutPics(s).replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '$1').replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim();
const clip = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

// 正文：段落 + 链接（[文字](网址) 和直接写的网址都能点）
const body = (text, imgs, used, pic) => splitVideos(text).map((x) => (x.video ? videoHTML(x.video) : splitPics(x.text, imgs.length, used).map((y) => ('pic' in y ? pic(imgs[y.pic], y.pic) : words(y.text))).join('\n'))).join('\n');
function words(text) {
  return String(text || '').split(/\n{2,}/).map((para) => {
    let out = ''; let last = 0;
    const re = /\[([^\]\n]{1,80})\]\((https?:\/\/[^)\s]+)\)|(https?:\/\/[^\s<>"'）)]+)/g;
    for (const m of para.matchAll(re)) {
      out += esc(para.slice(last, m.index));
      const url = safeUrl(m[2] || m[3]);
      const label = m[1] || (url ? new URL(url).hostname.replace(/^www\./, '') + ' ›' : m[0]);
      out += url ? `<a href="${esc(url)}" rel="nofollow noopener" target="_blank">${esc(label)}</a>` : esc(m[0]);
      last = m.index + m[0].length;
    }
    out += esc(para.slice(last));
    return `<p>${out.replace(/\n/g, '<br>')}</p>`;
  }).join('\n');
}

// 太短的帖子和"新邻居"自我介绍：网页照样生成（转发能用），但不让 Google 收录
const indexable = (p) => p.topic !== '新邻居' && plain(p.content).length >= 80;

const fmtDate = (iso) => { const d = new Date(iso); return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`; };

// 有小图就用小图：微信、WhatsApp 读得快（大图常常超过它们的上限）
const small = (u) => u.replace(/_s\.jpg$/, '_s.sm.jpg');
const coverOf = (p) => cover(p.topic === '本地新闻' ? 'news' : p.topic === '安全提醒' ? 'safe' : { 二手: 'market', 求助: 'help', 商家推荐: 'shop' }[p.category] || 'post');
const priceOf = (p) => (p.category !== '二手' ? '' : (p.price == null ? '价格面议' : Number(p.price) === 0 ? '免费' : '$' + Number(p.price).toLocaleString('en-US')) + (p.sold ? (Number(p.price) === 0 && p.price != null ? '（已送出）' : '（已售出）') : p.negotiable && Number(p.price) > 0 ? '（可议价）' : ''));
const postDesc = (p, area) => clip([priceOf(p), priceOf(p) && area, plain(p.content)].filter(Boolean).join(' · '), 110);

// 活动时间要写当地时间。看城市在哪个省 / 州；不认识的城市看经度，靠近时区分界线就不写时间，免得写错
const ZONES = { 'America/Toronto': '东部 ON QC NY NJ CT MA PA MD VA DC GA FL NC SC OH MI NH RI DE ME VT WV', 'America/Chicago': '中部 IL TX MN WI MO LA IA AL MS AR OK MB', 'America/Regina': '中部 SK', 'America/Denver': '山地 CO UT NM MT WY AB', 'America/Phoenix': '山地 AZ', 'America/Los_Angeles': '太平洋 CA WA OR NV BC', 'America/Halifax': '大西洋 NS NB PE' };
const zoneOfProv = (pr) => Object.keys(ZONES).find((z) => ZONES[z].split(' ').slice(1).includes(pr));
export function zoneOf(e) {
  const z = zoneOfProv(PROV[e.neighborhood]); if (z) return z;
  const x = e.lon; if (x == null) return null;
  return x > -83 && x < -70 ? 'America/Toronto' : x > -97 && x < -89 ? 'America/Chicago' : x > -125 && x < -117 ? 'America/Los_Angeles' : null;
}
function eventWhen(e) {
  const z = zoneOf(e); if (!z) return '';
  const t = Object.fromEntries(new Intl.DateTimeFormat('zh-CN', { timeZone: z, month: 'numeric', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(e.starts_at)).map((x) => [x.type, x.value]));
  return `${t.month}月${t.day}日 ${t.weekday} ${t.hour}:${t.minute}${e.location === '线上' ? `（北美${ZONES[z].split(' ')[0]}时间）` : ''}`;
}
const both = (t, a) => (a && !String(t || '').includes(a) ? [t, a].filter(Boolean).join(' · ') : t || '');
const CARDS = {
  e: (e, area) => ({ title: e.title, desc: [eventWhen(e), e.location === '线上' ? '线上活动' : both(e.location, area), plain(e.description)], img: e.image_url, cover: 'event', path: '/e/' + e.id, go: '看活动详情、报名' }),
  b: (b, area) => ({ title: b.name, desc: [(b.categories?.length ? b.categories.slice(0, 3) : [b.category]).filter(Boolean).join('、'), area, plain(b.description) || '在邻里圈看电话、位置和邻居的推荐'], img: b.cover_url || b.photo_urls?.[0], cover: 'shop', path: '/b/' + b.id, go: '看这家店' }),
  g: (g) => ({ title: g.name, desc: [plain(g.description) || g.topic, g.join_mode === 'approval' ? '需审核加入' : '公开小组，欢迎加入'], img: null, cover: 'group', path: '/g/' + g.id, go: '看看这个小组' }),
  p: (p, area) => ({ title: p.title, desc: [postDesc(p, area)], img: (p.image_urls || [])[0], cover: null, path: '/post/' + p.id, go: '看这条帖子', fallback: coverOf(p) }),
};
function card(kind, x, areas) {
  const c = CARDS[kind](x, areas[x.neighborhood] || x.neighborhood || ''), title = clip(plain(c.title), 80), desc = clip(c.desc.filter(Boolean).join(' · '), 110);
  const pic = safeUrl(c.img || '') ? small(c.img) : c.fallback || cover(c.cover), app = `/#${c.path}`;
  return `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} | 邻里圈</title>
<meta name="description" content="${esc(desc)}"><meta name="robots" content="noindex">
<meta property="og:type" content="website"><meta property="og:site_name" content="邻里圈">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(pic)}">
<meta property="og:url" content="${SITE}/${kind}/${x.id}/">
<meta name="twitter:card" content="summary_large_image">
<meta itemprop="name" content="${esc(title)}"><meta itemprop="description" content="${esc(desc)}"><meta itemprop="image" content="${esc(pic)}">
<link rel="icon" href="/icons/icon-192.png">
<script>location.replace('${app}')</script>
<style>body{margin:0;padding:32px 20px;background:#fff;color:#1f2a24;font:18px/1.7 "PingFang SC","Microsoft YaHei",system-ui,sans-serif;max-width:640px;margin:auto}h1{font-size:25px;line-height:1.4}a{color:#106348;font-weight:700}</style>
</head><body><h1>${esc(title)}</h1><p>${esc(desc)}</p><p><a href="${app}">${c.go}</a></p></body></html>
`;
}

function page(p, areas, recent) {
  const url = `${SITE}/p/${p.id}/`;
  const app = `${SITE}/#/post/${p.id}`;
  const area = areas[p.neighborhood] || p.neighborhood || '';
  const desc = postDesc(p, area);
  const imgs = (p.image_urls || []).map(safeUrl).filter(Boolean);
  const clip1 = videosIn(p.content)[0]; // 没有照片但有视频：转发时用视频封面
  const img = imgs[0] ? small(imgs[0]) : clip1 ? videoThumb(clip1) : coverOf(p);
  const who = p.linli_profiles?.nickname || '邻居';
  const comments = p.linli_comments?.[0]?.count || 0;
  const label = p.topic || p.category || '动态';
  const titleFull = `${p.title}${area ? ' - ' + area : ''} | 邻里圈`;
  const used = new Set(), pic = (u, i) => `<img class="pic" src="${esc(u)}" alt="${esc(p.title)}${i ? ' 图' + (i + 1) : ''}" loading="${i ? 'lazy' : 'eager'}">`;
  const article = body(p.content, imgs, used, pic); // 插在文字中间的图，上面不再重复
  const price = priceOf(p) ? `<div class="price">${esc(priceOf(p))}</div>` : '';
  const ld = { '@context': 'https://schema.org', '@type': 'Article', headline: clip(p.title, 110), description: desc, image: [img], datePublished: p.created_at, author: { '@type': 'Person', name: who }, publisher: { '@type': 'Organization', name: '邻里圈', logo: { '@type': 'ImageObject', url: DEFAULT_IMG } }, mainEntityOfPage: url };
  const more = recent.filter((r) => r.id !== p.id).slice(0, 6).map((r) => `<li><a href="/p/${r.id}/">${esc(r.title)}</a></li>`).join('');
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titleFull)}</title>
<meta name="description" content="${esc(desc)}">
${indexable(p) ? '' : '<meta name="robots" content="noindex">\n'}<link rel="canonical" href="${url}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="邻里圈">
<meta property="og:title" content="${esc(p.title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(img)}">
<meta property="og:url" content="${url}">
<meta name="twitter:card" content="summary_large_image">
<meta itemprop="name" content="${esc(p.title)}">
<meta itemprop="description" content="${esc(desc)}">
<meta itemprop="image" content="${esc(img)}">
<link rel="icon" href="/icons/icon-192.png">
<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
<style>
*{box-sizing:border-box}body{margin:0;background:#f7f6ef;color:#1f2a24;font:18px/1.75 "PingFang SC","Hiragino Sans GB","Microsoft YaHei",system-ui,sans-serif}
a{color:#106348}.top{background:#fff;border-bottom:1px solid #e6e3d6}.top div{max-width:720px;margin:auto;padding:10px 16px;display:flex;align-items:center;gap:10px}
.top a.b{display:flex;align-items:center;gap:8px;text-decoration:none;color:#1f2a24;font-weight:800;font-size:21px}.top .j{margin-left:auto;background:#106348;color:#fff;text-decoration:none;padding:6px 14px;border-radius:999px;font-size:16.5px}
main{max-width:720px;margin:16px auto;padding:0 12px}article{background:#fff;border:1px solid #e6e3d6;border-radius:14px;padding:20px 18px}
.meta{color:#4B5852;font-size:16.5px}.tag{display:inline-block;background:#e7f0ea;color:#106348;border-radius:999px;padding:1px 10px;font-size:16px;margin-right:6px}
h1{font-size:25px;line-height:1.4;margin:10px 0 12px}.price{font-size:22px;font-weight:700;color:#c2571a;margin-bottom:8px}
img.pic{width:100%;height:auto;border-radius:10px;margin:6px 0 10px;background:#eee}article p{margin:0 0 14px;word-break:break-word}
.cta{display:block;text-align:center;background:#106348;color:#fff;text-decoration:none;font-weight:700;padding:13px;border-radius:12px;margin:18px 0 6px}
.sub{text-align:center;color:#4B5852;font-size:16px}.more{background:#fff;border:1px solid #e6e3d6;border-radius:14px;padding:14px 18px;margin-top:14px}
.more h2{font-size:18px;margin:0 0 6px}.more ul{margin:0;padding-left:18px}.more li{margin:4px 0}footer{text-align:center;color:#56635C;font-size:16px;padding:22px 0 30px}
${clip1 ? VIDEO_CSS : ''}
${fl ? FOLLOW_CSS + '.follow{margin-top:18px}' : ''}
</style>
</head>
<body>
<header class="top"><div><a class="b" href="/"><svg width="30" height="30" viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="13" fill="#106348"/><g fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 21.5L24 9.5L38.5 21.5"/><circle cx="24" cy="29" r="9.5"/></g><circle cx="24" cy="29" r="3.8" fill="#fa914f"/></svg>邻里圈</a><a class="j" href="/#/signup/${p.id}">加入邻里圈</a></div></header>
<main>
<article>
<div class="meta"><span class="tag">${esc(label)}</span>${esc(area)}${area ? ' · ' : ''}${esc(who)} · ${fmtDate(p.created_at)}</div>
<h1>${esc(p.title)}</h1>
${price}${imgs.map((u, i) => (used.has(i) ? '' : pic(u, i))).filter(Boolean).join('\n')}
${article}
<a class="cta" href="${app}">在邻里圈查看${comments ? ` ${comments} 条` : ''}评论、和邻居聊聊</a>
<div class="sub">邻里圈 · 北美华人的本地生活与邻里互助平台</div>
</article>
${more ? `<section class="more"><h2>附近邻居还在聊</h2><ul>${more}</ul></section>` : ''}
${fl}
</main>
<footer><a href="/">fongbee.com</a> · <a href="/privacy.html">隐私政策</a></footer>
</body>
</html>
`;
}

const data = await loadData(), all = data.posts.filter((p) => p.id && p.title);
const posts = all.filter((p) => !p.group_id);
const areas = await loadAreas();
await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
// 小组里的帖子（只有不登录也能看的小组才读得到）用小的转发网页，不进搜索引擎
for (const [kind, rows] of [['p', all.filter((p) => p.group_id)], ['e', data.events || []], ['b', data.shops || []], ['g', data.groups || []]]) {
  if (kind !== 'p') await rm(`${ROOT}${kind}/`, { recursive: true, force: true });
  for (const x of rows) { if (!CARDS[kind](x, '').title) continue; await mkdir(`${ROOT}${kind}/${x.id}`, { recursive: true }); await writeFile(`${ROOT}${kind}/${x.id}/index.html`, card(kind, x, areas)); }
}
const recentIdx = posts.filter(indexable).sort((a, b) => b.created_at.localeCompare(a.created_at));
for (const p of posts) {
  await mkdir(OUT + p.id, { recursive: true });
  const near = recentIdx.filter((r) => r.neighborhood === p.neighborhood);
  await writeFile(`${OUT}${p.id}/index.html`, page(p, areas, near.length >= 3 ? near : recentIdx));
}

const day = (iso) => iso.slice(0, 10);
const urls = [`<url><loc>${SITE}/</loc><changefreq>daily</changefreq></url>`, `<url><loc>${SITE}/help.html</loc></url>`, `<url><loc>${SITE}/privacy.html</loc></url>`, `<url><loc>${SITE}/support.html</loc></url>`]
  .concat(recentIdx.map((p) => `<url><loc>${SITE}/p/${p.id}/</loc><lastmod>${day(p.created_at)}</lastmod></url>`));
await writeFile(ROOT + 'sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`);
// robots.txt：公开页面欢迎搜索引擎和 AI 搜索；后台、私信、个人页面这些都在 # 后面（爬虫本来就看不到），
// 这里再把不该被收录的文件夹挡掉。
const PRIVATE = ['/admin', '/messages', '/notifications', '/settings', '/mobile/', '/supabase/', '/tests/', '/tools/', '/docs/', '/404.html'];
const BOTS = ['Googlebot', 'Bingbot', 'GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot', 'Applebot-Extended', 'Baiduspider', 'DuckDuckBot'];
const block = PRIVATE.map((x) => `Disallow: ${x}`).join('\n');
const robots = ['# 邻里圈 fongbee.com — 公开帖子欢迎搜索引擎和 AI 搜索收录；后台和私人内容不收录。', '']
  .concat(BOTS.map((b) => `User-agent: ${b}\nAllow: /\n${block}\n`))
  .concat([`User-agent: *\nAllow: /\n${block}\n`, `Sitemap: ${SITE}/sitemap.xml`, '']).join('\n');
await writeFile(ROOT + 'robots.txt', robots);

// llms.txt：给 AI 助手看的网站简介（中英文）+ 主要页面 + 最新帖子
const latest = recentIdx.slice(0, 30).map((p) => `- [${p.title.replace(/[\[\]]/g, '')}](${SITE}/p/${p.id}/): ${clip(plain(p.content), 80)}`).join('\n');
const llms = `# 邻里圈 (Linliquan / fongbee.com)

> 邻里圈是北美华人的本地生活与邻里互助平台：在美国和加拿大的华人邻居在这里交流本地新闻和安全提醒、二手与免费物品、本地好店（华人商家）、社区活动和兴趣小组。网站用简体中文（可切换繁体）。
> Linliquan (邻里圈, "Neighbourhood Circle") at fongbee.com is a Chinese-language neighbourhood community for Chinese residents in Canada and the United States: local news and safety alerts, buy/sell/free items, local businesses, community events and interest groups. Started in Guelph, Ontario and expanding across North America.

## 主要栏目 Main sections
- [首页 Home](${SITE}/): 最新的邻居动态和本地资讯 / latest neighbourhood posts
- [本地新闻 Local news](${SITE}/#/t/本地新闻): 用中文整理的本地新闻（市政府、警察局、本地媒体），每篇注明英文原文出处 / local news retold in Chinese with links to original English sources
- [安全提醒 Safety alerts](${SITE}/#/t/安全提醒): 诈骗、盗窃、交通安全提醒 / scams, theft and traffic safety
- [二手与免费 Marketplace](${SITE}/#/c/二手): 邻居之间买卖、送东西 / buy, sell, give away
- [本地好店 Local businesses](${SITE}/#/c/商家推荐): 华人常去的本地商家，店主可以认领 / local businesses, claimable by owners
- [活动 Events](${SITE}/#/events), [小组 Groups](${SITE}/#/groups)

## 公开帖子 Public posts
每条公开帖子都有独立网页 /p/<编号>/，完整列表见 [sitemap](${SITE}/sitemap.xml)。Each public post has its own page at /p/<id>/; full list in the sitemap.

${latest}

## 其他 Other
- [隐私政策 Privacy](${SITE}/privacy.html) · [使用条款 Terms](${SITE}/terms.html) · [联系我们 Support](${SITE}/support.html)
- 联系 Contact: hello@fongbee.ca
`;
await writeFile(ROOT + 'llms.txt', llms);
console.log(`生成 ${posts.length} 个帖子网页、${(data.events || []).length} 个活动、${(data.shops || []).length} 家店、${(data.groups || []).length} 个小组，其中 ${recentIdx.length} 个放进网站地图`);
