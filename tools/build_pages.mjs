// 给每条公开帖子生成一个真正的网页 /p/<id>/index.html，再生成 sitemap.xml 和 robots.txt。
// 目的：Google 能收录每条帖子；转发到微信时能显示帖子的标题和图片。
// 用法：node tools/build_pages.mjs            （从 Supabase 读公开帖子）
//       node tools/build_pages.mjs fixture.json （用本地测试数据）
// 只用网站本来就公开的钥匙，只能读到任何人都能看到的帖子（审核小组里的帖子读不到）。
import { readFile, writeFile, mkdir, rm, readdir } from 'node:fs/promises';
import { SUPABASE_URL, SUPABASE_KEY } from '../config.js';

const SITE = 'https://fongbee.com';
const ROOT = new URL('..', import.meta.url).pathname;
const OUT = ROOT + 'p/';
const DEFAULT_IMG = SITE + '/icons/icon-512.png';

const FIELDS = 'id,category,topic,title,content,price,sold,neighborhood,image_urls,created_at,group_id,linli_profiles!linli_posts_user_id_fkey(nickname),linli_comments(count)';

async function loadPosts() {
  if (process.argv[2]) return JSON.parse(await readFile(process.argv[2], 'utf8'));
  const url = `${SUPABASE_URL}/rest/v1/linli_posts?select=${encodeURIComponent(FIELDS)}&group_id=is.null&order=id.desc&limit=2000`;
  const r = await fetch(url, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` } });
  if (!r.ok) throw new Error(`读取帖子失败 ${r.status}: ${await r.text()}`);
  return r.json();
}

async function loadAreas() {
  try {
    const src = await readFile(ROOT + 'modules/areas.js', 'utf8');
    const map = {};
    for (const m of src.matchAll(/\['([^']+)',\s*'([^']+)'/g)) map[m[1]] = m[2];
    return map;
  } catch { return {}; }
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = (u) => /^https?:\/\/[^\s"'<>]+$/i.test(u) ? u : null;
const plain = (s) => String(s || '').replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '$1').replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim();
const clip = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

// 正文：段落 + 链接（[文字](网址) 和直接写的网址都能点）
function body(text) {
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

function page(p, areas, recent) {
  const url = `${SITE}/p/${p.id}/`;
  const app = `${SITE}/#/post/${p.id}`;
  const area = areas[p.neighborhood] || p.neighborhood || '';
  const desc = clip(plain(p.content), 110);
  const imgs = (p.image_urls || []).map(safeUrl).filter(Boolean);
  const img = imgs[0] || DEFAULT_IMG;
  const who = p.linli_profiles?.nickname || '邻居';
  const comments = p.linli_comments?.[0]?.count || 0;
  const label = p.topic || p.category || '动态';
  const titleFull = `${p.title}${area ? ' - ' + area : ''} | 邻里圈`;
  const price = p.category === '二手' && p.price != null ? `<div class="price">${Number(p.price) === 0 ? '免费' : '$' + esc(p.price)}${p.sold ? ' · 已售出' : ''}</div>` : '';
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
*{box-sizing:border-box}body{margin:0;background:#f7f6ef;color:#1f2a24;font:16px/1.75 "PingFang SC","Hiragino Sans GB","Microsoft YaHei",system-ui,sans-serif}
a{color:#106348}.top{background:#fff;border-bottom:1px solid #e6e3d6}.top div{max-width:720px;margin:auto;padding:10px 16px;display:flex;align-items:center;gap:10px}
.top a.b{display:flex;align-items:center;gap:8px;text-decoration:none;color:#1f2a24;font-weight:800;font-size:19px}.top .j{margin-left:auto;background:#106348;color:#fff;text-decoration:none;padding:6px 14px;border-radius:999px;font-size:14px}
main{max-width:720px;margin:16px auto;padding:0 12px}article{background:#fff;border:1px solid #e6e3d6;border-radius:14px;padding:20px 18px}
.meta{color:#6b746e;font-size:14px}.tag{display:inline-block;background:#e7f0ea;color:#106348;border-radius:999px;padding:1px 10px;font-size:13px;margin-right:6px}
h1{font-size:23px;line-height:1.4;margin:10px 0 12px}.price{font-size:20px;font-weight:700;color:#c2571a;margin-bottom:8px}
img.pic{width:100%;height:auto;border-radius:10px;margin:6px 0 10px;background:#eee}article p{margin:0 0 14px;word-break:break-word}
.cta{display:block;text-align:center;background:#106348;color:#fff;text-decoration:none;font-weight:700;padding:13px;border-radius:12px;margin:18px 0 6px}
.sub{text-align:center;color:#6b746e;font-size:13px}.more{background:#fff;border:1px solid #e6e3d6;border-radius:14px;padding:14px 18px;margin-top:14px}
.more h2{font-size:16px;margin:0 0 6px}.more ul{margin:0;padding-left:18px}.more li{margin:4px 0}footer{text-align:center;color:#8a918c;font-size:13px;padding:22px 0 30px}
</style>
</head>
<body>
<header class="top"><div><a class="b" href="/"><svg width="30" height="30" viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="13" fill="#106348"/><g fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 21.5L24 9.5L38.5 21.5"/><circle cx="24" cy="29" r="9.5"/></g><circle cx="24" cy="29" r="3.8" fill="#fa914f"/></svg>邻里圈</a><a class="j" href="/">加入邻里圈</a></div></header>
<main>
<article>
<div class="meta"><span class="tag">${esc(label)}</span>${esc(area)}${area ? ' · ' : ''}${esc(who)} · ${fmtDate(p.created_at)}</div>
<h1>${esc(p.title)}</h1>
${price}${imgs.map((u, i) => `<img class="pic" src="${esc(u)}" alt="${esc(p.title)}${i ? ' 图' + (i + 1) : ''}" loading="${i ? 'lazy' : 'eager'}">`).join('\n')}
${body(p.content)}
<a class="cta" href="${app}">在邻里圈查看${comments ? ` ${comments} 条` : ''}评论、和邻居聊聊</a>
<div class="sub">邻里圈 · 北美华人的本地生活与邻里互助平台</div>
</article>
${more ? `<section class="more"><h2>附近邻居还在聊</h2><ul>${more}</ul></section>` : ''}
</main>
<footer><a href="/">fongbee.com</a> · <a href="/privacy.html">隐私政策</a></footer>
</body>
</html>
`;
}

const posts = (await loadPosts()).filter((p) => !p.group_id && p.id && p.title);
const areas = await loadAreas();
await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
const recentIdx = posts.filter(indexable).sort((a, b) => b.created_at.localeCompare(a.created_at));
for (const p of posts) {
  await mkdir(OUT + p.id, { recursive: true });
  const near = recentIdx.filter((r) => r.neighborhood === p.neighborhood);
  await writeFile(`${OUT}${p.id}/index.html`, page(p, areas, near.length >= 3 ? near : recentIdx));
}

const day = (iso) => iso.slice(0, 10);
const urls = [`<url><loc>${SITE}/</loc><changefreq>daily</changefreq></url>`, `<url><loc>${SITE}/help.html</loc></url>`]
  .concat(recentIdx.map((p) => `<url><loc>${SITE}/p/${p.id}/</loc><lastmod>${day(p.created_at)}</lastmod></url>`));
await writeFile(ROOT + 'sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`);
await writeFile(ROOT + 'robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`生成 ${posts.length} 个帖子网页，其中 ${recentIdx.length} 个放进网站地图`);
