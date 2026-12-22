import { wxText, wxIcon, streetOf, shortAddr } from './modules/location-labels.js';
import { suggest, lookupOnce, reverse as reverseGeo } from './modules/geocode.js';
import { catLabel, zhError } from './modules/display.js';
import { watchGuard } from './modules/route-guard.js';
import { areaName, isArea, areaFrom, areaPicker, bindAreaPicker, areaValue, lockFor, metroOf } from './modules/areas.js?v=79';
import { setMapProvider, bizMap, bizMiniMap, myPosition, navUrl, distKm, fmtKm, hasPos, exact } from './modules/bizmap.js?v=73';
import { showWatch, watchRightbar, watchSignedIn } from './features/watch/index.js';
import { isApp, shareLink, initPush, forgetPush } from './modules/native.js?v=69';
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

const sb = createClient(SUPABASE_URL, SUPABASE_KEY);
// 重置密码邮件里的链接回来时，地址里带 type=recovery；出错时带 error_code
const AUTH_URL = location.hash + location.search;
const RECOVERY = /type=recovery/.test(AUTH_URL);
const AUTH_ERR = (AUTH_URL.match(/error_code=([^&]+)/) || [])[1] || '';
const BUCKET = 'linli-images';
// 第三方快速登录回来时，地址里带 access_token（或 code）；处理完要把地址清干净
const OAUTH_BACK = /access_token=|[?&]code=/.test(AUTH_URL) && !RECOVERY;

// ================= 快速登录（谷歌 / 苹果） =================
// 只显示 Supabase 后台已经开通的方式；正式网站上没开通的按钮不出现，预览网址上全部显示方便看样子
const IS_PROD = location.hostname.endsWith('github.io') || /(^|\.)fongbee\.com$/.test(location.hostname);
const SOCIAL = [
  { id: 'google', label: '用谷歌账号继续', svg: '<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 2.9-2.2 5.4-4.7 7.1l7.6 5.9c4.4-4.1 6.9-10.1 6.9-17.5z"/><path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.2 0-11.5-4.1-13.4-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>' },
  { id: 'apple', label: '用苹果账号继续', svg: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8 1.6 0 2 .8 3.4.8 1.4 0 2.3-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9-.1 0-2.7-1-2.7-4.1zM13.9 5c.7-.9 1.2-2 1-3.2-1 .1-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.1 1.2.1 2.3-.6 3.1-1.5z"/></svg>' },
];
let socialOn = null; // { google: true, apple: false }
async function loadSocial() {
  if (socialOn) return socialOn;
  try {
    const r = await Promise.race([fetch(SUPABASE_URL + '/auth/v1/settings', { headers: { apikey: SUPABASE_KEY } }).then((x) => x.json()), sleep(4000).then(() => ({}))]);
    socialOn = r.external || {};
  } catch { socialOn = {}; }
  return socialOn;
}
function socialBlock() { return '<div class="social-box" hidden></div>'; }
async function fillSocial(root) {
  const box = root && root.querySelector('.social-box'); if (!box) return;
  const on = await loadSocial();
  // App 里只用邮箱登录：谷歌不允许在 App 内置浏览器登录，苹果登录在 App 里也走网页跳转，容易出问题
  const list = isApp() ? [] : SOCIAL.filter((x) => on[x.id] || !IS_PROD);
  if (!list.length) return;
  box.innerHTML = list.map((x) => `<button type="button" class="social-btn s-${x.id}" data-sso="${x.id}">${x.svg}<span>${T(x.label)}</span></button>`).join('') + `<div class="social-or"><span>${T('或者用邮箱')}</span></div>`;
  box.hidden = false;
  box.querySelectorAll('[data-sso]').forEach((b) => b.onclick = async () => {
    const id = b.dataset.sso;
    if (!on[id]) return toast(id === 'google' ? '谷歌登录还在开通中，请先用邮箱注册' : '苹果登录还在开通中，请先用邮箱注册');
    b.disabled = true;
    const { error } = await sb.auth.signInWithOAuth({ provider: id, options: { redirectTo: location.origin + location.pathname } });
    if (error) { b.disabled = false; toast(zhError(error)); }
  });
}

const CATS = [
  { key: '', label: '首页动态', icon: '🏠', path: '/' },
  { key: '动态', label: '邻里动态', icon: '💬', path: '/c/动态' },
  { key: '二手', label: '二手市场', icon: '🛍️', path: '/c/二手' },
  { key: '商家推荐', label: '商家推荐', icon: '⭐', path: '/c/商家推荐' },
  { key: '求助', label: '求助问答', icon: '🙋', path: '/c/求助' },
];
const TOPICS = ['二手买卖', '本地商家', '工作招聘', '本地活动', '本地新闻', '公共服务', '聚会交友', '租房', '买房卖房', '家居园艺', '装修维修', '健康养生', '户外运动', '美食餐厅', '兴趣手工', '宠物', '义工公益', '体育健身', '教育学习', '留学', '移民', '育儿亲子', '老人生活', '安全提醒', '交通出行', '旅游', '科技数码', '音乐', '艺术', '影视', '游戏', '汽车', '读书', '理财', '宗教信仰'];
const TOPIC_CAT = { 二手买卖: '二手', 本地商家: '商家推荐', 美食餐厅: '商家推荐', 装修维修: '商家推荐' };
const EMOJIS = ['👍', '❤️', '😂', '😮', '🙏'];
const COLORS = ['#c46a3c', '#2f6b52', '#5b7f8f', '#b8862b', '#7a5a7e', '#3d7a6a'];
const POST_FIELDS = 'id,group_id,category,sold,orig_price,market_cat,topic,title,content,price,neighborhood,image_urls,created_at,user_id,linli_profiles!linli_posts_user_id_fkey(nickname,avatar_url),linli_comments(count),linli_reactions(emoji,user_id)';

const state = { session: null, profile: null, onlyMine: localStorage.getItem('onlyMine') === '1', lang: localStorage.getItem('lang') || 'zh-CN' };

// ================= 简体 / 繁体 =================
let conv = null;
function loadScript(src) {
  return new Promise((ok, bad) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = bad; document.head.appendChild(s); });
}
async function setupLang() {
  document.documentElement.lang = state.lang;
  conv = null;
  try {
    if (state.lang === 'zh-TW') {
      if (!window.OpenCC || !window.OpenCC.__full) { await loadScript('https://cdn.jsdelivr.net/npm/opencc-js@1.4.2/dist/umd/full.js'); window.OpenCC.__full = true; }
      const base = window.OpenCC.Converter({ from: 'cn', to: 'tw' });
      const fixes = [['鄰裡', '鄰里'], ['👍 贊', '👍 讚']];
      conv = (s) => { let r = base(s); for (const [a, b] of fixes) r = r.split(a).join(b); return r; };
    } else {
      if (!window.OpenCC) await loadScript('https://cdn.jsdelivr.net/npm/opencc-js@1.4.2/dist/umd/t2cn.js');
      conv = window.OpenCC.Converter({ from: 'tw', to: 'cn' });
    }
  } catch (e) { console.warn('语言转换加载失败', e); }
}
const T = (s) => (conv && s ? conv(s) : s);
function convertTree(root) {
  if (!conv || !root) return;
  if (root.nodeType === 3) { if (root.parentElement?.closest('[data-noconv]')) return; const v = conv(root.nodeValue); if (v !== root.nodeValue) root.nodeValue = v; return; }
  if (root.nodeType !== 1 || root.tagName === 'SCRIPT' || root.tagName === 'STYLE' || root.tagName === 'TEXTAREA' || root.hasAttribute('data-noconv')) return;
  for (const a of ['placeholder', 'title', 'aria-label', 'alt']) {
    const v = root.getAttribute && root.getAttribute(a);
    if (v) { const n = conv(v); if (n !== v) root.setAttribute(a, n); }
  }
  for (const c of root.childNodes) convertTree(c);
}
new MutationObserver((muts) => {
  if (!conv) return;
  for (const m of muts) {
    if (m.type === 'characterData') convertTree(m.target);
    else m.addedNodes.forEach(convertTree);
  }
}).observe(document.body, { childList: true, subtree: true, characterData: true });
async function toggleLang() {
  state.lang = state.lang === 'zh-TW' ? 'zh-CN' : 'zh-TW';
  localStorage.setItem('lang', state.lang);
  toast('正在切换…');
  await setupLang();
  document.title = T('邻里圈 · 北美华人的本地生活与邻里互助平台');
  convertTree(document.body); route();
}

// ================= 小工具 =================
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// 帖子正文：转义后把 http(s) 网址变成可点的链接（新窗口打开）
const linkify = (s) => {
  // 帖子正文链接：[文字](网址) 显示成短文字链接；单独的网址只显示网站名，不再整串长网址换好几行
  const keep = [];
  const a = (u, label) => `<a href="${u}" target="_blank" rel="noopener nofollow ugc" class="plink">${label}</a>`;
  let t = esc(s).replace(/\[([^\]\n]{1,40})\]\((https?:\/\/(?:(?!&quot;|&#39;|&lt;|&gt;)[^\s<)])+)\)/g, (m, label, u) => { keep.push(a(u, label)); return `\u0000${keep.length - 1}\u0000`; });
  t = t.replace(/https?:\/\/(?:(?!&quot;|&#39;|&lt;|&gt;)[^\s<\u0000])+/g, (m) => {
    const u = m.replace(/[.,;:!?，。；：）)]+$/, '');
    let host = u; try { host = new URL(u.replace(/&amp;/g, '&')).hostname.replace(/^www\./, ''); } catch {}
    return a(u, `${host} ›`) + m.slice(u.length);
  });
  return t.replace(/\u0000(\d+)\u0000/g, (m, i) => keep[+i]);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function toast(msg) {
  const t = $('#toast'); t.textContent = T(msg); t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2600);
}
function avatar(p, id, size = '') {
  const name = (p && p.nickname) || '邻';
  if (p && p.avatar_url) return `<img class="avatar ${size}" src="${esc(p.avatar_url)}" alt="">`;
  let h = 0; for (const ch of String(id || name)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return `<span class="avatar ${size}" style="background:${COLORS[h % COLORS.length]}">${esc(name.slice(0, 1))}</span>`;
}
function timeAgo(iso) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return '刚刚';
  if (s < 3600) return Math.floor(s / 60) + ' 分钟前';
  if (s < 86400) return Math.floor(s / 3600) + ' 小时前';
  if (s < 86400 * 7) return Math.floor(s / 86400) + ' 天前';
  return new Date(iso).toLocaleDateString('zh-CN');
}
const meId = () => state.session?.user?.id;

// 图片压缩后上传，返回公开网址
async function shrink(file, max = 1600) {
  if (file.type === 'image/gif') return file;
  const img = await createImageBitmap(file).catch(() => null);
  if (!img) return file;
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return await new Promise((r) => c.toBlob((b) => r(b || file), 'image/jpeg', 0.85));
}
async function uploadImage(file, max) {
  const blob = await shrink(file, max);
  const ext = blob.type === 'image/gif' ? 'gif' : 'jpg';
  const path = `${meId()}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await sb.storage.from(BUCKET).upload(path, blob, { contentType: blob.type || 'image/jpeg', upsert: false });
  if (error) throw error;
  return sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

// ================= 账号 =================
async function loadProfile() {
  state.profile = null; state.blocked = new Set(); state.isAdmin = false;
  if (!state.session) return;

  const u = state.session.user;
  let { data } = await sb.from('linli_profiles').select('*').eq('id', u.id).maybeSingle();
  if (!data) {
    const meta = u.user_metadata || {};
    const res = await sb.from('linli_profiles').insert({
      id: u.id,
      nickname: (meta.nickname || meta.full_name || meta.name || '新邻居').slice(0, 20),
      neighborhood: (meta.neighborhood || '未填写').slice(0, 40),
    }).select('*').single();
    data = res.data;
  }
  state.profile = data;
  await loadSafety();
}

// ================= 图标（线条风格） =================
const ICONS = {
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  sale: '<path d="M20.5 12.5l-8 8a1.5 1.5 0 0 1-2 0l-7-7V3.5h10z"/><circle cx="8" cy="8" r="1.5"/>',
  store: '<path d="M4 9l1.2-5h13.6L20 9"/><path d="M4 9v11h16V9"/><path d="M4 9c0 1.7 1.3 3 3 3s2.7-1.3 2.7-3c0 1.7 1.3 3 2.8 3s2.8-1.3 2.8-3c0 1.7 1.2 3 2.7 3s3-1.3 3-3"/><path d="M10 20v-5h4v5"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.2a2.5 2.5 0 1 1 3.6 2.2c-.7.4-1.2.9-1.2 1.7v.4"/><path d="M12 17h.01"/>',
  news: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>',
  groups: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M21.5 20c0-3-1.8-5-4.5-5.7"/>',
  events: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  chat: '<path d="M21 11.5a8.5 8.5 0 0 1-12.6 7.4L3 20l1.3-4.6A8.5 8.5 0 1 1 21 11.5z"/>',
  bell: '<path d="M6 9.5a6 6 0 0 1 12 0c0 5.5 2 7.5 2 7.5H4s2-2 2-7.5"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.2 3.6-7 8-7s8 2.8 8 7"/>',
  like: '<path d="M7 10.5V20H4v-9.5z"/><path d="M7 10.5L11 3c1.6 0 2.6 1.2 2.3 2.8L12.6 9h6.2a2 2 0 0 1 2 2.3l-1.2 7A2 2 0 0 1 17.6 20H7"/>',
  comment: '<path d="M21 11.5a8.5 8.5 0 0 1-12.6 7.4L3 20l1.3-4.6A8.5 8.5 0 1 1 21 11.5z"/>',
  share: '<path d="M4 13v6a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-6"/><path d="M12 3v12M7.5 7.5L12 3l4.5 4.5"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  photo: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16.5l-5-5L6 20"/>',
  pin: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  heart: '<path d="M12 20s-7.5-4.6-9.2-9.3C1.6 7.4 3.8 4 7.2 4c2 0 3.6 1.1 4.8 2.8C13.2 5.1 14.8 4 16.8 4c3.4 0 5.6 3.4 4.4 6.7C19.5 15.4 12 20 12 20z"/>',
  dots: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  right: '<path d="M9 5l7 7-7 7"/>',
  left: '<path d="M15 5l-7 7 7 7"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  bank: '<path d="M3 10l9-6 9 6"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 10"/>',
  warn: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>',
  back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  locate: '<path d="M21 3L3 10.5l8 2.5 2.5 8z"/>',
  shield: '<path d="M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  phone: '<path d="M5 4h3.5l1.5 4.5-2.2 1.4a11 11 0 0 0 5.3 5.3l1.4-2.2L19 14.5V18a2 2 0 0 1-2 2A15 15 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  chart: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 16l3-4 3 2 4-6"/>',
  mega: '<path d="M3 10v4h3l6 4V6L6 10z"/><path d="M16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/>',
  car: '<path d="M5 16V11l2-5h10l2 5v5"/><path d="M3 16h18v3h-3v-1H6v1H3z"/><circle cx="7.5" cy="13" r="1"/><circle cx="16.5" cy="13" r="1"/>',
  logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 16l-4-4 4-4M6 12h10"/>',
};
const icon = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`;

// key 是稳定标识：手机底栏等按 key 取，不再依赖数组下标（新增入口不会挤掉原按钮）
const NAV = [
  { key: 'home', label: '首页', icon: 'home', path: '/' },
  { key: 'watch', label: '邻里守望', icon: 'shield', path: '/watch', cls: 'nav-watch' },
  { key: 'market', label: '二手与免费', icon: 'sale', path: '/c/二手' },
  { key: 'faves', label: '本地好店', icon: 'store', path: '/c/商家推荐' },
  { key: 'news', label: '本地新闻', icon: 'news', path: '/t/本地新闻' },
  { key: 'public', label: '公共服务', icon: 'bank', path: '/t/公共服务' },
  { key: 'safety', label: '安全提醒', icon: 'warn', path: '/t/安全提醒' },
  { key: 'groups', label: '小组', icon: 'groups', path: '/groups' },
  { key: 'events', label: '活动', icon: 'events', path: '/events' },
];
const navBy = (k) => NAV.find((n) => n.key === k);

// ================= 页面框架 =================
function currentPath() { return decodeURIComponent(location.hash.replace(/^#/, '') || '/'); }
function renderChrome() {
  const path = currentPath();
  if (state.session) {
    $('#usernav').innerHTML = `
      <a class="iconbtn round badged" href="#/notifications" title="通知">${icon('bell')}<b class="badge" id="nBadge" hidden></b></a>
      <a class="iconbtn round badged" href="#/messages" title="私信">${icon('chat')}<b class="badge" id="mBadge" hidden></b></a>
      <div class="me-wrap"><button class="me-btn" id="meBtn" aria-label="我的账号">${avatar(state.profile, meId(), 'sm')}<span class="caret">${icon('down', 's')}</span></button>
        <div class="menu" id="meMenu" hidden>
          <a href="#/u/${meId()}">${icon('user', 's')}我的主页</a>
          ${state.watchOn ? `<a href="#/watch">${icon('shield', 's')}邻里守望 · 紧急帮助</a>` : ''}
          <a href="#/me">${icon('gear', 's')}设置</a><a href="#/blocked">${icon('x', 's')}屏蔽名单</a>
          ${state.isAdmin ? `<a href="#/admin" id="admLink">${icon('shield', 's')}管理后台</a>` : ''}<div id="bizAccts"></div>
          <button id="langBtn" data-noconv>${icon('globe', 's')}${state.lang === 'zh-TW' ? '切换到简体' : '切換到繁體'}</button>
          <button id="logout">${icon('logout', 's')}退出登录</button></div></div>`;
    $('#logout').onclick = async () => { await forgetPush(sb); await sb.auth.signOut(); toast('已退出'); location.hash = '#/'; };
    myBusinesses().then((l) => { const el = $('#bizAccts'); if (el) el.innerHTML = (l.length ? '<div class="menu-sep">切换到商家账号</div>' + l.map((x) => `<a href="#/ba/${x.id}">${icon('store', 's')}${esc(x.name)}</a>`).join('') : '') + `<a href="#/biz/claim">${icon('plus', 's')}创建商家页面</a>`; });
    refreshBadges();
    $('#meBtn').onclick = (e) => { e.stopPropagation(); $('#meMenu').hidden = !$('#meMenu').hidden; };
    document.addEventListener('click', () => { const m = $('#meMenu'); if (m) m.hidden = true; }, { once: true });
  } else {
    $('#usernav').innerHTML = `<button class="btn small gray" id="langBtn" data-noconv>${state.lang === 'zh-TW' ? '简体' : '繁體'}</button><a class="btn small ghost" href="#/login">登录</a><a class="btn small" href="#/">注册</a>`;
  }
  $('#langBtn').onclick = toggleLang;
  { const sl = $('#sosLink'); if (sl) { sl.href = '#/watch'; sl.hidden = !state.watchOn; } }

  $('#leftnav').innerHTML = `<div class="nav-main">${NAV.filter((c) => c.key !== 'watch' || state.watchOn).map((c) =>
    `<a class="nav-item ${c.cls || ''} ${path === c.path || (c.key === 'watch' && path.startsWith('/watch')) ? 'on' : ''}" href="#${c.path}">${icon(c.icon)}<span>${c.label}</span>${c.soon ? '<em class="soon">即将推出</em>' : ''}</a>`).join('')}
    <a class="btn nav-post" href="#/new">发布</a></div>
    <div class="nav-foot"><a href="#/me">设置</a><a href="#/rules">帮助中心</a><a href="#" id="inviteLink">邀请邻居</a></div>`;
  $('#inviteLink').onclick = async (e) => {
    e.preventDefault();
    const url = location.origin + location.pathname;
    try { await navigator.clipboard.writeText(url); toast('邀请链接已复制，发给邻居吧！'); } catch { prompt(T('复制这个链接发给邻居：'), url); }
  };

  const tabs = [navBy('home'), navBy('market'), { label: '发布', icon: 'plus', path: '/new' }, navBy('groups'),
    state.session ? { label: '我的', icon: 'user', path: '/u/' + meId() } : { label: '登录', icon: 'user', path: '/login' }];
  $('#tabbar').innerHTML = tabs.map((c) => `<a class="${path === c.path ? 'on' : ''}" href="#${c.path}">${icon(c.icon)}${c.label}</a>`).join('');
  renderRightbar();
}
const money = (p) => Number(p) === 0 ? '免费' : '$' + Number(p).toLocaleString();
const BIZ_PHOTO = 'https://images.unsplash.com/photo-1753161029695-f1d1e6881257?auto=format&fit=crop&w=640&q=70';
async function renderRightbar() {
  const rb = $('#rightbar');
  const hood = state.profile?.neighborhood;
  rb.innerHTML = (hood ? `<div class="card side-card"><div class="hood-row"><span class="dot"></span><div><b>${esc(areaName(hood))}</b><div class="small muted" id="hoodSub">我的地区</div></div></div>
      <a class="side-link" href="#/t/安全提醒">查看所有提醒${icon('right', 's')}</a></div>` : '') +
    `<div class="card side-card promo"><img src="${BIZ_PHOTO}" alt="一位店主在店里用平板电脑" loading="lazy">
      <div class="promo-in"><b>你有本地生意吗？</b><p>创建商家页面，让附近的邻居认识你、推荐你，带来新顾客。</p></div>
      <a class="side-link" href="#/biz/claim">创建商家页面${icon('right', 's')}</a></div>
    <div class="footlinks">邻里圈 · <a href="#/rules">社区守则</a> · <a href="#/rules">隐私</a></div>`;
  if (hood) {
    const { count } = await sb.from('linli_profiles').select('id', { count: 'exact', head: true }).eq('neighborhood', hood);
    const s = $('#hoodSub'); if (s) s.textContent = T(`${count || 1} 位邻居`);
  }
}

// ================= 未登录首页 =================
async function renderLanding() {
  const v = $('#view');
  v.innerHTML = `<div class="hood">
<header><div class="frame">
<a class="word" href="#/" aria-label="邻里圈首页"><svg width="41" height="41" viewBox="0 0 48 48" fill="none" aria-hidden="true"><rect width="48" height="48" rx="13" fill="#106348"/><g fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 21.5L24 9.5L38.5 21.5"/><circle cx="24" cy="29" r="9.5"/></g><circle cx="24" cy="29" r="3.8" fill="#fa914f"/></svg>邻里圈</a>
<nav><button data-all>社区动态</button><a href="#/events">附近活动</a><a href="#/business">商家中心</a></nav>
${state.watchOn ? '<a class="hood-sos" href="#/watch"><span class="hs-long">邻里守望 · </span>紧急帮助</a>' : ''}<button id="langBtn2" data-noconv>${state.lang === 'zh-TW' ? '简体' : '繁體'}</button><a class="login" href="#/login">登录</a>
</div></header>
<section class="frame mast">
<div class="intro">
<div class="tag"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 10Q20 15 12 22Q4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>北美华人的本地生活社区</div>
<h1><span class="h1a">住得近，</span><br><span class="h1b">也能<span class="ul">走得近<svg viewBox="0 0 200 14" preserveAspectRatio="none"><path d="M1 12Q76 -6 196 6Q203 9 194 10Q100 5 1 14" fill="#f59b54"/></svg></span><em>。</em></span></h1>
<p>问问邻居哪家店好吃，给闲置找个新家，<br>或是约上附近的朋友，周末一起走走。</p>
<div class="actions"><button class="join">加入邻里圈 <b>→</b></button><button data-all>先逛逛 <b>↓</b></button></div>
</div>
<img src="street.webp" width="1536" height="1024" alt="街角，两位邻居牵着狗、推着自行车打招呼">
</section>
<section class="frame" id="topics" aria-label="社区分类">
<button data-kind="0"><i><svg viewBox="0 0 24 24"><path d="M14 16H8l-5 4 1-6a8 8 0 1 1 14-6M14 10h4a5 5 0 0 1 3 9l1 3-5-2h-3a5 5 0 1 1 0-10Z"/></svg></i><span>邻里互助<small>有事问问邻居</small></span></button>
<button data-kind="1"><i><svg viewBox="0 0 24 24"><path d="M4 8h16l1 13H3L4 8ZM8 10V6a4 4 0 0 1 8 0v4"/></svg></i><span>二手与免费<small>闲置物品再流转</small></span></button>
<button data-kind="2"><i><svg viewBox="0 0 24 24"><path d="M4 13v8h16v-8M2 9l3-6h14l3 6a3.33 3.33 0 0 1-6.67 0 3.33 3.33 0 0 1-6.66 0A3.33 3.33 0 0 1 2 9ZM10 21v-6h4v6"/></svg></i><span>本地好店<small>看看街坊推荐</small></span></button>
<button data-kind="3"><i><svg viewBox="0 0 24 24"><path d="M12 2v2M5 11a7 7 0 0 1 14 0v3l2 4H3l2-4ZM10 21q2 2 4 0"/></svg></i><span>公共服务<small>留意社区通知</small></span></button>
</section>
${state.watchOn ? `<section class="frame hood-watch" aria-labelledby="hwT"><div><h2 id="hwT">邻里守望</h2><p>遇到暴力、歧视、欺凌或诈骗？不用注册，马上找到美国和加拿大的官方求助渠道。紧急危险请直接拨打 <a href="tel:911">911</a>。</p></div><a class="hw-go" href="#/watch">进入邻里守望 →</a></section>` : ''}
<section class="frame stream" tabindex="-1"><div><h2>邻居们在聊什么</h2><small>示例动态</small><button data-all>查看全部</button></div>
<details><summary>邻里互助 · 周末有人一起去河边骑车吗？</summary>打算从社区图书馆出发，沿着河边慢慢骑一小时。带孩子也欢迎，大家一起商量时间。</details>
<details><summary>二手与免费 · 送一盏可调光的书桌灯</summary>搬家整理出来的白色台灯，用了一年，亮度可以调节。附近的邻居可以约个时间来取。</details>
<details><summary>本地好店 · 街角面包店的红豆包值得一试</summary>今天早上赶上刚出炉的一批，外皮软，豆馅也不太甜。大家还喜欢他家的哪一款？</details>
<details><summary>公共服务 · 社区中心的开放时间去哪儿查？</summary>节假日的安排可能有变化，出门前记得在市政府网站查看场馆的最新公告。</details>
</section>
<footer class="frame">${state.watchOn ? '<a href="#/watch">邻里守望</a>' : ''}<a href="#/events">附近活动</a><a href="#/business">商家中心</a><a href="#/rules">社区守则与隐私</a></footer>
</div>
<dialog id="joinModal" aria-label="加入邻里圈"><button class="closeJoin" aria-label="关闭">×</button><div class="lcard">
        <h1>加入邻里圈</h1>
        ${socialBlock()}
        <form id="joinForm">
          <p class="jm-sub">用邮箱注册或登录。已经有账号的邻居，输入原来的邮箱和密码就能直接登录。</p>
          <label class="jm-l" for="jemail">邮箱</label>
          <input type="email" id="jemail" placeholder="name@example.com" autocomplete="email" inputmode="email" required>
          <label class="jm-l" for="jpass">密码</label>
          <div class="pw"><input type="password" id="jpass" placeholder="至少 6 位" autocomplete="new-password" minlength="6" required><button type="button" id="pwEye" aria-label="显示密码">${icon('eye')}</button></div>
          <p class="jm-err" role="alert" id="jerr" hidden></p>
          <p class="terms">继续注册即表示你同意邻里圈的<a href="terms.html">使用条款</a>、<a href="#/rules">社区守则</a>和<a href="privacy.html">隐私政策</a>。我们不会公开你的邮箱。</p>
          <button class="btn big" id="jgo">继续</button>
        </form>
        <p class="forgot-line"><a href="#/forgot">忘记密码？</a></p>
        <p class="biz-line">有商家？<a href="#/business">立即开始</a></p>
      </div>
      </dialog>`;
  $('#langBtn2').onclick = toggleLang;
  const dlg = $('#joinModal'); let opener = null; fillSocial(dlg);
  const showErr = (m) => { const e = $('#jerr'); if (!e) return; e.textContent = T(m); e.hidden = !m; };
  v.querySelector('.join').onclick = (e) => { opener = e.currentTarget; showErr(''); dlg.showModal(); setTimeout(() => $('#jemail')?.focus(), 30); };
  v.querySelector('.closeJoin').onclick = () => dlg.close();
  dlg.addEventListener('close', () => setTimeout(() => { if (opener && document.contains(opener)) opener.focus(); }, 0));
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  $('#jpass').addEventListener('focus', () => setTimeout(() => $('#jgo')?.scrollIntoView({ block: 'nearest' }), 300));
  $('#pwEye').onclick=()=>{const p=$('#jpass');p.type=p.type==='password'?'text':'password';$('#pwEye').setAttribute('aria-label',p.type==='password'?'显示密码':'隐藏密码')};
const feed=v.querySelector('.stream'), topics=[...v.querySelectorAll('[data-kind]')];
function showPosts(n){
 topics.forEach((el,i)=>el.setAttribute('aria-pressed',String(i===n)));
 feed.querySelectorAll('details').forEach((el,i)=>{el.hidden=n>=0&&i!==n;el.open=i===n});
 feed.focus({preventScroll:true});
 v.querySelector('#topics').scrollIntoView({block:'start'});
}
topics.forEach((el,i)=>el.onclick=()=>showPosts(el.getAttribute('aria-pressed')==='true'?-1:i));
v.querySelectorAll('[data-all]').forEach(el=>el.onclick=()=>showPosts(-1));
  $('#joinForm').onsubmit = async (e) => {
    e.preventDefault();
    const email = $('#jemail').value.trim(), password = $('#jpass').value;
    if (!/^\S+@\S+\.\S+$/.test(email)) return showErr('请填写正确的邮箱地址');
    if (password.length < 6) return showErr('密码至少需要 6 位');
    const btn = $('#jgo'); if (btn.disabled) return; btn.disabled = true; showErr(''); const card = btn.closest('.lcard');
    const oldText = btn.textContent; btn.textContent = T('请稍候…');
    let { error } = await sb.auth.signInWithPassword({ email, password });
    if (error && /Invalid login credentials/i.test(error.message)) {
      sessionStorage.setItem('newUser', '1');
      const r = await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname } });
      if (r.error || !r.data.session) sessionStorage.removeItem('newUser');
      if (r.error && /already registered/i.test(r.error.message)) error = { message: '这个邮箱已注册，但密码不对。可以点下面的"忘记密码"重新设置' };
      else if (r.error) error = r.error;
      else if (!r.data.session) { btn.disabled = false; btn.textContent = oldText; card.innerHTML = `<h1>📧 请查收邮件</h1><p>点击邮件里的确认链接就能完成注册。</p>`; return; }
      else { error = null; if (currentPath() === '/' && sessionStorage.getItem('newUser')) route(); }
    }
    btn.disabled = false; btn.textContent = oldText;
    if (error) showErr(error.message.startsWith('这个') ? error.message : zhError(error));
    else if (dlg.open) dlg.close();
  };
}

// ================= 新用户引导：找社区 → 填昵称 =================
async function renderOnboard(step = 1, found = null) {
  sessionStorage.removeItem('newUser');
  if (!state.session) { location.hash = '#/'; return; }
  // 记住走到第几步：中途刷新或页面跳转时接着走，不会又从“选地址”重新开始
  if (step === 1 && !found) {
    try { const o = JSON.parse(sessionStorage.getItem('obState') || 'null'); if (o && o.uid === meId() && o.step > 1 && o.found) { step = o.step; found = o.found; } } catch {}
  }
  if (step > 1 && step < 8 && found) sessionStorage.setItem('obState', JSON.stringify({ uid: meId(), step, found }));
  else if (step >= 8) sessionStorage.removeItem('obState');
  const v = $('#view');
  const head = `<div class="ob-head"><button class="iconbtn" id="obBack" aria-label="返回">${icon('back')}</button>
    <a class="brand" href="#/"><svg class="logo-svg" width="32" height="32" viewBox="0 0 48 48" fill="none" aria-hidden="true"><rect width="48" height="48" rx="13" fill="#106348"/><g fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 21.5L24 9.5L38.5 21.5"/><circle cx="24" cy="29" r="9.5"/></g><circle cx="24" cy="29" r="3.8" fill="#fa914f"/></svg><span class="brand-name">邻里圈</span></a><span style="width:38px"></span></div>
    <div class="ob-bar"><span style="width:${[0, 14, 28, 42, 56, 70, 84, 100, 100][step]}%"></span></div>`;
  if (step === 1) {
    v.innerHTML = `<div class="ob">${head}
      <h1>太好了！现在来找你所在的城市</h1>
      <div class="ob-field" id="obWrap"><input type="text" id="obAddr" placeholder=" " autocomplete="street-address"><label for="obAddr">门牌号和街道名</label>
        <button class="ob-loc" id="obLoc" title="使用当前位置" aria-label="使用当前位置">${icon('locate')}</button>
        <div class="ob-sug" id="obSug" hidden></div></div>
      <p class="ob-err" id="obErr" hidden>${icon('warn', 's')}请从下拉列表中选择有效地址</p>
      <p class="ob-note">${icon('shield', 's')}<span>你的地址只用来找到你所在的城市 / 地区，不会显示给其他邻居。我们只保存地区名称。</span></p>
      <div id="obFound"></div>
      <button type="button" class="plain" id="obManual">不想填地址？直接选择你的城市 / 地区</button>
      <div class="field" id="obManualBox" hidden>${areaPicker('obHoodIn')}</div>
      <div class="ob-actions"><button class="btn big-r" id="obNext">继续</button></div>
      <div class="modal" id="locModal"><div class="modal-box">
        <h2>使用当前位置作为你的地址？</h2>
        <p>邻里圈会用你的位置帮你找到所在的城市 / 地区。浏览器会询问你是否允许使用位置。</p>
        <button class="btn dark wide" id="useLoc">使用当前位置 ${icon('locate', 's')}</button>
        <button class="plain wide" id="typeAddr">手动输入地址</button></div></div></div>`;
    let chosen = found;
    const setErr = (on) => { $('#obErr').hidden = !on; $('#obWrap').classList.toggle('err', on); };
    const showFound = () => {
      $('#obFound').innerHTML = chosen ? `<div class="ob-found">${icon('pin', 's')}<div>你所在的地区：<b>${esc(areaName(chosen.hood))}</b><div class="small muted">${esc(chosen.label)}</div></div></div>` : '';
    };
    showFound();
    $('#obBack').onclick = () => { location.hash = '#/'; };
    const modal = $('#locModal');
    if (!found) modal.classList.add('show');
    $('#typeAddr').onclick = () => { modal.classList.remove('show'); $('#obAddr').focus(); };
    $('#obLoc').onclick = () => modal.classList.add('show');
    $('#useLoc').onclick = () => {
      if (!navigator.geolocation) { modal.classList.remove('show'); return toast('你的浏览器不支持定位，请手动输入地址'); }
      $('#useLoc').disabled = true;
      navigator.geolocation.getCurrentPosition(async (pos) => {
        try {
          const r = await reverseGeo(pos.coords.latitude, pos.coords.longitude);
          chosen = { hood: areaFrom(r.address), label: shortAddr(r), lat: pos.coords.latitude, lon: pos.coords.longitude, street: streetOf(r) };
          $('#obAddr').value = shortAddr(r); setErr(false);
          showFound();
        } catch { toast('定位查询失败，请手动输入地址'); }
        modal.classList.remove('show'); $('#useLoc').disabled = false;
      }, () => { modal.classList.remove('show'); $('#useLoc').disabled = false; toast('没有拿到位置，请手动输入地址'); }, { timeout: 12000 });
    };
    let t, results = [], seq = 0;
    const showSug = () => {
      const box = $('#obSug'); if (!box) return;
      box.innerHTML = results.map((r, i) => `<button data-i="${i}">${icon('pin', 's')}<span>${esc(shortAddr(r))}</span></button>`).join('');
      box.hidden = !results.length;
      box.querySelectorAll('button').forEach((b) => b.onclick = () => {
        const r = results[+b.dataset.i];
        chosen = { hood: areaFrom(r.address), label: shortAddr(r), lat: +r.lat, lon: +r.lon, street: streetOf(r) };
        $('#obAddr').value = shortAddr(r); box.hidden = true; setErr(false); showFound();
      });
    };
    $('#obAddr').oninput = (e) => {
      chosen = null; showFound(); setErr(false);
      clearTimeout(t);
      const q = e.target.value.trim();
      if (q.length < 3) { $('#obSug').hidden = true; return; }
      t = setTimeout(async () => {
        const my = ++seq;
        const r = await suggest(q).catch(() => []);
        if (my !== seq) return;
        results = r; showSug();
      }, 500);
    };
    bindAreaPicker($('#obManualBox'));
    $('#obManual').onclick = () => { $('#obManualBox').hidden = false; $('#obManual').hidden = true; $('#obHoodIn').focus(); };
    $('#obNext').onclick = async () => {
      const manual = !$('#obManualBox').hidden && areaValue('obHoodIn');
      if (manual) chosen = { hood: manual, label: '自己选择', lat: null, lon: null, street: '' };
      if (!chosen || !chosen.hood) {
        const q = $('#obAddr').value.trim();
        if (q.length >= 4) { results = await lookupOnce(q); showSug(); }
        setErr(true);
        if (!results.length) { $('#obManualBox').hidden = false; $('#obManual').hidden = true; }
        return;
      }
      renderOnboard(2, chosen);
    };
  } else if (step === 2) {
    v.innerHTML = `<div class="ob">${head}
      <h1>你的社区找到了！来看看 ${esc(areaName(found.hood))}</h1>
      <div class="pk-grid">
        <div class="pk map" id="pkMap"><div class="pin">${icon('check', 's')}${esc(found.street || found.hood)}</div><span class="osm">© OpenStreetMap</span></div>
        <div class="pk"><div class="num" id="pkTemp">…</div><div class="muted" id="pkWx">天气</div></div>
        <div class="pk"><div class="num" id="pkN">…</div><div class="muted">位邻居</div></div>
        <div class="pk wide">${icon('chat')}<b id="pkP">…</b><div class="muted">来自邻居的动态和讨论</div></div>
      </div>
      <div class="ob-actions"><button class="btn big-r" id="obNext2">继续</button></div></div>`;
    $('#obBack').onclick = () => renderOnboard(1, found);
    $('#obNext2').onclick = () => renderOnboard(3, found);
    if (found.lat != null) {
      const z = 16, n = 2 ** z, lat = found.lat * Math.PI / 180;
      const fx = (found.lon + 180) / 360 * n, fy = (1 - Math.log(Math.tan(lat) + 1 / Math.cos(lat)) / Math.PI) / 2 * n;
      const tx = Math.floor(fx), ty = Math.floor(fy), ox = (fx - tx) * 256, oy = (fy - ty) * 256;
      const m = $('#pkMap'); const W = m.clientWidth, H = m.clientHeight;
      let tiles = '';
      for (let dx = -2; dx <= 2; dx++) for (let dy = -1; dy <= 1; dy++)
        tiles += `<img src="https://tile.openstreetmap.org/${z}/${tx + dx}/${ty + dy}.png" alt="" style="left:${W / 2 - ox + dx * 256}px;top:${H / 2 - oy + dy * 256}px">`;
      m.insertAdjacentHTML('afterbegin', `<div class="tiles">${tiles}</div>`);
      fetch(`https://api.open-meteo.com/v1/forecast?latitude=${found.lat}&longitude=${found.lon}&current=temperature_2m,weather_code`).then((x) => x.json()).then((w) => {
        const c = w.current || {};
        $('#pkTemp').textContent = Math.round(c.temperature_2m) + '°C ' + wxIcon(c.weather_code);
        $('#pkWx').textContent = T(wxText(c.weather_code));
      }).catch(() => { $('#pkTemp').textContent = '—'; });
    } else { $('#pkTemp').textContent = '—'; }
    sb.from('linli_profiles').select('id', { count: 'exact', head: true }).eq('neighborhood', found.hood).then(({ count }) => { $('#pkN').textContent = (count || 0) + 1; });
    sb.from('linli_posts').select('id', { count: 'exact', head: true }).eq('neighborhood', found.hood).then(({ count }) => {
      $('#pkP').textContent = T(count ? `${count >= 9 ? '9+' : count} 条最新帖子` : '成为第一个发帖的邻居');
    });
  } else if (step === 3) {
    const url = location.origin + location.pathname;
    v.innerHTML = `<div class="ob">${head}
      <h1>在手机上使用邻里圈，随时收到本地消息和提醒</h1>
      <div class="qr-card"><i class="c tl"></i><i class="c tr"></i><i class="c bl"></i><i class="c br"></i><div id="qrBox"></div><span class="qr-logo">邻</span></div>
      <p class="qr-cap">用手机相机扫这个二维码，就能在手机上打开邻里圈</p>
      <div class="qr-tip">${icon('plus', 's')}<div><b>小提示：</b>在手机浏览器里打开后，点"分享"按钮选"添加到主屏幕"（iPhone），或点右上角菜单选"添加到主屏幕"（安卓），以后就能像 App 一样一点就开。</div></div>
      <div class="ob-actions"><button class="btn big-r" id="obNext3">继续</button></div></div>`;
    $('#obBack').onclick = () => renderOnboard(2, found);
    $('#obNext3').onclick = () => renderOnboard(4, found);
    const draw = () => { const q = window.qrcode(0, 'H'); q.addData(url); q.make(); $('#qrBox').innerHTML = q.createSvgTag({ cellSize: 6, margin: 0, scalable: true }); };
    if (window.qrcode) draw(); else loadScript('https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js').then(draw).catch(() => { $('#qrBox').textContent = url; });
  } else if (step === 4) {
    const sel = new Set(found.topics || state.profile?.topics || []);
    v.innerHTML = `<div class="ob">${head}
      <h1>你想在邻里圈看到哪些话题？</h1>
      <p class="muted" style="margin-top:-10px">可以多选，我们会优先给你看这些内容。</p>
      <div class="topic-chips">${TOPICS.map((t) => `<button type="button" class="tchip ${sel.has(t) ? 'on' : ''}" data-t="${t}">${t}</button>`).join('')}</div>
      <div class="ob-actions"><button class="btn big-r" id="obNext4">继续</button></div></div>`;
    $('#obBack').onclick = () => renderOnboard(3, found);
    v.querySelectorAll('.tchip').forEach((b) => b.onclick = () => { const t = b.dataset.t; sel.has(t) ? sel.delete(t) : sel.add(t); b.classList.toggle('on', sel.has(t)); });
    $('#obNext4').onclick = () => { found.topics = [...sel]; renderOnboard(5, found); };
  } else if (step === 5) {
    v.innerHTML = `<div class="ob">${head}<h1>为你推荐，开始吧</h1><h3 style="margin:-6px 0 16px">加入小组，认识邻居</h3><div class="ggrid" id="obG"><p class="muted">加载中…</p></div>
      <div class="ob-actions"><button class="btn big-r" id="obNext5">继续</button></div></div>`;
    $('#obBack').onclick = () => renderOnboard(4, found);
    $('#obNext5').onclick = () => renderOnboard(6, found);
    const [{ data }, joined] = await Promise.all([sb.from('linli_groups').select(GROUP_FIELDS).order('id'), myGroupIds()]);
    const t = found.topics || [];
    const pick = (data || []).sort((x, y) => (t.includes(y.topic) - t.includes(x.topic)) || ((y.linli_group_members?.[0]?.count || 0) - (x.linli_group_members?.[0]?.count || 0))).slice(0, 9);
    const box = $('#obG'); if (!box) return;
    box.innerHTML = pick.map((g) => groupCard(g, joined)).join('');
    box.querySelectorAll('a[href^="#/g/"]').forEach((a) => { a.removeAttribute('href'); a.style.cursor = 'default'; });
    bindJoin(box, joined, pick);
  } else if (step === 6) {
    const p = state.profile || {};
    let newAvatar = null;
    v.innerHTML = `<div class="ob">${head}
      <h1>欢迎来到 ${esc(areaName(found.hood))}！</h1>
      <p class="muted" style="margin-top:-8px">最后一步：告诉邻居们怎么称呼你。</p>
      <div class="row" style="margin:18px 0"><span id="avPrev">${avatar(p, meId(), 'lg')}</span><label class="upload-btn">${icon('photo', 's')}上传头像（可选）<input type="file" id="obAv" accept="image/*"></label></div>
      <div class="field"><label>昵称</label><input type="text" id="obNick" maxlength="20" placeholder="例如：王阿姨、Kevin、小李" value="${esc(p.nickname && p.nickname !== '新邻居' && !/^linli-test|@/.test(p.nickname) ? p.nickname : '')}"></div>
      <div class="field"><label>你的城市 / 地区</label>
        <div class="row" id="obHoodShow" style="align-items:center;gap:10px">${icon('pin', 's')}<b>${esc(areaName(found.hood))}</b><button type="button" class="plain small" id="obHoodEdit">修改</button></div>
        <div id="obHoodBox" hidden>${areaPicker('obHood', found.hood)}</div></div>
      <div class="ob-actions"><button class="btn big-r" id="obDone">继续</button></div></div>`;
    $('#obBack').onclick = () => renderOnboard(5, found);
    bindAreaPicker($('#view'));
    $('#obHoodEdit').onclick = () => { $('#obHoodShow').style.display = 'none'; $('#obHoodBox').hidden = false; };
    $('#obAv').onchange = (e) => { const f = e.target.files[0]; if (!f) return; newAvatar = f; $('#avPrev').innerHTML = `<img class="avatar lg" src="${URL.createObjectURL(f)}" alt="">`; };
    $('#obDone').onclick = async () => {
      const nickname = $('#obNick').value.trim(), neighborhood = $('#obHoodBox').hidden ? found.hood : areaValue('obHood');
      if (!nickname) return toast('请填写昵称');
      if (!neighborhood) return toast('请选择你的城市 / 地区');
      const btn = $('#obDone'); btn.disabled = true;
      try {
        const upd = { nickname, neighborhood, topics: found.topics || [] };
        if (newAvatar) upd.avatar_url = await uploadImage(newAvatar, 400);
        const { error } = await sb.from('linli_profiles').update(upd).eq('id', meId());
        if (error) throw error;
        await loadProfile(); renderOnboard(7, found);
      } catch (e) { toast(zhError(e)); btn.disabled = false; }
    };
  } else if (step === 7) {
    const rules = [['help', '乐于助人', '邻居之间互相帮一把，分享有用的信息和经验，让大家的生活更方便。'],
      ['chat', '互相尊重', '可以有不同意见，但请好好说话。不骂人、不嘲讽、不人身攻击。'],
      ['shield', '不伤害他人', '不发虚假信息、骚扰和诈骗内容，不公开别人的住址电话等隐私。'],
      ['groups', '欢迎所有人', '不管来自哪里、说什么话、有什么背景，每位邻居都值得被友善对待。']];
    v.innerHTML = `<div class="ob">${head}<h1>最后一件事！让我们一起维护邻里圈的安全和友善</h1>
      <div class="rules-list">${rules.map(([i, t, d]) => `<div class="rule">${icon(i)}<div><b>${t}</b><p>${d}</p></div></div>`).join('')}</div>
      <p class="small muted">完整内容见 <a href="#/rules" target="_blank" style="text-decoration:underline">社区守则</a>。违反守则的内容可能会被删除。</p>
      <div class="ob-actions"><button class="btn big-r" id="obOk">我明白了</button></div></div>`;
    $('#obBack').onclick = () => renderOnboard(6, found);
    $('#obOk').onclick = async () => {
      $('#obOk').disabled = true;
      await sb.from('linli_profiles').update({ guidelines_accepted_at: new Date().toISOString() }).eq('id', meId());
      renderOnboard(8, found);
    };
  } else {
    document.body.classList.add('is-intro');
    const ideas = [['求推荐', '💡', '大家好！我刚搬到这里，想请大家推荐一下附近好吃的餐馆、好用的超市和靠谱的家庭医生。'],
      ['我的爱好', '🏸', '大家好！平时喜欢打羽毛球和爬山，有同好的邻居欢迎约起来！'],
      ['我最爱的地方', '💖', '大家好！我最喜欢附近的这个地方：'],
      ['我家宠物照', '🐶', '大家好！给大家介绍一下我家的毛孩子：']];
    let img = null;
    v.innerHTML = `<div class="intro-card">
      <div class="intro-top"><button class="plain" id="ipSkip">跳过</button><button class="btn" id="ipPost">发布</button></div>
      <h1>跟邻居打个招呼</h1>
      <textarea id="ipText" maxlength="2000" placeholder="介绍一下自己吧！不知道写什么？试试下面的提示。"></textarea>
      <div class="thumbs" id="ipThumb"></div>
      <div class="ideas"><b>灵感 ✨</b><div class="row" style="margin-top:8px">${ideas.map(([t, e], i) => `<button class="idea" data-i="${i}">${t} ${e}</button>`).join('')}</div></div>
      <label class="imgbtn" title="添加图片">${icon('photo')}<input type="file" id="ipImg" accept="image/*" hidden></label></div>`;
    const done = () => { document.body.classList.remove('is-intro'); location.hash = '#/'; route(); };
    v.querySelectorAll('.idea').forEach((b) => b.onclick = () => { const t = $('#ipText'); t.value = T(ideas[+b.dataset.i][2]); t.focus(); });
    $('#ipImg').onchange = (e) => { img = e.target.files[0] || null; $('#ipThumb').innerHTML = img ? `<div><img src="${URL.createObjectURL(img)}" alt=""></div>` : ''; };
    $('#ipSkip').onclick = done;
    $('#ipPost').onclick = async () => {
      const content = $('#ipText').value.trim();
      if (!content) return toast('写一句话打个招呼吧，或者点"跳过"');
      const btn = $('#ipPost'); btn.disabled = true;
      try {
        const image_urls = img ? [await uploadImage(img)] : [];
        const { error } = await sb.from('linli_posts').insert({ category: '动态', topic: '新邻居', title: `大家好，我是${state.profile?.nickname || '新邻居'} 👋`, content, image_urls, neighborhood: state.profile?.neighborhood || found.hood });
        if (error) throw error;
        toast('发布成功，欢迎你！'); done();
      } catch (e) { toast(zhError(e)); btn.disabled = false; }
    };
  }
}

// ================= 小组 =================
// 组长 = 创建者（created_by）；网站预设的小组（created_by 为空）由网站管理员管。
// 管理操作全部走 rpc linli_group_manage，数据库会自动记录。
const GROUP_FIELDS = 'id,name,topic,description,icon,color,join_mode,rules,created_by,linli_group_members(count)';
const GROUP_ICONS = ['👋', '🏡', '🛍️', '🍜', '🍳', '⚽', '🏸', '🎣', '🥾', '🐶', '🐱', '👶', '📚', '🎓', '💼', '🏠', '🔧', '🌱', '🎨', '🎵', '🎮', '🚗', '✈️', '💰', '🙏', '🤝', '🎉', '❤️'];
const GROUP_COLORS = ['#106348', '#2e8b57', '#c98a12', '#d9534f', '#7d4fb3', '#2f6fde', '#2e9690', '#a0522d', '#5f6b7a', '#e07a5f'];
const GROUP_RULES_DEFAULT = '1. 友善交流，互相尊重。\n2. 不发广告和刷屏，二手买卖请发到「二手与免费」。\n3. 不泄露别人的电话、地址等个人信息。\n4. 和小组主题无关的内容，组长或管理员可以删除。';
const GROUP_LEADER_CODE = `<div class="gcode">
  <h4>组长和管理员守则</h4>
  <div class="gcode-cols">
    <div><b class="ok">✓ 可以做</b><ul>
      <li>批准或拒绝加入申请</li>
      <li>把违反小组规则的人移出小组，或禁止他再加入<b>本组</b></li>
      <li>删除<b>本组里</b>不合适的帖子</li>
      <li>修改小组介绍、规则和加入方式（只有组长）</li>
      <li>任命或取消管理员、转让组长（只有组长）</li></ul></div>
    <div><b class="no">✕ 不可以做</b><ul>
      <li>不能封禁别人的整个账号，只有网站能这么做</li>
      <li>看不到任何人的私信、邮箱或住址</li>
      <li>不能因为性别、民族、宗教、籍贯、年龄、口音等歧视或拒绝邻居</li>
      <li>不能用小组骗钱、收费拉人进外部群，或泄露成员的个人信息</li>
      <li>不能删除别人在小组以外的帖子</li></ul></div>
  </div>
  <p class="small muted" style="margin:8px 0 0">所有批准、移出、禁止、删帖操作都会被记录，网站可以随时查看。小组必须遵守<a href="#/rules">邻里圈社区规则</a>；违反守则的，网站可以撤换组长或关闭小组。成员觉得被不公平对待，可以在小组页点「举报小组」向网站申诉。</p>
</div>`;
const ROLE_NAME = { site: '网站管理员', owner: '组长', admin: '管理员', member: '成员' };
function groupAvatar(g, size = '') {
  return `<span class="gav ${size}" style="background:${esc(g.color || '#c3cad6')}">${g.icon ? esc(g.icon) : esc((g.name || '组').slice(0, 1))}</span>`;
}
// 返回已加入的小组 id；.pending = 已申请还没批的；.banned = 被禁止的
async function myGroupIds() {
  const s = new Set(); s.pending = new Set(); s.banned = new Set();
  if (!state.session) return s;
  const [a, b, c] = await Promise.all([
    sb.from('linli_group_members').select('group_id').eq('user_id', meId()),
    sb.from('linli_group_requests').select('group_id').eq('user_id', meId()),
    sb.from('linli_group_bans').select('group_id').eq('user_id', meId())]);
  (a.data || []).forEach((r) => s.add(r.group_id));
  (b.data || []).forEach((r) => s.pending.add(r.group_id));
  (c.data || []).forEach((r) => s.banned.add(r.group_id));
  return s;
}
function joinLabel(g, joined) {
  if (joined.has(g.id)) return ['已加入', 'gray joined'];
  if (joined.banned?.has(g.id)) return ['无法加入', 'gray'];
  if (joined.pending?.has(g.id)) return ['已申请，等待批准', 'gray joined'];
  return [g.join_mode === 'approval' ? '申请加入' : '加入', g.join_mode === 'approval' ? '' : 'gray'];
}
function groupCard(g, joinedOrSet) {
  const joined = joinedOrSet instanceof Set ? joinedOrSet : new Set(joinedOrSet ? [g.id] : []);
  const n = g.linli_group_members?.[0]?.count ?? 0;
  const [lab, cls] = joinLabel(g, joined);
  const short = lab.startsWith('已申请') ? '已申请' : lab;
  const ic = g.icon ? esc(g.icon) : esc((g.name || '组').slice(0, 1));
  const desc = (g.description || '').trim();
  return `<div class="gcard" data-gid="${g.id}" style="--gc:${esc(g.color || '#8a94a3')}">
    <a class="gc-main" href="#/g/${g.id}"><span class="gc-ic${g.icon ? '' : ' txt'}">${ic}</span>
      <span class="gc-txt"><span class="gname">${esc(g.name)}</span>${desc ? `<span class="gc-desc">${esc(desc)}</span>` : ''}
      <span class="gmeta">${n ? n + ' 位成员' : '成为第一位成员'}${g.join_mode === 'approval' ? ' · 需审核' : ''}</span></span></a>
    <button class="gjoin ${cls}" data-join="${g.id}" data-mode="${g.join_mode || 'open'}" data-owner="${g.created_by || ''}">${short}</button></div>`;
}
function applyModal(g) {
  return new Promise((resolve) => {
    const m = document.createElement('div');
    m.className = 'modal-bg';
    m.innerHTML = `<div class="rmodal card"><div class="row" style="justify-content:space-between;align-items:center"><h3 style="margin:0">申请加入「${esc(g.name)}」</h3><button class="iconbtn" data-x aria-label="关闭">✕</button></div>
      <p class="muted small" style="margin:6px 0 10px">这个小组需要组长或管理员批准。批准后你会收到通知。</p>
      ${g.rules ? `<div class="grules small"><b>小组规则</b><div>${esc(g.rules).replace(/\n/g, '<br>')}</div></div>` : ''}
      <textarea id="gaMsg" maxlength="300" placeholder="简单介绍一下自己，比如住在哪一带、为什么想加入（可选）" style="margin-top:10px;min-height:70px"></textarea>
      <div class="row" style="justify-content:flex-end;margin-top:12px;gap:8px"><button class="btn gray" data-x>取消</button><button class="btn" id="gaGo">同意规则并申请</button></div></div>`;
    document.body.append(m);
    const close = (v) => { m.remove(); resolve(v); };
    m.querySelectorAll('[data-x]').forEach((b) => b.onclick = () => close(null));
    m.onclick = (e) => { if (e.target === m) close(null); };
    m.querySelector('#gaGo').onclick = () => close(m.querySelector('#gaMsg').value.trim());
  });
}
function bindJoin(root, joinedSet, groups = []) {
  root.querySelectorAll('[data-join]').forEach((b) => b.onclick = async () => {
    if (!state.session) { location.hash = '#/login'; return; }
    const id = +b.dataset.join, mode = b.dataset.mode;
    const g = groups.find((x) => x.id === id) || { id, name: b.closest('.gcard')?.querySelector('.gname')?.textContent || '', join_mode: mode };
    if (joinedSet.banned?.has(id)) return toast('你已被这个小组的管理员禁止加入。如果觉得不公平，可以举报小组向网站申诉。');
    const was = joinedSet.has(id), pending = joinedSet.pending?.has(id);
    let error;
    if (was) {
      if (b.dataset.owner === meId()) return toast('你是组长，退出前请先在「管理」里把组长转让给别人');
      if (!confirm(T('确定退出这个小组吗？'))) return;
      b.disabled = true;
      ({ error } = await sb.from('linli_group_members').delete().eq('group_id', id).eq('user_id', meId()));
    } else if (pending) {
      if (!confirm(T('撤回加入申请？'))) return;
      b.disabled = true;
      ({ error } = await sb.from('linli_group_requests').delete().eq('group_id', id).eq('user_id', meId()));
    } else if (mode === 'approval') {
      const msg = await applyModal(g);
      if (msg === null) return;
      b.disabled = true;
      ({ error } = await sb.from('linli_group_requests').insert({ group_id: id, user_id: meId(), message: msg || null }));
      if (!error) toast('申请已发出，等组长或管理员批准');
    } else {
      b.disabled = true;
      ({ error } = await sb.from('linli_group_members').insert({ group_id: id, user_id: meId() }));
    }
    b.disabled = false;
    if (error) return toast(zhError(error));
    if (currentPath().startsWith('/g/') || currentPath() === '/groups') { if (!was && !pending && mode !== 'approval') toast('已加入小组'); return route(); }
    if (was) joinedSet.delete(id); else if (pending) joinedSet.pending.delete(id); else if (mode === 'approval') joinedSet.pending?.add(id); else joinedSet.add(id);
    const [lab, cls] = joinLabel(g, joinedSet);
    b.textContent = T(b.classList.contains('gjoin') && lab.startsWith('已申请') ? '已申请' : lab); b.className = `${b.classList.contains('gjoin') ? 'gjoin' : 'btn small'} ${cls}`;
    if (!was && mode === 'approval') return;
    const meta = (b.closest('.gcard') || b.parentElement).querySelector('.gmeta');
    const m = meta && meta.textContent.match(/\d+/); let n = m ? +m[0] : 0; n += was ? -1 : 1;
    if (meta) meta.textContent = T((n > 0 ? n + ' 位成员' : '成为第一位成员') + (mode === 'approval' ? ' · 需审核' : ''));
  });
}
async function renderGroups() {
  const v = $('#view');
  v.innerHTML = `<div class="row" style="justify-content:space-between;align-items:center;gap:12px"><h2 class="page-title" style="margin:0">小组</h2>
      ${state.session ? '<a class="btn small" href="#/g/new">＋ 创建小组</a>' : ''}</div>
    <p class="muted">按兴趣加入小组，认识志同道合的邻居。</p><div id="gl"><p class="muted">加载中…</p></div>`;
  const [{ data }, joined] = await Promise.all([sb.from('linli_groups').select(GROUP_FIELDS).order('id'), myGroupIds()]);
  const mineT = state.profile?.topics || [];
  const list = (data || []).sort((a, b) => (joined.has(b.id) - joined.has(a.id)) || (mineT.includes(b.topic) - mineT.includes(a.topic)));
  const mine = list.filter((g) => joined.has(g.id)), rest = list.filter((g) => !joined.has(g.id));
  $('#gl').innerHTML = (mine.length ? `<h3 class="sec">我加入的</h3><div class="ggrid">${mine.map((g) => groupCard(g, joined)).join('')}</div>` : '') +
    `<h3 class="sec">${mine.length ? '发现更多' : '推荐小组'}</h3><div class="ggrid">${rest.map((g) => groupCard(g, joined)).join('')}</div>`;
  bindJoin($('#gl'), joined, list);
}
// ---------- 创建 / 修改小组 ----------
async function renderGroupForm(id) {
  if (!state.session) { location.hash = '#/login'; return; }
  const v = $('#view');
  let g = { name: '', description: '', topic: '', icon: GROUP_ICONS[0], color: GROUP_COLORS[0], join_mode: 'open', rules: GROUP_RULES_DEFAULT };
  if (id) {
    const { data } = await sb.from('linli_groups').select(GROUP_FIELDS).eq('id', id).maybeSingle();
    const { data: role } = await sb.rpc('linli_group_role', { gid: id });
    if (!data || !['site', 'owner'].includes(role)) { v.innerHTML = '<div class="empty">只有组长可以修改小组资料</div>'; return; }
    g = data;
  }
  v.innerHTML = `<div class="card panel gform"><h2 class="page-title">${id ? '修改小组资料' : '创建小组'}</h2>
    ${id ? '' : '<p class="muted small" style="margin-top:-6px">创建后你就是这个小组的<b>组长</b>，负责管理成员和内容。</p>'}
    <div class="field"><label>小组名称</label><input id="gN" maxlength="30" value="${esc(g.name)}" placeholder="比如：Guelph 周末羽毛球"></div>
    <div class="field"><label>一句话介绍</label><textarea id="gD" maxlength="300" placeholder="这个小组是做什么的？欢迎什么样的邻居？">${esc(g.description || '')}</textarea></div>
    <div class="field"><label>话题</label><select id="gT"><option value="">（不选）</option>${TOPICS.map((t) => `<option ${t === g.topic ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
    <div class="field"><label>图标和颜色</label><div class="gpick" id="gI">${GROUP_ICONS.map((x) => `<button type="button" class="${x === g.icon ? 'on' : ''}" data-v="${x}">${x}</button>`).join('')}</div>
      <div class="gpick col" id="gC">${GROUP_COLORS.map((x) => `<button type="button" class="${x === g.color ? 'on' : ''}" data-v="${x}" style="background:${x}" aria-label="颜色"></button>`).join('')}</div>
      <div class="row" style="align-items:center;gap:10px;margin-top:8px"><span id="gPrev">${groupAvatar(g, 'lg')}</span><span class="muted small">预览</span></div></div>
    <div class="field"><label>谁可以加入</label>
      <label class="gmode"><input type="radio" name="gM" value="open" ${g.join_mode !== 'approval' ? 'checked' : ''}><div><b>公开</b><span>任何邻居点「加入」就能进来，所有人都能看到帖子</span></div></label>
      <label class="gmode"><input type="radio" name="gM" value="approval" ${g.join_mode === 'approval' ? 'checked' : ''}><div><b>需要审核</b><span>先申请，组长或管理员批准后才能进来；只有成员能看到帖子</span></div></label></div>
    <div class="field"><label>小组规则（成员申请或加入时会看到）</label><textarea id="gR" maxlength="2000" style="min-height:110px">${esc(g.rules || '')}</textarea></div>
    ${GROUP_LEADER_CODE}
    ${id ? '' : '<label class="rp" style="margin-top:12px"><input type="checkbox" id="gAgree"> 我已阅读并同意遵守《组长和管理员守则》和邻里圈社区规则</label>'}
    <div class="row" style="justify-content:flex-end;gap:8px;margin-top:14px"><a class="btn gray" href="${id ? '#/g/' + id + '/manage' : '#/groups'}">取消</a><button class="btn" id="gSave">${id ? '保存' : '创建小组'}</button></div></div>`;
  const pick = (box, key) => box.querySelectorAll('button').forEach((b) => b.onclick = () => {
    box.querySelectorAll('button').forEach((x) => x.classList.remove('on')); b.classList.add('on'); g[key] = b.dataset.v;
    $('#gPrev').innerHTML = groupAvatar(g, 'lg');
  });
  pick($('#gI'), 'icon'); pick($('#gC'), 'color');
  $('#gSave').onclick = async () => {
    const name = $('#gN').value.trim();
    if (name.length < 2) return toast('请填写小组名称');
    if (!id && !$('#gAgree').checked) return toast('请先勾选同意守则');
    const row = { name, description: $('#gD').value.trim() || null, topic: $('#gT').value || null, icon: g.icon, color: g.color,
      join_mode: document.querySelector('[name=gM]:checked').value, rules: $('#gR').value.trim() || null };
    const btn = $('#gSave'); btn.disabled = true;
    const q = id ? sb.from('linli_groups').update(row).eq('id', id).select('id').single()
      : sb.from('linli_groups').insert({ ...row, created_by: meId() }).select('id').single();
    const { data, error } = await q;
    btn.disabled = false;
    if (error) return toast(zhError(error));
    toast(id ? '已保存' : '小组创建好了，你是组长！');
    location.hash = '#/g/' + data.id;
  };
}
// ---------- 小组主页 ----------
async function renderGroup(id, tab) {
  const v = $('#view');
  tab = tab || sessionStorage.getItem('gTab' + id) || 'posts';
  v.innerHTML = '<p class="muted">加载中…</p>';
  const { data: g } = await sb.from('linli_groups').select(GROUP_FIELDS + ',created_at').eq('id', id).maybeSingle();
  if (!g) { v.innerHTML = '<div class="empty">找不到这个小组</div>'; return; }
  const [joined, roleRes, memRes, pendRes] = await Promise.all([
    myGroupIds(),
    state.session ? sb.rpc('linli_group_role', { gid: id }) : Promise.resolve({ data: null }),
    sb.from('linli_group_members').select('user_id,role,joined_at').eq('group_id', id).order('joined_at'),
    state.session ? sb.from('linli_group_requests').select('user_id', { count: 'exact', head: true }).eq('group_id', id) : Promise.resolve({ count: 0 })]);
  const role = roleRes.data;
  const canManage = ['site', 'owner', 'admin'].includes(role);
  state.gManage = canManage ? id : null;
  const isMember = joined.has(id) || canManage;
  const mems = memRes.data || [];
  const ids = [...new Set([g.created_by, ...mems.map((m) => m.user_id)].filter(Boolean))].slice(0, 200);
  const { data: profs } = ids.length ? await sb.from('linli_profiles').select('id,nickname,avatar_url,neighborhood').in('id', ids) : { data: [] };
  const pm = Object.fromEntries((profs || []).map((p) => [p.id, p]));
  const owner = g.created_by ? pm[g.created_by] : null;
  const n = mems.length;
  const [lab, cls] = joinLabel(g, joined);
  const pend = canManage ? (pendRes.count || 0) : 0;
  const locked = g.join_mode === 'approval' && !isMember;
  const leaders = mems.filter((m) => m.user_id === g.created_by || m.role === 'admin');
  const roleOf = (m) => (m.user_id === g.created_by ? 'owner' : m.role);
  const faces = mems.slice(0, 6).map((m) => avatar(pm[m.user_id] || {}, m.user_id, 'sm')).join('');
  v.innerHTML = `<div class="card gpage-head"><div class="gcover" style="background:${esc(g.color || '#106348')}"><span>${esc(g.icon || '')}</span></div>
      <div class="gpage-body">${groupAvatar(g, 'lg')}
        <div class="gpage-info"><h2>${esc(g.name)}</h2>
          <div class="muted small">${g.join_mode === 'approval' ? '🔒 需审核加入' : '🌐 公开小组'} · ${n} 位成员${g.topic ? ' · #' + esc(g.topic) : ''}</div>
          <div class="gfaces">${faces}</div></div>
        <div class="gbtns">${canManage ? `<a class="btn small" href="#/g/${id}/manage">管理${pend ? ` <em class="gdot">${pend}</em>` : ''}</a>` : ''}
          ${role === 'site' && !joined.has(id) ? '' : `<button class="btn small ${cls}" data-join="${g.id}" data-mode="${g.join_mode}" data-owner="${g.created_by || ''}">${lab}</button>`}
          <button class="btn small gray" id="gShare">分享</button>
          ${state.session && g.created_by !== meId() ? '<button class="btn small gray" id="gRep">举报小组</button>' : ''}</div></div>
      <div class="gtabs">${[['posts', '讨论'], ['about', '关于'], ['members', `成员 ${n}`]].map(([k, t]) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${t}</button>`).join('')}</div></div>
    <div id="gtab"></div>`;
  bindJoin(v, joined, [g]);
  $('#gShare').onclick = async () => { const link = location.origin + location.pathname + '#/g/' + id; try { await navigator.clipboard.writeText(link); toast('小组链接已复制，可以发给朋友'); } catch { prompt(T('复制这个链接：'), link); } };
  if ($('#gRep')) $('#gRep').onclick = () => openReport('group', g.id, g.created_by, `${g.name}\n${g.description || ''}`);
  v.querySelectorAll('[data-tab]').forEach((b) => b.onclick = () => { sessionStorage.setItem('gTab' + id, b.dataset.tab); v.querySelectorAll('[data-tab]').forEach((x) => x.classList.toggle('on', x === b)); drawTab(b.dataset.tab); });
  const person = (uid, extra = '') => { const p = pm[uid] || { nickname: '邻居' }; return `<a class="gperson" href="#/u/${uid}">${avatar(p, uid, 'sm')}<div><b>${esc(p.nickname || '邻居')}</b>${extra}<br><span class="muted small">${esc(p.neighborhood || '')}</span></div></a>`; };
  const tag = (r) => (r === 'owner' || r === 'admin' ? ` <em class="grole ${r}">${ROLE_NAME[r]}</em>` : '');
  async function drawTab(t) {
    const box = $('#gtab'); if (!box) return;
    if (t === 'about') {
      box.innerHTML = `<div class="card panel"><h3 class="sec" style="margin-top:0">小组介绍</h3><p style="margin:0 0 10px;line-height:1.7">${esc(g.description || '组长还没有写介绍。')}</p>
          <div class="gfacts small">
            <div>${g.join_mode === 'approval' ? '🔒 <b>需审核加入</b>：申请后由组长或管理员批准，只有成员能看到帖子' : '🌐 <b>公开小组</b>：任何邻居都能加入，所有人都能看到帖子'}</div>
            <div>👥 <b>${n}</b> 位成员</div>
            ${g.topic ? `<div>🏷️ 话题：<a href="#/t/${encodeURIComponent(g.topic)}">#${esc(g.topic)}</a></div>` : ''}
            <div>📅 创建于 ${new Date(g.created_at).toLocaleDateString('zh-CN')}</div></div></div>
        <div class="card panel"><h3 class="sec" style="margin-top:0">小组规则</h3>${g.rules ? `<div style="line-height:1.8">${esc(g.rules).replace(/\n/g, '<br>')}</div>` : '<p class="muted small" style="margin:0">这个小组暂时没有额外规则，请遵守<a href="#/rules">邻里圈社区规则</a>。</p>'}</div>
        <div class="card panel"><h3 class="sec" style="margin-top:0">谁在管理这个小组</h3>
          ${owner ? '' : '<p class="small" style="margin:0 0 8px">这是<b>邻里圈官方小组</b>，由网站管理。</p>'}
          ${leaders.map((m) => `<div class="blk-row">${person(m.user_id, tag(roleOf(m)))}</div>`).join('') || (owner ? '' : '')}
          <p class="muted small" style="margin:8px 0 0">组长和管理员要遵守《组长和管理员守则》，所有管理操作都有记录。觉得被不公平对待，可以点上面的「举报小组」向网站申诉。</p></div>`;
      return;
    }
    if (t === 'members') {
      if (locked) { box.innerHTML = '<div class="empty">🔒 加入后才能看到成员名单</div>'; return; }
      const sorted = [...mems].sort((a, b) => ({ owner: 0, admin: 1, member: 2 }[roleOf(a)] - { owner: 0, admin: 1, member: 2 }[roleOf(b)]));
      box.innerHTML = `<div class="card panel"><h3 class="sec" style="margin-top:0">成员（${n}）</h3>${sorted.map((m) => `<div class="blk-row">${person(m.user_id, tag(roleOf(m)))}<span class="muted small">${timeAgo(m.joined_at)}加入</span></div>`).join('') || '<div class="muted small">还没有成员，快来当第一位吧</div>'}</div>`;
      return;
    }
    // 讨论
    if (locked) { box.innerHTML = `<div class="empty">🔒 这是需审核的小组，加入后才能看到帖子<br><span class="small">可以先看看「关于」里的介绍和规则</span></div>`; return; }
    box.innerHTML = `${state.session && isMember ? `<div class="card composer" id="gCompose">${avatar(state.profile, meId())}<span class="fake">在小组里说点什么…</span></div>` : ''}
      ${state.session && !isMember ? `<div class="card panel small" style="text-align:center">加入小组后就可以在这里发帖、和组员交流</div>` : ''}
      <div id="glist"><p class="muted">加载中…</p></div>`;
    if ($('#gCompose')) $('#gCompose').onclick = () => { sessionStorage.setItem('postGroup', String(g.id)); location.hash = '#/new'; };
    const { data } = await sb.from('linli_posts').select(POST_FIELDS).eq('group_id', id).order('created_at', { ascending: false }).limit(50);
    const list = $('#glist'); if (!list) return;
    list.innerHTML = data?.length ? data.map((p) => postCard(p, false)).join('') : `<div class="empty">小组里还没有帖子${isMember ? '，来发第一帖吧' : ''}</div>`;
    if (data) bindPosts(list, data);
  }
  drawTab(tab);
}
// ---------- 小组管理 ----------
const GLOG_NAME = { create: '创建了小组', approve: '批准加入', reject: '拒绝申请', remove: '移出小组', ban: '禁止加入', unban: '解除禁止', make_admin: '设为管理员', remove_admin: '取消管理员', transfer: '转让组长给', delete_post: '删除帖子' };
async function renderGroupManage(id) {
  if (!state.session) { location.hash = '#/login'; return; }
  const v = $('#view');
  v.innerHTML = '<p class="muted">加载中…</p>';
  const [{ data: g }, { data: role }] = await Promise.all([sb.from('linli_groups').select(GROUP_FIELDS).eq('id', id).maybeSingle(), sb.rpc('linli_group_role', { gid: id })]);
  if (!g) { v.innerHTML = '<div class="empty">找不到这个小组</div>'; return; }
  if (!['site', 'owner', 'admin'].includes(role)) { v.innerHTML = '<div class="empty">只有组长和管理员可以管理这个小组</div>'; return; }
  const boss = role === 'site' || role === 'owner';
  const P = 'id,nickname,avatar_url,neighborhood';
  const [reqs, mems, bans, logs] = await Promise.all([
    sb.from('linli_group_requests').select('user_id,message,created_at').eq('group_id', id).order('created_at'),
    sb.from('linli_group_members').select('user_id,role,joined_at').eq('group_id', id).order('joined_at'),
    sb.from('linli_group_bans').select('user_id,reason,created_at').eq('group_id', id).order('created_at', { ascending: false }),
    sb.from('linli_group_log').select('actor_id,action,target_user,note,created_at').eq('group_id', id).order('created_at', { ascending: false }).limit(50)]);
  const ids = new Set();
  [reqs, mems, bans].forEach((r) => (r.data || []).forEach((x) => ids.add(x.user_id)));
  (logs.data || []).forEach((x) => { if (x.actor_id) ids.add(x.actor_id); if (x.target_user) ids.add(x.target_user); });
  const { data: profs } = ids.size ? await sb.from('linli_profiles').select(P).in('id', [...ids]) : { data: [] };
  const pm = Object.fromEntries((profs || []).map((p) => [p.id, p]));
  const who = (uid) => pm[uid] || { id: uid, nickname: '邻居' };
  const person = (uid, extra = '') => { const p = who(uid); return `<a href="#/u/${uid}">${avatar(p, uid, 'sm')}</a><div style="flex:1;min-width:0"><a href="#/u/${uid}"><b>${esc(p.nickname || '邻居')}</b></a>${extra}<br><span class="muted small">${esc(p.neighborhood || '')}</span></div>`; };
  const memRole = (m) => (m.user_id === g.created_by ? 'owner' : m.role);
  const memBtns = (m) => {
    const r = memRole(m), me = m.user_id === meId();
    if (me || r === 'owner') return '';
    if (!boss && r === 'admin') return '';
    return `${boss ? (r === 'admin' ? `<button class="btn small gray" data-a="remove_admin" data-u="${m.user_id}">取消管理员</button>` : `<button class="btn small gray" data-a="make_admin" data-u="${m.user_id}">设为管理员</button>`) : ''}
      ${boss ? `<button class="btn small gray" data-a="transfer" data-u="${m.user_id}">转让组长</button>` : ''}
      <button class="btn small gray" data-a="remove" data-u="${m.user_id}">移出</button><button class="btn small danger" data-a="ban" data-u="${m.user_id}">禁止</button>`;
  };
  const R = reqs.data || [], M = mems.data || [], B = bans.data || [], L = logs.data || [];
  v.innerHTML = `<div class="card panel"><div class="row gmhead" style="align-items:center;gap:12px">${groupAvatar(g)}<div class="gmtitle"><h2 class="page-title" style="margin:0">管理「${esc(g.name)}」</h2>
      <span class="muted small">你的身份：${ROLE_NAME[role]} · ${g.join_mode === 'approval' ? '需审核加入' : '公开小组'}</span></div>
      <a class="btn small gray" href="#/g/${id}">返回小组</a>${boss ? `<a class="btn small gray" href="#/g/${id}/edit">修改资料</a>` : ''}</div></div>
    <details class="card"><summary><b>组长和管理员守则</b>（请先看一遍）</summary>${GROUP_LEADER_CODE}</details>
    <div class="card panel"><h3 class="sec" style="margin-top:0">待审核申请（${R.length}）</h3>
      ${R.length ? R.map((r) => `<div class="blk-row">${person(r.user_id, r.message ? `<div class="small" style="margin:2px 0">“${esc(r.message)}”</div>` : '')}
        <div class="gact"><button class="btn small" data-a="approve" data-u="${r.user_id}">批准</button><button class="btn small gray" data-a="reject" data-u="${r.user_id}">拒绝</button><button class="btn small danger" data-a="ban" data-u="${r.user_id}">禁止</button></div></div>`).join('')
        : `<div class="muted small">${g.join_mode === 'approval' ? '现在没有新的申请。' : '这是公开小组，邻居可以直接加入。想要审核，可以在「修改资料」里改成「需要审核」。'}</div>`}</div>
    <div class="card panel"><h3 class="sec" style="margin-top:0">成员（${M.length}）</h3>
      ${M.map((m) => `<div class="blk-row">${person(m.user_id, memRole(m) !== 'member' ? ` <em class="grole ${memRole(m)}">${ROLE_NAME[memRole(m)]}</em>` : '')}<div class="gact">${memBtns(m)}</div></div>`).join('') || '<div class="muted small">还没有成员</div>'}</div>
    <div class="card panel"><h3 class="sec" style="margin-top:0">已禁止（${B.length}）</h3>
      ${B.length ? B.map((b) => `<div class="blk-row">${person(b.user_id, b.reason ? `<div class="small muted">原因：${esc(b.reason)}</div>` : '')}<div class="gact"><button class="btn small gray" data-a="unban" data-u="${b.user_id}">解除禁止</button></div></div>`).join('') : '<div class="muted small">没有被禁止的人。被禁止的人不能再加入或申请本组，但不影响他使用网站的其他功能。</div>'}</div>
    <div class="card panel"><h3 class="sec" style="margin-top:0">管理记录</h3><p class="muted small" style="margin-top:-6px">所有管理操作都会自动记录，组长、管理员和网站都能看到。</p>
      ${L.length ? L.map((l) => `<div class="glog small"><span class="muted">${timeAgo(l.created_at)}</span> <b>${esc(who(l.actor_id).nickname || '邻居')}</b> ${GLOG_NAME[l.action] || esc(l.action)}${l.target_user ? ` <b>${esc(who(l.target_user).nickname || '邻居')}</b>` : ''}${l.note ? ` <span class="muted">（${esc(l.note)}）</span>` : ''}</div>`).join('') : '<div class="muted small">还没有记录</div>'}</div>
    ${boss ? `<div class="card panel"><h3 class="sec" style="margin-top:0">危险操作</h3><button class="btn small danger" id="gDel">解散小组</button> <span class="muted small">小组和组里的帖子都会被删除，不能恢复。</span></div>` : ''}`;
  v.querySelectorAll('[data-a]').forEach((b) => b.onclick = async () => {
    const act = b.dataset.a, uid = b.dataset.u, name = who(uid).nickname || '邻居';
    const ask = { remove: `把「${name}」移出小组？他以后还可以重新加入。`, ban: `禁止「${name}」加入本组？他会被移出，并且不能再加入或申请本组。`,
      transfer: `把组长转让给「${name}」？转让后你会变成管理员，不能撤回。`, make_admin: `把「${name}」设为管理员？管理员可以批准申请、移出成员、删除组里的帖子。` }[act];
    if (ask && !confirm(T(ask))) return;
    let why = null;
    if (act === 'ban' || act === 'remove') { why = prompt(T('原因（会记录下来，可以不填）：'), '') ; if (why === null) return; why = why.trim() || null; }
    b.disabled = true;
    const { error } = await sb.rpc('linli_group_manage', { gid: id, target: uid, act, why });
    if (error) { b.disabled = false; return toast(zhError(error)); }
    toast('已完成'); renderGroupManage(id);
  });
  if ($('#gDel')) $('#gDel').onclick = async () => {
    if (prompt(T(`确定解散「${g.name}」吗？请输入小组名称确认：`)) !== g.name) return toast('名称不对，没有解散');
    const { error } = await sb.from('linli_groups').delete().eq('id', id);
    if (error) return toast(zhError(error));
    toast('小组已解散'); location.hash = '#/groups';
  };
}

// ================= 帖子卡片 =================
function reactionSummary(list) {
  const counts = {};
  for (const r of list || []) counts[r.emoji] = (counts[r.emoji] || 0) + 1;
  const keys = EMOJIS.filter((e) => counts[e]);
  return keys.length ? keys.join('') + ' ' + list.length : '';
}
const likeLabel = (mine) => mine ? `<span class="em">${mine.emoji}</span>` : icon('heart');
function postCard(p, full) {
  if (!full && isBlocked(p.user_id)) return '';
  const prof = p.linli_profiles || {};
  const name = prof.nickname || '邻居';
  const count = p.linli_comments?.[0]?.count ?? 0;
  const mine = (p.linli_reactions || []).find((r) => r.user_id === meId());
  const imgs = p.image_urls || [];
  const long = !full && (p.content || '').length > 140;
  // 本地新闻/安全提醒/公共服务这类长文：封面图放在标题下面、正文前面
  const imgFirst = ['本地新闻', '安全提醒', '公共服务'].includes(p.topic);
  const gallery = imgs.length ? `<div class="carousel"><div class="track">${imgs.map((u) => `<img src="${esc(u)}" alt="" loading="lazy" data-zoom>`).join('')}</div>
      ${imgs.length > 1 ? `<button class="cnav prev" aria-label="上一张">${icon('left', 's')}</button><button class="cnav next" aria-label="下一张">${icon('right', 's')}</button><span class="ccount">1/${imgs.length}</span>` : ''}</div>` : '';
  return `<article class="card post" data-id="${p.id}">
    <div class="post-head"><a href="#/u/${p.user_id}">${avatar(prof, p.user_id)}</a>
      <div class="post-meta" style="flex:1"><a href="#/u/${p.user_id}"><b>${esc(name)}</b></a><br>${esc(areaName(p.neighborhood))} · ${timeAgo(p.created_at)} · ${icon('globe', 'xs')}</div>
      <div class="more-wrap"><button class="iconbtn more" aria-label="更多">${icon('dots')}</button>
        <div class="menu" hidden>${meId() === p.user_id ? '<button data-act="del">删除帖子</button>' : ''}<button data-act="copy">复制链接</button>${meId() !== p.user_id ? '<button data-act="report">举报</button><button data-act="block">屏蔽这个人</button>' : ''}${meId() !== p.user_id && (state.isAdmin || (p.group_id && state.gManage === p.group_id)) ? `<button data-act="del">删除帖子（${state.isAdmin ? '网站管理员' : '小组管理'}）</button>` : ''}</div></div></div>
    ${p.category !== '动态' || p.topic ? `<div class="tags"><span class="tag ${esc(p.category)}">${esc(catLabel(p.category))}</span>${p.topic ? `<span class="tag">#${esc(p.topic)}</span>` : ''}</div>` : ''}
    <a class="ptitle" href="#/post/${p.id}">${esc(p.title)}</a>
    ${p.price != null ? `<div class="price">${money(p.price)}</div>` : ''}
    ${imgFirst ? gallery : ''}
    <div class="body-wrap"><p class="body ${long ? 'clip' : ''}">${linkify(p.content)}</p>${long ? '<button class="seemore">...查看更多</button>' : ''}</div>
    ${imgFirst ? '' : gallery}
    <div class="actions">
      <button class="act react ${mine ? 'on' : ''}" title="回应">${likeLabel(mine)}</button>
      <div class="picker">${EMOJIS.map((e) => `<button data-e="${e}" title="${e}">${e}</button>`).join('')}</div>
      <a class="act" href="#/post/${p.id}" title="评论">${icon('comment')}${count ? `<span>${count}</span>` : ''}</a>
      <span class="rs">${reactionSummary(p.linli_reactions)}</span>
      <button class="act share" title="分享">${icon('share')}</button>
    </div>
  </article>`;
}
function bindPosts(root, posts) {
  const byId = Object.fromEntries(posts.map((p) => [p.id, p]));
  root.querySelectorAll('article.post').forEach((el) => {
    const p = byId[el.dataset.id]; if (!p) return;
    const btn = el.querySelector('.react'), picker = el.querySelector('.picker');
    let holdT;
    const setReaction = async (emoji) => {
      if (!state.session) { toast('请先登录'); location.hash = '#/login'; return; }
      picker.classList.remove('show');
      const mine = (p.linli_reactions || []).find((r) => r.user_id === meId());
      let error;
      if (mine && mine.emoji === emoji) {
        ({ error } = await sb.from('linli_reactions').delete().eq('post_id', p.id).eq('user_id', meId()));
        if (!error) p.linli_reactions = p.linli_reactions.filter((r) => r.user_id !== meId());
      } else {
        ({ error } = await sb.from('linli_reactions').upsert({ post_id: p.id, user_id: meId(), emoji }));
        if (!error) p.linli_reactions = [...(p.linli_reactions || []).filter((r) => r.user_id !== meId()), { emoji, user_id: meId() }];
      }
      if (error) return toast(zhError(error));
      const now = p.linli_reactions.find((r) => r.user_id === meId());
      btn.classList.toggle('on', !!now);
      btn.innerHTML = likeLabel(now);
      el.querySelector('.rs').textContent = reactionSummary(p.linli_reactions);
    };
    btn.onclick = () => { const m = (p.linli_reactions || []).find((r) => r.user_id === meId()); setReaction(m ? m.emoji : '❤️'); };
    btn.onmouseenter = () => { holdT = setTimeout(() => picker.classList.add('show'), 450); };
    btn.oncontextmenu = (e) => { e.preventDefault(); picker.classList.add('show'); };
    el.querySelector('.actions').onmouseleave = () => { clearTimeout(holdT); picker.classList.remove('show'); };
    btn.addEventListener('touchstart', () => { holdT = setTimeout(() => picker.classList.add('show'), 450); }, { passive: true });
    btn.addEventListener('touchend', () => clearTimeout(holdT));
    picker.querySelectorAll('button').forEach((b) => b.onclick = (e) => { e.stopPropagation(); setReaction(b.dataset.e); });
    const link = IS_PROD ? 'https://fongbee.com/p/' + p.id + '/' : location.origin + location.pathname + '#/post/' + p.id;
    const copy = async () => { try { await navigator.clipboard.writeText(link); toast('链接已复制，可以发给朋友'); } catch { prompt(T('复制这个链接：'), link); } };
    el.querySelector('.share').onclick = async () => { if (!(await shareLink(p.title || '邻里圈', link))) copy(); };
    const sm = el.querySelector('.seemore');
    if (sm) sm.onclick = () => { el.querySelector('.body').classList.remove('clip'); sm.remove(); };
    const menu = el.querySelector('.more-wrap .menu');
    el.querySelector('.more').onclick = (e) => { e.stopPropagation(); menu.hidden = !menu.hidden; document.addEventListener('click', () => { menu.hidden = true; }, { once: true }); };
    menu.querySelectorAll('button').forEach((b) => b.onclick = async () => {
      if (b.dataset.act === 'copy') return copy();
      if (b.dataset.act === 'report') return openReport('post', p.id, p.user_id, `${p.title}\n${p.content || ''}`);
      if (b.dataset.act === 'block') return blockUser(p.user_id);
      if (b.dataset.act === 'del') {
        if (!confirm(T('确定删除这个帖子吗？'))) return;
        const { error } = await sb.from('linli_posts').delete().eq('id', p.id);
        if (error) return toast(zhError(error));
        toast('已删除'); if (currentPath().startsWith('/post/')) location.hash = '#/'; else el.remove();
      }
    });
    const car = el.querySelector('.carousel');
    if (car) {
      const tr = car.querySelector('.track'), n = (p.image_urls || []).length, cc = car.querySelector('.ccount');
      const go = (d) => tr.scrollBy({ left: d * tr.clientWidth, behavior: 'smooth' });
      car.querySelector('.prev')?.addEventListener('click', () => go(-1));
      car.querySelector('.next')?.addEventListener('click', () => go(1));
      tr.addEventListener('scroll', () => { if (cc) cc.textContent = `${Math.round(tr.scrollLeft / tr.clientWidth) + 1}/${n}`; }, { passive: true });
    }
  });
  root.querySelectorAll('[data-zoom]').forEach((img) => img.onclick = () => {
    const lb = $('#lightbox'); lb.querySelector('img').src = img.src; lb.hidden = false;
  });
}
$('#lightbox').onclick = () => { $('#lightbox').hidden = true; };

// ================= 正在看哪个城市（可以切换，不改自己的城市） =================
const LOCAL_TOPICS = ['本地新闻', '安全提醒', '公共服务'];
const homeArea = () => { const h = state.profile?.neighborhood; return h && h !== '未填写' ? h : ''; };
// '' = 不限地区；'*' 存在本地表示用户主动选了"所有地区"
function viewArea() { const v = localStorage.getItem('viewArea'); if (v === '*') return ''; return v || homeArea(); }
function setViewArea(v) { if (!v || v === homeArea()) localStorage.removeItem('viewArea'); else localStorage.setItem('viewArea', v); }
function areaBarHTML(hot) {
  const va = viewArea(), h = homeArea();
  const where = hot ? '热门不分地区，所有地方的都在这里' : va ? `正在看 <b>${esc(areaName(va))}</b>` : '正在看 <b>所有地区</b>';
  return `<div class="areabar">${icon('pin', 's')}<span>${where}</span>${hot ? '' : '<button class="plain" id="abSwitch">切换城市</button>'}${h && va !== h && !hot ? `<button class="plain" id="abHome">回到${esc(areaName(h))}</button>` : ''}</div>`;
}
function bindAreaBar(rerender) {
  const sw = $('#abSwitch'), hm = $('#abHome');
  if (hm) hm.onclick = () => { setViewArea(''); rerender(); };
  if (!sw) return;
  sw.onclick = () => {
    const m = document.createElement('div'); m.className = 'modal show';
    m.innerHTML = `<div class="modal-box"><h2>想看哪个城市？</h2><p class="muted small">只是换个地方看看，你自己的城市不会变。</p>
      <div class="field">${areaPicker('vwArea', viewArea())}</div>
      <button class="btn wide" id="vwOk">确定</button><button class="plain wide" id="vwAll">看所有地区</button>
      ${homeArea() ? `<button class="plain wide" id="vwHome">回到我的城市（${esc(areaName(homeArea()))}）</button>` : ''}<button class="plain wide" id="vwX">取消</button></div>`;
    document.body.appendChild(m); bindAreaPicker(m);
    const close = () => m.remove();
    m.querySelector('#vwX').onclick = close;
    m.querySelector('#vwAll').onclick = () => { setViewArea('*'); close(); rerender(); };
    m.querySelector('#vwHome')?.addEventListener('click', () => { setViewArea(''); close(); rerender(); });
    m.querySelector('#vwOk').onclick = () => { const v = areaValue('vwArea'); if (!v) return toast('请选择城市 / 地区'); setViewArea(v); close(); rerender(); };
  };
}
// 发现人在别的城市：先问，不自动换。只在用户以前已经允许过位置时才查（不会突然弹出权限请求），6 小时最多查一次。
async function checkLocation(rerender) {
  const box = $('#locAsk'), h = homeArea(); if (!box || !h) return;
  const show = (a) => {
    if (!a || a === h || a === viewArea() || localStorage.getItem('locSkip') === a) return;
    box.innerHTML = `<div class="card locask">${icon('locate', 's')}<div><b>你现在好像在 ${esc(areaName(a))}</b><div class="small muted">要看看这里的内容吗？你自己的城市还是 ${esc(areaName(h))}。</div>
      <div class="row" style="margin-top:8px;flex-wrap:wrap;gap:6px"><button class="btn small" id="laView">看看${esc(areaName(a))}</button><button class="btn small ghost" id="laMove">我搬家了，改成${esc(areaName(a))}</button><button class="plain" id="laNo">不用了</button></div></div></div>`;
    $('#laView').onclick = () => { setViewArea(a); rerender(); };
    $('#laNo').onclick = () => { localStorage.setItem('locSkip', a); box.innerHTML = ''; };
    $('#laMove').onclick = async () => {
      const { error } = await sb.from('linli_profiles').update({ neighborhood: a }).eq('id', meId());
      if (error) return toast(zhError(error));
      await loadProfile(); setViewArea(''); toast(T(`已把你的城市改成 ${areaName(a)}`)); rerender(); renderRightbar();
    };
  };
  const cached = JSON.parse(sessionStorage.getItem('locArea') || 'null');
  if (cached && Date.now() - cached.t < 6 * 3600e3) return show(cached.a);
  if (Date.now() - (+localStorage.getItem('locChk') || 0) < 6 * 3600e3) return;
  try { const st = await navigator.permissions?.query({ name: 'geolocation' }); if (!st || st.state !== 'granted') return; } catch { return; }
  localStorage.setItem('locChk', Date.now());
  navigator.geolocation.getCurrentPosition(async (pos) => {
    try {
      const r = await reverseGeo(pos.coords.latitude, pos.coords.longitude);
      const a = areaFrom(r.address || {}); sessionStorage.setItem('locArea', JSON.stringify({ a, t: Date.now() }));
      show(a);
    } catch { /* 查不到就算了 */ }
  }, () => {}, { timeout: 10000, maximumAge: 3600e3 });
}

// ================= 首页 / 分类 / 搜索 =================
async function renderFeed(cat, search, topic) {
  const v = $('#view');
  let top = '';
  if (!search && state.session) {
    const ph = cat === '二手' ? '有东西要卖或免费送吗？' : cat === '商家推荐' ? '推荐一家你喜欢的店吧' : topic ? `发布${topic}…` : '邻居，有什么新鲜事？';
    top = `<div class="card composer2">${avatar(state.profile, meId())}<a class="fake" href="#/new">${ph}</a>
      <a class="iconbtn round" href="#/new" title="添加图片">${icon('photo')}</a><a class="btn" href="#/new">发布</a></div>`;
  }
  const title = search ? `<h2 class="page-title">搜索 “${esc(search)}”</h2>` : cat ? `<h2 class="page-title">${esc(catLabel(cat))}</h2>` : topic ? `<h2 class="page-title">${esc(topic)}</h2>` : '';
  let mode = state.feedMode || 'foryou'; if (mode === 'nearby') mode = 'recent';
  const home = !search && !cat && !topic, localTopic = LOCAL_TOPICS.includes(topic);
  const va = viewArea(), useArea = va && ((home && mode !== 'hot') || localTopic);
  const chips = home ? `<div class="fchips">${[['foryou', '为你推荐'], ['recent', '最新'], ['hot', '热门']]
    .map(([k, l]) => `<button class="fchip ${mode === k ? 'on' : ''}" data-m="${k}">${l}</button>`).join('')}</div>` : '';
  const areaBar = (home || localTopic) ? areaBarHTML(home && mode === 'hot') : '';
  v.innerHTML = top + title + areaBar + `<div id="locAsk"></div>` + chips + (cat === '商家推荐' ? '<div id="bizStrip"></div>' : '') + `<div id="list"><p class="muted" style="padding:0 14px">加载中…</p></div>`;
  v.querySelectorAll('.composer2 a').forEach((a) => a.onclick = () => sessionStorage.setItem('lastCat', cat || '动态'));
  v.querySelectorAll('.fchip').forEach((b) => b.onclick = () => {
    state.feedMode = b.dataset.m; renderFeed(cat, search, topic);
  });

  if (cat === '商家推荐') bizStrip().then((h) => { const el = $('#bizStrip'); if (el) el.innerHTML = h; });
  let q = sb.from('linli_posts').select(POST_FIELDS).order('created_at', { ascending: false }).limit(60);
  if (cat) q = q.eq('category', cat);
  if (topic) q = q.eq('topic', topic);
  if (search) { const s = search.replace(/[%,()]/g, ' '); q = q.or(`title.ilike.%${s}%,content.ilike.%${s}%`); }
  if (useArea) {
    const m = metroOf(va), lst = (a) => a.map((x) => `"${x.replace(/"/g, '')}"`).join(',');
    q = localTopic ? q.in('neighborhood', m) : q.or(`neighborhood.eq."${va.replace(/"/g, '')}",and(neighborhood.in.(${lst(m)}),topic.in.(${LOCAL_TOPICS.join(',')}))`);
  }
  bindAreaBar(() => renderFeed(cat, search, topic));
  if (home && state.session) checkLocation(() => renderFeed(cat, search, topic));
  const { data, error } = await q;
  const list = $('#list'); if (!list) return;
  if (error) { list.innerHTML = `<div class="empty">${esc(zhError(error))}</div>`; return; }
  if (!data.length && useArea) { list.innerHTML = `<div class="empty">${esc(areaName(va))}这里还没有内容。<br><button class="btn small ghost" id="seeAll" style="margin-top:10px">看所有地区</button></div>`; $('#seeAll').onclick = () => { setViewArea('*'); renderFeed(cat, search, topic); }; return; }
  if (!data.length) { list.innerHTML = `<div class="empty">${search ? '没有找到相关内容' : '这里还没有内容。'}${state.session && !search ? ' <a href="#/new" style="color:var(--brand);font-weight:600">来发第一帖吧！</a>' : ''}</div>`; return; }
  if (!cat && !search && !topic) {
    const score = (p) => (p.linli_reactions?.length || 0) + 2 * (p.linli_comments?.[0]?.count || 0);
    if (mode === 'hot') data.sort((x, y) => score(y) - score(x) || (new Date(y.created_at) - new Date(x.created_at)));
    if (mode === 'foryou') {
      const mine = state.profile?.topics || [], hood = state.profile?.neighborhood, week = Date.now() - 7 * 86400e3;
      const w = (p) => new Date(p.created_at).getTime() > week ? ((mine.includes(p.topic) || mine.some((t) => TOPIC_CAT[t] === p.category)) ? 2 : 0) + (p.neighborhood === (va || hood) ? 1 : 0) : 0;
      data.sort((x, y) => (w(y) - w(x)) || (new Date(y.created_at) - new Date(x.created_at)));
    }
  }
  list.innerHTML = data.map((p) => postCard(p, false)).join('');
  bindPosts(list, data);
  if (!cat && !search && !topic) injectFeedAd(list);
}
function renderRules() {
  $('#view').innerHTML = `<div class="card"><h2 class="page-title">社区守则与隐私说明</h2>
    <ol><li>友善待人，尊重不同意见，不人身攻击。</li><li>不发广告刷屏、虚假信息或违法内容。</li><li>保护隐私：不公开他人住址、电话等个人信息。</li><li>二手交易请当面验货，注意安全。</li></ol>
    <p class="muted">隐私：你的邮箱只用于登录，不会公开。你发的帖子、昵称和所在社区其他邻居可以看到。</p><p>完整内容请看 <a href="privacy.html">隐私政策</a> 和 <a href="terms.html">使用条款</a>。邻里圈对辱骂、骚扰、色情、诈骗等不良内容零容忍，收到举报后 24 小时内处理。有问题请联系 <a href="support.html">帮助与联系</a>。</p><a class="btn ghost" href="javascript:history.back()">返回</a></div>`;
}
function renderSoon(name) {
  const ic = { 小组: 'groups', 活动: 'events', 私信: 'chat', 通知: 'bell' }[name] || 'bell';
  const d = { 小组: '按兴趣加入小组，比如宝妈群、钓鱼、羽毛球。', 活动: '发布和报名社区活动、聚会、义卖。', 私信: '邻居之间一对一聊天，买二手时直接联系卖家。', 通知: '有人回复、点赞或私信你时，这里会提醒你。' }[name] || '';
  $('#view').innerHTML = `<div class="card soon-box">${icon(ic)}<h2>${esc(name)}</h2><p class="muted">${d}</p><p class="muted small">这个功能正在开发中，很快就能用了。</p><a class="btn" href="#/">回到首页</a></div>`;
}

// ================= 帖子详情 =================
async function renderPost(id) {
  const v = $('#view');
  v.innerHTML = '<p class="muted">加载中…</p>';
  const { data: p, error } = await sb.from('linli_posts').select(POST_FIELDS).eq('id', id).maybeSingle();
  if (error || !p) { v.innerHTML = '<div class="empty">找不到这个帖子，可能已经被删除了。<br><a href="#/">返回首页</a></div>'; return; }
  const mine = meId() === p.user_id;
  v.innerHTML = `<p style="margin:0 0 10px;padding:0 4px"><a href="javascript:history.back()" class="muted">← 返回</a></p>` + postCard(p, true).replace(/<\/article>$/,
    `<div class="comments"><div id="clist"></div>${state.session
      ? `<div class="row" style="margin-top:8px;align-items:flex-start">${avatar(state.profile, meId(), 'sm')}<textarea id="ctext" placeholder="写下你的留言…" style="min-height:44px;flex:1"></textarea><button class="btn" id="csend">发送</button></div>`
      : '<p class="muted"><a href="#/login">登录</a> 后可以留言</p>'}
      ${p.category === '二手' ? `<div class="row mk-acts">${p.sold ? '<span class="tag sold-tag">已售出</span>' : ''}${mine ? `<button class="btn small ${p.sold ? 'gray' : ''}" id="soldBtn">${p.sold ? '重新上架' : '标记为已售出'}</button>` : state.session ? '<button class="btn small gray" id="saveBtn">收藏商品</button><button class="btn small gray" id="dmBtn">私信卖家</button>' : ''}</div>` : ''}
      ${mine || state.isAdmin ? `<p style="text-align:right;margin:8px 0 4px"><button class="linkbtn" id="delPost">🗑 删除这个帖子${mine ? '' : '（管理员）'}</button></p>` : ''}</div></article>`);
  const sBtn = $('#soldBtn'); if (sBtn) sBtn.onclick = async () => { const { error } = await sb.from('linli_posts').update({ sold: !p.sold }).eq('id', p.id); if (error) toast(zhError(error)); else { toast(p.sold ? '已重新上架' : '已标记为售出'); renderPost(p.id); } };
  const dBtn = $('#dmBtn'); if (dBtn) dBtn.onclick = () => startDM(p.user_id, { post_id: p.id });
  const svBtn = $('#saveBtn'); if (svBtn) {
    const { data: sv } = await sb.from('linli_saved_posts').select('post_id').eq('post_id', p.id).eq('user_id', meId()).maybeSingle();
    let saved = !!sv; svBtn.textContent = T(saved ? '✓ 已收藏' : '收藏商品');
    svBtn.onclick = async () => { const r = saved ? await sb.from('linli_saved_posts').delete().eq('post_id', p.id).eq('user_id', meId()) : await sb.from('linli_saved_posts').insert({ post_id: p.id });
      if (r.error) return toast(zhError(r.error)); saved = !saved; svBtn.textContent = T(saved ? '✓ 已收藏' : '收藏商品'); toast(saved ? '已收藏，可以在"已收藏"里找到' : '已取消收藏'); };
  }
  bindPosts(v, [p]);
  if ($('#delPost')) $('#delPost').onclick = async () => {
    if (!confirm(T('确定删除这个帖子吗？'))) return;
    const { error } = await sb.from('linli_posts').delete().eq('id', p.id);
    if (error) return toast(zhError(error));
    toast('已删除'); location.hash = '#/';
  };
  if (state.session) $('#csend').onclick = async () => {
    const text = $('#ctext').value.trim();
    if (!text) return toast('留言不能为空');
    $('#csend').disabled = true;
    const { error } = await sb.from('linli_comments').insert({ post_id: p.id, content: text });
    $('#csend').disabled = false;
    if (error) return toast(zhError(error));
    $('#ctext').value = ''; loadComments(p.id);
  };
  loadComments(p.id);
}
async function loadComments(postId) {
  const box = $('#clist'); if (!box) return;
  const { data, error } = await sb.from('linli_comments').select('id,content,created_at,user_id,linli_profiles(nickname,avatar_url)')
    .eq('post_id', postId).order('created_at');
  if (error) { box.innerHTML = `<p class="muted">${esc(zhError(error))}</p>`; return; }
  const hiddenN = data.filter((c) => isBlocked(c.user_id)).length;
  const shown = data.filter((c) => !isBlocked(c.user_id));
  if (!shown.length && !hiddenN) { box.innerHTML = '<p class="muted small">还没有留言，来说第一句吧。</p>'; return; }
  box.innerHTML = (hiddenN ? `<p class="muted small">已隐藏 ${hiddenN} 条来自被屏蔽邻居的留言</p>` : '') + shown.map((c) => `<div class="comment"><a href="#/u/${c.user_id}">${avatar(c.linli_profiles, c.user_id, 'sm')}</a>
    <div class="c-body"><span class="post-meta"><a href="#/u/${c.user_id}"><b>${esc(c.linli_profiles?.nickname || '邻居')}</b></a> · ${timeAgo(c.created_at)}
    ${meId() === c.user_id || state.isAdmin ? ` · <button class="linkbtn" data-del="${c.id}">删除</button>` : ''}${state.session && meId() !== c.user_id ? ` · <button class="linkbtn" data-rep="${c.id}">举报</button>` : ''}</span>
    <p>${esc(c.content)}</p></div></div>`).join('');
  box.querySelectorAll('[data-rep]').forEach((b) => b.onclick = () => { const c = data.find((x) => x.id === +b.dataset.rep); openReport('comment', c.id, c.user_id, c.content); });
  box.querySelectorAll('[data-del]').forEach((b) => b.onclick = async () => {
    const { error } = await sb.from('linli_comments').delete().eq('id', b.dataset.del);
    if (error) return toast(zhError(error));
    loadComments(postId);
  });
}

// ================= 发帖 =================
function renderNew() {
  if (!state.session) { location.hash = '#/login'; return; }
  const v = $('#view');
  const fromCat = (sessionStorage.getItem('lastCat') || '动态');
  const files = [];
  const recBiz = JSON.parse(sessionStorage.getItem('recBiz') || 'null');
  v.innerHTML = `<div class="card panel"><h2 class="page-title">发布新帖</h2>${recBiz ? `<p class="rec-note">${icon('store', 's')} ${recBiz?.own ? '以商家身份发布' : '推荐商家'}：<b>${esc(recBiz.name)}</b></p>` : ''}
    <div class="field"><label>分类</label><div class="chips" id="pcats">
      ${CATS.slice(1).map((c) => `<button type="button" class="chip ${c.key === fromCat ? 'on' : ''}" data-k="${c.key}">${c.icon} ${c.label}</button>`).join('')}
    </div></div>
    <div class="field"><label>话题（可选）</label><select id="ptopic"><option value="">不选</option>${TOPICS.map((t) => `<option ${sessionStorage.getItem('lastTopic') === t ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
    <div class="field"><label>标题</label><input type="text" id="ptitle" maxlength="100" placeholder="一句话说清楚，比如：出九成新婴儿车"></div>
    <div id="priceField"><div class="field"><label>价格（加元，填 0 表示免费送）</label><input type="number" id="pprice" min="0" step="0.01" placeholder="例如 50"></div>
      <div class="field"><label>原价（可选，填了会显示"打折"）</label><input type="number" id="porig" min="0" step="0.01" placeholder="例如 80"></div>
      <div class="field"><label>商品分类</label><select id="pmcat">${MARKET_CATS.map((c) => `<option>${c}</option>`).join('')}</select></div></div>
    <div class="field"><label>内容</label><textarea id="pcontent" maxlength="5000" placeholder="详细说说…"></textarea></div>
    <div class="field"><label>图片（最多 6 张）</label>
      <label class="upload-btn">📷 添加图片<input type="file" id="pfiles" accept="image/*" multiple></label>
      <div class="thumbs" id="thumbs"></div></div>
    <div class="field"><label>发到哪个城市 / 地区</label>${areaPicker('phood', state.profile?.neighborhood || '', { lock: lockFor(state.profile?.neighborhood) })}</div>
    <div class="row"><button class="btn" id="psend">发布</button><a class="btn ghost" href="#/">取消</a></div></div>`;
  let category = fromCat;
  bindAreaPicker($('#view'));
  const togglePrice = () => { $('#priceField').style.display = category === '二手' ? '' : 'none'; };
  document.querySelectorAll('#pcats .chip').forEach((b) => b.onclick = () => {
    category = b.dataset.k; document.querySelectorAll('#pcats .chip').forEach((x) => x.classList.toggle('on', x === b)); togglePrice();
  });
  togglePrice();
  const drawThumbs = () => {
    $('#thumbs').innerHTML = files.map((f, i) => `<div><img src="${URL.createObjectURL(f)}" alt=""><button type="button" data-i="${i}">✕</button></div>`).join('');
    $('#thumbs').querySelectorAll('button').forEach((b) => b.onclick = () => { files.splice(+b.dataset.i, 1); drawThumbs(); });
  };
  $('#pfiles').onchange = (e) => {
    for (const f of e.target.files) { if (files.length < 6 && f.type.startsWith('image/')) files.push(f); }
    if (e.target.files.length + files.length > 6) toast('最多 6 张图片');
    e.target.value = ''; drawThumbs();
  };
  $('#psend').onclick = async () => {
    const title = $('#ptitle').value.trim(), content = $('#pcontent').value.trim();
    const neighborhood = areaValue('phood') || state.profile?.neighborhood || '未填写';
    const priceRaw = $('#pprice').value;
    if (!title) return toast('请填写标题');
    if (!content) return toast('请填写内容');
    const btn = $('#psend'); btn.disabled = true;
    try {
      const image_urls = [];
      for (let i = 0; i < files.length; i++) { btn.textContent = T(`上传图片 ${i + 1}/${files.length}…`); image_urls.push(await uploadImage(files[i])); }
      btn.textContent = T('发布中…');
      const gid = sessionStorage.getItem('postGroup');
      const row = { business_id: recBiz ? recBiz.id : null, group_id: gid ? +gid : null, category, topic: $('#ptopic').value || null, title, content, neighborhood, image_urls, price: category === '二手' && priceRaw !== '' ? Number(priceRaw) : null, orig_price: category === '二手' && $('#porig').value !== '' ? Number($('#porig').value) : null, market_cat: category === '二手' ? $('#pmcat').value : null };
      const { data, error } = await sb.from('linli_posts').insert(row).select('id').single();
      if (error) throw error;
      sessionStorage.removeItem('postGroup'); sessionStorage.removeItem('recBiz');
      toast('发布成功！'); location.hash = '#/post/' + data.id;
    } catch (e) { toast(zhError(e)); btn.disabled = false; btn.textContent = T('发布'); }
  };
}

// ================= 个人主页 =================
async function renderProfile(uid) {
  const v = $('#view');
  v.innerHTML = '<p class="muted">加载中…</p>';
  const { data: prof } = await sb.from('linli_profiles').select('*').eq('id', uid).maybeSingle();
  if (!prof) { v.innerHTML = '<div class="empty">找不到这位邻居</div>'; return; }
  const { data: posts } = await sb.from('linli_posts').select(POST_FIELDS).eq('user_id', uid).order('created_at', { ascending: false }).limit(50);
  const mine = meId() === uid;
  const likes = (posts || []).reduce((n, p) => n + (p.linli_reactions?.length || 0), 0);
  v.innerHTML = `<div class="card"><div class="profile-cover"></div>
    <div class="profile-top">${avatar(prof, uid, 'lg')}<div style="flex:1"><h2>${esc(prof.nickname)}</h2>
      <div class="muted">📍 ${esc(areaName(prof.neighborhood))} · ${new Date(prof.created_at).toLocaleDateString('zh-CN')} 加入</div></div>
      ${mine ? '<a class="btn small ghost" href="#/me">编辑资料</a>' : state.session ? `<div class="row" style="gap:6px">${isBlocked(uid) ? '' : '<button class="btn small" id="profDM">发私信</button>'}<div class="more-wrap"><button class="iconbtn more" id="profMore" aria-label="更多">${icon('dots')}</button>
        <div class="menu" id="profMenu" hidden><button id="profRep">举报这个人</button><button id="profBlk">${isBlocked(uid) ? '取消屏蔽' : '屏蔽这个人'}</button></div></div></div>` : ''}</div>
    <p style="margin:12px 0 0;white-space:pre-wrap">${prof.bio ? esc(prof.bio) : `<span class="muted">${mine ? '还没有写简介，点“编辑资料”介绍一下自己吧' : '这位邻居还没有写简介'}</span>`}</p>
    <div class="stats"><span><b>${posts?.length || 0}</b> 帖子</span><span><b>${likes}</b> 获得回应</span></div></div>
    <h3 style="margin:18px 0 10px">${mine ? '我的帖子' : 'TA 的帖子'}</h3><div id="ulist"></div>`;
  const pd = $('#profDM'); if (pd) pd.onclick = () => startDM(uid);
  if ($('#profMore')) {
    $('#profMore').onclick = (e) => { e.stopPropagation(); $('#profMenu').hidden = !$('#profMenu').hidden; document.addEventListener('click', () => { const m = $('#profMenu'); if (m) m.hidden = true; }, { once: true }); };
    $('#profRep').onclick = () => openReport('user', uid, uid, `${prof.nickname}\n${prof.bio || ''}`);
    $('#profBlk').onclick = async () => { if (isBlocked(uid)) { await unblockUser(uid); renderProfile(uid); } else blockUser(uid); };
  }
  if (!mine && isBlocked(uid)) { $('#ulist').innerHTML = '<div class="empty">你已屏蔽这位邻居，看不到 TA 的帖子。</div>'; return; }
  const ul = $('#ulist');
  if (!posts?.length) { ul.innerHTML = '<div class="empty">还没有发过帖子</div>'; return; }
  ul.innerHTML = posts.map((p) => postCard(p, false)).join('');
  bindPosts(ul, posts);
}
function renderEditProfile() {
  if (!state.session) { location.hash = '#/login'; return; }
  const p = state.profile || {};
  let newAvatar = null;
  $('#view').innerHTML = `<div class="card panel"><h2 class="page-title">编辑资料</h2>
    <div class="row" style="margin-bottom:14px"><span id="avPrev">${avatar(p, meId(), 'lg')}</span>
      <label class="upload-btn">更换头像<input type="file" id="mavatar" accept="image/*"></label></div>
    <div class="field"><label>昵称</label><input type="text" id="mnick" maxlength="20" value="${esc(p.nickname || '')}"></div>
    <div class="field"><label>所在城市 / 地区</label>${areaPicker('mhood', p.neighborhood || '')}</div>
    <div class="field"><label>个人简介</label><textarea id="mbio" maxlength="300" placeholder="比如：住在这里 5 年了，喜欢做饭和遛狗">${esc(p.bio || '')}</textarea></div>
    <p class="muted small">登录邮箱：${esc(state.session.user.email || '')}（只有你自己看得到）</p>
    <div class="row"><button class="btn" id="msave">保存</button><a class="btn ghost" href="#/u/${meId()}">取消</a></div>
    <p class="muted small" style="margin-top:18px"><a href="privacy.html">隐私政策</a> · <a href="terms.html">使用条款</a> · <a href="#/rules">社区守则</a></p>
    <div class="danger-zone"><h3>删除账号</h3>
      <p class="muted small">删除后，你在邻里圈的资料、帖子、评论、私信、收藏、活动和商家页面都会被永久删除，无法恢复。</p>
      <div class="field"><label>如果确定要删除，请在下面输入“删除”两个字</label><input type="text" id="delWord" autocomplete="off" placeholder="删除"></div>
      <button class="btn danger" id="delAcct" disabled>永久删除我的账号</button></div></div>`;
  $('#delWord').oninput = (e) => { $('#delAcct').disabled = !['删除', '刪除'].includes(e.target.value.trim()); };
  $('#delAcct').onclick = async () => {
    if (!confirm(T('最后确认：永久删除你的邻里圈账号和所有内容？'))) return;
    const b = $('#delAcct'); b.disabled = true;
    await forgetPush(sb);
    const { error } = await sb.rpc('linli_delete_my_account');
    if (error) { b.disabled = false; return toast(zhError(error)); }
    await sb.auth.signOut(); state.profile = null;
    toast('你的账号已删除'); location.hash = '#/';
  };
  bindAreaPicker($('#view'));
  $('#mavatar').onchange = (e) => {
    const f = e.target.files[0]; if (!f) return;
    newAvatar = f; $('#avPrev').innerHTML = `<img class="avatar lg" src="${URL.createObjectURL(f)}" alt="">`;
  };
  $('#msave').onclick = async () => {
    const nickname = $('#mnick').value.trim(), neighborhood = areaValue('mhood'), bio = $('#mbio').value.trim();
    if (!nickname || !neighborhood) return toast('昵称和城市 / 地区都要填');
    const btn = $('#msave'); btn.disabled = true;
    try {
      const upd = { nickname, neighborhood, bio: bio || null };
      if (newAvatar) upd.avatar_url = await uploadImage(newAvatar, 400);
      const { error } = await sb.from('linli_profiles').update(upd).eq('id', meId());
      if (error) throw error;
      await loadProfile(); toast('已保存'); location.hash = '#/u/' + meId();
    } catch (e) { toast(zhError(e)); btn.disabled = false; }
  };
}

// ================= 登录 / 注册 =================
function renderLogin() {
  $('#view').innerHTML = `<div class="card panel"><h2 class="page-title">登录</h2>${socialBlock()}
    <div class="field"><label>邮箱</label><input type="email" id="lemail" autocomplete="email"></div>
    <div class="field"><label>密码</label><input type="password" id="lpass" autocomplete="current-password"></div>
    <div class="row"><button class="btn" id="lgo">登录</button><span class="muted">还没有账号？<a href="#/signup">注册</a></span></div>
    <p style="margin:12px 0 0"><a href="#/forgot" class="forgot-a">忘记密码？</a></p></div>`;
  fillSocial($('#view'));
  $('#lgo').onclick = async () => {
    $('#lgo').disabled = true;
    const { error } = await sb.auth.signInWithPassword({ email: $('#lemail').value.trim(), password: $('#lpass').value });
    $('#lgo').disabled = false;
    if (error) return toast(zhError(error));
    toast('欢迎回来！'); location.hash = '#/';
  };
}
function renderForgot() {
  $('#view').innerHTML = `<div class="card panel"><h2 class="page-title">忘记密码</h2>
    <p class="muted">输入你注册用的邮箱，我们会给你发一封邮件。点邮件里的链接，就可以设置新密码。</p>
    <div class="field"><label>邮箱</label><input type="email" id="femail" autocomplete="email"></div>
    <div class="row"><button class="btn" id="fgo">发送重置邮件</button><a class="muted" href="#/">返回</a></div><div id="fdone"></div></div>`;
  $('#fgo').onclick = async () => {
    const email = $('#femail').value.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) return toast('请填写正确的邮箱');
    $('#fgo').disabled = true;
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    $('#fgo').disabled = false;
    if (error) return toast(/rate limit|security purposes/i.test(error.message) ? '发送太频繁了，请过一会儿再试' : zhError(error));
    $('#fdone').innerHTML = `<div class="okbox">📧 邮件已发出，请打开 <b>${esc(email)}</b> 的邮箱查收（几分钟内到达，也看看垃圾邮件）。点邮件里的链接，就会回到这里设置新密码。</div>`;
  };
}
function renderReset() {
  if (!state.session) {
    $('#view').innerHTML = `<div class="card panel"><h2 class="page-title">设置新密码</h2>
      <p class="muted">${AUTH_ERR ? '这个重置链接已经过期或用过了。' : '请先点重置邮件里的链接。'}请重新发送一封重置邮件。</p><a class="btn" href="#/forgot">重新发送</a></div>`;
    return;
  }
  $('#view').innerHTML = `<div class="card panel"><h2 class="page-title">设置新密码</h2>
    <p class="muted">账号：${esc(state.session.user.email)}</p>
    <div class="field"><label>新密码（至少 6 位）</label><input type="password" id="np1" autocomplete="new-password"></div>
    <div class="field"><label>再输入一次</label><input type="password" id="np2" autocomplete="new-password"></div>
    <button class="btn" id="npGo">保存新密码</button></div>`;
  $('#npGo').onclick = async () => {
    const a = $('#np1').value, b = $('#np2').value;
    if (a.length < 6) return toast('密码至少需要 6 位');
    if (a !== b) return toast('两次输入的密码不一样');
    $('#npGo').disabled = true;
    const { error } = await sb.auth.updateUser({ password: a });
    $('#npGo').disabled = false;
    if (error) return toast(/different from the old/i.test(error.message) ? '新密码不能和旧密码一样' : zhError(error));
    sessionStorage.removeItem('pwReset');
    toast('新密码已保存，以后用新密码登录'); location.hash = '#/';
  };
}
function renderSignup() {
  $('#view').innerHTML = `<div class="card panel"><h2 class="page-title">加入邻里圈</h2>${socialBlock()}
    <div class="field"><label>昵称</label><input type="text" id="snick" maxlength="20" placeholder="邻居们怎么称呼你"></div>
    <div class="field"><label>所在城市 / 地区</label>${areaPicker('shood', sessionStorage.getItem('hood') || '')}</div>
    <div class="field"><label>邮箱</label><input type="email" id="semail" autocomplete="email"></div>
    <div class="field"><label>密码（至少 6 位）</label><input type="password" id="spass" autocomplete="new-password"></div>
    <div class="row"><button class="btn" id="sgo">注册</button><span class="muted">已有账号？<a href="#/login">登录</a></span></div></div>`;
  fillSocial($('#view')); bindAreaPicker($('#view'));
  $('#sgo').onclick = async () => {
    const nickname = $('#snick').value.trim(), neighborhood = areaValue('shood');
    if (!nickname) return toast('请填写昵称');
    if (!neighborhood) return toast('请选择所在城市 / 地区');
    $('#sgo').disabled = true;
    const { data, error } = await sb.auth.signUp({
      email: $('#semail').value.trim(), password: $('#spass').value,
      options: { data: { nickname, neighborhood }, emailRedirectTo: location.origin + location.pathname },
    });
    $('#sgo').disabled = false;
    if (error) return toast(zhError(error));
    if (data.session) { toast('注册成功！'); location.hash = '#/'; }
    else $('#view').innerHTML = `<div class="card panel"><h2>📧 快完成了！</h2><p>我们给你的邮箱发了一封确认邮件，点击邮件里的链接就能完成注册。</p><p class="muted">没收到的话，看看垃圾邮件文件夹。</p></div>`;
  };
}

// ================= 商家页面 =================
const BIZ_CATS = ['餐饮美食', '超市杂货', '奶茶甜品', '装修维修', '搬家运输', '清洁家政', '汽车服务', '美容美发', '健康医疗', '教育培训', '房产地产', '法律会计', '保险理财', '宠物服务', '摄影婚庆', '电脑手机', '其他'];
const BIZ_ALL_CATS = ["中餐馆", "粤菜馆", "川菜馆", "湘菜馆", "东北菜馆", "上海菜馆", "台湾菜馆", "港式茶餐厅", "早茶点心", "火锅店", "烧烤店", "麻辣烫", "面馆", "饺子馆", "包子铺", "粥店", "小吃店", "日本料理", "寿司店", "韩国料理", "越南粉店", "泰国菜", "印度菜", "意大利餐厅", "法国餐厅", "墨西哥餐厅", "披萨店", "汉堡快餐", "西餐厅", "素食餐厅", "清真餐厅", "自助餐", "奶茶店", "咖啡馆", "甜品店", "面包店", "蛋糕店", "冰淇淋店", "酒吧", "外卖送餐", "私房菜", "宴会酒席", "餐饮外烩", "中超亚洲超市", "超市杂货", "水果店", "生鲜肉铺", "海鲜店", "便利店", "烟酒店", "茶叶店", "保健品店", "中药店", "药房", "礼品店", "花店", "服装店", "鞋店", "饰品配件", "珠宝首饰", "眼镜店", "化妆品店", "母婴用品", "玩具店", "书店文具", "家具店", "家居用品", "五金建材", "电器店", "手机店", "电脑维修", "手机维修", "二手店", "典当行", "装修公司", "室内设计", "水管工", "电工", "暖通空调", "冷气维修", "屋顶维修", "地板安装", "油漆粉刷", "木工", "门窗安装", "车库门维修", "家电维修", "锁匠", "园艺绿化", "铲雪服务", "除虫灭鼠", "泳池维护", "清洁家政", "地毯清洗", "搬家公司", "货运物流", "仓储", "垃圾清运", "保安监控", "汽车维修", "汽车保养", "汽车美容", "洗车", "轮胎店", "汽车钣金喷漆", "二手车行", "新车经销商", "驾校", "拖车救援", "汽车租赁", "代驾", "美发店", "美甲店", "美容院", "按摩推拿", "足疗", "纹绣", "SPA", "健身房", "瑜伽馆", "舞蹈室", "武术馆", "游泳馆", "家庭医生诊所", "牙科诊所", "中医诊所", "针灸诊所", "推拿理疗", "物理治疗", "脊椎矫正", "眼科验光", "听力中心", "心理咨询", "宠物医院", "宠物美容", "宠物寄养", "遛狗服务", "养老院", "居家护理", "补习班", "课后托管", "幼儿园", "托儿所", "早教中心", "语言学校", "英语培训", "中文学校", "音乐培训", "美术培训", "编程培训", "留学咨询", "驾驶培训", "成人教育", "体育培训", "地产经纪", "房屋贷款", "物业管理", "租房中介", "房屋验收", "律师事务所", "移民咨询", "会计师", "报税服务", "保险代理", "理财规划", "银行", "换汇", "翻译公证", "签证代办", "摄影工作室", "婚纱摄影", "婚庆策划", "活动策划", "打印复印", "广告设计", "网站开发", "网络营销", "印刷", "招牌制作", "裁缝改衣", "干洗店", "洗衣店", "修鞋配钥匙", "钟表维修", "旅行社", "机票代理", "酒店民宿", "KTV", "棋牌室", "桌游室", "电影院", "游乐场", "农场采摘", "宗教场所", "社区中心", "非营利组织", "其他服务"].sort((a, b) => a.localeCompare(b, 'zh-Hans-CN-u-co-pinyin'));
const BIZ_DEMO_PHOTO = 'https://images.unsplash.com/photo-1753161029695-f1d1e6881257?auto=format&fit=crop&w=720&q=70';
const BIZ_FIELDS = 'id,owner_id,source,claimed_at,name,category,categories,description,show_address,neighborhood,phone,website,cover_url,views,created_at,lat,lon,linli_business_faves(user_id)';
function bizShell(inner, opts = {}) {
  document.body.classList.add('is-onboard');
  const n = opts.steps || 0, cur = opts.step || 0;
  $('#view').innerHTML = `<div class="bz">
    <div class="bz-head">${opts.back ? `<button class="rbtn" id="bzBack" aria-label="返回">${icon('left')}</button>` : '<span class="rbtn-ph"></span>'}
      <div class="bz-bars">${n ? Array.from({ length: n }, (_, i) => `<span class="${i < cur - 1 ? 'on' : ''}"></span>`).join('') : ''}</div>
      <button class="rbtn" id="bzClose" aria-label="关闭">${icon('x')}</button></div>
    <div class="bz-body">${inner}</div></div>`;
  $('#bzClose').onclick = () => { sessionStorage.removeItem('bizDraft'); location.hash = '#/c/商家推荐'; };
  if (opts.back) $('#bzBack').onclick = opts.back;
}
function bizArt() {
  return `<div class="bz-art" aria-hidden="true">
    <div class="ba-dash"><div class="ba-hi">${icon('store', 's')} 你好，小林服装店</div>
      <b>你的口碑</b><div class="ba-stats"><div><b>24</b><span>收藏</span></div><div><b>12</b><span>提及</span></div></div>
      <div class="ba-views">↗ <b>436</b> 次浏览</div><hr>
      <small>保持互动</small><b>回复邻居</b>
      <div class="ba-note">${icon('check', 's')}<div><b>陈先生</b><br>收藏了你的商家<br><span>1 小时前</span></div></div></div>
    <div class="ba-card"><div class="ba-photo" style="background-image:url('${BIZ_DEMO_PHOTO}')"><span class="ba-logo">${icon('store', 's')}</span><b>小林服装店</b><em>${icon('comment', 's')} 123</em></div>
      <div class="ba-btns"><span class="on">收藏 ${icon('heart', 's')}</span><span>私信 ${icon('chat', 's')}</span><span>电话 ${icon('phone', 's')}</span></div></div></div>`;
}
function renderBizClaim() {
  if (!state.session) { toast('请先登录或注册'); location.hash = '#/'; return; }
  const d = JSON.parse(sessionStorage.getItem('bizDraft') || '{}');
  bizShell(`<h1>认领你的邻里圈商家页面</h1>
    <p class="bz-sub">商家主页、数据面板和各种商家工具，全都在一个地方。</p>
    <p class="bz-sub2">让附近的邻居认识你、收藏你、推荐你。</p>
    ${bizArt()}
    <div class="ob-field bz-in"><input id="bzName" maxlength="60" placeholder=" " value="${esc(d.name || '')}"><label for="bzName">商家名称</label></div>
    <p class="bz-free">免费 · 5 分钟搞定 · 无需信用卡</p>
    <button class="btn bz-go" id="bzGo" disabled>免费创建商家页面</button>`);
  const inp = $('#bzName'), go = $('#bzGo');
  go.insertAdjacentHTML('beforebegin', '<div id="bzFound"></div>');
  let st = 0, seq = 0;
  const find = () => { clearTimeout(st); const q = inp.value.trim(); if (q.length < 2) { $('#bzFound').innerHTML = ''; return; }
    st = setTimeout(async () => { const my = ++seq;
      const { data } = await sb.from('linli_businesses').select('id,name,category').is('owner_id', null).ilike('name', `%${q.replace(/[%_,()]/g, ' ')}%`).limit(5);
      if (my !== seq || !$('#bzFound')) return;
      $('#bzFound').innerHTML = data?.length ? `<div class="bz-found"><b>你的店可能已经在邻里圈上了，点一下直接认领，不用重新填：</b>${data.map((x) => `<a href="#/b/${x.id}/claim">${icon('store', 's')} ${esc(x.name)}<span>${esc(x.category || '')}</span></a>`).join('')}</div>` : ''; }, 350); };
  const upd = () => { go.disabled = !inp.value.trim(); }; upd();
  inp.oninput = () => { upd(); find(); }; find();
  inp.onkeydown = (e) => { if (e.key === 'Enter' && !go.disabled) go.click(); };
  go.onclick = () => { d.name = inp.value.trim(); sessionStorage.setItem('bizDraft', JSON.stringify(d)); location.hash = '#/biz/new/1'; };
}
// 认领已有（导入的）商家：留下联系方式，管理员打店里公开电话核实后通过
async function renderBizClaimForm(id) {
  if (!state.session) { sessionStorage.setItem('afterLogin', `/b/${id}/claim`); toast('请先登录或注册'); location.hash = '#/'; return; }
  const { data: b } = await sb.from('linli_businesses').select('id,name,owner_id,category,phone').eq('id', id).maybeSingle();
  if (!b) { $('#view').innerHTML = '<div class="card empty">找不到这个商家</div>'; return; }
  if (b.owner_id) { $('#view').innerHTML = `<div class="card empty">这家店已经有店主了。<a href="#/b/${b.id}" style="color:var(--brand)">回到商家页面</a></div>`; return; }
  let file = null;
  bizShell(`<h1>认领「${esc(b.name)}」</h1>
    <p class="bz-sub">为了防止别人冒认，我们会打这家店公开的电话${b.phone ? `（${esc(b.phone)}）` : ''}核实一下。</p>
    <div class="ob-field bz-in"><input id="clName" maxlength="60" placeholder=" " value="${esc(state.profile?.nickname && state.profile.nickname !== '新邻居' ? state.profile.nickname : '')}"><label for="clName">你的称呼（例如：王先生）</label></div>
    <div class="ob-field bz-in"><input id="clPhone" type="tel" maxlength="40" placeholder=" "><label for="clPhone">联系你的电话</label></div>
    <div class="ob-field bz-in"><select id="clRole"><option value="店主">我是店主</option><option value="经理">我是经理 / 负责人</option><option value="其他">其他（请在备注里说明）</option></select></div>
    <div class="ob-field bz-in"><textarea id="clNote" maxlength="500" placeholder=" " rows="3"></textarea><label for="clNote">备注（选填，例如方便接电话的时间）</label></div>
    <label class="bz-photo" id="clProofBox">${icon('photo')}<span>上传证明照片（选填，不上传也能提交：名片、营业执照或店内照片都可以，有的话审核更快）</span><input type="file" id="clProof" accept="image/*" hidden></label>
    <p class="bz-terms">提交即表示你确认自己是这家店的店主或已获授权管理，冒认他人商家会被封号。</p>
    <button class="btn bz-go small-go" id="clGo" disabled>提交认领申请</button>`, { back: () => { location.hash = `#/b/${b.id}`; } });
  const go = $('#clGo');
  const upd = () => { go.disabled = !$('#clName').value.trim() || $('#clPhone').value.replace(/\D/g, '').length < 7; };
  ['#clName', '#clPhone'].forEach((s) => $(s).addEventListener('input', upd)); upd();
  $('#clProof').onchange = (e) => { file = e.target.files[0] || null; if (file) $('#clProofBox').innerHTML = `<img src="${URL.createObjectURL(file)}" alt="">`; };
  go.onclick = async () => {
    go.disabled = true; go.textContent = T('正在提交…');
    try {
      const proof_url = file ? await uploadImage(file, 1600) : null;
      const { error } = await sb.from('linli_biz_claims').insert({ business_id: b.id, contact_name: $('#clName').value.trim(), contact_phone: $('#clPhone').value.trim(), role: $('#clRole').value, note: $('#clNote').value.trim() || null, proof_url });
      if (error) throw error;
      toast('申请已提交，核实后会通知你'); location.hash = `#/b/${b.id}`;
    } catch (e) { toast(/duplicate|unique/i.test(e.message || '') ? '你已经提交过申请，正在审核中' : zhError(e)); go.disabled = false; go.textContent = T('提交认领申请'); }
  };
}
// 创建流程：每一步一页
const BIZ_STEPS = [
  { key: 'phone', h: '添加电话号码', sub: '方便邻居直接打电话给你的商家。', html: (d) => `<div class="ob-field bz-in"><input id="bzPhone" type="tel" maxlength="40" placeholder=" " value="${esc(d.phone || '')}"><label for="bzPhone">商家电话</label></div>`,
    ok: () => $('#bzPhone').value.replace(/\D/g, '').length >= 7, save: (d) => { d.phone = $('#bzPhone').value.trim(); } },
  { key: 'cats', h: '选择最能描述你商家的类别', sub: '帮助附近的邻居找到合适的商家。', html: (d) => `<p class="bz-sub2" style="margin-top:-4px">最多选择 10 个类别</p>
      <div class="bz-sel" id="bzSel"></div>
      <div class="ob-field bz-in bz-search"><input id="bzQ" placeholder=" " autocomplete="off"><label for="bzQ">搜索类别</label><button type="button" class="bz-clear" id="bzClr" aria-label="清空">${icon('x', 's')}</button>
        <div class="bz-dd" id="bzDD" hidden></div></div>`,
    bind: (d, upd) => {
      d.categories = d.categories || [];
      const q = $('#bzQ'), dd = $('#bzDD');
      const drawSel = () => { $('#bzSel').innerHTML = d.categories.map((c, i) => `<span class="bz-chip">${esc(c)}<button type="button" data-i="${i}" aria-label="移除">${icon('x', 's')}</button></span>`).join('');
        $('#bzSel').querySelectorAll('button').forEach((b) => b.onclick = () => { d.categories.splice(+b.dataset.i, 1); drawSel(); drawDD(); upd(); }); };
      const drawDD = () => {
        const t = q.value.trim().toLowerCase();
        const list = BIZ_ALL_CATS.filter((c) => !d.categories.includes(c) && (!t || c.toLowerCase().includes(t) || T(c).includes(q.value.trim())));
        dd.innerHTML = list.length ? list.map((c) => `<button type="button" data-c="${esc(c)}">${esc(c)}</button>`).join('') : `<p class="muted" style="padding:10px 16px;margin:0">没有找到，可以选"其他服务"</p>`;
        dd.querySelectorAll('button').forEach((b) => b.onmousedown = (e) => { e.preventDefault();
          if (d.categories.length >= 10) { toast('最多选择 10 个类别'); return; }
          d.categories.push(b.dataset.c); q.value = ''; drawSel(); drawDD(); upd(); });
      };
      q.onfocus = () => { dd.hidden = false; drawDD(); };
      q.onblur = () => setTimeout(() => { dd.hidden = true; }, 150);
      q.oninput = drawDD;
      $('#bzClr').onclick = () => { q.value = ''; q.focus(); drawDD(); };
      drawSel();
    },
    ok: (d) => (d.categories || []).length > 0, save: (d) => { d.category = (d.categories || [])[0] || null; } },
  { key: 'where', h: '你的商家在哪里？', sub: '添加地址，方便附近的邻居找到你。', html: (d) => `
      <div class="ob-field bz-in bz-search"><input id="bzAddr" maxlength="200" placeholder=" " autocomplete="off" value="${esc(d.address || '')}"><label for="bzAddr">商家地址</label>
        <div class="bz-dd" id="bzAddrDD" hidden></div></div>
      <label class="bz-check"><span>在页面上显示地址</span><input type="checkbox" id="bzShow" ${d.show_address === false ? '' : 'checked'}></label>
      <label class="bz-travel">${icon('car')}<span>我上门服务</span><input type="checkbox" id="bzTravel" ${d.travels ? 'checked' : ''}><i class="sw"></i></label>
      <label class="bz-area ${d.travels ? '' : 'off'}" id="bzAreaBox"><select id="bzArea" ${d.travels ? '' : 'disabled'}>
        <option value="">服务范围</option>${[5, 10, 25, 50, 100].map((k) => `<option value="${k}" ${+d.service_km === k ? 'selected' : ''}>${k} 公里以内</option>`).join('')}</select>${icon('right', 's')}</label>
      <p class="bz-hint">设置你愿意为一单生意跑多远</p>
      <p class="bz-terms">继续即表示你确认自己是这家商家的店主或已获授权管理此页面，并同意邻里圈的<a href="#/rules" target="_blank">社区守则</a>和<a href="#/rules" target="_blank">商家使用条款</a>。</p>`,
    bind: (d, upd) => {
      const a = $('#bzAddr'), dd = $('#bzAddrDD'); let t = 0, seq = 0;
      a.oninput = () => { d.picked = null; clearTimeout(t); const q = a.value.trim(); if (q.length < 3) { dd.hidden = true; return; }
        t = setTimeout(async () => { const my = ++seq;
          try { const r = await suggest(q, 6).then((l) => l.filter((x, i) => l.findIndex((y) => shortAddr(y) === shortAddr(x)) === i).slice(0, 5));
            if (my !== seq) return;
            dd.innerHTML = r.map((x, i) => `<button type="button" data-i="${i}">${icon('pin', 's')} ${esc(shortAddr(x))}</button>`).join('');
            dd.hidden = !r.length;
            dd.querySelectorAll('button').forEach((b) => b.onmousedown = (e) => { e.preventDefault(); const x = r[+b.dataset.i];
              a.value = shortAddr(x); d.picked = { hood: areaFrom(x.address), lat: x.lat, lon: x.lon }; dd.hidden = true; upd(); });
          } catch { /* 地址搜索失败时允许手动填写 */ } }, 500); };
      a.onblur = () => setTimeout(() => { dd.hidden = true; }, 150);
      $('#bzTravel').onchange = (e) => { const on = e.target.checked; $('#bzAreaBox').classList.toggle('off', !on); $('#bzArea').disabled = !on; upd(); };
      $('#bzArea').onchange = upd;
    },
    ok: () => !!$('#bzAddr').value.trim() && (!$('#bzTravel').checked || !!$('#bzArea').value),
    save: (d) => { d.address = $('#bzAddr').value.trim(); d.show_address = $('#bzShow').checked; d.travels = $('#bzTravel').checked; d.service_km = d.travels ? +$('#bzArea').value || null : null;
      d.neighborhood = d.picked?.hood || d.neighborhood || state.profile?.neighborhood || null; },
    last: true, cta: '创建页面' },
];
function renderBizNew(step) {
  if (!state.session) { location.hash = '#/'; return; }
  const d = JSON.parse(sessionStorage.getItem('bizDraft') || '{}');
  if (!d.name) { location.hash = '#/biz/claim'; return; }
  const s = BIZ_STEPS[step - 1]; if (!s) { location.hash = '#/biz/claim'; return; }
  bizShell(`<h1>${s.h}</h1><p class="bz-sub">${s.sub}</p>${s.html(d)}
    <button class="btn bz-go small-go" id="bzNext" disabled>${s.cta || '继续'}</button>`,
    { steps: BIZ_STEPS.length, step, back: () => { s.save(d); sessionStorage.setItem('bizDraft', JSON.stringify(d)); location.hash = step > 1 ? `#/biz/new/${step - 1}` : '#/biz/claim'; } });
  const btn = $('#bzNext');
  const upd = () => { btn.disabled = !s.ok(d); };
  $('#view').querySelectorAll('input,textarea').forEach((i) => i.addEventListener('input', upd));
  s.bind && s.bind(d, upd); upd();
  $('#view').querySelector('.bz-body input:not([type=file]),.bz-body textarea')?.focus();
  btn.onclick = async () => {
    s.save(d); sessionStorage.setItem('bizDraft', JSON.stringify(d));
    if (!s.last) { location.hash = `#/biz/new/${step + 1}`; return; }
    btn.disabled = true; btn.textContent = T('正在创建…');
    try {
      const cover_url = renderBizNew._file ? await uploadImage(renderBizNew._file, 1600) : null;
      const row = { name: d.name, phone: d.phone || null, category: d.category, categories: d.categories || [], show_address: d.show_address !== false, travels: !!d.travels, service_km: d.service_km || null, address: d.address || null, neighborhood: d.neighborhood, description: d.description || null, website: d.website || null, cover_url };
      let pos = d.picked && d.picked.lat != null ? d.picked : null;
      if (!pos && d.address) { try { pos = (await lookupOnce(d.address, 1))[0] || null; } catch { pos = null; } }
      if (pos) { row.lat = +pos.lat; row.lon = +pos.lon; }
      const { data, error } = await sb.from('linli_businesses').insert(row).select('id').single();
      if (error) throw error;
      renderBizNew._file = null; sessionStorage.removeItem('bizDraft');
      state.myBiz = null; toast('商家页面创建好了！'); location.hash = `#/ba/${data.id}`;
    } catch (e) { toast(zhError(e)); btn.disabled = false; btn.textContent = T(s.cta || '继续'); }
  };
}
function bizThumb(b) {
  return b.cover_url ? `<img src="${esc(b.cover_url)}" alt="" loading="lazy">` : `<span class="bt-ph">${esc(b.name.slice(0, 1))}</span>`;
}
function bizMini(b) {
  return `<a class="bmini" href="#/b/${b.id}">${bizThumb(b)}<div><b>${esc(b.name)}</b><span>${esc(b.category || '')}${b.neighborhood ? ' · ' + esc(areaName(b.neighborhood)) : ''}</span>
    <span>${icon('heart', 's')} ${b.linli_business_faves?.length || 0} 位邻居收藏</span></div></a>`;
}
async function bizStrip() {
  const { data } = await sb.from('linli_businesses').select(BIZ_FIELDS).not('owner_id', 'is', null).order('created_at', { ascending: false }).limit(12);
  const list = data || [];
  if (list.length < 12) { const { data: more } = await sb.from('linli_businesses').select(BIZ_FIELDS).is('owner_id', null).not('cover_url', 'is', null).limit(12 - list.length); list.push(...(more || [])); }
  return `<div class="card bstrip"><div class="bs-head"><b>本地商家</b><a class="btn small ghost" href="#/biz/claim">${icon('plus', 's')}创建商家页面</a></div>
    ${list.length ? `<div class="bs-row">${list.map(bizMini).join('')}</div>` : '<p class="muted small" style="margin:4px 0 0">还没有商家页面，有生意的邻居快来创建第一个吧！</p>'}</div>`;
}
async function renderBizEdit(id) {
  const v = $('#view');
  const { data: b } = await sb.from('linli_businesses').select(BIZ_FIELDS).eq('id', id).maybeSingle();
  if (!b || b.owner_id !== meId()) { v.innerHTML = '<div class="card empty">只有店主才能编辑这个商家页面</div>'; return; }
  b.address = (await sb.rpc('linli_biz_address', { bid: b.id })).data || '';
  let file = null;
  v.innerHTML = `<div class="card panel"><h2 class="page-title">编辑商家资料</h2>
    ${b.source && b.claimed_at ? '<div class="bz-found" style="margin-bottom:14px"><b>恭喜，认领成功！</b>下面的资料是我们先从公开地图资料帮你填好的，请看一下：没问题直接点「保存」，有不对的地方改一下再保存。</div>' : ''}
    <div class="field"><label>商家名称</label><input id="eName" maxlength="60" value="${esc(b.name)}"></div>
    <div class="field"><label>类别（最多 10 个）</label><div class="tchips" id="eCats">${(b.categories || []).map((c) => `<button type="button" class="tchip on" data-c="${esc(c)}">${esc(c)} ✕</button>`).join('')}</div>
      <select id="eAdd" style="margin-top:8px"><option value="">+ 添加类别</option>${BIZ_ALL_CATS.map((c) => `<option>${c}</option>`).join('')}</select></div>
    <div class="field"><label>电话</label><input id="ePhone" maxlength="40" value="${esc(b.phone || '')}"></div>
    <div class="field"><label>地址</label><input id="eAddr" maxlength="200" value="${esc(b.address || '')}"></div>
    <div class="field"><label>所在城市 / 地区</label>${areaPicker('eHood', b.neighborhood || '', { lock: lockFor(b.neighborhood) })}</div>
    <div class="field"><label>网站或微信号</label><input id="eWeb" maxlength="200" value="${esc(b.website || '')}"></div>
    <div class="field"><label>简介</label><textarea id="eDesc" maxlength="2000">${esc(b.description || '')}</textarea></div>
    <div class="field"><label>封面照片</label><label class="bz-photo" id="ePhotoBox">${b.cover_url ? `<img src="${esc(b.cover_url)}" alt="">` : `${icon('photo')}<span>上传封面照片</span>`}<input type="file" id="ePhoto" accept="image/*" hidden></label></div>
    <div class="row"><button class="btn" id="eSave">保存</button><a class="btn ghost" href="#/b/${b.id}">取消</a></div></div>`;
  bindAreaPicker($('#view'));
  let cats = [...(b.categories || [])];
  const drawCats = () => { $('#eCats').innerHTML = cats.map((c, i) => `<button type="button" class="tchip on" data-i="${i}">${esc(c)} ✕</button>`).join(''); $('#eCats').querySelectorAll('button').forEach((x) => x.onclick = () => { cats.splice(+x.dataset.i, 1); drawCats(); }); };
  drawCats();
  $('#eAdd').onchange = (e) => { const c = e.target.value; e.target.value = ''; if (!c || cats.includes(c)) return; if (cats.length >= 10) return toast('最多选择 10 个类别'); cats.push(c); drawCats(); };
  $('#ePhoto').onchange = (e) => { file = e.target.files[0] || null; if (file) { $('#ePhotoBox').innerHTML = `<img src="${URL.createObjectURL(file)}" alt="">`; } };
  $('#eSave').onclick = async () => {
    const name = $('#eName').value.trim(); if (!name) return toast('请填写商家名称');
    const btn = $('#eSave'); btn.disabled = true;
    try {
      if (!cats.length) { btn.disabled = false; return toast('至少选择 1 个类别'); }
      const row = { name, category: cats[0], categories: cats, phone: $('#ePhone').value.trim() || null, address: $('#eAddr').value.trim() || null, neighborhood: areaValue('eHood') || null, website: $('#eWeb').value.trim() || null, description: $('#eDesc').value.trim() || null };
      if (file) row.cover_url = await uploadImage(file, 1600);
      if (row.address && (row.address !== b.address || !hasPos(b))) { try { const g = (await lookupOnce(row.address, 1))[0]; if (g) { row.lat = +g.lat; row.lon = +g.lon; } } catch { /* 查不到就不更新地图位置 */ } }
      if (!row.address) { row.lat = null; row.lon = null; }
      const { error } = await sb.from('linli_businesses').update(row).eq('id', id);
      if (error) throw error;
      toast('已保存'); location.hash = `#/b/${id}`;
    } catch (e) { toast(zhError(e)); btn.disabled = false; }
  };
}
async function renderBiz(id) {
  const v = $('#view');
  v.innerHTML = '<p class="muted">加载中…</p>';
  const { data: b, error } = await sb.from('linli_businesses').select(BIZ_FIELDS).eq('id', id).maybeSingle();
  if (error || !b) { v.innerHTML = '<div class="card empty">找不到这个商家</div>'; return; }
  sb.rpc('linli_biz_view', { bid: id });
  b.address = (await sb.rpc('linli_biz_address', { bid: b.id })).data || '';
  const mine = !!b.owner_id && b.owner_id === meId();
  const unclaimed = !b.owner_id;
  const myClaim = unclaimed && state.session ? (await sb.from('linli_biz_claims').select('id,status').eq('business_id', id).eq('user_id', meId()).order('created_at', { ascending: false }).limit(1)).data?.[0] : null;
  const faved = !!b.linli_business_faves?.some((f) => f.user_id === meId());
  const faves = b.linli_business_faves?.length || 0;
  const { data: recs, count: mentions } = await sb.from('linli_posts').select(POST_FIELDS, { count: 'exact' }).eq('business_id', id).order('created_at', { ascending: false }).limit(30);
  const web = b.website ? (/^https?:\/\//.test(b.website) ? `<a href="${esc(b.website)}" target="_blank" rel="noopener">${esc(b.website)}</a>` : esc(b.website)) : '';
  v.innerHTML = `${mine ? `<div class="card bdash"><div class="ba-hi">${icon('store', 's')} 你好，${esc(b.name)}</div><b>你的口碑</b>
      <div class="ba-stats"><div><b>${faves}</b><span>收藏</span></div><div><b>${mentions || 0}</b><span>提及</span></div><div><b>${b.views + 1}</b><span>浏览</span></div></div>
      <p class="muted small" style="margin:8px 0 0">把这个页面分享给老顾客，请他们在邻里圈推荐你，口碑会越来越好。</p></div>` : ''}
    <div class="card bpage">
      <div class="bp-cover" ${b.cover_url ? `style="background-image:url('${esc(b.cover_url)}')"` : ''}>
        <button class="rbtn sm" onclick="history.back()" aria-label="返回">${icon('left')}</button>
        ${unclaimed ? '<span class="bp-unclaimed">待认领</span>' : ''}<div class="bp-name"><span class="ba-logo">${icon('store', 's')}</span><h1>${esc(b.name)}</h1>
          <div>${esc((b.categories?.length ? b.categories.slice(0, 3) : [b.category || '']).join(' · '))}${b.neighborhood ? ' · ' + esc(areaName(b.neighborhood)) : ''}</div></div></div>
      <div class="ba-btns bp-btns">
        <button class="${faved ? 'on' : ''}" id="bpFave">${faved ? '已收藏' : '收藏'} ${icon('heart', 's')} <em>${faves}</em></button>
        ${unclaimed ? '' : `<button id="bpMsg">私信 ${icon('chat', 's')}</button>`}
        ${b.phone ? `<a href="tel:${esc(b.phone.replace(/[^\d+]/g, ''))}">电话 ${icon('phone', 's')}</a>` : ''}
        ${exact(b) ? `<a href="${navUrl(b)}" target="_blank" rel="noopener">导航 ${icon('locate', 's')}</a>` : ''}
        <button id="bpShare">分享 ${icon('share', 's')}</button>${state.session && !mine && !unclaimed ? `<button id="bpRep">举报 ${icon('warn', 's')}</button>` : ''}</div>
        ${state.isAdmin && !mine ? '<div class="bp-info"><button class="btn small danger" id="bpDel">删除这个商家页面（管理员）</button></div>' : ''}
      <div class="bp-info">
        ${b.description ? `<p class="bp-desc">${esc(b.description)}</p>` : ''}
        ${b.address && (b.show_address !== false || mine) ? `<div>${icon('pin', 's')} ${esc(b.address)}${b.show_address === false ? ' <span class="muted small">（只有你能看到）</span>' : ''}</div>` : ''}
        ${hasPos(b) ? `<div class="bp-map" id="bpMap"></div>${exact(b) ? `<a class="btn small bp-nav" href="${navUrl(b)}" target="_blank" rel="noopener">${icon('locate', 's')} 用 Google 地图导航过去</a>` : '<div class="muted small">地图上显示的是大概位置</div>'}` : ''}
        ${b.travels ? `<div>${icon('car', 's')} 上门服务${b.service_km ? `，${b.service_km} 公里以内` : ''}</div>` : ''}
        ${b.phone ? `<div>${icon('phone', 's')} ${esc(b.phone)}</div>` : ''}
        ${web ? `<div>${icon('globe', 's')} ${web}</div>` : ''}
        ${unclaimed ? `<div class="bp-claim">${myClaim?.status === 'pending' ? `<b>你的认领申请正在审核</b><p>我们会打这家店公开的电话核实，通过后会在「通知」里告诉你。</p>`
          : `<b>这是你的店吗？</b><p>免费认领后可以修改资料、上传照片、回复邻居、投放广告。${myClaim?.status === 'rejected' ? '（你上次的申请没有通过，可以再试一次）' : ''}</p><a class="btn" href="${state.session ? `#/b/${b.id}/claim` : '#/'}" id="bpClaim">免费认领这家店</a>`}</div>` : ''}
        ${b.source ? `<div class="muted small bp-src">${b.claimed_at ? '部分资料最初来自公开地图数据。' : '资料来自公开地图数据（Overture Maps、OpenStreetMap 贡献者），可能有出入，以店主确认的为准。'}</div>` : ''}
        ${mine ? `<div class="row" style="margin-top:10px"><a class="btn small" href="#/ba/${b.id}">进入商家后台</a><a class="btn small gray" href="#/b/${b.id}/edit">编辑商家资料</a><button class="btn small gray" id="bpDel">删除这个商家页面</button></div>` : ''}</div></div>
    <div class="bp-recs-head"><h2 class="page-title" style="margin:0">邻居的推荐 <span class="muted">${mentions || 0}</span></h2>
      ${state.session && !mine ? `<a class="btn small" href="#/new" id="bpRec">推荐这家店</a>` : ''}</div>
    <div id="list">${recs?.length ? recs.map((p) => postCard(p, false)).join('') : '<div class="empty">还没有邻居推荐，去过的话来写第一条吧！</div>'}</div>`;
  if (recs?.length) bindPosts($('#list'), recs);
  if ($('#bpMap')) bizMiniMap($('#bpMap'), b, esc).catch(() => { $('#bpMap').remove(); });
  const rec = $('#bpRec'); if (rec) rec.onclick = () => { sessionStorage.setItem('lastCat', '商家推荐'); sessionStorage.setItem('recBiz', JSON.stringify({ id: b.id, name: b.name })); };
  if ($('#bpMsg')) $('#bpMsg').onclick = () => { if (mine) return toast('这是你自己的商家'); startDM(b.owner_id, { business_id: b.id }); };
  if ($('#bpClaim') && !state.session) $('#bpClaim').onclick = () => { sessionStorage.setItem('afterLogin', `/b/${b.id}/claim`); toast('先免费注册一个邻里圈账号，再认领这家店'); };
  if ($('#bpRep')) $('#bpRep').onclick = () => openReport('business', b.id, b.owner_id, `${b.name}\n${b.description || ''}`);
  $('#bpShare').onclick = async () => { try { await navigator.clipboard.writeText(location.href); toast('链接已复制'); } catch { prompt(T('复制这个链接：'), location.href); } };
  $('#bpFave').onclick = async () => {
    if (!state.session) { toast('登录后才能收藏'); return; }
    const r = faved ? await sb.from('linli_business_faves').delete().eq('business_id', id).eq('user_id', meId())
      : await sb.from('linli_business_faves').insert({ business_id: id });
    if (r.error) toast(zhError(r.error)); else renderBiz(id);
  };
  const del = $('#bpDel'); if (del) del.onclick = async () => {
    if (!confirm(T('确定要删除这个商家页面吗？删除后不能恢复。'))) return;
    const { error: e2 } = await sb.from('linli_businesses').delete().eq('id', id);
    if (e2) toast(zhError(e2)); else { state.myBiz = null; toast('已删除'); location.hash = '#/c/商家推荐'; }
  };
}

// ================= 商家后台 =================
async function myBusinesses() {
  if (!state.session) return [];
  if (state.myBiz) return state.myBiz;
  const { data } = await sb.from('linli_businesses').select('id,name,cover_url').eq('owner_id', meId()).order('created_at');
  state.myBiz = data || [];
  return state.myBiz;
}
async function bizAdminChrome(id, active) {
  const { data: b } = await sb.from('linli_businesses').select(BIZ_FIELDS).eq('id', id).maybeSingle();
  if (!b || b.owner_id !== meId()) { $('#view').innerHTML = '<div class="card empty">只有店主才能进入商家后台</div>'; return null; }
  const items = [['dash', '数据概览', 'chart', `/ba/${id}`], ['ads', '广告', 'mega', `/ba/${id}/ads`], ['feed', '动态', 'news', `/ba/${id}/feed`], ['page', '商家页面', 'store', `/b/${id}`]];
  $('#leftnav').innerHTML = `<div class="nav-main"><div class="ba-who">${icon('store', 's')}<b>${esc(b.name)}</b></div>
    ${items.map(([k, l, ic, p]) => `<a class="nav-item ${k === active ? 'on' : ''}" href="#${p}">${icon(ic)}<span>${l}</span></a>`).join('')}
    <a class="btn nav-post" href="#/new" id="baPost">发布</a></div>
    <div class="nav-foot"><a href="#/b/${id}/edit">设置</a><a href="#/rules">帮助中心</a><a href="#/">回到个人账号</a></div>`;
  $('#baPost').onclick = () => { sessionStorage.setItem('lastCat', '商家推荐'); sessionStorage.setItem('recBiz', JSON.stringify({ id: b.id, name: b.name, own: true })); };
  const mb = $('#meBtn'); if (mb) mb.innerHTML = `<span class="avatar sm biz-av">${icon('store', 's')}</span><span class="caret">${icon('down', 's')}</span>`;
  $('#rightbar').innerHTML = `<div class="card side-card res-card"><b class="res-h">资源</b>
    <a href="#/rules">广告帮助中心 ${icon('right', 's')}</a><a href="#/rules">商家使用条款 ${icon('right', 's')}</a></div>`;
  return b;
}
async function renderBizDash(id) {
  const b = await bizAdminChrome(id, 'dash'); if (!b) return;
  const { count: mentions } = await sb.from('linli_posts').select('id', { count: 'exact', head: true }).eq('business_id', id);
  const { data: favs } = await sb.from('linli_business_faves').select('created_at,linli_profiles(nickname,avatar_url)').eq('business_id', id).order('created_at', { ascending: false }).limit(5);
  const todo = [!b.cover_url && ['photo', '上传封面照片', '有照片的商家更容易被邻居记住'], !b.description && ['news', '写一段商家简介', '告诉邻居你的特色和服务'], !b.website && ['globe', '添加网站或微信号', '方便邻居进一步了解你']].filter(Boolean);
  $('#view').innerHTML = `<h2 class="page-title">你好，${esc(b.name)}</h2>
    <div class="card bdash"><b>你的口碑</b>
      <div class="ba-stats"><div><b>${b.linli_business_faves?.length || 0}</b><span>收藏</span></div><div><b>${mentions || 0}</b><span>提及</span></div><div><b>${b.views}</b><span>浏览</span></div></div></div>
    ${todo.length ? `<div class="card bdash"><b>完善你的商家页面</b>${todo.map(([ic, t, s]) => `<a class="todo" href="#/b/${id}/edit">${icon(ic)}<div><b>${t}</b><span>${s}</span></div>${icon('right', 's')}</a>`).join('')}</div>` : ''}
    <div class="card bdash"><div class="row" style="justify-content:space-between;align-items:center"><div><b>让更多邻居看到你</b><p class="muted small" style="margin:2px 0 0">创建推广活动，把你的商家展示给附近的邻居。</p></div>
      <a class="btn" href="#/ba/${id}/ads/new">创建推广活动</a></div></div>
    <div class="card bdash"><b>保持互动</b>
      ${favs?.length ? favs.map((f) => `<div class="ba-note big">${avatar(f.linli_profiles, f.linli_profiles?.nickname, 'sm')}<div><b>${esc(f.linli_profiles?.nickname || '邻居')}</b> 收藏了你的商家<br><span>${timeAgo(f.created_at)}</span></div></div>`).join('') : '<p class="muted small" style="margin:6px 0 0">还没有邻居收藏。把商家页面分享给老顾客吧！</p>'}</div>`;
}
const OBJECTIVES = [['promote', '推广你的商家', '让更多附近的邻居看到你的广告', 'mega', '热门'], ['website', '增加网站访问', '把更多邻居带到你的网站', 'groups', ''], ['leads', '获取更多客户线索', '用新的按钮收到顾客的私信和来电', 'user', '新']];
async function renderBizAds(id) {
  const b = await bizAdminChrome(id, 'ads'); if (!b) return;
  const { data } = await sb.from('linli_campaigns').select('*').eq('business_id', id).order('created_at', { ascending: false });
  const st = CAMP_ST;
  $('#view').innerHTML = `<div class="row" style="justify-content:space-between;align-items:center"><h2 class="page-title" style="margin:0">广告</h2><a class="btn" href="#/ba/${id}/ads/new">${icon('plus', 's')} 创建推广活动</a></div>
    <div class="card" style="margin-top:12px">${data?.length ? data.map((c) => `<a class="camp-row" href="#/ba/${id}/ads/${c.id}"><div><b>${esc(c.name || '未命名推广活动')}</b><span class="muted small">${OBJECTIVES.find((o) => o[0] === c.objective)?.[1] || ''}${c.daily_budget ? ` · ${campMoney(c.daily_budget)}/天` : ''} · ${timeAgo(c.created_at)}</span></div><em class="st ${c.status}">${st[c.status]}</em></a>`).join('')
      : '<div class="empty">还没有推广活动。创建一个，让附近的邻居认识你。</div>'}</div>`;
}
async function renderBizCampaign(id) {
  const b = await bizAdminChrome(id, 'ads'); if (!b) return;
  let obj = 'promote';
  $('#view').innerHTML = `<a class="crumb" href="#/ba/${id}/ads">推广活动</a><h2 class="page-title big">创建推广活动</h2>
    <div class="card camp-card"><button class="camp-toggle" id="cnT" type="button"><b>活动名称</b>${icon('down', 's')}</button>
      <div id="cnBody"><input id="cName" maxlength="80" placeholder="活动名称（可选）">
      <div class="camp-sp"><b>特殊广告类别</b> <span class="info" title="房屋出租买卖、招聘、贷款信用卡等广告受法规限制，投放范围会更严格。">i</span>
        <label><input type="checkbox" id="cSpecial"> 这个广告是否属于房屋租售、招聘或贷款信用等受监管的类别？</label>
        <p>大多数提供上门清洁、园艺等服务的本地商家不用勾选。</p></div></div></div>
    <div class="card camp-card"><b class="camp-h">目标</b><p class="muted" style="margin:2px 0 12px">选择你的推广目标：</p>
      <div id="objs">${OBJECTIVES.map(([k, t, s, ic, tag]) => `<button type="button" class="obj ${k === obj ? 'on' : ''}" data-k="${k}">${icon(ic)}<div><b>${t}${tag ? ` <em>${tag}</em>` : ''}</b><span>${s}</span></div>${icon('check', 'ck')}</button>`).join('')}</div></div>
    <div class="row" style="justify-content:flex-end;margin-top:14px"><button class="btn dark big-r" id="cNext">下一步</button></div>`;
  $('#cnT').onclick = () => { $('#cnBody').hidden = !$('#cnBody').hidden; $('#cnT').classList.toggle('closed', $('#cnBody').hidden); };
  document.querySelectorAll('.obj').forEach((x) => x.onclick = () => { obj = x.dataset.k; document.querySelectorAll('.obj').forEach((y) => y.classList.toggle('on', y === x)); });
  $('#cNext').onclick = async () => {
    const btn = $('#cNext'); btn.disabled = true;
    const { data, error } = await sb.from('linli_campaigns').insert({ business_id: id, name: $('#cName').value.trim() || null, special_category: $('#cSpecial').checked, objective: obj }).select('id').single();
    if (error) { toast(zhError(error)); btn.disabled = false; return; }
    location.hash = `#/ba/${id}/ads/${data.id}/ad`;
  };
}
function adTemplates(b) {
  const cat = (b.categories?.[0] || b.category || '本地服务');
  const hood = areaName(b.neighborhood) || '附近';
  return {
    h: [`${hood}邻居身边的${cat}`, `${b.name}：认真做好每一单`, `${hood}的老字号${cat}，欢迎邻居来坐坐`],
    d: [`我们是${hood}的${b.name}，专注${cat}。价格实在、服务贴心，邻居推荐的邻居优先安排。有问题可以直接私信或打电话问我们！`,
      `${b.name}为${hood}一带的街坊邻居提供${cat}服务。第一次光顾的邻居请提一下"邻里圈"，我们会给你一份小惊喜。`],
  };
}
function adPreview(b, c) {
  const cta = { message: '发私信给我们', call: '打电话给我们', website: '访问我们的网站' }[c.cta || 'message'];
  return `<div class="adp"><div class="adp-top"><span class="avatar sm biz-av">${b.cover_url ? `<img src="${esc(b.cover_url)}" alt="">` : icon('store', 's')}</span>
      <div><b>${esc(b.name)}</b><span>赞助</span></div>${icon('dots', 's')}</div>
    <b class="adp-h">${esc(c.headline || '标题')}</b><p class="adp-b">${esc(c.body || '正文内容')}</p>
    <div class="adp-img">${c.image_url ? `<img src="${esc(c.image_url)}" alt="">` : icon('photo')}</div>
    <div class="adp-cta">${cta}${icon('right', 's')}</div></div>`;
}
async function renderBizAd(id, cid) {
  const b = await bizAdminChrome(id, 'ads'); if (!b) return;
  const { data: c } = await sb.from('linli_campaigns').select('*').eq('id', cid).eq('business_id', id).maybeSingle();
  if (!c) { $('#view').innerHTML = '<div class="card empty">找不到这个推广活动</div>'; return; }
  const { data: older } = await sb.from('linli_campaigns').select('id,name,headline,body,image_url,cta').eq('business_id', id).neq('id', cid).not('headline', 'is', null).order('created_at', { ascending: false }).limit(10);
  const tpl = adTemplates(b); let ti = 0, di = 0, file = null;
  const cur = { headline: c.headline || '', body: c.body || '', image_url: c.image_url || '', cta: c.cta || 'message' };
  $('#view').innerHTML = `<div class="crumb-row"><a class="crumb plain-c" href="#/ba/${id}/ads">推广活动</a> ${icon('right', 's')} <span class="crumb">广告</span></div>
    <div class="row" style="justify-content:space-between;align-items:center;margin:8px 0 14px"><h2 class="page-title big" style="margin:0">创建广告</h2>
      ${older?.length ? `<select class="btn gray load-old" id="adLoad"><option value="">载入已有素材</option>${older.map((o) => `<option value="${o.id}">${esc(o.headline)}</option>`).join('')}</select>` : ''}</div>
    <a class="card camp-card adv" href="#/b/${id}/edit"><div><b class="camp-h">广告主信息</b><p><b>广告主名称：</b>${esc(b.name)}</p><p><b>头像：</b>${b.cover_url ? '商家封面照片' : '默认头像'}</p></div>${icon('right')}</a>
    <div class="card camp-card"><div class="row" style="justify-content:space-between;align-items:center"><b class="camp-h">广告内容</b><button class="btn gray small" id="adAll" type="button">✨ 一键帮我写</button></div>
      <label class="ad-l">标题 <span class="info" title="一句简短有力的话，让邻居一眼知道你是做什么的。">i</span></label>
      <input id="adH" maxlength="70" placeholder="简短、清楚地说明你的特色" value="${esc(cur.headline)}"><div class="cnt"><span id="adHc">0</span>/70</div>
      <button class="ai-link" id="adHw" type="button">✨ 帮我写一个</button>
      <label class="ad-l">描述 <span class="info" title="用 1 到 3 句话介绍你提供什么。">i</span></label>
      <textarea id="adB" maxlength="1700" placeholder="用 1 到 3 句话介绍你提供的服务">${esc(cur.body)}</textarea><div class="cnt"><span id="adBc">0</span>/1700</div>
      <button class="ai-link" id="adBw" type="button">✨ 帮我写一段</button>
      <label class="ad-l">图片</label><label class="bz-photo ad-ph" id="adPh">${cur.image_url ? `<img src="${esc(cur.image_url)}" alt="">` : `${icon('photo')}<span>上传广告图片（建议横图）</span>`}<input type="file" id="adImg" accept="image/*" hidden></label>
      <label class="ad-l">按钮</label><select id="adCta"><option value="message">发私信给我们</option><option value="call" ${cur.cta === 'call' ? 'selected' : ''}>打电话给我们</option><option value="website" ${cur.cta === 'website' ? 'selected' : ''}>访问我们的网站</option></select></div>
    <div class="row ad-foot"><a class="btn gray big-r" href="#/ba/${id}/ads">返回</a><button class="btn dark big-r" id="adNext">下一步</button></div>`;
  $('#rightbar').innerHTML = `<div class="card side-card adp-card"><b class="res-h">广告预览</b>
    <p class="muted small">实际效果可能因设备和位置不同而略有差别。</p>
    <div class="adp-tabs"><button class="on" data-t="ad" type="button">广告</button><button data-t="msg" type="button">私信</button></div><div id="adPrev"></div></div>`;
  let tab = 'ad';
  const draw = () => {
    $('#adHc').textContent = $('#adH').value.length; $('#adBc').textContent = $('#adB').value.length;
    cur.headline = $('#adH').value; cur.body = $('#adB').value; cur.cta = $('#adCta').value;
    $('#adPrev').innerHTML = tab === 'ad' ? adPreview(b, cur) : `<div class="adp msgp"><div class="adp-top"><span class="avatar sm biz-av">${icon('store', 's')}</span><div><b>${esc(b.name)}</b><span>私信</span></div></div>
      <div class="bubble">你好！看到你在邻里圈的广告「${esc(cur.headline || '标题')}」，想了解一下……</div><p class="muted small">邻居点广告按钮后，会这样给你发私信。</p></div>`;
  };
  document.querySelectorAll('.adp-tabs button').forEach((x) => x.onclick = () => { tab = x.dataset.t; document.querySelectorAll('.adp-tabs button').forEach((y) => y.classList.toggle('on', y === x)); draw(); });
  ['adH', 'adB'].forEach((k) => $('#' + k).oninput = draw); $('#adCta').onchange = draw;
  $('#adHw').onclick = () => { $('#adH').value = tpl.h[ti++ % tpl.h.length]; draw(); };
  $('#adBw').onclick = () => { $('#adB').value = tpl.d[di++ % tpl.d.length]; draw(); };
  $('#adAll').onclick = () => { $('#adHw').click(); $('#adBw').click(); };
  $('#adImg').onchange = (e) => { file = e.target.files[0] || null; if (file) { cur.image_url = URL.createObjectURL(file); $('#adPh').innerHTML = `<img src="${cur.image_url}" alt="">`; draw(); } };
  const ld = $('#adLoad'); if (ld) ld.onchange = () => { const o = older.find((x) => x.id === +ld.value); if (!o) return; $('#adH').value = o.headline || ''; $('#adB').value = o.body || ''; $('#adCta').value = o.cta || 'message'; cur.image_url = o.image_url || ''; file = null;
    $('#adPh').innerHTML = cur.image_url ? `<img src="${esc(cur.image_url)}" alt="">` : `${icon('photo')}<span>上传广告图片（建议横图）</span>`; draw(); toast('已载入'); };
  draw();
  $('#adNext').onclick = async () => {
    if (!$('#adH').value.trim()) return toast('请填写标题');
    if (!$('#adB').value.trim()) return toast('请填写描述');
    const btn = $('#adNext'); btn.disabled = true;
    try {
      const image_url = file ? await uploadImage(file, 1600) : (cur.image_url && !cur.image_url.startsWith('blob:') ? cur.image_url : null);
      const { error } = await sb.from('linli_campaigns').update({ headline: $('#adH').value.trim(), body: $('#adB').value.trim(), cta: $('#adCta').value, image_url }).eq('id', cid);
      if (error) throw error;
      location.hash = `#/ba/${id}/ads/${cid}/budget`;
    } catch (e) { toast(zhError(e)); btn.disabled = false; }
  };
}
async function renderBizFeed(id) {
  const b = await bizAdminChrome(id, 'feed'); if (!b) return;
  const { data } = await sb.from('linli_posts').select(POST_FIELDS).eq('business_id', id).order('created_at', { ascending: false }).limit(40);
  $('#view').innerHTML = `<h2 class="page-title">动态</h2><p class="muted" style="margin:-6px 0 12px">你发布的商家动态和邻居对你的推荐都在这里。</p>
    <div id="list">${data?.length ? data.map((p) => postCard(p, false)).join('') : '<div class="empty">还没有动态。点左边"发布"，发第一条商家动态吧！</div>'}</div>`;
  if (data?.length) bindPosts($('#list'), data);
}

const BIZ_GROUPS = {"美食饮品": ["中餐馆", "粤菜馆", "川菜馆", "湘菜馆", "东北菜馆", "上海菜馆", "台湾菜馆", "港式茶餐厅", "早茶点心", "火锅店", "烧烤店", "麻辣烫", "面馆", "饺子馆", "包子铺", "粥店", "小吃店", "日本料理", "寿司店", "韩国料理", "越南粉店", "泰国菜", "印度菜", "意大利餐厅", "法国餐厅", "墨西哥餐厅", "披萨店", "汉堡快餐", "西餐厅", "素食餐厅", "清真餐厅", "自助餐", "奶茶店", "咖啡馆", "甜品店", "面包店", "蛋糕店", "冰淇淋店", "酒吧", "外卖送餐", "私房菜", "宴会酒席", "餐饮外烩"], "购物": ["中超亚洲超市", "超市杂货", "水果店", "生鲜肉铺", "海鲜店", "便利店", "烟酒店", "茶叶店", "保健品店", "中药店", "药房", "礼品店", "花店", "服装店", "鞋店", "饰品配件", "珠宝首饰", "眼镜店", "化妆品店", "母婴用品", "玩具店", "书店文具", "家具店", "家居用品", "五金建材", "电器店", "手机店", "电脑维修", "手机维修", "二手店", "典当行"], "家居服务": ["装修公司", "室内设计", "水管工", "电工", "暖通空调", "冷气维修", "屋顶维修", "地板安装", "油漆粉刷", "木工", "门窗安装", "车库门维修", "家电维修", "锁匠", "园艺绿化", "铲雪服务", "除虫灭鼠", "泳池维护", "清洁家政", "地毯清洗", "搬家公司", "货运物流", "仓储", "垃圾清运", "保安监控"], "汽车": ["汽车维修", "汽车保养", "汽车美容", "洗车", "轮胎店", "汽车钣金喷漆", "二手车行", "新车经销商", "驾校", "拖车救援", "汽车租赁", "代驾"], "个人护理": ["美发店", "美甲店", "美容院", "按摩推拿", "足疗", "纹绣", "SPA", "健身房", "瑜伽馆", "舞蹈室", "武术馆", "游泳馆"], "健康医疗": ["家庭医生诊所", "牙科诊所", "中医诊所", "针灸诊所", "推拿理疗", "物理治疗", "脊椎矫正", "眼科验光", "听力中心", "心理咨询", "宠物医院", "宠物美容", "宠物寄养", "遛狗服务", "养老院", "居家护理"], "教育培训": ["补习班", "课后托管", "幼儿园", "托儿所", "早教中心", "语言学校", "英语培训", "中文学校", "音乐培训", "美术培训", "编程培训", "留学咨询", "驾驶培训", "成人教育", "体育培训"], "专业服务": ["地产经纪", "房屋贷款", "物业管理", "租房中介", "房屋验收", "律师事务所", "移民咨询", "会计师", "报税服务", "保险代理", "理财规划", "银行", "换汇", "翻译公证", "签证代办", "摄影工作室", "婚纱摄影", "婚庆策划", "活动策划", "打印复印", "广告设计", "网站开发", "网络营销", "印刷", "招牌制作", "裁缝改衣", "干洗店", "洗衣店", "修鞋配钥匙", "钟表维修"], "休闲娱乐": ["旅行社", "机票代理", "酒店民宿", "KTV", "棋牌室", "桌游室", "电影院", "游乐场", "农场采摘", "宗教场所", "社区中心", "非营利组织", "其他服务"]};
// ================= 二手与免费 =================
const MARKET_CATS = ['家具', '家电', '电子数码', '母婴儿童', '服装鞋包', '家居装饰', '厨房用品', '运动户外', '图书文具', '玩具游戏', '汽车配件', '工具园艺', '宠物用品', '房屋出租', '其他'];
const mk = { tab: 'all', cat: '', free: false, near: false, sort: 'new', max: '', disc: false };
function marketCard(p) {
  const img = p.image_urls?.[0];
  const price = p.price == null ? '' : Number(p.price) === 0 ? '免费' : money(p.price);
  const disc = p.orig_price != null && p.price != null && Number(p.orig_price) > Number(p.price);
  return `<a class="mcard ${p.sold ? 'sold' : ''}" href="#/post/${p.id}"><div class="mimg">${img ? `<img src="${esc(img)}" alt="" loading="lazy">` : `<span>${icon('photo')}</span>`}
      ${disc ? `<em class="moff">省 ${money(Number(p.orig_price) - Number(p.price))}</em>` : ''}${p.sold ? '<em class="msold">已售出</em>' : ''}</div>
    <div class="mprice"><b>${price}</b>${disc ? `<s>${money(p.orig_price)}</s>` : ''}</div>
    <div class="mtitle">${esc(p.title)}</div><div class="mmeta">${timeAgo(p.created_at)} · ${esc(areaName(p.neighborhood))}</div></a>`;
}
async function renderMarket() {
  const v = $('#view');
  const sel = (id, opts, val) => `<select class="fsel" id="${id}">${opts.map(([k, l]) => `<option value="${k}" ${String(val) === String(k) ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
  v.innerHTML = `<div class="mk-head"><h2 class="page-title" style="margin:0">二手与免费</h2>${state.session ? `<a class="btn" href="#/new" id="mkNew">${icon('plus', 's')} 发布商品</a>` : ''}</div>
    <div class="mtabs">${[['all', '全部商品'], ['mine', '我的商品'], ['saved', '已收藏']].map(([k, l]) => `<button class="${mk.tab === k ? 'on' : ''}" data-t="${k}">${l}</button>`).join('')}</div>
    <div class="mfilters">
      ${sel('fCat', [['', '分类：全部'], ...MARKET_CATS.map((c) => [c, c])], mk.cat)}
      <button class="fchip ${mk.free ? 'on' : ''}" id="fFree">免费</button>
      ${sel('fNear', [['', '范围：所有地区'], ['1', '范围：我的地区']], mk.near ? '1' : '')}
      ${sel('fSort', [['new', '排序：最新'], ['low', '价格从低到高'], ['high', '价格从高到低']], mk.sort)}
      ${sel('fMax', [['', '价格：不限'], ['20', '$20 以下'], ['50', '$50 以下'], ['100', '$100 以下'], ['500', '$500 以下']], mk.max)}
      <button class="fchip ${mk.disc ? 'on' : ''}" id="fDisc">打折</button></div>
    <div id="mgrid" class="mgrid"><p class="muted">加载中…</p></div>`;
  const mn = $('#mkNew'); if (mn) mn.onclick = () => sessionStorage.setItem('lastCat', '二手');
  v.querySelectorAll('.mtabs button').forEach((b) => b.onclick = () => {
    if (b.dataset.t !== 'all' && !state.session) return toast('登录后才能看');
    mk.tab = b.dataset.t; renderMarket(); });
  $('#fCat').onchange = (e) => { mk.cat = e.target.value; renderMarket(); };
  $('#fFree').onclick = () => { mk.free = !mk.free; renderMarket(); };
  $('#fNear').onchange = (e) => { if (e.target.value && !state.profile) { toast('登录后才能按地区筛选'); e.target.value = ''; return; } mk.near = !!e.target.value; renderMarket(); };
  $('#fSort').onchange = (e) => { mk.sort = e.target.value; renderMarket(); };
  $('#fMax').onchange = (e) => { mk.max = e.target.value; renderMarket(); };
  $('#fDisc').onclick = () => { mk.disc = !mk.disc; renderMarket(); };
  let q = sb.from('linli_posts').select(POST_FIELDS).eq('category', '二手').limit(120);
  if (mk.tab === 'mine') q = q.eq('user_id', meId());
  if (mk.tab === 'saved') {
    const { data: s } = await sb.from('linli_saved_posts').select('post_id').eq('user_id', meId());
    q = q.in('id', (s || []).map((r) => r.post_id).concat([-1]));
  }
  if (mk.tab === 'all') q = q.eq('sold', false);
  if (mk.cat) q = q.eq('market_cat', mk.cat);
  if (mk.free) q = q.eq('price', 0);
  if (mk.near && state.profile) q = q.eq('neighborhood', state.profile.neighborhood);
  if (mk.max) q = q.lte('price', Number(mk.max));
  q = mk.sort === 'low' ? q.order('price', { ascending: true, nullsFirst: false }) : mk.sort === 'high' ? q.order('price', { ascending: false, nullsFirst: false }) : q.order('created_at', { ascending: false });
  const { data, error } = await q;
  const g = $('#mgrid'); if (!g) return;
  if (error) { g.innerHTML = `<div class="empty">${esc(zhError(error))}</div>`; return; }
  let list = data || [];
  if (mk.disc) list = list.filter((p) => p.orig_price != null && Number(p.orig_price) > Number(p.price));
  g.innerHTML = list.length ? list.map(marketCard).join('') : `<div class="empty" style="grid-column:1/-1">${mk.tab === 'saved' ? '还没有收藏的商品' : mk.tab === 'mine' ? '你还没有发布商品' : '没有找到符合条件的商品'}</div>`;
}

// ================= 本地好店 =================
const FAVES_PHOTO = 'https://images.unsplash.com/photo-1753161029695-f1d1e6881257?auto=format&fit=crop&w=1400&q=70';
let favesFilter = '';
let favesView = 'list'; let favesMe = null;
async function allBusinesses() {
  const q = (a, z) => sb.from('linli_businesses').select(BIZ_FIELDS).order('id').range(a, z);
  const out = []; for (let a = 0; a < 5000; a += 1000) { const { data } = await q(a, a + 999); out.push(...(data || [])); if (!data || data.length < 1000) break; }
  return out;
}
function bizGroupOf(b) {
  const cats = b.categories?.length ? b.categories : [b.category];
  for (const [g, l] of Object.entries(BIZ_GROUPS)) if (cats.some((c) => l.includes(c))) return g;
  return '其他';
}
function faveCard(b) {
  const faved = b.linli_business_faves?.some((f) => f.user_id === meId());
  const n = b.linli_business_faves?.length || 0;
  return `<div class="fcard"><a href="#/b/${b.id}" class="fimg" ${b.cover_url ? `style="background-image:url('${esc(b.cover_url)}')"` : ''}>${b.cover_url ? '' : `<span>${esc(b.name.slice(0, 1))}</span>`}
      ${n >= 3 ? `<em class="faward">🏆 邻居最爱</em>` : ''}</a>
    <button class="fheart ${faved ? 'on' : ''}" data-id="${b.id}" data-f="${faved ? 1 : 0}" aria-label="收藏">${icon('heart', 's')}</button>
    <a href="#/b/${b.id}" class="finfo"><b>${esc(b.name)}</b><span>${esc((b.categories?.[0] || b.category || ''))}${b.owner_id ? '' : ' · 待认领'}</span>
      <span class="fcount">${icon('heart', 's')} ${n}</span></a></div>`;
}
async function renderFaves() {
  const v = $('#view');
  v.innerHTML = `<div class="fhero ${favesView === 'map' ? 'compact' : ''}" style="background-image:linear-gradient(90deg,rgba(15,25,45,.75),rgba(15,25,45,.15)),url('${FAVES_PHOTO}')"><h1>本地好店</h1><p>发现邻居们都信得过的本地商家</p>
      <a class="btn small" href="#/biz/claim">${icon('plus', 's')} 创建商家页面</a></div>
    <div class="fview"><div class="fseg"><button data-v="list" class="${favesView === 'list' ? 'on' : ''}">${icon('store', 's')} 列表</button><button data-v="map" class="${favesView === 'map' ? 'on' : ''}">${icon('pin', 's')} 地图</button></div>
      <button class="fnear ${favesMe ? 'on' : ''}" id="fNear">${icon('locate', 's')} 我附近</button></div>
    <div class="fchips" id="fGroups"></div><div id="fRows"><p class="muted">加载中…</p></div>
    <h2 class="page-title" style="margin-top:22px">邻居的推荐</h2><div id="list"></div>`;
  const all = await allBusinesses();
  const byG = {};
  for (const b of all) (byG[bizGroupOf(b)] ||= []).push(b);
  const rank = (b) => (b.linli_business_faves?.length || 0) * 10 + (b.owner_id ? 5 : 0) + (b.cover_url ? 1 : 0);
  for (const g in byG) byG[g].sort((x, y) => rank(y) - rank(x));
  const chips = [['', '全部'], ['mine', '我的收藏'], ...Object.keys(BIZ_GROUPS).concat('其他').filter((g) => byG[g]).map((g) => [g, g])];
  $('#fGroups').innerHTML = chips.map(([k, l]) => `<button class="fchip ${favesFilter === k ? 'on' : ''}" data-k="${k}">${l}</button>`).join('');
  $('#fGroups').querySelectorAll('button').forEach((b) => b.onclick = () => { if (b.dataset.k === 'mine' && !state.session) return toast('登录后才能看收藏'); favesFilter = b.dataset.k; renderFaves(); });
  $('#view').querySelectorAll('.fseg button').forEach((x) => x.onclick = () => { favesView = x.dataset.v; renderFaves(); });
  $('#fNear').onclick = async () => {
    const btn = $('#fNear'); btn.disabled = true; btn.textContent = T('正在定位…');
    try { favesMe = await myPosition(); favesView = 'map'; renderFaves(); }
    catch (e) { toast(e.message); btn.disabled = false; btn.innerHTML = `${icon('locate', 's')} ${T('我附近')}`; }
  };
  if (favesView === 'map') return renderFavesMap(all, byG);
  let rows;
  if (favesFilter === 'mine') rows = [['我收藏的商家', all.filter((b) => b.linli_business_faves?.some((f) => f.user_id === meId()))]];
  else if (favesFilter) rows = [[favesFilter, byG[favesFilter] || []]];
  else rows = Object.keys(BIZ_GROUPS).concat('其他').filter((g) => byG[g]).map((g) => [g, byG[g].slice(0, 40)]);
  $('#fRows').innerHTML = rows.length && rows.some(([, l]) => l.length) ? rows.filter(([, l]) => l.length).map(([g, l]) => `<section class="frow"><h3>${esc(g)}</h3><div class="ftrack">${l.map(faveCard).join('')}</div></section>`).join('')
    : `<div class="card empty">${favesFilter === 'mine' ? '你还没有收藏商家' : '还没有商家页面。有生意的邻居，<a href="#/biz/claim" style="color:var(--brand);font-weight:600">来创建第一个吧！</a>'}</div>`;
  $('#fRows').querySelectorAll('.fheart').forEach((h) => h.onclick = async () => {
    if (!state.session) return toast('登录后才能收藏');
    const id = +h.dataset.id;
    const r = h.dataset.f === '1' ? await sb.from('linli_business_faves').delete().eq('business_id', id).eq('user_id', meId()) : await sb.from('linli_business_faves').insert({ business_id: id });
    if (r.error) toast(zhError(r.error)); else renderFaves();
  });
  const { data: posts } = await sb.from('linli_posts').select(POST_FIELDS).eq('category', '商家推荐').order('created_at', { ascending: false }).limit(30);
  const list = $('#list'); if (!list) return;
  list.innerHTML = posts?.length ? posts.map((p) => postCard(p, false)).join('') : '<div class="empty">还没有推荐，去过好店的话来写第一条吧！</div>';
  if (posts?.length) bindPosts(list, posts);
}

function favesPopup(b) {
  const d = favesMe && hasPos(b) ? ` · 距你 ${fmtKm(distKm(favesMe, b))}` : '';
  return `<div class="bm-pop"><b>${esc(b.name)}</b><span>${esc(b.categories?.[0] || b.category || '')}${d}</span>
    ${exact(b) ? '' : '<span class="muted">大概位置（店主没有公开地址）</span>'}
    <div><a href="#/b/${b.id}">查看店铺</a>${exact(b) ? `<a href="${navUrl(b)}" target="_blank" rel="noopener" class="go">导航</a>` : ''}</div></div>`;
}
async function renderFavesMap(all, byG) {
  let list = favesFilter === 'mine' ? all.filter((b) => b.linli_business_faves?.some((f) => f.user_id === meId())) : favesFilter ? (byG[favesFilter] || []) : all;
  const onMap = list.filter(hasPos), off = list.filter((b) => !hasPos(b));
  if (favesMe) onMap.sort((x, y) => distKm(favesMe, x) - distKm(favesMe, y));
  const row = (b) => `<a class="bm-item" href="#/b/${b.id}">${bizThumb(b)}<div><b>${esc(b.name)}</b><span>${esc(b.categories?.[0] || b.category || '')}${b.neighborhood ? ' · ' + esc(areaName(b.neighborhood)) : ''}</span></div>
    ${favesMe ? `<em>${fmtKm(distKm(favesMe, b))}</em>` : ''}</a>`;
  $('#fRows').innerHTML = `<div class="bm-wrap"><div id="fMap" class="bm-map"></div></div>
    <div class="card bm-list"><div class="bm-head">${favesMe ? '离你最近的商家' : '地图上的商家'} <span class="muted">${onMap.length}</span></div>
    ${onMap.length ? onMap.map(row).join('') : `<p class="muted small" style="margin:6px 0">${list.length ? '这些商家还没有填写地址' : '这个分类还没有商家'}</p>`}
    ${off.length ? `<div class="bm-head" style="margin-top:12px">没有地址的商家（上门服务等） <span class="muted">${off.length}</span></div>${off.map(row).join('')}` : ''}</div>`;
  try {
    const m = await bizMap($('#fMap'), onMap, { esc, popup: favesPopup });
    if (favesMe) m.showMe(favesMe);
  } catch { $('#fMap').outerHTML = '<div class="card empty">地图暂时加载不出来，请稍后再试</div>'; }
  $('#list').innerHTML = '';
  $('#view').querySelector('h2.page-title')?.remove();
}

// ================= 活动 =================
const EVENT_TYPES = ['聚会交友', '亲子活动', '运动健身', '文化艺术', '节日庆祝', '义卖二手', '讲座课程', '志愿公益', '宗教信仰', '其他'];
const ev = { mine: '', type: '', when: '' };
const EV_FIELDS = 'id,created_by,title,description,type,starts_at,location,neighborhood,image_url,linli_event_rsvps(user_id)';
function evTime(iso) {
  const d = new Date(iso);
  const w = '日一二三四五六'[d.getDay()];
  return `${d.getMonth() + 1}月${d.getDate()}日 周${w} ${d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}`;
}
function eventCard(e) {
  const going = e.linli_event_rsvps?.some((r) => r.user_id === meId());
  return `<div class="ecard"><a href="#/e/${e.id}" class="eimg">${e.image_url ? `<img src="${esc(e.image_url)}" alt="" loading="lazy">` : `<span>${icon('events')}</span>`}</a>
    <a href="#/e/${e.id}"><b>${esc(e.title)}</b></a><div class="emeta">${evTime(e.starts_at)}${e.neighborhood ? ' · ' + esc(areaName(e.neighborhood)) : ''}</div>
    <button class="btn gray egoing ${going ? 'on' : ''}" data-id="${e.id}" data-g="${going ? 1 : 0}">${going ? '✓ 感兴趣' : '感兴趣？'}${e.linli_event_rsvps?.length ? ` · ${e.linli_event_rsvps.length}` : ''}</button></div>`;
}
function bindGoing(root, again) {
  root.querySelectorAll('.egoing').forEach((b) => b.onclick = async () => {
    if (!state.session) return toast('登录后才能报名');
    const id = +b.dataset.id;
    const r = b.dataset.g === '1' ? await sb.from('linli_event_rsvps').delete().eq('event_id', id).eq('user_id', meId()) : await sb.from('linli_event_rsvps').insert({ event_id: id });
    if (r.error) toast(zhError(r.error)); else again();
  });
}
async function renderEvents() {
  const v = $('#view');
  const sel = (id, opts, val) => `<select class="fsel" id="${id}">${opts.map(([k, l]) => `<option value="${k}" ${val === k ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
  v.innerHTML = `<div class="mk-head"><h2 class="page-title big" style="margin:0">活动</h2>${state.session ? `<a class="btn dark" href="#/e/new">${icon('plus', 's')} 创建活动</a>` : ''}</div>
    <div class="mfilters">${sel('eMine', [['', '我的活动：全部'], ['going', '我感兴趣的'], ['hosting', '我发起的']], ev.mine)}
      ${sel('eType', [['', '类型：全部'], ...EVENT_TYPES.map((t) => [t, t])], ev.type)}
      ${sel('eWhen', [['', '日期：即将开始'], ['week', '7 天内'], ['month', '30 天内'], ['past', '已结束']], ev.when)}
      <button class="plain-link" id="eClr">清除筛选</button></div>
    <div class="egrid" id="egrid"><p class="muted">加载中…</p></div>`;
  $('#eMine').onchange = (e) => { if (e.target.value && !state.session) { toast('请先登录'); e.target.value = ''; return; } ev.mine = e.target.value; renderEvents(); };
  $('#eType').onchange = (e) => { ev.type = e.target.value; renderEvents(); };
  $('#eWhen').onchange = (e) => { ev.when = e.target.value; renderEvents(); };
  $('#eClr').onclick = () => { ev.mine = ev.type = ev.when = ''; renderEvents(); };
  const now = new Date();
  let q = sb.from('linli_events').select(EV_FIELDS).limit(120);
  if (ev.when === 'past') q = q.lt('starts_at', now.toISOString()).order('starts_at', { ascending: false });
  else {
    q = q.gte('starts_at', new Date(now - 3 * 3600e3).toISOString()).order('starts_at', { ascending: true });
    if (ev.when) q = q.lte('starts_at', new Date(+now + (ev.when === 'week' ? 7 : 30) * 86400e3).toISOString());
  }
  if (ev.type) q = q.eq('type', ev.type);
  if (ev.mine === 'hosting') q = q.eq('created_by', meId());
  const { data, error } = await q;
  const g = $('#egrid'); if (!g) return;
  if (error) { g.innerHTML = `<div class="empty">${esc(zhError(error))}</div>`; return; }
  let list = data || [];
  if (ev.mine === 'going') list = list.filter((e) => e.linli_event_rsvps?.some((r) => r.user_id === meId()));
  g.innerHTML = list.length ? list.map(eventCard).join('') : `<div class="empty" style="grid-column:1/-1">还没有活动。${state.session ? '<a href="#/e/new" style="color:var(--brand);font-weight:600">发起第一个活动吧！</a>' : ''}</div>`;
  bindGoing(g, renderEvents);
}
function renderEventNew() {
  if (!state.session) { location.hash = '#/login'; return; }
  let file = null;
  const d = new Date(Date.now() + 86400e3); d.setHours(18, 0, 0, 0);
  const local = new Date(d - d.getTimezoneOffset() * 60e3).toISOString().slice(0, 16);
  $('#view').innerHTML = `<div class="card panel"><h2 class="page-title">创建活动</h2>
    <div class="field"><label>活动名称</label><input id="evT" maxlength="100" placeholder="比如：周末社区烧烤聚会"></div>
    <div class="field"><label>类型</label><select id="evType">${EVENT_TYPES.map((t) => `<option>${t}</option>`).join('')}</select></div>
    <div class="field"><label>开始时间</label><input type="datetime-local" id="evAt" value="${local}"></div>
    <div class="field"><label>地点</label><input id="evLoc" maxlength="200" placeholder="比如：Exhibition Park 野餐区"></div>
    <div class="field"><label>城市 / 地区</label>${areaPicker('evHood', state.profile?.neighborhood || '', { lock: lockFor(state.profile?.neighborhood) })}</div>
    <div class="field"><label>活动介绍</label><textarea id="evD" maxlength="3000" placeholder="活动内容、要带什么、怎么报名……"></textarea></div>
    <div class="field"><label>活动海报（可选）</label><label class="bz-photo" id="evPh">${icon('photo')}<span>上传图片</span><input type="file" id="evImg" accept="image/*" hidden></label></div>
    <div class="row"><button class="btn" id="evSave">发布活动</button><a class="btn ghost" href="#/events">取消</a></div></div>`;
  bindAreaPicker($('#view'));
  $('#evImg').onchange = (e) => { file = e.target.files[0] || null; if (file) $('#evPh').innerHTML = `<img src="${URL.createObjectURL(file)}" alt="">`; };
  $('#evSave').onclick = async () => {
    const title = $('#evT').value.trim(); if (!title) return toast('请填写活动名称');
    const at = $('#evAt').value; if (!at) return toast('请选择开始时间');
    const btn = $('#evSave'); btn.disabled = true;
    try {
      const image_url = file ? await uploadImage(file, 1600) : null;
      const { data, error } = await sb.from('linli_events').insert({ title, type: $('#evType').value, starts_at: new Date(at).toISOString(), location: $('#evLoc').value.trim() || null, neighborhood: areaValue('evHood') || null, description: $('#evD').value.trim() || null, image_url }).select('id').single();
      if (error) throw error;
      toast('活动已发布！'); location.hash = `#/e/${data.id}`;
    } catch (e) { toast(zhError(e)); btn.disabled = false; }
  };
}
async function renderEvent(id) {
  const v = $('#view');
  const { data: e } = await sb.from('linli_events').select(EV_FIELDS + ',linli_profiles!linli_events_created_by_fkey(nickname,avatar_url)').eq('id', id).maybeSingle();
  if (!e) { v.innerHTML = '<div class="card empty">找不到这个活动</div>'; return; }
  const mine = e.created_by === meId(), going = e.linli_event_rsvps?.some((r) => r.user_id === meId());
  v.innerHTML = `<p style="margin:0 0 10px;padding:0 4px"><a href="#/events" class="muted">← 所有活动</a></p>
    <div class="card bpage">${e.image_url ? `<img class="ev-hero" src="${esc(e.image_url)}" alt="">` : `<div class="ev-hero ph">${icon('events')}</div>`}
      <div class="bp-info"><span class="tag">${esc(e.type || '活动')}</span><h1 style="margin:4px 0">${esc(e.title)}</h1>
        <div>${icon('events', 's')} ${evTime(e.starts_at)}</div>${e.location ? `<div>${icon('pin', 's')} ${esc(e.location)}${e.neighborhood ? ' · ' + esc(areaName(e.neighborhood)) : ''}</div>` : ''}
        <div class="row" style="align-items:center">${avatar(e.linli_profiles, e.created_by, 'sm')}<span class="muted">发起人：${esc(e.linli_profiles?.nickname || '邻居')}</span></div>
        ${e.description ? `<p class="bp-desc">${esc(e.description)}</p>` : ''}
        <div class="row"><button class="btn egoing ${going ? 'on' : ''}" data-id="${e.id}" data-g="${going ? 1 : 0}">${going ? '✓ 我感兴趣' : '感兴趣？'}</button>
          <span class="muted">${e.linli_event_rsvps?.length || 0} 位邻居感兴趣</span>
          ${mine ? '<button class="btn small gray" id="evDel">删除活动</button>' : ''}</div></div></div>`;
  bindGoing(v, () => renderEvent(id));
  const del = $('#evDel'); if (del) del.onclick = async () => {
    if (!confirm(T('确定删除这个活动吗？'))) return;
    const { error } = await sb.from('linli_events').delete().eq('id', id);
    if (error) toast(zhError(error)); else { toast('已删除'); location.hash = '#/events'; }
  };
}

// ================= 商家中心（商家注册介绍页） =================
function renderBizLanding() {
  const goClaim = state.session ? '#/biz/claim' : '#/';
  const v = $('#view');
  v.innerHTML = `<div class="bl">
    <header class="bl-bar"><a class="bl-brand" href="#/business"><svg class="logo-svg" width="32" height="32" viewBox="0 0 48 48" fill="none" aria-hidden="true"><rect width="48" height="48" rx="13" fill="#106348"/><g fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 21.5L24 9.5L38.5 21.5"/><circle cx="24" cy="29" r="9.5"/></g><circle cx="24" cy="29" r="3.8" fill="#fa914f"/></svg><b>邻里圈</b><span>商家</span></a>
      <nav><a href="#bl-start">入门指南</a><a href="#bl-ads">广告</a><a href="#bl-res">资源</a></nav>
      <div class="bl-acts">${state.session ? '<a href="#/">回到邻里圈</a>' : '<a href="#/login">登录</a>'}<a class="btn" href="${goClaim}" data-claim>创建商家页面</a><a class="btn gray" href="${goClaim}" data-claim>立即投放广告</a></div></header>
    <section class="bl-hero"><div class="bl-copy"><h1>欢迎来到<br><b>邻里圈商家中心</b></h1>
        <p>在这里免费创建商家页面，让附近的华人邻居认识你、收藏你、推荐你。</p>
        <p>用<b>邻里圈广告</b>，把你的生意展示给真正住在你附近的人。</p>
        <a class="btn big-r" href="${goClaim}" data-claim>马上开始</a></div>
      <div class="bl-pic"><img src="${BIZ_DEMO_PHOTO}" alt="一位店主在自己的店里用平板电脑">
        <div class="bl-stats"><div><b>真实邻居</b><span>每位用户都按自己的社区加入</span></div>
          <div><b>真实需求</b><span>邻居们在这里找装修、餐馆、补习班</span></div>
          <div><b>就在附近</b><span>按社区和距离把你推荐给附近的人</span></div></div></div></section>
    <section class="bl-why" id="bl-start"><h2>为什么选择邻里圈？<br>真实的邻居，真实的口碑。</h2>
      <div class="bl-3"><div>${icon('heart')}<b>邻居信得过</b><p>邻居推荐比广告更有说服力。被收藏和推荐得越多，你的商家越容易被看到。</p></div>
        <div>${icon('store')}<b>免费商家页面</b><p>电话、地址、营业介绍、照片、服务范围，一页说清楚，几分钟就能建好。</p></div>
        <div>${icon('chart')}<b>看得见的效果</b><p>后台随时看收藏、提及和浏览数字，知道有多少邻居关注你。</p></div></div></section>
    <section class="bl-ads" id="bl-ads"><div class="bl-copy"><h2>和邻居在一起的广告</h2>
        <p>不管是街角小店还是连锁品牌，邻里圈都能帮你在邻居做决定的时候出现在他们面前。</p>
        <ul><li>${icon('check', 's')} 按社区和距离投放，只给附近的人看</li><li>${icon('check', 's')} 按兴趣话题投放，比如装修、留学、美食</li><li>${icon('check', 's')} 三种目标：推广商家、增加网站访问、获取客户线索</li></ul>
        <a class="btn dark" href="${goClaim}" data-claim>创建广告</a></div>
      <div class="bl-mock">${adPreview({ name: '小林服装店', cover_url: '' }, { headline: '冬季新款到店，邻居九折', body: '我们在社区里开了 8 年，欢迎邻居来逛逛。到店说"邻里圈"打九折。', image_url: BIZ_DEMO_PHOTO, cta: 'message' })}</div></section>
    <section class="bl-res" id="bl-res"><h2>小商家资源</h2>
      <div class="bl-3"><a href="${goClaim}" data-claim>${icon('store')}<b>创建商家页面</b><p>认领你的商家页面，填写电话、地址和类别。</p></a>
        <a href="#/c/商家推荐">${icon('news')}<b>发布商家动态</b><p>在商家后台点"发布"，把新品和优惠告诉邻居。</p></a>
        <a href="#/c/商家推荐">${icon('like')}<b>收藏与推荐</b><p>看看邻居们最爱的本地好店是怎么做的。</p></a></div></section>
    <section class="bl-cta"><h2>加入你的社区，找到新顾客，让生意越做越好</h2><a class="btn big-r" href="${goClaim}" data-claim>免费创建商家页面</a></section>
    <footer class="bl-foot">邻里圈 · <a href="#/rules">社区守则</a> · <a href="#/rules">商家使用条款</a> · <a href="#/">回到首页</a></footer></div>`;
  if (!state.session) v.querySelectorAll('[data-claim]').forEach((a) => a.onclick = () => { sessionStorage.setItem('afterLogin', '/biz/claim'); toast('先免费注册一个邻里圈账号，再创建商家页面'); });
  v.querySelectorAll('.bl-bar nav a, .bl-acts a[href^="#bl"]').forEach((a) => a.onclick = (e) => { e.preventDefault(); document.querySelector(a.getAttribute('href'))?.scrollIntoView({ behavior: 'smooth' }); });
}

// ================= 私信 =================
const MSG_FIELDS = 'id,sender_id,recipient_id,body,post_id,business_id,read_at,created_at';
async function refreshBadges() {
  if (!state.session) return;
  const [m, n] = await Promise.all([
    sb.from('linli_messages').select('id', { count: 'exact', head: true }).eq('recipient_id', meId()).is('read_at', null),
    sb.from('linli_notifications').select('id', { count: 'exact', head: true }).eq('user_id', meId()).is('read_at', null),
  ]);
  const put = (id, c) => { const el = $(id); if (el) { el.textContent = c > 99 ? '99+' : c || ''; el.hidden = !c; } };
  put('#mBadge', m.count || 0); put('#nBadge', n.count || 0);
}
setInterval(() => { if (document.visibilityState === 'visible') refreshBadges(); }, 30000);
function startDM(uid, ctx) {
  if (!state.session) { toast('登录后才能发私信'); return; }
  if (uid === meId()) { toast('不能给自己发私信'); return; }
  if (ctx) sessionStorage.setItem('dmCtx', JSON.stringify(ctx)); else sessionStorage.removeItem('dmCtx');
  location.hash = '#/messages/' + uid;
}
async function renderMessages(otherId) {
  if (!state.session) { location.hash = '#/login'; return; }
  const v = $('#view');
  const { data: msgs } = await sb.from('linli_messages').select(MSG_FIELDS).or(`sender_id.eq.${meId()},recipient_id.eq.${meId()}`).order('created_at', { ascending: false }).limit(500);
  const convs = new Map();
  for (const m of msgs || []) {
    const o = m.sender_id === meId() ? m.recipient_id : m.sender_id;
    if (!convs.has(o)) convs.set(o, { last: m, unread: 0 });
    if (m.recipient_id === meId() && !m.read_at && o !== otherId) convs.get(o).unread++;
  }
  if (otherId && !convs.has(otherId)) convs.set(otherId, { last: null, unread: 0 });
  const ids = [...convs.keys()];
  const { data: profs } = ids.length ? await sb.from('linli_profiles').select('id,nickname,avatar_url,neighborhood').in('id', ids) : { data: [] };
  const P = Object.fromEntries((profs || []).map((p) => [p.id, p]));
  v.innerHTML = `<div class="card chat ${otherId ? 'open' : ''}"><aside class="chat-list"><h2>私信</h2>
      ${ids.length ? ids.map((id) => { const c = convs.get(id), p = P[id] || {};
        return `<a class="conv ${id === otherId ? 'on' : ''}" href="#/messages/${id}">${avatar(p, id)}<div><b>${esc(p.nickname || '邻居')}</b>
          <span>${c.last ? (c.last.sender_id === meId() ? '我：' : '') + esc(c.last.body.slice(0, 30)) : '新对话'}</span></div>
          <em>${c.last ? timeAgo(c.last.created_at) : ''}${c.unread ? `<i>${c.unread}</i>` : ''}</em></a>`; }).join('')
        : '<p class="muted" style="padding:0 16px">还没有私信。在二手商品、商家页面或邻居的主页上点"发私信"就能开始聊天。</p>'}</aside>
    <section class="chat-main" id="chatMain">${otherId ? '' : `<div class="chat-empty">${icon('chat')}<p>选一个对话开始聊天</p></div>`}</section></div>`;
  if (!otherId) return;
  const other = P[otherId] || {};
  const ctx = JSON.parse(sessionStorage.getItem('dmCtx') || 'null');
  let ctxHtml = '';
  if (ctx?.post_id) { const { data: p } = await sb.from('linli_posts').select('id,title,price,image_urls').eq('id', ctx.post_id).maybeSingle(); if (p) ctxHtml = `<a class="chat-ctx" href="#/post/${p.id}">${p.image_urls?.[0] ? `<img src="${esc(p.image_urls[0])}" alt="">` : icon('sale')}<div><span class="muted small">关于这个商品</span><b>${esc(p.title)}</b>${p.price != null ? `<span>${Number(p.price) === 0 ? '免费' : money(p.price)}</span>` : ''}</div></a>`; }
  if (ctx?.business_id) { const { data: b } = await sb.from('linli_businesses').select('id,name').eq('id', ctx.business_id).maybeSingle(); if (b) ctxHtml = `<a class="chat-ctx" href="#/b/${b.id}">${icon('store')}<div><span class="muted small">联系商家</span><b>${esc(b.name)}</b></div></a>`; }
  $('#chatMain').innerHTML = `<header class="chat-head"><a class="iconbtn back-btn" href="#/messages">${icon('left')}</a><a href="#/u/${otherId}">${avatar(other, otherId, 'sm')}</a>
      <div><b>${esc(other.nickname || '邻居')}</b><span class="muted small">${esc(areaName(other.neighborhood))}</span></div></header>
    ${ctxHtml}<div class="chat-thread" id="thread"></div>
    <form class="chat-send" id="chatForm"><textarea id="chatText" rows="1" maxlength="2000" placeholder="写私信…"></textarea><button class="btn" id="chatBtn">发送</button></form>`;
  const drawThread = async () => {
    if (currentPath() !== '/messages/' + otherId) return false;
    const { data } = await sb.from('linli_messages').select(MSG_FIELDS).or(`and(sender_id.eq.${meId()},recipient_id.eq.${otherId}),and(sender_id.eq.${otherId},recipient_id.eq.${meId()})`).order('created_at').limit(300);
    const t = $('#thread'); if (!t) return false;
    const atBottom = t.scrollHeight - t.scrollTop - t.clientHeight < 60;
    t.innerHTML = (data || []).length ? data.map((m) => `<div class="msg ${m.sender_id === meId() ? 'me' : ''}"><div class="bub">${esc(m.body)}</div><span>${timeAgo(m.created_at)}${m.sender_id === meId() && m.read_at ? ' · 已读' : ''}</span></div>`).join('')
      : `<p class="muted" style="text-align:center">给 ${esc(other.nickname || '邻居')} 打个招呼吧 👋</p>`;
    if (atBottom || !drawThread.done) t.scrollTop = t.scrollHeight;
    drawThread.done = true;
    const unread = (data || []).filter((m) => m.recipient_id === meId() && !m.read_at).map((m) => m.id);
    if (unread.length) { await sb.from('linli_messages').update({ read_at: new Date().toISOString() }).in('id', unread); refreshBadges(); }
    return true;
  };
  await drawThread();
  const tick = async () => { if (await drawThread()) setTimeout(tick, 8000); };
  setTimeout(tick, 8000);
  const ta = $('#chatText'); ta.focus();
  ta.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('#chatForm').requestSubmit(); } };
  $('#chatForm').onsubmit = async (e) => {
    e.preventDefault();
    const body = ta.value.trim(); if (!body) return;
    const btn = $('#chatBtn'); btn.disabled = true;
    const row = { recipient_id: otherId, body };
    if (ctx && !sessionStorage.getItem('dmCtxSent')) { row.post_id = ctx.post_id || null; row.business_id = ctx.business_id || null; }
    const { error } = await sb.from('linli_messages').insert(row);
    btn.disabled = false;
    if (error) return toast(zhError(error));
    sessionStorage.removeItem('dmCtx');
    ta.value = ''; drawThread.done = false; await drawThread();
  };
}

// ================= 通知 =================
async function renderNotifications() {
  if (!state.session) { location.hash = '#/login'; return; }
  const v = $('#view');
  v.innerHTML = '<p class="muted">加载中…</p>';
  const { data, error } = await sb.from('linli_notifications').select('id,type,read_at,created_at,post_id,business_id,event_id,group_id,actor:linli_profiles!linli_notifications_actor_id_fkey(id,nickname,avatar_url),linli_posts(title),linli_businesses(name),linli_events(title),linli_groups(name)')
    .eq('user_id', meId()).order('created_at', { ascending: false }).limit(100);
  if (error) { v.innerHTML = `<div class="card empty">${esc(zhError(error))}</div>`; return; }
  const text = (n) => {
    const t = (s) => `「${esc((s || '').slice(0, 24))}」`;
    if (n.type === 'comment') return [`评论了你的帖子${t(n.linli_posts?.title)}`, `#/post/${n.post_id}`, 'comment'];
    if (n.type === 'reaction') return [`回应了你的帖子${t(n.linli_posts?.title)}`, `#/post/${n.post_id}`, 'heart'];
    if (n.type === 'fave') return [`收藏了你的商家${t(n.linli_businesses?.name)}`, `#/b/${n.business_id}`, 'store'];
    if (n.type === 'group_request') return [`申请加入你管理的小组${t(n.linli_groups?.name)}`, `#/g/${n.group_id}/manage`, 'groups'];
    if (n.type === 'group_approved') return [`批准你加入小组${t(n.linli_groups?.name)}`, `#/g/${n.group_id}`, 'groups'];
    if (n.type === 'claim_ok') return [`你认领的商家${t(n.linli_businesses?.name)}已通过审核，点这里确认一下资料`, `#/b/${n.business_id}/edit`, 'store'];
    if (n.type === 'claim_no') return [`你对${t(n.linli_businesses?.name)}的认领申请没有通过，如有疑问可以再提交一次`, `#/b/${n.business_id}`, 'store'];
    if (n.type === 'rsvp') return [`对你的活动${t(n.linli_events?.title)}感兴趣`, `#/e/${n.event_id}`, 'events'];
    return ['给你发了私信', `#/messages/${n.actor?.id}`, 'chat'];
  };
  v.innerHTML = `<div class="row" style="justify-content:space-between;align-items:center"><h2 class="page-title" style="margin:0">通知</h2>
      ${data.length ? '<button class="btn small gray" id="nClear">全部清除</button>' : ''}</div>
    <div class="card" style="margin-top:12px;padding:4px 0">${data.length ? data.map((n) => { const [s, href, ic] = text(n);
      return `<a class="notif ${n.read_at ? '' : 'new'}" href="${href}"><span class="nav-av">${avatar(n.actor, n.actor?.id, 'sm')}<i>${icon(ic, 's')}</i></span>
        <div><b>${esc(n.actor?.nickname || (/^claim/.test(n.type) ? '邻里圈' : '邻居'))}</b> ${s}<span class="muted small">${timeAgo(n.created_at)}</span></div></a>`; }).join('')
      : `<div class="empty">${icon('bell')}<br>暂时没有新通知。有人回复、回应你的帖子，或收藏你的商家时，会在这里告诉你。</div>`}</div>`;
  const unread = data.filter((n) => !n.read_at).map((n) => n.id);
  if (unread.length) { await sb.from('linli_notifications').update({ read_at: new Date().toISOString() }).in('id', unread); refreshBadges(); }
  const c = $('#nClear'); if (c) c.onclick = async () => { await sb.from('linli_notifications').delete().eq('user_id', meId()); renderNotifications(); };
}

// ================= 广告：预算、确认、详情、首页展示 =================
const CAMP_ST = { draft: '草稿', pending: '审核中', active: '投放中', paused: '已暂停', ended: '已结束', rejected: '未通过' };
const campMoney = (n) => '$' + (+n).toFixed(+n % 1 ? 2 : 0);
const todayStr = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
function campSteps(cur) {
  const s = ['目标', '广告', '预算和范围', '确认'];
  return `<div class="camp-steps">${s.map((t, i) => `<span class="${i < cur ? 'done' : i === cur ? 'on' : ''}"><i>${i < cur ? '✓' : i + 1}</i>${t}</span>`).join('<em></em>')}</div>`;
}
function campDays(c) {
  if (!c.end_date) return null;
  const a = new Date(c.start_date || todayStr()), b = new Date(c.end_date);
  return Math.max(1, Math.round((b - a) / 864e5) + 1);
}
async function loadCamp(id, cid) {
  const { data: c } = await sb.from('linli_campaigns').select('*').eq('id', cid).eq('business_id', id).maybeSingle();
  if (!c) $('#view').innerHTML = '<div class="card empty">找不到这个推广活动</div>';
  return c;
}
async function renderCampBudget(id, cid) {
  const b = await bizAdminChrome(id, 'ads'); if (!b) return;
  const c = await loadCamp(id, cid); if (!c) return;
  let hoodN = 0;
  if (b.neighborhood) { const { count } = await sb.from('linli_profiles').select('id', { count: 'exact', head: true }).eq('neighborhood', b.neighborhood); hoodN = count || 0; }
  const cur = { area_km: c.area_km || 5, daily_budget: c.daily_budget || 10, start_date: c.start_date || todayStr(), end_date: c.end_date || '' };
  const areas = [2, 5, 10, 25, 50], budgets = [5, 10, 20, 50];
  $('#view').innerHTML = `<div class="crumb-row"><a class="crumb plain-c" href="#/ba/${id}/ads">推广活动</a> ${icon('right', 's')} <span class="crumb">预算和范围</span></div>
    ${campSteps(2)}
    <h2 class="page-title big">预算和投放范围</h2>
    <div class="card camp-card"><b class="camp-h">投放范围</b><p class="muted small" style="margin:2px 0 10px">你的广告会展示给商家周边这个范围内的邻居。</p>
      <div class="pills" id="cArea">${areas.map((k) => `<button type="button" data-v="${k}" class="${k === cur.area_km ? 'on' : ''}">${k} 公里</button>`).join('')}</div>
      ${b.neighborhood ? `<p class="small muted" style="margin:10px 0 0">${icon('pin', 's')} 你的商家在 <b>${esc(areaName(b.neighborhood))}</b>，这个地区目前有 <b>${hoodN}</b> 位邻居在邻里圈。</p>` : ''}</div>
    <div class="card camp-card"><b class="camp-h">每日预算</b><p class="muted small" style="margin:2px 0 10px">每天最多花这么多钱，随时可以修改或暂停（加元）。</p>
      <div class="pills" id="cBud">${budgets.map((k) => `<button type="button" data-v="${k}" class="${k === +cur.daily_budget ? 'on' : ''}">${campMoney(k)} / 天</button>`).join('')}
        <label class="pill-in">自定义 $<input id="cBudIn" type="number" min="1" max="10000" step="1" value="${budgets.includes(+cur.daily_budget) ? '' : cur.daily_budget}" placeholder="金额"></label></div></div>
    <div class="card camp-card"><b class="camp-h">投放时间</b>
      <div class="when"><label>开始日期<input type="date" id="cStart" min="${todayStr()}" value="${cur.start_date}"></label></div>
      <label class="radio-l"><input type="radio" name="cEnd" value="none" ${cur.end_date ? '' : 'checked'}> 一直投放，直到我暂停</label>
      <label class="radio-l"><input type="radio" name="cEnd" value="date" ${cur.end_date ? 'checked' : ''}> 设定结束日期</label>
      <div class="when" id="cEndRow" ${cur.end_date ? '' : 'hidden'}><label>结束日期<input type="date" id="cEndD" value="${cur.end_date}"></label></div></div>
    <div class="row ad-foot"><a class="btn gray big-r" href="#/ba/${id}/ads/${cid}/ad">上一步</a><button class="btn dark big-r" id="cNext2">下一步</button></div>`;
  const side = () => {
    const days = campDays(cur);
    $('#rightbar').innerHTML = `<div class="card side-card"><b class="res-h">花费估算</b>
      <div class="cost"><span>每日预算</span><b>${campMoney(cur.daily_budget)}</b></div>
      <div class="cost"><span>投放天数</span><b>${days ? days + ' 天' : '不限'}</b></div>
      <div class="cost total"><span>${days ? '最多总花费' : '每 30 天最多'}</span><b>${campMoney(cur.daily_budget * (days || 30))}</b></div>
      <p class="muted small">提交后会先审核。在线付款开通前，不会收取任何费用。</p></div>
      <div class="card side-card adp-card"><b class="res-h">广告预览</b>${adPreview(b, c)}</div>`;
  };
  const pick = (box, key, conv) => box.querySelectorAll('button').forEach((x) => x.onclick = () => { cur[key] = conv(x.dataset.v); box.querySelectorAll('button').forEach((y) => y.classList.toggle('on', y === x)); if (key === 'daily_budget') $('#cBudIn').value = ''; side(); });
  pick($('#cArea'), 'area_km', Number); pick($('#cBud'), 'daily_budget', Number);
  $('#cBudIn').oninput = () => { const v = +$('#cBudIn').value; if (v >= 1) { cur.daily_budget = v; $('#cBud').querySelectorAll('button').forEach((y) => y.classList.remove('on')); side(); } };
  $('#cStart').onchange = () => { cur.start_date = $('#cStart').value || todayStr(); $('#cEndD').min = cur.start_date; side(); };
  document.querySelectorAll('[name=cEnd]').forEach((r) => r.onchange = () => { const on = r.value === 'date' && r.checked; $('#cEndRow').hidden = !on; cur.end_date = on ? $('#cEndD').value : ''; side(); });
  $('#cEndD').min = cur.start_date; $('#cEndD').onchange = () => { cur.end_date = $('#cEndD').value; side(); };
  side();
  $('#cNext2').onclick = async () => {
    if (!(cur.daily_budget >= 1)) return toast('请填写每日预算');
    if (document.querySelector('[name=cEnd]:checked').value === 'date' && !cur.end_date) return toast('请选择结束日期');
    if (cur.end_date && cur.end_date < cur.start_date) return toast('结束日期不能早于开始日期');
    const { error } = await sb.from('linli_campaigns').update({ area_km: cur.area_km, daily_budget: cur.daily_budget, start_date: cur.start_date, end_date: cur.end_date || null }).eq('id', cid);
    if (error) return toast(zhError(error));
    location.hash = `#/ba/${id}/ads/${cid}/review`;
  };
}
function campSummary(id, c, edit = true) {
  const days = campDays(c);
  const row = (t, v, link) => `<div class="sum-row"><span>${t}</span><b>${v}</b>${edit && link ? `<a href="#/ba/${id}/ads/${c.id}/${link}">修改</a>` : ''}</div>`;
  return row('目标', OBJECTIVES.find((o) => o[0] === c.objective)?.[1] || '—', '')
    + row('广告标题', esc(c.headline || '—'), 'ad')
    + row('投放范围', `商家周边 ${c.area_km} 公里`, 'budget')
    + row('每日预算', c.daily_budget ? campMoney(c.daily_budget) : '—', 'budget')
    + row('投放时间', `${c.start_date || '—'} 起，${c.end_date ? `到 ${c.end_date}（${days} 天）` : '一直投放'}`, 'budget')
    + (c.daily_budget ? row(days ? '最多总花费' : '每 30 天最多', campMoney(c.daily_budget * (days || 30)), '') : '');
}
async function renderCampReview(id, cid) {
  const b = await bizAdminChrome(id, 'ads'); if (!b) return;
  const c = await loadCamp(id, cid); if (!c) return;
  if (!c.headline) { location.hash = `#/ba/${id}/ads/${cid}/ad`; return; }
  if (!c.daily_budget) { location.hash = `#/ba/${id}/ads/${cid}/budget`; return; }
  $('#view').innerHTML = `<div class="crumb-row"><a class="crumb plain-c" href="#/ba/${id}/ads">推广活动</a> ${icon('right', 's')} <span class="crumb">确认</span></div>
    ${campSteps(3)}
    <h2 class="page-title big">确认并提交</h2>
    <div class="card camp-card"><b class="camp-h">${esc(c.name || '推广活动')}</b>${campSummary(id, c)}</div>
    <div class="card camp-card"><b class="camp-h">付款方式</b>
      <div class="pay-box">${icon('shield')}<div><b>在线付款即将开通</b><p class="muted small">现在提交后，广告会先进入审核。审核期间、以及付款开通之前，都不会向你收取任何费用。</p></div></div></div>
    <div class="card camp-card"><label class="agree"><input type="checkbox" id="cAgree"> 我确认广告内容真实，并同意 <a href="#/rules">商家广告条款</a></label></div>
    <div class="row ad-foot"><a class="btn gray big-r" href="#/ba/${id}/ads/${cid}/budget">上一步</a><button class="btn big-r" id="cSubmit">提交审核</button></div>`;
  $('#rightbar').innerHTML = `<div class="card side-card adp-card"><b class="res-h">广告预览</b>${adPreview(b, c)}</div>`;
  $('#cSubmit').onclick = async () => {
    if (!$('#cAgree').checked) return toast('请先勾选同意条款');
    $('#cSubmit').disabled = true;
    const { error } = await sb.from('linli_campaigns').update({ status: 'pending', submitted_at: new Date().toISOString() }).eq('id', cid);
    if (error) { $('#cSubmit').disabled = false; return toast(zhError(error)); }
    $('#view').innerHTML = `<div class="card soon-box">${icon('check')}<h2>已提交审核</h2>
      <p class="muted">我们会尽快审核你的广告。审核通过后，附近的邻居就会在首页看到它。现在不会收取任何费用。</p>
      <a class="btn" href="#/ba/${id}/ads/${cid}">查看推广活动</a></div>`;
  };
}
async function renderCampDetail(id, cid) {
  const b = await bizAdminChrome(id, 'ads'); if (!b) return;
  const c = await loadCamp(id, cid); if (!c) return;
  const cnt = async (k) => (await sb.from('linli_ad_events').select('id', { count: 'exact', head: true }).eq('campaign_id', cid).eq('kind', k)).count || 0;
  const [views, clicks] = await Promise.all([cnt('view'), cnt('click')]);
  const ctr = views ? (clicks / views * 100).toFixed(1) + '%' : '—';
  const acts = [];
  if (c.status === 'draft') acts.push(`<a class="btn" href="#/ba/${id}/ads/${cid}/${!c.headline ? 'ad' : !c.daily_budget ? 'budget' : 'review'}">继续完成</a>`);
  if (c.status === 'active') acts.push('<button class="btn gray" id="cPause">暂停投放</button>');
  if (c.status === 'paused') acts.push(`<button class="btn" id="cResume" ${c.approved_at ? '' : 'disabled'}>继续投放</button>`);
  acts.push(`<a class="btn gray" href="#/ba/${id}/ads/${cid}/ad">修改广告</a>`, `<a class="btn gray" href="#/ba/${id}/ads/${cid}/budget">修改预算</a>`, '<button class="btn gray danger-t" id="cDel">删除</button>');
  const note = { pending: '广告正在审核中，通过后会自动开始投放。', rejected: '广告没有通过审核，请修改内容后重新提交。', draft: '这个推广活动还没有提交。' }[c.status];
  $('#view').innerHTML = `<div class="crumb-row"><a class="crumb plain-c" href="#/ba/${id}/ads">推广活动</a> ${icon('right', 's')} <span class="crumb">${esc(c.name || '推广活动')}</span></div>
    <div class="row" style="justify-content:space-between;align-items:center;margin:8px 0 12px"><h2 class="page-title big" style="margin:0">${esc(c.name || c.headline || '推广活动')}</h2><em class="st ${c.status}">${CAMP_ST[c.status]}</em></div>
    ${note ? `<div class="card camp-note">${note}</div>` : ''}
    <div class="card bdash"><b>广告效果</b><div class="ba-stats"><div><b>${views}</b><span>展示次数</span></div><div><b>${clicks}</b><span>按钮点击</span></div><div><b>${ctr}</b><span>点击率</span></div></div></div>
    <div class="card camp-card"><b class="camp-h">设置</b>${campSummary(id, c)}</div>
    <div class="row camp-acts">${acts.join('')}</div>`;
  $('#rightbar').innerHTML = `<div class="card side-card adp-card"><b class="res-h">广告预览</b>${adPreview(b, c)}</div>`;
  const set = async (st) => { const { error } = await sb.from('linli_campaigns').update({ status: st }).eq('id', cid); if (error) return toast(zhError(error)); renderCampDetail(id, cid); };
  if ($('#cPause')) $('#cPause').onclick = () => set('paused');
  if ($('#cResume')) $('#cResume').onclick = () => set('active');
  $('#cDel').onclick = async () => {
    if (!confirm('确定删除这个推广活动吗？')) return;
    const { error } = await sb.from('linli_campaigns').delete().eq('id', cid);
    if (error) return toast(zhError(error));
    toast('已删除'); location.hash = `#/ba/${id}/ads`;
  };
}
// 首页信息流里的赞助广告
async function injectFeedAd(list) {
  if (!state.session || !list) return;
  const { data } = await sb.from('linli_campaigns').select('id,headline,body,image_url,cta,owner_id,linli_businesses(id,name,cover_url,phone,website,owner_id,neighborhood,show_address,lat,lon)').eq('status', 'active').limit(20);
  if (!data?.length) return;
  const c = data[Math.floor(Math.random() * data.length)], b = c.linli_businesses; if (!b) return;
  const el = document.createElement('div');
  el.className = 'card feed-ad';
  el.innerHTML = adPreview(b, c) + (exact(b) ? `<div class="ad-where">${icon('pin', 's')}<span>${esc(areaName(b.neighborhood) || '查看位置')}</span><a href="#/b/${b.id}">看地图</a><a href="${navUrl(b)}" target="_blank" rel="noopener" class="ad-nav">导航 ${icon('locate', 's')}</a></div>` : '');
  const after = list.children[1] || list.lastElementChild;
  after ? after.after(el) : list.append(el);
  const mine = c.owner_id === meId();
  const k = 'adv' + c.id;
  if (!mine && !sessionStorage.getItem(k)) { sessionStorage.setItem(k, 1); sb.from('linli_ad_events').insert({ campaign_id: c.id, kind: 'view' }).then(() => {}); }
  el.querySelector('.adp-top').style.cursor = 'pointer';
  el.querySelector('.adp-top').onclick = () => { location.hash = '#/b/' + b.id; };
  el.querySelector('.adp-cta').onclick = async () => {
    if (!mine) sb.from('linli_ad_events').insert({ campaign_id: c.id, kind: 'click' }).then(() => {});
    if (c.cta === 'call' && b.phone) location.href = 'tel:' + b.phone.replace(/[^\d+]/g, '');
    else if (c.cta === 'website' && b.website) window.open(/^https?:/.test(b.website) ? b.website : 'https://' + b.website, '_blank', 'noopener');
    else if (c.cta === 'message' && !mine) startDM(b.owner_id, { business_id: b.id });
    else location.hash = '#/b/' + b.id;
  };
}

// ================= 举报、屏蔽、管理后台 =================
const REPORT_REASONS = ['垃圾广告或刷屏', '骚扰、辱骂或欺凌', '虚假或误导信息', '诈骗或可疑交易', '色情或暴力内容', '歧视或仇恨言论', '泄露他人隐私', '其他'];
async function loadSafety() {
  state.blocked = new Set(); state.isAdmin = false;
  if (!state.session) return;
  const [{ data: bl }, { data: adm }] = await Promise.all([
    sb.from('linli_blocks').select('blocked_id').eq('blocker_id', meId()),
    sb.rpc('linli_is_admin'),
  ]);
  state.blocked = new Set((bl || []).map((x) => x.blocked_id));
  state.isAdmin = adm === true;
}
// 网站功能开关（管理后台 → 功能开关）。读不到时按“关闭”处理。
async function loadSettings() {
  try {
    const { data } = await Promise.race([sb.from('linli_settings').select('key,value'), sleep(4000).then(() => ({ data: null }))]);
    const m = Object.fromEntries((data || []).map((r) => [r.key, r.value]));
    state.watchOn = m.watch_enabled === true;
    state.mapGoogle = m.map_google === true; state.gmapsKey = typeof m.google_maps_key === 'string' ? m.google_maps_key : '';
  } catch { state.watchOn = false; state.mapGoogle = false; }
  setMapProvider({ google: state.mapGoogle, key: state.gmapsKey });
}
const isBlocked = (uid) => !!state.blocked?.has(uid);
function openReport(type, targetId, targetUser, snapshot) {
  if (!state.session) { toast('登录后才能举报'); return; }
  const m = document.createElement('div');
  m.className = 'modal-bg';
  m.innerHTML = `<div class="rmodal card"><div class="row" style="justify-content:space-between;align-items:center"><h3 style="margin:0">举报</h3><button class="iconbtn" data-x aria-label="关闭">✕</button></div>
    <p class="muted small" style="margin:6px 0 12px">你的举报是匿名的，对方不会知道是谁举报的。</p>
    <div class="rp-list">${REPORT_REASONS.map((r, i) => `<label class="rp"><input type="radio" name="rpR" value="${r}" ${i === 0 ? 'checked' : ''}> ${r}</label>`).join('')}</div>
    <textarea id="rpD" maxlength="1000" placeholder="补充说明（可选）" style="margin-top:10px;min-height:70px"></textarea>
    ${targetUser && targetUser !== meId() ? `<label class="rp" style="margin-top:6px"><input type="checkbox" id="rpBlock"> 同时屏蔽这个人</label>` : ''}
    <div class="row" style="justify-content:flex-end;margin-top:12px;gap:8px"><button class="btn gray" data-x>取消</button><button class="btn" id="rpGo">提交举报</button></div></div>`;
  document.body.append(m);
  const close = () => m.remove();
  m.querySelectorAll('[data-x]').forEach((b) => b.onclick = close);
  m.onclick = (e) => { if (e.target === m) close(); };
  m.querySelector('#rpGo').onclick = async () => {
    const btn = m.querySelector('#rpGo'); btn.disabled = true;
    const { error } = await sb.from('linli_reports').insert({ target_type: type, target_id: String(targetId), target_user: targetUser || null,
      reason: m.querySelector('[name=rpR]:checked').value, details: m.querySelector('#rpD').value.trim() || null, snapshot: (snapshot || '').slice(0, 2000) || null });
    if (error) { btn.disabled = false; return toast(zhError(error)); }
    const blk = m.querySelector('#rpBlock');
    close();
    if (blk?.checked) await blockUser(targetUser, true); else toast('已收到举报，我们会尽快处理');
  };
}
async function blockUser(uid, quiet) {
  if (!state.session || !uid || uid === meId()) return;
  if (!quiet && !confirm(T('屏蔽后，你将看不到 TA 的帖子和留言，TA 也不能再给你发私信。确定屏蔽吗？'))) return;
  const { error } = await sb.from('linli_blocks').upsert({ blocker_id: meId(), blocked_id: uid });
  if (error) return toast(zhError(error));
  state.blocked.add(uid);
  toast(quiet ? '已举报并屏蔽' : '已屏蔽，可以在"设置 → 屏蔽名单"里取消');
  route();
}
async function unblockUser(uid) {
  const { error } = await sb.from('linli_blocks').delete().eq('blocker_id', meId()).eq('blocked_id', uid);
  if (error) return toast(zhError(error));
  state.blocked.delete(uid); toast('已取消屏蔽');
}
async function renderBlocked() {
  if (!state.session) { location.hash = '#/login'; return; }
  const ids = [...state.blocked];
  const { data } = ids.length ? await sb.from('linli_profiles').select('id,nickname,avatar_url,neighborhood').in('id', ids) : { data: [] };
  $('#view').innerHTML = `<div class="card panel"><h2 class="page-title">屏蔽名单</h2>
    <p class="muted small">你看不到这些人的帖子和留言，他们也不能给你发私信。</p>
    <div id="blkList">${data?.length ? data.map((p) => `<div class="blk-row">${avatar(p, p.id, 'sm')}<div style="flex:1"><b>${esc(p.nickname)}</b><br><span class="muted small">${esc(areaName(p.neighborhood))}</span></div><button class="btn small gray" data-u="${p.id}">取消屏蔽</button></div>`).join('')
      : '<div class="empty">你还没有屏蔽任何人。</div>'}</div></div>`;
  document.querySelectorAll('#blkList [data-u]').forEach((b) => b.onclick = async () => { await unblockUser(b.dataset.u); renderBlocked(); });
}
// ---------- 管理后台 ----------
const ADMIN_TABS = [['overview', '概览'], ['drafts', '内容草稿'], ['features', '功能开关'], ['users', '用户管理'], ['biz', '商家管理'], ['claims', '认领申请'], ['reports', '举报处理'], ['ads', '广告审核'], ['posts', '帖子管理'], ['ai', 'AI 操作记录'], ['watch', '守望审核']];
const TARGET_NAME = { group: '小组', post: '帖子', comment: '留言', user: '用户', business: '商家', event: '活动', message: '私信' };
function targetLink(r) {
  return { group: `#/g/${r.target_id}/manage`, post: `#/post/${r.target_id}`, user: `#/u/${r.target_id}`, business: `#/b/${r.target_id}`, event: `#/e/${r.target_id}` }[r.target_type] || (r.target_user ? `#/u/${r.target_user}` : '');
}
async function adminDelete(type, id) {
  const t = { post: 'linli_posts', comment: 'linli_comments', business: 'linli_businesses', event: 'linli_events' }[type];
  if (!t) return { error: { message: '这种内容不能直接删除' } };
  return sb.from(t).delete().eq('id', +id);
}
// ===== 内容草稿：AI 在 Claude 里写好的帖子先放这里，管理员看、改，点「发布」才上网站 =====
const postUrl = (id) => 'https://fongbee.com/p/' + id + '/';
function wechatText(p, custom) {
  const link = postUrl(p.id);
  if (custom && custom.trim()) return custom.trim().replace(/\{链接\}/g, link) + (custom.includes('{链接}') ? '' : '\n👉 ' + link);
  const plain = String(p.content || '').replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '$1').replace(/https?:\/\/\S+/g, '').replace(/来源：[\s\S]*$/, '').replace(/\s+/g, ' ').trim();
  const sum = plain.length > 70 ? plain.slice(0, 70) + '…' : plain;
  const area = p.neighborhood ? areaName(p.neighborhood) : '';
  return `【邻里圈${area ? ' · ' + area : ''}】${p.title}\n${sum}\n👉 全文：${link}`;
}
async function copyWechat(text) {
  try { await navigator.clipboard.writeText(text); toast('微信文字已复制，去群里粘贴吧'); } catch { prompt(T('复制下面的文字，粘贴到微信群：'), text); }
}
async function renderDrafts(body, st = sessionStorage.getItem('drSt') || 'draft') {
  const [{ data, error }, { data: bots }] = await Promise.all([
    sb.from('linli_post_drafts').select('*').eq('status', st).order('created_at', { ascending: false }).limit(50),
    sb.from('linli_bot_profiles').select('profile_id,label'),
  ]);
  if (error) { body.innerHTML = `<div class="card empty">${esc(zhError(error))}</div>`; return; }
  const authors = [['', '我自己（' + (state.profile?.nickname || '管理员') + '）']].concat((bots || []).map((b) => [b.profile_id, b.label]));
  const tabs = [['draft', '待发布'], ['published', '已发布'], ['discarded', '已放弃']];
  const topicOpts = (cur) => ['<option value="">（不选话题）</option>'].concat(TOPICS.concat(['安全提醒', '本地新闻', '公共服务']).filter((v, i, a) => a.indexOf(v) === i).map((t) => `<option ${t === cur ? 'selected' : ''}>${esc(t)}</option>`)).join('');
  const card = (d) => {
    const ro = d.status !== 'draft';
    return `<div class="card adm-card dr-card" data-id="${d.id}">
      <div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><span class="muted small">${d.source === 'ai' ? 'AI 写的' : '手动新建'} · ${timeAgo(d.created_at)}${d.published_at ? ' · 发布于 ' + timeAgo(d.published_at) : ''}</span>
        ${d.post_id ? `<a class="small" href="#/post/${d.post_id}">查看帖子 ›</a>` : ''}</div>
      ${d.note ? `<blockquote>${esc(d.note)}</blockquote>` : ''}
      <div class="field"><label>标题</label><input type="text" data-f="title" maxlength="100" value="${esc(d.title)}" ${ro ? 'disabled' : ''}></div>
      <div class="dr-grid">
        <div class="field"><label>话题</label><select data-f="topic" ${ro ? 'disabled' : ''}>${topicOpts(d.topic)}</select></div>
        <div class="field"><label>地区</label><input type="text" data-f="neighborhood" maxlength="40" value="${esc(d.neighborhood)}" ${ro ? 'disabled' : ''}></div>
        <div class="field"><label>用哪个账号发</label><select data-f="author_id" ${ro ? 'disabled' : ''}>${authors.map(([v, l]) => `<option value="${esc(v)}" ${(d.author_id || '') === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>
      </div>
      <div class="field"><label>正文</label><textarea data-f="content" rows="9" maxlength="5000" ${ro ? 'disabled' : ''}>${esc(d.content)}</textarea></div>
      ${(d.image_urls || []).length ? `<div class="dr-imgs">${d.image_urls.map((u) => `<img src="${esc(u)}" alt="">`).join('')}</div>` : ''}
      <div class="field"><label>微信群文字 <span class="muted small">（不填就自动生成：标题 + 简介 + 链接）</span></label><textarea data-f="wechat_text" rows="3" maxlength="1000" placeholder="可以留空" ${ro ? 'disabled' : ''}>${esc(d.wechat_text || '')}</textarea></div>
      <div class="row" style="gap:8px;flex-wrap:wrap">${ro
        ? (d.post_id ? '<button class="btn small" data-a="wx">复制微信文字</button>' : '') + (d.status === 'discarded' ? '<button class="btn small ghost" data-a="back">放回待发布</button>' : '')
        : '<button class="btn small" data-a="pub">发布到网站</button><button class="btn small ghost" data-a="save">保存修改</button><button class="btn small ghost" data-a="drop">放弃</button>'}</div>
    </div>`;
  };
  body.innerHTML = `<div class="card adm-card"><b>怎么用</b><p class="muted small">在 Claude 里说"帮我写一篇……"（比如装修信息、本地生活指南），写好的稿子会出现在下面「待发布」。看一遍、改一改，点「发布到网站」才会让大家看到。发布后点「复制微信文字」，粘贴到微信群就行。</p>
      <button class="btn small ghost" id="drNew">+ 自己新建一篇</button></div>
    <div class="feed-chips">${tabs.map(([k, l]) => `<button class="chip ${k === st ? 'on' : ''}" data-st="${k}">${l}</button>`).join('')}</div>
    <div id="drList">${(data || []).map(card).join('') || `<div class="card empty">${st === 'draft' ? '没有待发布的草稿' : '这里还是空的'}</div>`}</div>`;
  body.querySelectorAll('[data-st]').forEach((b) => b.onclick = () => { sessionStorage.setItem('drSt', b.dataset.st); renderDrafts(body, b.dataset.st); });
  $('#drNew').onclick = async () => {
    const { error: e } = await sb.from('linli_post_drafts').insert({ title: '新草稿', content: '在这里写正文', source: 'manual', neighborhood: state.profile?.neighborhood || 'Guelph' });
    if (e) return toast(zhError(e)); sessionStorage.setItem('drSt', 'draft'); renderDrafts(body, 'draft');
  };
  body.querySelectorAll('.dr-card').forEach((el) => {
    const d = data.find((x) => String(x.id) === el.dataset.id);
    const vals = () => { const o = {}; el.querySelectorAll('[data-f]').forEach((f) => { o[f.dataset.f] = f.value.trim() || null; }); o.title = o.title || ''; o.content = o.content || ''; return o; };
    const save = async () => {
      const v = vals();
      if (!v.title || !v.content) { toast('标题和正文不能空'); return false; }
      if (!v.neighborhood) { toast('请填地区'); return false; }
      const { error: e } = await sb.from('linli_post_drafts').update({ ...v, updated_at: new Date().toISOString() }).eq('id', d.id);
      if (e) { toast(zhError(e)); return false; } Object.assign(d, v); return true;
    };
    const act = (a) => el.querySelector(`[data-a="${a}"]`);
    if (act('save')) act('save').onclick = async () => { if (await save()) toast('已保存'); };
    if (act('drop')) act('drop').onclick = async () => { if (!confirm(T('放弃这篇草稿？以后还可以在「已放弃」里找回来。'))) return; await sb.from('linli_post_drafts').update({ status: 'discarded' }).eq('id', d.id); el.remove(); toast('已放弃'); };
    if (act('back')) act('back').onclick = async () => { await sb.from('linli_post_drafts').update({ status: 'draft' }).eq('id', d.id); el.remove(); toast('已放回待发布'); };
    if (act('wx')) act('wx').onclick = () => copyWechat(wechatText({ ...d, id: d.post_id }, d.wechat_text));
    if (act('pub')) act('pub').onclick = async () => {
      if (!(await save())) return;
      if (!confirm(T('确定发布？发布后所有人都能看到这篇帖子。'))) return;
      const { data: pid, error: e } = await sb.rpc('linli_publish_draft', { did: d.id });
      if (e) return toast(zhError(e));
      d.post_id = pid; d.status = 'published';
      el.querySelector('.row:last-child').innerHTML = `<b class="ok-txt">✓ 已发布</b><button class="btn small" data-a="wx2">复制微信文字</button><a class="btn small ghost" href="#/post/${pid}">查看帖子</a>`;
      el.querySelectorAll('[data-f]').forEach((f) => f.disabled = true);
      el.querySelector('[data-a="wx2"]').onclick = () => copyWechat(wechatText({ ...d, id: pid }, d.wechat_text));
      toast('已发布！点「复制微信文字」去群里分享');
    };
  });
}

async function renderAdmin(tab = 'overview') {
  if (!state.session) { location.hash = '#/login'; return; }
  if (!state.isAdmin) { $('#view').innerHTML = '<div class="card empty">只有管理员才能进入管理后台</div>'; return; }
  const [{ count: openN }, { count: adN }, { count: clN }] = await Promise.all([
    sb.from('linli_reports').select('id', { count: 'exact', head: true }).eq('status', 'open'),
    sb.from('linli_campaigns').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    sb.from('linli_biz_claims').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
  ]);
  const { count: drN } = await sb.from('linli_post_drafts').select('id', { count: 'exact', head: true }).eq('status', 'draft');
  const badge = { reports: openN, ads: adN, claims: clN, drafts: drN };
  $('#view').innerHTML = `<h2 class="page-title">管理后台</h2>
    <div class="adm-tabs">${ADMIN_TABS.filter(([k]) => k !== 'watch' || state.watchOn).map(([k, l]) => `<a class="${k === tab ? 'on' : ''}" href="#/admin/${k}">${l}${badge[k] ? ` <i>${badge[k]}</i>` : ''}</a>`).join('')}</div>
    <div id="admBody"><p class="muted">加载中…</p></div>`;
  const body = $('#admBody');
  if (tab === 'features') {
    await loadSettings();
    body.innerHTML = `<div class="card adm-card"><div class="row" style="justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
      <div><b>邻里守望（紧急求助、事件追踪、声援）</b><p class="muted small" style="margin:4px 0 0">关闭时：导航、顶栏“紧急帮助”、首页介绍和菜单里都看不到，访问链接会回到首页。打开后所有人立即可见。</p></div>
      <label class="row" style="gap:8px;align-items:center;cursor:pointer"><input type="checkbox" id="ftWatch" ${state.watchOn ? 'checked' : ''} style="width:22px;height:22px"> <b id="ftWatchTxt">${state.watchOn ? '已开启' : '已关闭'}</b></label></div>
      <p class="muted small" style="margin-top:10px">管理员关闭时也可以先 <a href="#/watch">预览</a>。</p></div>
    <div class="card adm-card"><b>商家地图用哪种地图</b>
      <p class="muted small" style="margin:4px 0 10px">「本地好店」地图和商家页小地图用的地图。导航按钮一直是打开 Google 地图，跟这里的选择无关。</p>
      <label class="row" style="gap:8px;align-items:center;cursor:pointer;margin-bottom:6px"><input type="radio" name="ftMap" value="osm" ${state.mapGoogle ? '' : 'checked'} style="width:20px;height:20px"> <span><b>免费地图（OpenStreetMap）</b><span class="muted small">　不花钱，现在用这个</span></span></label>
      <label class="row" style="gap:8px;align-items:center;cursor:pointer"><input type="radio" name="ftMap" value="google" ${state.mapGoogle ? 'checked' : ''} style="width:20px;height:20px"> <span><b>Google 地图</b><span class="muted small">　需要填 Google 地图密钥；每月有免费额度，超过会收费</span></span></label>
      <div class="field" style="margin-top:12px"><label>Google 地图密钥（API key）</label><input id="ftKey" placeholder="AIza…" value="${esc(state.gmapsKey || '')}" autocomplete="off" spellcheck="false"></div>
      <p class="muted small" style="margin:-4px 0 10px">密钥会出现在网页里（Google 地图都是这样），所以一定要在 Google 后台把它限制成只能在 fongbee.com 使用。密钥不能用时，网站会自动改用免费地图，不会坏掉。</p>
      <button class="btn small" id="ftMapSave">保存地图设置</button></div>`;
    $('#ftMapSave').onclick = async () => {
      const google = document.querySelector('input[name=ftMap]:checked')?.value === 'google';
      const key = $('#ftKey').value.trim();
      if (google && !key) return toast('选 Google 地图需要先填密钥');
      if (key && !/^AIza[\w-]{20,}$/.test(key)) return toast('这个密钥看起来不对，Google 地图密钥一般以 AIza 开头');
      if (!confirm(T(google ? '确定把网站地图换成 Google 地图吗？' : '确定使用免费地图吗？'))) return;
      const now = new Date().toISOString();
      const { error } = await sb.from('linli_settings').upsert([{ key: 'map_google', value: google, updated_at: now }, { key: 'google_maps_key', value: key, updated_at: now }]);
      if (error) return toast('保存失败：' + zhError(error));
      toast(google ? '已换成 Google 地图' : '已使用免费地图'); renderAdmin('features');
    };
    $('#ftWatch').onchange = async (e) => {
      const on = e.target.checked;
      if (!confirm(T(on ? '确定对所有人开启“邻里守望”吗？' : '确定隐藏“邻里守望”吗？'))) { e.target.checked = !on; return; }
      const { error } = await sb.from('linli_settings').upsert({ key: 'watch_enabled', value: on, updated_at: new Date().toISOString() });
      if (error) { e.target.checked = !on; return toast('保存失败：' + zhError(error)); }
      state.watchOn = on; toast(on ? '已开启邻里守望' : '已隐藏邻里守望'); renderChrome(); renderAdmin('features');
    };
    return;
  }
  if (tab === 'reports') {
    const { data } = await sb.from('linli_reports').select('*, reporter:linli_profiles!linli_reports_reporter_id_fkey(nickname), target:linli_profiles!linli_reports_target_user_fkey(id,nickname)').order('status').order('created_at', { ascending: false }).limit(100);
    const st = { open: '待处理', resolved: '已处理', dismissed: '已忽略' };
    body.innerHTML = data?.length ? data.map((r) => `<div class="card adm-card ${r.status}" data-id="${r.id}">
      <div class="row" style="justify-content:space-between"><b>${TARGET_NAME[r.target_type]} · ${esc(r.reason)}</b><em class="st ${r.status === 'open' ? 'pending' : ''}">${st[r.status]}</em></div>
      <p class="muted small">举报人：${esc(r.reporter?.nickname || '邻居')} · ${timeAgo(r.created_at)}${r.target ? ` · 被举报：<a href="#/u/${r.target.id}">${esc(r.target.nickname)}</a>` : ''}</p>
      ${r.snapshot ? `<blockquote>${esc(r.snapshot)}</blockquote>` : ''}${r.details ? `<p>补充：${esc(r.details)}</p>` : ''}
      <div class="row adm-acts">${targetLink(r) ? `<a class="btn small gray" href="${targetLink(r)}">查看</a>` : ''}
        ${r.status === 'open' ? `${['post', 'comment', 'business', 'event'].includes(r.target_type) ? '<button class="btn small danger" data-a="del">删除内容</button>' : ''}
        <button class="btn small" data-a="ok">标记已处理</button><button class="btn small gray" data-a="ign">忽略</button>` : ''}</div></div>`).join('')
      : '<div class="card empty">还没有举报。</div>';
    body.querySelectorAll('.adm-card').forEach((el) => {
      const r = data.find((x) => x.id === +el.dataset.id);
      const done = async (status) => { const { error } = await sb.from('linli_reports').update({ status, handled_at: new Date().toISOString() }).eq('id', r.id); if (error) return toast(zhError(error)); renderAdmin('reports'); };
      el.querySelectorAll('[data-a]').forEach((b) => b.onclick = async () => {
        if (b.dataset.a === 'ign') return done('dismissed');
        if (b.dataset.a === 'ok') return done('resolved');
        if (!confirm(T('确定删除被举报的内容吗？删除后不能恢复。'))) return;
        const { error } = await adminDelete(r.target_type, r.target_id);
        if (error) return toast(zhError(error));
        toast('已删除'); done('resolved');
      });
    });
  }
  if (tab === 'ads') {
    const { data } = await sb.from('linli_campaigns').select('*, linli_businesses(id,name,cover_url,neighborhood)').in('status', ['pending', 'active', 'paused', 'rejected']).order('submitted_at', { ascending: false, nullsFirst: false }).limit(60);
    const list = (data || []).sort((a, b) => (a.status === 'pending' ? 0 : 1) - (b.status === 'pending' ? 0 : 1));
    body.innerHTML = list.length ? list.map((c) => `<div class="card adm-card adm-ad" data-id="${c.id}"><div class="adm-ad-prev">${adPreview(c.linli_businesses || {}, c)}</div>
      <div style="flex:1"><div class="row" style="justify-content:space-between"><a href="#/b/${c.business_id}"><b>${esc(c.linli_businesses?.name || '')}</b></a><em class="st ${c.status}">${CAMP_ST[c.status]}</em></div>
        <div class="adm-sum">${campSummary(c.business_id, c, false)}</div>
        ${c.special_category ? '<p class="small" style="color:#b42318">⚠ 商家勾选了“受监管类别”（房屋、招聘、贷款等），请仔细核对。</p>' : ''}
        <div class="row adm-acts">${c.status === 'pending' || c.status === 'rejected' ? '<button class="btn small" data-a="ok">通过</button>' : ''}${c.status !== 'rejected' ? '<button class="btn small gray" data-a="no">不通过</button>' : ''}</div></div></div>`).join('')
      : '<div class="card empty">没有需要审核的广告。</div>';
    body.querySelectorAll('.adm-ad').forEach((el) => el.querySelectorAll('[data-a]').forEach((b) => b.onclick = async () => {
      const ok = b.dataset.a === 'ok';
      const { error } = await sb.from('linli_campaigns').update(ok ? { status: 'active', approved_at: new Date().toISOString() } : { status: 'rejected', approved_at: null }).eq('id', +el.dataset.id);
      if (error) return toast(zhError(error));
      toast(ok ? '已通过，广告开始投放' : '已拒绝'); renderAdmin('ads');
    }));
  }
  if (tab === 'ai') {
    const { data, error } = await sb.from('linli_ai_actions').select('id,at,tool,ok,summary').order('at', { ascending: false }).limit(100);
    if (error) { body.innerHTML = `<div class="card empty">${esc(zhError(error))}</div>`; return; }
    const rows = (data || []).filter((r) => r.summary !== '查看');
    body.innerHTML = `<p class="muted small">这里记录 AI 助手通过“AI 管理接口”做过的每一步（只看的操作不列出）。“等待确认”表示 AI 先给你看了预览，还没执行。</p>
      <div class="card">${rows.map((r) => `<div class="adm-row"><div style="flex:1;min-width:0"><b>${esc(r.tool)}</b> <em class="st ${r.ok ? '' : 'pending'}">${r.ok ? '成功' : '失败'}</em>
      <p class="muted small">${timeAgo(r.at)} · ${esc(r.summary || '')}</p></div></div>`).join('') || '<div class="empty">AI 还没有做过任何操作。</div>'}</div>`;
    return;
  }
  if (tab === 'drafts') return renderDrafts(body);
  if (tab === 'posts') {
    const { data } = await sb.from('linli_posts').select('id,title,content,created_at,user_id,category,neighborhood,linli_profiles!linli_posts_user_id_fkey(nickname)').order('created_at', { ascending: false }).limit(60);
    body.innerHTML = `<div class="card">${(data || []).map((p) => `<div class="adm-row" data-id="${p.id}"><div style="flex:1;min-width:0"><a href="#/post/${p.id}"><b>${esc(p.title)}</b></a>
      <p class="muted small">${esc(p.linli_profiles?.nickname || '邻居')} · ${esc(catLabel(p.category))} · ${timeAgo(p.created_at)}</p></div><button class="btn small ghost" data-wx>复制微信文字</button><button class="btn small danger" data-a="del">删除</button></div>`).join('') || '<div class="empty">还没有帖子</div>'}</div>`;
    body.querySelectorAll('.adm-row').forEach((el) => { const p = data.find((x) => String(x.id) === el.dataset.id); el.querySelector('[data-wx]').onclick = () => copyWechat(wechatText(p)); });
    body.querySelectorAll('.adm-row').forEach((el) => el.querySelector('[data-a]').onclick = async () => {
      if (!confirm(T('确定删除这个帖子吗？'))) return;
      const { error } = await adminDelete('post', el.dataset.id); if (error) return toast(zhError(error)); toast('已删除'); el.remove();
    });
  }
  if (tab === 'overview') {
    const { data: users, error } = await sb.rpc('linli_admin_users');
    if (error) { body.innerHTML = `<div class="card empty">${esc(zhError(error))}</div>`; return; }
    const cnt = async (t) => (await sb.from(t).select('id', { count: 'exact', head: true })).count || 0;
    const [posts, bizN, events] = await Promise.all([cnt('linli_posts'), cnt('linli_businesses'), cnt('linli_events')]);
    const week = Date.now() - 7 * 864e5, month = Date.now() - 30 * 864e5;
    const newW = users.filter((u) => new Date(u.created_at) > week).length;
    const activeM = users.filter((u) => u.last_sign_in_at && new Date(u.last_sign_in_at) > month).length;
    const bizUsers = users.filter((u) => u.businesses > 0).length;
    const regions = {}; users.forEach((u) => { const r = u.neighborhood || '未填写'; regions[r] = (regions[r] || 0) + 1; });
    const top = Object.entries(regions).sort((a, b) => b[1] - a[1]);
    const max = top[0]?.[1] || 1;
    const stat = (n, l, href) => `<a class="ov-stat" ${href ? `href="${href}"` : ''}><b>${n}</b><span>${l}</span></a>`;
    body.innerHTML = `<div class="ov-grid">${stat(users.length, '注册邻居', '#/admin/users')}${stat(newW, '最近 7 天新加入', '#/admin/users')}${stat(activeM, '30 天内登录过', '')}
      ${stat(bizUsers, '商家用户', '#/admin/users')}${stat(bizN, '商家页面', '#/admin/biz')}${stat(posts, '帖子', '#/admin/posts')}
      ${stat(events, '活动', '')}${stat(openN || 0, '待处理举报', '#/admin/reports')}${stat(adN || 0, '待审核广告', '#/admin/ads')}</div>
      <div class="card ov-card"><b>各地区的邻居人数</b>${top.map(([r, n]) => `<a class="ov-bar" href="#/admin/users" data-r="${esc(r)}"><span>${esc(areaName(r))}</span><i style="width:${Math.max(4, n / max * 100)}%"></i><em>${n}</em></a>`).join('')}</div>`;
    body.querySelectorAll('.ov-bar').forEach((a) => a.onclick = () => sessionStorage.setItem('admRegion', a.dataset.r));
  }
  if (tab === 'users') {
    const { data: users, error } = await sb.rpc('linli_admin_users');
    if (error) { body.innerHTML = `<div class="card empty">${esc(zhError(error))}</div>`; return; }
    const regions = [...new Set(users.map((u) => u.neighborhood || '未填写'))].sort();
    const f = { q: '', type: '', region: sessionStorage.getItem('admRegion') || '', status: '' };
    sessionStorage.removeItem('admRegion');
    body.innerHTML = `<div class="card adm-filters">
        <input id="auQ" placeholder="搜索昵称或邮箱">
        <select id="auType" class="fsel"><option value="">全部类别</option><option value="normal">普通用户</option><option value="biz">商家用户</option><option value="admin">管理员</option></select>
        <select id="auRegion" class="fsel"><option value="">全部地区</option>${regions.map((r) => `<option value="${esc(r)}" ${r === f.region ? 'selected' : ''}>${esc(areaName(r))}</option>`).join('')}</select>
        <select id="auSt" class="fsel"><option value="">全部状态</option><option value="ok">正常</option><option value="banned">已封禁</option><option value="reported">被举报过</option></select>
      </div>
      <p class="muted small" id="auCount"></p>
      <div class="card adm-table-wrap"><table class="adm-table"><thead><tr><th>邻居</th><th>邮箱</th><th>地区</th><th>类别</th><th>帖子</th><th>注册时间</th><th>最近登录</th><th>状态</th><th></th></tr></thead><tbody id="auBody"></tbody></table></div>
      <p class="muted small">为了保护隐私，这里只显示邻居所在的城市 / 地区，不显示具体门牌地址。</p>`;
    const d = (t) => t ? new Date(t).toLocaleDateString('zh-CN') : '—';
    const draw = () => {
      const q = f.q.toLowerCase();
      const list = users.filter((u) => (!q || (u.nickname || '').toLowerCase().includes(q) || (u.email || '').toLowerCase().includes(q))
        && (!f.type || (f.type === 'biz' ? u.businesses > 0 : f.type === 'admin' ? u.is_admin : u.businesses == 0))
        && (!f.region || (u.neighborhood || '未填写') === f.region)
        && (!f.status || (f.status === 'banned' ? u.banned_at : f.status === 'reported' ? u.reports > 0 : !u.banned_at)));
      $('#auCount').textContent = T(`共 ${list.length} 位邻居`);
      $('#auBody').innerHTML = list.map((u) => `<tr data-id="${u.id}" class="${u.banned_at ? 'banned' : ''}">
        <td><a class="au-name" href="#/u/${u.id}">${avatar(u, u.id, 'sm')}<b>${esc(u.nickname)}</b></a></td>
        <td class="small">${esc(u.email || '')}</td><td>${esc(areaName(u.neighborhood) || '未填写')}</td>
        <td>${u.is_admin ? '<em class="st">管理员</em> ' : ''}${u.businesses > 0 ? `<em class="st active" title="${esc(u.business_names || '')}">商家 ${u.businesses}</em>` : '<span class="muted small">普通用户</span>'}</td>
        <td>${u.posts}</td><td class="small">${d(u.created_at)}</td><td class="small">${u.last_sign_in_at ? timeAgo(u.last_sign_in_at) : '—'}</td>
        <td>${u.banned_at ? `<em class="st rejected" title="${esc(u.ban_reason || '')}">已封禁</em>` : u.reports ? `<em class="st pending">被举报 ${u.reports}</em>` : '<span class="muted small">正常</span>'}</td>
        <td>${u.is_admin ? '' : `<button class="btn small ${u.banned_at ? '' : 'gray'}" data-ban="${u.banned_at ? 0 : 1}">${u.banned_at ? '解封' : '封禁'}</button>`}</td></tr>`).join('') || '<tr><td colspan="9" class="empty">没有符合条件的邻居</td></tr>';
      $('#auBody').querySelectorAll('[data-ban]').forEach((b) => b.onclick = async () => {
        const uid = b.closest('tr').dataset.id, ban = b.dataset.ban === '1';
        let reason = null;
        if (ban) { reason = prompt(T('封禁原因（对方发帖、留言、私信都会被禁止）：'), T('违反社区守则')); if (reason === null) return; }
        const { error: e } = await sb.rpc('linli_admin_set_ban', { target: uid, banned: ban, reason });
        if (e) return toast(zhError(e));
        const u = users.find((x) => x.id === uid); u.banned_at = ban ? new Date().toISOString() : null; u.ban_reason = reason;
        toast(ban ? '已封禁' : '已解封'); draw();
      });
    };
    $('#auQ').oninput = () => { f.q = $('#auQ').value.trim(); draw(); };
    $('#auType').onchange = () => { f.type = $('#auType').value; draw(); };
    $('#auRegion').onchange = () => { f.region = $('#auRegion').value; draw(); };
    $('#auSt').onchange = () => { f.status = $('#auSt').value; draw(); };
    draw();
  }
  if (tab === 'claims') {
    const { data, error } = await sb.from('linli_biz_claims').select('id,business_id,user_id,contact_name,contact_phone,role,note,proof_url,status,admin_note,created_at,decided_at,linli_businesses(name,phone,category),linli_profiles!linli_biz_claims_user_id_fkey(nickname)')
      .order('created_at', { ascending: false }).limit(100);
    if (error) { body.innerHTML = `<div class="card empty">${esc(zhError(error))}</div>`; return; }
    data.sort((a, b) => (b.status === 'pending') - (a.status === 'pending'));
    const st = { pending: '待审核', approved: '已通过', rejected: '已拒绝' };
    body.innerHTML = `<div class="card adm-card"><p class="muted small" style="margin:0">核实方法：打<b>店里公开的电话</b>（不是申请人留的电话），问一下是不是有这个人在申请认领。确认后点「通过」，这家店就交给申请人管理。</p></div>
      ${(data || []).map((c) => `<div class="card adm-card" data-id="${c.id}"><div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><b><a href="#/b/${c.business_id}">${esc(c.linli_businesses?.name || '')}</a></b><span class="muted small">${st[c.status]} · ${timeAgo(c.created_at)}</span></div>
        <div class="small" style="margin-top:6px">店里公开电话：<b>${esc(c.linli_businesses?.phone || '没有')}</b></div>
        <div class="small">申请人：${esc(c.contact_name)}（${esc(c.role)}）· 电话 ${esc(c.contact_phone)} · 账号 <a href="#/u/${c.user_id}">${esc(c.linli_profiles?.nickname || '')}</a></div>
        ${c.note ? `<div class="small">备注：${esc(c.note)}</div>` : ''}${c.proof_url ? `<div class="small"><a href="${esc(c.proof_url)}" target="_blank" rel="noopener">查看证明照片</a></div>` : ''}${c.admin_note ? `<div class="small muted">处理说明：${esc(c.admin_note)}</div>` : ''}
        ${c.status === 'pending' ? `<div class="row" style="margin-top:10px;gap:8px"><button class="btn small" data-ok>通过</button><button class="btn small gray" data-no>拒绝</button></div>` : ''}</div>`).join('') || '<div class="card empty">还没有认领申请</div>'}`;
    body.querySelectorAll('[data-ok],[data-no]').forEach((x) => x.onclick = async () => {
      const ok = x.hasAttribute('data-ok'); const cid = +x.closest('[data-id]').dataset.id;
      const note = ok ? null : prompt(T('拒绝的原因（选填，申请人看不到）：')) || null;
      if (ok && !confirm(T('确定通过吗？通过后这家店交给申请人管理。'))) return;
      const { error: e2 } = await sb.rpc('linli_claim_decide', { cid, approve: ok, p_note: note });
      if (e2) return toast(zhError(e2)); toast(ok ? '已通过' : '已拒绝'); renderAdmin('claims');
    });
  }
  if (tab === 'biz') {
    const { data } = await sb.from('linli_businesses').select('id,name,categories,category,neighborhood,phone,views,created_at,owner_id,linli_profiles!linli_businesses_owner_id_fkey(nickname),linli_business_faves(count)').order('created_at', { ascending: false }).limit(200);
    body.innerHTML = `<div class="card adm-table-wrap"><table class="adm-table"><thead><tr><th>商家</th><th>类别</th><th>地区</th><th>店主</th><th>浏览</th><th>收藏</th><th>创建时间</th><th></th></tr></thead><tbody>
      ${(data || []).map((b) => `<tr data-id="${b.id}"><td><a href="#/b/${b.id}"><b>${esc(b.name)}</b></a></td><td class="small">${esc((b.categories?.length ? b.categories.slice(0, 2) : [b.category || '']).join('、'))}</td>
        <td>${esc(areaName(b.neighborhood))}</td><td>${b.owner_id ? `<a href="#/u/${b.owner_id}">${esc(b.linli_profiles?.nickname || '')}</a>` : '<span class="muted">待认领</span>'}</td><td>${b.views}</td><td>${b.linli_business_faves?.[0]?.count || 0}</td>
        <td class="small">${new Date(b.created_at).toLocaleDateString('zh-CN')}</td><td><button class="btn small danger" data-del>删除</button></td></tr>`).join('') || '<tr><td colspan="8" class="empty">还没有商家</td></tr>'}</tbody></table></div>`;
    body.querySelectorAll('[data-del]').forEach((b) => b.onclick = async () => {
      if (!confirm(T('确定删除这个商家页面吗？删除后不能恢复。'))) return;
      const tr = b.closest('tr'); const { error } = await adminDelete('business', tr.dataset.id);
      if (error) return toast(zhError(error)); toast('已删除'); tr.remove();
    });
  }
}

// ================= 路由 =================
// 邻里守望页面：不放广告，右栏换成求助信息
function renderWatchPage(h) {
  const deps = { state, view: $('#view'), T, toast, rerender: () => { if (currentPath() === h) renderWatchPage(h); } };
  $('#rightbar').innerHTML = watchRightbar(deps);
  return showWatch(h, deps).catch((e) => { console.warn('守望页面加载失败', e); $('#view').innerHTML = '<div class="card empty">页面加载失败。紧急情况请拨打 911，或打开 <a href="help.html">简易求助页</a>。</div>'; });
}
function route() {
  const h = currentPath();
  window.scrollTo(0, 0);
  // 守望公开页优先：不进选区引导，也不消费登录后跳转（afterLogin）
  if (!state.watchOn && !state.isAdmin && (h === '/watch' || h.startsWith('/watch/') || h === '/admin/watch')) { location.replace('#/'); return; }
  const wg = watchGuard(h, { signedIn: watchSignedIn(state) });
  document.body.classList.toggle('is-watch', wg.action === 'watch' || h === '/admin/watch');
  if (wg.action === 'login') { sessionStorage.setItem('afterLogin', wg.target); location.hash = '#/login'; return; }
  if (wg.action === 'watch') {
    ['is-landing', 'is-onboard', 'wide', 'is-bizland'].forEach((c) => document.body.classList.remove(c));
    renderChrome();
    return renderWatchPage(h);
  }
  if (h !== '/new') sessionStorage.removeItem('recBiz');
  const landing = !state.session && h === '/';
  const needHood = state.session && state.profile && state.profile.neighborhood === '未填写';
  const onboard = state.session && (h === '/welcome' || (needHood && !['/me', '/login', '/rules', '/reset'].includes(h)));
  document.body.classList.toggle('is-landing', landing);
  document.body.classList.toggle('is-onboard', !!onboard);
  document.body.classList.toggle('wide', ['/c/二手', '/c/商家推荐', '/events'].includes(h) || h.startsWith('/messages') || h.startsWith('/admin'));
  document.body.classList.toggle('is-bizland', h === '/business');
  if (onboard) return renderOnboard(1);
  if (state.session && sessionStorage.getItem('afterLogin')) { const t = sessionStorage.getItem('afterLogin'); sessionStorage.removeItem('afterLogin'); location.hash = '#' + t; return; }
  if (h === '/business') return renderBizLanding();
  renderChrome();
  if (landing) return renderLanding();
  if (h === '/notifications') return renderNotifications();
  if (h === '/blocked') return renderBlocked();
  if (h === '/forgot') return renderForgot();
  if (h === '/reset') return renderReset();
  if (h === '/admin/watch') return renderWatchPage(h);
  if (h === '/admin' || h.startsWith('/admin/')) return renderAdmin(h.slice(7) || 'overview');
  if (h === '/messages' || h.startsWith('/messages/')) return renderMessages(h.slice(10) || null);
  if (h.startsWith('/soon/')) return renderSoon(h.slice(6));
  if (h === '/groups') return renderGroups();
  if (h === '/biz/claim') return renderBizClaim();
  if (h.startsWith('/biz/new/')) return renderBizNew(+h.slice(9) || 1);
  { const a = h.match(/^\/ba\/(\d+)\/ads\/(\d+)(\/ad|\/budget|\/review)?$/);
    if (a) return a[3] === '/ad' ? renderBizAd(+a[1], +a[2]) : a[3] === '/budget' ? renderCampBudget(+a[1], +a[2]) : a[3] === '/review' ? renderCampReview(+a[1], +a[2]) : renderCampDetail(+a[1], +a[2]); }
  { const m = h.match(/^\/ba\/(\d+)(\/ads\/new|\/ads|\/feed)?$/);
    if (m) { const id = +m[1]; return m[2] === '/ads/new' ? renderBizCampaign(id) : m[2] === '/ads' ? renderBizAds(id) : m[2] === '/feed' ? renderBizFeed(id) : renderBizDash(id); } }
  if (/^\/b\/\d+\/edit$/.test(h)) return renderBizEdit(+h.split('/')[2]);
  if (/^\/b\/\d+\/claim$/.test(h)) return renderBizClaimForm(+h.split('/')[2]);
  if (h.startsWith('/b/')) return renderBiz(+h.slice(3));
  if (h === '/g/new') return renderGroupForm();
  { const m = h.match(/^\/g\/(\d+)\/(manage|edit)$/); if (m) return m[2] === 'manage' ? renderGroupManage(+m[1]) : renderGroupForm(+m[1]); }
  if (h.startsWith('/g/')) return renderGroup(+h.slice(3));
  if (h === '/c/二手') { sessionStorage.setItem('lastCat', '二手'); return renderMarket(); }
  if (h === '/c/商家推荐') { sessionStorage.setItem('lastCat', '商家推荐'); return renderFaves(); }
  if (h === '/events') return renderEvents();
  if (h === '/e/new') return renderEventNew();
  if (/^\/e\/\d+$/.test(h)) return renderEvent(+h.slice(3));
  if (h.startsWith('/c/')) { sessionStorage.setItem('lastCat', h.slice(3)); return renderFeed(h.slice(3)); }
  if (h.startsWith('/s/')) return renderFeed('', h.slice(3));
  if (h.startsWith('/t/')) { sessionStorage.setItem('lastTopic', h.slice(3)); return renderFeed('', '', h.slice(3)); }
  if (h.startsWith('/post/')) return renderPost(Number(h.split('/')[2]));
  if (h.startsWith('/u/')) return renderProfile(h.slice(3));
  if (h === '/new') return renderNew();
  if (!h.startsWith('/g/')) sessionStorage.removeItem('postGroup');
  if (!h.startsWith('/t/')) sessionStorage.removeItem('lastTopic');
  if (h === '/me') return renderEditProfile();
  if (h === '/rules') return renderRules();
  if (h === '/login') return renderLogin();
  if (h === '/signup') return renderSignup();
  sessionStorage.setItem('lastCat', '动态');
  if (state.session && sessionStorage.getItem('newUser')) { sessionStorage.removeItem('newUser'); location.hash = '#/welcome'; return; }
  return renderFeed('');
}

$('#searchForm').onsubmit = (e) => {
  e.preventDefault();
  const q = $('#searchInput').value.trim();
  if (q) location.hash = '#/s/' + encodeURIComponent(q);
};

window.addEventListener('hashchange', route);
await setupLang();
convertTree(document.body); document.title = T(document.title);
// 认证服务超时不能挡住页面（尤其是守望求助页）：最多等 5 秒，之后由 onAuthStateChange 补上
const { data: { session } } = await Promise.race([sb.auth.getSession(), sleep(5000).then(() => ({ data: { session: null } }))]);
state.session = session;
await Promise.all([Promise.race([loadProfile(), sleep(5000)]), loadSettings()]);
if (OAUTH_BACK && !AUTH_ERR) history.replaceState(null, '', location.pathname + '#/');
else if (AUTH_ERR && !RECOVERY && /access_denied|provider|oauth/i.test(AUTH_URL)) { history.replaceState(null, '', location.pathname + '#/'); setTimeout(() => toast('快速登录没有完成，可以再试一次，或用邮箱登录'), 300); }
else if (RECOVERY || AUTH_ERR) history.replaceState(null, '', location.pathname + '#/reset');
route();
// 手机 App：标记一下（样式用），登录后开启推送通知
if (isApp()) document.body.classList.add('is-app');
const goHash = (h) => { location.hash = h; };
if (state.session && isApp()) initPush(sb, goHash);
// 网页版：注册离线支持（“添加到主屏幕”后更像 App）
if (!isApp() && 'serviceWorker' in navigator && IS_PROD) navigator.serviceWorker.register('sw.js').catch(() => {});

sb.auth.onAuthStateChange(async (_evt, s) => {
  if (_evt === 'PASSWORD_RECOVERY' && currentPath() !== '/reset') { state.session = s; location.hash = '#/reset'; return; }
  state.myBiz = null;
  const changed = (s?.user?.id || null) !== (state.session?.user?.id || null);
  state.session = s;
  if (changed) { await loadProfile(); route(); if (s && isApp()) initPush(sb, goHash); }
});
