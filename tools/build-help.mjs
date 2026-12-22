// 生成静态求助页 help.html（简体）和 help-tw.html（繁体）。
// 不依赖 JavaScript、Supabase 或任何远程脚本；资源数据与站内目录同源（features/watch/resources.js）。
// 用法：node tools/build-help.mjs [opencc-js 模块路径（可选，用于生成繁体）]
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { RESOURCES, CATEGORIES, resourceStatus } from '../features/watch/resources.js';
import { REGIONS } from '../features/watch/regions.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const catName = Object.fromEntries(CATEGORIES);
const regionZh = (c, r) => (REGIONS[c].find((x) => x[0] === r) || [])[1] || r;

function card(r) {
  const st = resourceStatus(r);
  return `<li${r.emergency ? ' class="em"' : ''}><h4>${esc(r.name)} <span lang="en" class="en">${esc(r.en)}</span></h4>
<p>${esc(r.scope)}</p>
<p class="m">适用：${r.cats.map((c) => esc(catName[c])).join('、')} · 语言：${esc(r.lang)} · 费用：${esc(r.cost)}</p>
<p>${r.phone ? `<a class="tel" href="tel:${r.phone}">拨打 ${r.phone}</a> ` : ''}${r.url ? `<a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">官方网站 ↗</a>` : ''}</p>
<p class="m">${esc(st.text)}</p></li>`;
}

function section(country, title) {
  const nat = RESOURCES.filter((r) => r.country === country && !r.region);
  const regs = [...new Set(RESOURCES.filter((r) => r.country === country && r.region).map((r) => r.region))];
  return `<section id="${country}"><h2>${title}</h2><h3>全国</h3><ul>${nat.map(card).join('')}</ul>
${regs.map((g) => `<h3 id="${country}-${g}">${esc(regionZh(country, g))}</h3><ul>${RESOURCES.filter((r) => r.country === country && r.region === g).map(card).join('')}</ul>`).join('')}
<p class="m">没有列出的州省：请使用上面的全国目录按州省查找。</p></section>`;
}

function page({ lang, other, otherLabel }) {
  return `<!DOCTYPE html>
<html lang="${lang}"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer"><meta name="robots" content="noindex">
<title>邻里守望 · 紧急求助与援助资源</title>
<style>
body{margin:0;font:19px/1.65 system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;color:#1d2a25;background:#fbfaf3}
main{max-width:860px;margin:0 auto;padding:16px}
a{color:#106348}h1{font-size:28px;margin:8px 0;color:#123f32}h2{font-size:25px;margin:28px 0 8px;color:#123f32;border-bottom:2px solid #e3e0d5}h3{font-size:21px;margin:18px 0 6px}h4{margin:0;font-size:19px}
.top{display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;align-items:center}
.top a{display:inline-flex;align-items:center;min-height:44px}
.sos{background:#fff6f3;border:2px solid #8a1c1c;border-radius:14px;padding:14px 16px;margin:12px 0}
.sos strong{color:#8a1c1c;font-size:22px}
.tel{display:inline-flex;align-items:center;justify-content:center;min-height:48px;min-width:140px;padding:0 18px;border-radius:12px;background:#8a1c1c;color:#fff!important;font-weight:800;text-decoration:none}
ul{list-style:none;padding:0;margin:0;display:grid;gap:10px}
li{background:#fff;border:1.5px solid #e3e0d5;border-radius:12px;padding:12px 14px}li.em{border-color:#8a1c1c}
li p{margin:4px 0}.m{color:#4B5852;font-size:17px}.en{font-weight:400;color:#4B5852;font-size:16.5px}
nav.jump a{display:inline-flex;min-height:44px;align-items:center;margin-right:14px}
.note{background:#f4f2ea;border-radius:12px;padding:10px 14px;font-size:17.5px}
</style></head>
<body><main>
<div class="top"><a href="./">← 返回邻里圈</a><a href="${other}">${otherLabel}</a></div>
<h1>邻里守望 · 紧急求助与援助资源</h1>
<div class="sos" role="region" aria-label="紧急求助">
<p><strong>紧急危险，请立即拨打 911</strong></p>
<p>在美国或加拿大遇到紧急危险，请拨打 911。邻里圈无法代替报警，也不会自动派人到场。</p>
<p lang="en">In immediate danger in the U.S. or Canada? Call 911. This site cannot dispatch emergency services.</p>
<p><a class="tel" href="tel:911">拨打 911</a>　电脑无法拨号时，请用手机手动拨打 <b>911</b>。</p>
</div>
<p class="note">本页不需要登录、不需要 JavaScript、不加载广告或统计代码。信息来自机构官网；是否免费、是否有中文服务和资格，请直接向机构确认。邻里圈不承诺免费律师或 24 小时回复。</p>
<nav class="jump" aria-label="选择国家"><a href="#CA">加拿大</a><a href="#US">美国</a></nav>
${section('CA', '加拿大 Canada')}
${section('US', '美国 United States')}
<p class="m">最后生成：${new Date().toISOString().slice(0, 10)}。链接失效请在邻里圈“邻里守望 → 找法律与受害者援助”页面反馈。</p>
</main></body></html>
`;
}

writeFileSync(new URL('../help.html', import.meta.url), page({ lang: 'zh-CN', other: 'help-tw.html', otherLabel: '繁體版' }));
const openccPath = process.argv[2];
if (openccPath) {
  const OpenCC = await import(pathToFileURL(openccPath).href);
  const conv = (OpenCC.Converter || OpenCC.default.Converter)({ from: 'cn', to: 'tw' });
  const tw = conv(page({ lang: 'zh-TW', other: 'help.html', otherLabel: '简体版' })).replace('<a href="help.html">簡體版</a>', '<a href="help.html">简体版</a>');
  writeFileSync(new URL('../help-tw.html', import.meta.url), tw);
}
console.log('done');
