import { wxText, wxIcon, streetOf, shortAddr } from './modules/location-labels.js';
import { suggest, lookupOnce, reverse as reverseGeo } from './modules/geocode.js?v=97';
import { catLabel, zhError } from './modules/display.js?v=114';
import { watchGuard } from './modules/route-guard.js';
import { areaName, isArea, areaFrom, areaPicker, bindAreaPicker, areaValue, lockFor, metroOf } from './modules/areas.js?v=79';
import { LOCAL_TOPICS, isNews, blendHome, mixLocal, byHot, parseReply, replyPrefix, threadComments, deriveTitle, titleRepeats, imgRatio, clamp, placeInColumns, readPending, thumb, noContact, noteText } from './modules/feed-logic.js?v=129';
import { art, artFor } from './modules/art.js?v=89';
import { openSheet, closeSheets, openViewer, bindHideOnScroll, bindKeyboard, quietFocus, keepAbove, onOverlay, skeleton } from './modules/ui.js?v=113';
import { setMapProvider, bizMap, bizMiniMap, myPosition, navUrl, distKm, fmtKm, hasPos, exact } from './modules/bizmap.js?v=110';
import { bindPlace } from './modules/place.js?v=110';
import { DM_BUCKET, dmHTML, playVoice, stopVoice, canRecord, audioExt, bindVoice, pickLocation, showLocation } from './modules/dm.js?v=110';
import { drawPoster, posterArt, posterWhy } from './modules/poster.js?v=106';
import { drawInvite, drawNote } from './modules/invite.js?v=111';
import { askPhone } from './modules/phone.js?v=114';
import { ONLINE, isOnline, pickLink, linkHost } from './modules/online.js?v=106';
import { showWatch, watchRightbar, watchSignedIn } from './features/watch/index.js';
import { splitVideos, videosIn, withoutVideos, videoHTML, coverHTML, playerHTML } from './modules/video.js?v=116';
import { splitPics, withoutPics, dropPic, putPic } from './modules/post-pics.js?v=118';
import { followHTML, FOLLOW_CSS } from './modules/follow.js?v=115';
import { isApp, canSavePic, canMic, shareLink, initPush, forgetPush, pushState, canNativeLogin, nativeOAuth, initKeyboard } from './modules/native.js?v=113';
import { nav, currentPath, bindNav, trackNav, redirect, goBack, prevPath, bindOverlay, pushOverlay } from './modules/nav.js?v=89';
import { createClient } from './vendor/supabase-js-2.121.0.js';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

const sb = createClient(SUPABASE_URL, SUPABASE_KEY);
// 重置密码邮件里的链接回来时，地址里带 type=recovery；出错时带 error_code
const AUTH_URL = location.hash + location.search;
const RECOVERY = /type=recovery/.test(AUTH_URL);
const AUTH_ERR = (AUTH_URL.match(/error_code=([^&]+)/) || [])[1] || '';
// 我们自己发出的邮件链接带 flow（confirm = 确认注册，reset = 重设密码）和 next（完成后回到哪一页）
const MAIL = new URLSearchParams(location.search), FLOW = MAIL.get('flow') || '', NEXT = MAIL.get('next') || '';
const mailUrl = (flow, next) => `${location.origin}${location.pathname}?flow=${flow}${next && next !== '/' ? '&next=' + encodeURIComponent(next) : ''}`;
const BUCKET = 'linli-images';
// 第三方快速登录回来时，地址里带 access_token（或 code）；处理完要把地址清干净
const OAUTH_BACK = /access_token=|[?&]code=/.test(AUTH_URL) && !RECOVERY;

// ================= 快速登录（谷歌 / 苹果） =================
// 只显示 Supabase 后台已经开通的方式；正式网站上没开通的按钮不出现，预览网址上全部显示方便看样子
const IS_PROD = location.hostname.endsWith('github.io') || /(^|\.)fongbee\.com$/.test(location.hostname);
const SOCIAL = [
  { id: 'google', label: '谷歌登录', svg: '<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 2.9-2.2 5.4-4.7 7.1l7.6 5.9c4.4-4.1 6.9-10.1 6.9-17.5z"/><path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.2 0-11.5-4.1-13.4-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>' },
  { id: 'apple', label: '苹果登录', svg: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8 1.6 0 2 .8 3.4.8 1.4 0 2.3-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9-.1 0-2.7-1-2.7-4.1zM13.9 5c.7-.9 1.2-2 1-3.2-1 .1-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.1 1.2.1 2.3-.6 3.1-1.5z"/></svg>' },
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
async function fillSocial(root, before = () => {}) {
  const box = root && root.querySelector('.social-box'); if (!box) return;
  const on = await loadSocial();
  // App 里：新版 App 用系统安全浏览器窗口登录谷歌/苹果；旧版（没有那个插件）只用邮箱
  const inWx = /MicroMessenger/i.test(navigator.userAgent), list = isApp() ? (canNativeLogin() ? SOCIAL.filter((x) => on[x.id]) : []) : SOCIAL.filter((x) => (on[x.id] || !IS_PROD) && !(inWx && x.id === 'google')); // 谷歌不允许在微信里登录，点了只会看到报错
  if (!list.length && !inWx) return;
  box.innerHTML = `<div class="social-or"><span>${T('或者')}</span></div><div class="social-row">${list.map((x) => `<button type="button" class="social-btn s-${x.id}" data-sso="${x.id}">${x.svg}<span>${T(x.label)}</span></button>`).join('')}</div>${inWx ? `<p class="muted small">${T('想用谷歌登录？点右上角的“···”，选“在浏览器打开”。')}</p>` : ''}`;
  box.hidden = false;
  box.querySelectorAll('[data-sso]').forEach((b) => b.onclick = async () => {
    const id = b.dataset.sso;
    if (!on[id]) return toast(id === 'google' ? '谷歌登录还在开通中，请先用邮箱注册' : '苹果登录还在开通中，请先用邮箱注册');
    b.disabled = true; before();
    if (isApp()) {
      const err = await nativeOAuth(sb, id, (e) => {
        b.disabled = false;
        if (e) { if (!/cancel/i.test(String(e.message || e))) toast('快速登录没有完成，可以再试一次，或用邮箱登录'); return; }
        location.hash = '#/';
      });
      if (err) { b.disabled = false; toast(zhError(err)); }
      return;
    }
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
const COLORS = ['#c46a3c', '#2f6b52', '#5b7f8f', '#966b1c', '#7a5a7e', '#3d7a6a'];
const POST_FIELDS = 'id,group_id,category,sold,negotiable,orig_price,market_cat,topic,title,content,price,neighborhood,image_urls,created_at,hidden_at,user_id,linli_profiles!linli_posts_user_id_fkey(nickname,avatar_url),linli_comments(count),linli_reactions(emoji,user_id)';

const state = { session: null, profile: null, saved: new Set(), onlyMine: localStorage.getItem('onlyMine') === '1', lang: localStorage.getItem('lang') || 'zh-CN' };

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
      if (!window.OpenCC || !window.OpenCC.__full) { await loadScript('vendor/opencc-1.4.2-full.js'); window.OpenCC.__full = true; }
      const base = window.OpenCC.Converter({ from: 'cn', to: 'tw' });
      const fixes = [['鄰裡', '鄰里'], ['👍 贊', '👍 讚']];
      conv = (s) => { let r = base(s); for (const [a, b] of fixes) r = r.split(a).join(b); return r; };
    } else {
      if (!window.OpenCC) await loadScript('vendor/opencc-1.4.2-t2cn.js');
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
// 需要先验证手机的操作：数据库说要验证，就弹出小窗口，验证好了自动再做一次
async function gated(run) {
  let r = await run();
  if (/need_phone/.test(r.error?.message || '') && await askPhone({ sb, T, lang: state.lang })) { if (state.profile) state.profile.phone_ok = true; toast('手机验证好了'); r = await run(); }
  return r;
}
const phoneTag = () => `<em class="ph-ok">${icon('check', 's')}已验证手机</em>`;
// 在名字旁边补上“已验证手机”（查不到就不显示）
function markPhone(uid, el) {
  if (el && uid) sb.from('linli_profiles').select('phone_ok').eq('id', uid).maybeSingle().then(({ data }) => { if (data?.phone_ok && el.isConnected && !el.querySelector('.ph-ok')) el.insertAdjacentHTML('beforeend', T(phoneTag())); });
}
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
const SMALL = 900;
async function shrink(file, max = 1600, q = 0.85) {
  if (file.type === 'image/gif') return file;
  const img = await createImageBitmap(file).catch(() => null);
  if (!img) return file;
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); // 透明的地方垫白色，不然会变黑
  return await new Promise((r) => c.toBlob((b) => { if (b) b.size2 = `_${c.width}x${c.height}`; r(b || file); }, 'image/jpeg', q));
}
async function uploadImage(file, max) {
  const blob = await shrink(file, max), dim = blob.size2 || ''; // 宽高写进文件名，显示时能提前留位置
  const base = `${meId()}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}${dim}`;
  const put = (path, b) => sb.storage.from(BUCKET).upload(path, b, { contentType: b.type || 'image/jpeg', cacheControl: '31536000', upsert: false });
  // 大照片另外存一张小图，列表里只加载小图。小图没存成功也不影响发布，照常用大图
  let tag = '';
  if (Math.max(...(dim.match(/\d+/g) || [0])) > SMALL * 1.2) {
    const small = await shrink(blob, SMALL, 0.8);
    if (small !== blob && small.size < blob.size * 0.7 && !(await put(`${base}_s.sm.jpg`, small).catch((error) => ({ error }))).error) tag = '_s';
  }
  const path = `${base}${tag}.${blob.type === 'image/gif' ? 'gif' : 'jpg'}`, { error } = await put(path, blob);
  if (error) throw error;
  return sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

// ================= 账号 =================
async function loadProfile() {
  state.profile = null; state.blocked = new Set(); state.saved = new Set(); state.isAdmin = false;
  if (!state.session) return;

  const u = state.session.user;
  let { data, error } = await sb.from('linli_profiles').select('*').eq('id', u.id).maybeSingle();
  if (error) return console.warn('资料读取失败', error.message); // 网络问题：不能当成新用户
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
  bookmark: '<path d="M6 4h12a1 1 0 0 1 1 1v15.5l-7-4.7-7 4.7V5a1 1 0 0 1 1-1z"/>',
  card: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M12 15.5s-4-2.3-4-5a2.1 2.1 0 0 1 4-1 2.1 2.1 0 0 1 4 1c0 2.7-4 5-4 5z"/>',
  gift: '<path d="M4 11h16v9H4zM3 7h18v4H3zM12 7v13"/><path d="M12 7S10.5 3 8 3a2 2 0 0 0 0 4zM12 7s1.5-4 4-4a2 2 0 0 1 0 4z"/>',
  filter: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>',
  ban: '<circle cx="12" cy="12" r="9"/><path d="M5.7 5.7l12.6 12.6"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1"/>',
  pencil: '<path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M4 7l8 6 8-6"/>',
  food: '<path d="M4 12h16a8 8 0 0 1-5 7H9a8 8 0 0 1-5-7z"/><path d="M9 4c-1 1.5 1 2.5 0 4M14 4c-1 1.5 1 2.5 0 4"/>',
  bag: '<path d="M5 8h14l1 12H4z"/><path d="M9 10V7a3 3 0 0 1 6 0v3"/>',
  tool: '<path d="M14.5 6.5a4 4 0 0 1 5-3l-2.5 2.5 1 2 2 1 2.5-2.5a4 4 0 0 1-5.5 5L8 20.5a2 2 0 0 1-3-3l8.5-8.5a4 4 0 0 1 1-2.5z" transform="translate(-1 0)"/>',
  scissors: '<circle cx="6" cy="6.5" r="2.5"/><circle cx="6" cy="17.5" r="2.5"/><path d="M8 8l12 9M8 16l12-9"/>',
  health: '<path d="M9 4h6v5h5v6h-5v5H9v-5H4V9h5z"/>',
  book: '<path d="M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2zM12 6v14"/>',
  brief: '<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M9 8V5h6v3M3 13h18"/>',
  ticket: '<path d="M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z"/><path d="M14 7v10"/>',
  spark: '<path d="M10 4l1.8 5.2L17 11l-5.2 1.8L10 18l-1.8-5.2L3 11l5.2-1.8zM18.5 3v4M16.5 5h4M18.5 16v4M16.5 18h4"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M9 21h6"/>',
  camera: '<path d="M4 8h3.5L9 5h6l1.5 3H20a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.8"/>',
  keyboard: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6.5 10h.01M10 10h.01M13.5 10h.01M17 10h.01M8 14h8"/>',
  logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 16l-4-4 4-4M6 12h10"/>',
};
const icon = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`;

// key 是稳定标识：手机底栏等按 key 取，不再依赖数组下标（新增入口不会挤掉原按钮）
const NAV = [
  { key: 'home', label: '首页', icon: 'home', path: '/' },
  { key: 'help', label: '邻里互助', icon: 'help', path: '/c/求助' },
  { key: 'watch', label: '邻里守望', icon: 'shield', path: '/watch', cls: 'nav-watch' },
  { key: 'market', label: '二手与免费', icon: 'sale', path: '/c/二手' },
  { key: 'faves', label: '本地好店', icon: 'store', path: '/c/商家推荐' },
  { key: 'news', label: '新闻公告', icon: 'news', path: '/news' },
  { key: 'groups', label: '小组', icon: 'groups', path: '/groups' },
  { key: 'events', label: '活动', icon: 'events', path: '/events' },
];
const navBy = (k) => NAV.find((n) => n.key === k);

// ================= 页面框架 =================
// 首页顶部的分类（手机和平板；电脑上用左边的菜单）
const TABS = [['附近', '/', '附近的邻居'], ['互助', '/c/求助', '邻里互助'], ['二手', '/c/二手', '二手与免费'], ['好店', '/c/商家推荐', '本地好店'], ['资讯', '/news', '新闻公告'], ['小组', '/groups', '小组']];
// 首页怎么排：放在分类栏右边的一个小按钮里
const SORTS = [['foryou', '推荐', '邻居的帖子和本地消息搭配着看'], ['recent', '最新', '刚发的排在最前面'], ['hot', '热门', '大家赞和评论最多的，不分地区']];
const FOLLOW_SORT = ['follow', '关注', '只看你关注的邻居，不分地区'];
const sorts = () => (state.session && state.social ? [...SORTS, FOLLOW_SORT] : SORTS);
const feedMode = () => (sorts().some(([k]) => k === state.feedMode) ? state.feedMode : 'foryou');
const newsPath = (h) => h === '/news' || (h.startsWith('/t/') && LOCAL_TOPICS.includes(h.slice(3)));
// 每个页面顶栏显示什么：root = 分类首页；[标题, 返回到哪] = 普通页面；'none' = 页面自己画
function barOf(h) {
  const me = '/u/' + meId();
  if (newsPath(h) || TABS.some(([, p]) => p === h)) return 'root';
  if (/^\/(new|e\/new)(\/|$)|^\/(post|e)\/\d+\/edit$/.test(h) || h === '/search' || h.startsWith('/s/')) return 'none';
  if (h === '/events') return ['活动', null];
  if (h === '/card') return ['做贺卡', '/'];
  if (h === '/messages' || h.startsWith('/notifications')) return ['消息', null];
  if (h === me) return ['我的', null];
  if (h === '/login') return ['登录', '/'];
  const hit = [['/messages/', '私信', '/messages'], ['/post/', '帖子', '/'], ['/u/', '邻居主页', '/'], ['/me', '编辑资料', me], ['/settings/notify', '提醒设置', '/settings'], ['/settings', '设置', me], ['/following', '关注', me], ['/followers', '关注', me], ['/blocked', '屏蔽名单', '/settings'], ['/g/', '小组', '/groups'],
    ['/e/', '活动详情', '/events'], ['/ba/', '商家后台', '/settings'], ['/b/', '商家', '/c/商家推荐'], ['/admin', '管理后台', '/settings'], ['/watch/', '邻里守望', '/watch'], ['/watch', '邻里守望', '/'], ['/t/', h.slice(3), '/'], ['/c/', catLabel(h.slice(3)), '/'],
    ['/rules', '社区守则', '/'], ['/signup', '注册', '/login'], ['/forgot', '忘记密码', '/login'], ['/reset', '设置新密码', '/login']].find(([p]) => h.startsWith(p));
  return hit ? hit.slice(1) : ['邻里圈', '/'];
}
function renderChrome() {
  const path = currentPath(), bar = barOf(path), sub = Array.isArray(bar), b = document.body;
  b.dataset.bar = sub ? (bar[1] ? 'sub' : 'title') : bar;
  b.classList.remove('bar-up');
  b.classList.toggle('is-chat', path.startsWith('/messages/'));
  b.classList.toggle('is-desk', /^\/(admin|ba)(\/|$)/.test(path)); // 管理类页面：保留内边距和分块
  b.classList.toggle('no-tabs', /^\/(card|post|messages(?=\/)|new|e|search|s|g\/new|admin|ba|login|signup|forgot|reset)(\/|$)|^\/e\/\d+\/edit$/.test(path));
  $('#tbTitle').textContent = sub ? T(bar[0]) : '';
  $('#tbBack').onclick = () => goBack(sub ? bar[1] : '/');
  const va = viewArea();
  $('#tbCity').innerHTML = `${icon('pin', 's')}<span>${esc(va ? areaName(va).replace(/（.*）/, '') : '所有地区')}</span>${icon('down', 's')}`;
  $('#tbCity').setAttribute('aria-label', '切换城市，现在是' + (va ? areaName(va) : '所有地区'));
  $('#tbCity').onclick = () => openCity(() => { lists.clear(); route(); });
  const cats = $('#cats'), at = newsPath(path) ? '/news' : path;
  cats.innerHTML = bar === 'root' ? `<div class="cat-row">${TABS.map(([l, p, full]) => `<a href="#${p}" aria-label="${full}" class="${p === at ? 'on' : ''}" ${p === at ? 'aria-current="page"' : ''}>${l}</a>`).join('')}</div>${path === '/' ? `<button class="cat-sort" id="feedSort" aria-haspopup="dialog" aria-label="排序：${sorts().find(([k]) => k === feedMode())[1]}">${sorts().find(([k]) => k === feedMode())[1]}${icon('down', 's')}</button>` : ''}` : '';
  if ($('#feedSort')) $('#feedSort').onclick = openSort;
  cats.hidden = bar !== 'root';
  const cur = cats.querySelector('.on'), cr = cats.querySelector('.cat-row'); if (cur) cr.scrollLeft = cur.offsetLeft - cr.offsetLeft - (cr.clientWidth - cur.offsetWidth) / 2;

  if (state.session) {
    $('#usernav').innerHTML = `
      <a class="iconbtn round badged" href="#/notifications" title="通知">${icon('bell')}<b class="badge" id="nBadge" hidden></b></a>
      <a class="iconbtn round badged" href="#/messages" title="私信">${icon('chat')}<b class="badge" id="mBadge" hidden></b></a>
      <div class="me-wrap"><button class="me-btn" id="meBtn" aria-label="我的账号">${avatar(state.profile, meId(), 'sm')}<span class="caret">${icon('down', 's')}</span></button>
        <div class="menu" id="meMenu" hidden>
          <a href="#/u/${meId()}">${icon('user', 's')}我的主页</a>
          ${state.watchOn ? `<a href="#/watch">${icon('shield', 's')}邻里守望 · 紧急帮助</a>` : ''}
          <a href="#/settings">${icon('gear', 's')}设置</a><a href="#/blocked">${icon('ban', 's')}屏蔽名单</a>
          ${state.isAdmin ? `<a href="#/admin" id="admLink">${icon('shield', 's')}管理后台</a>` : ''}<div id="bizAccts"></div>
          <button id="langBtn" data-noconv>${icon('globe', 's')}${state.lang === 'zh-TW' ? '切换到简体' : '切換到繁體'}</button>
          <button id="logout">${icon('logout', 's')}退出登录</button></div></div>`;
    $('#logout').onclick = () => logout();
    myBusinesses().then((l) => { const el = $('#bizAccts'); if (el) el.innerHTML = (l.length ? '<div class="menu-sep">切换到商家账号</div>' + l.map((x) => `<a href="#/ba/${x.id}">${icon('store', 's')}${esc(x.name)}</a>`).join('') : '') + `<a href="#/biz/claim">${icon('plus', 's')}创建商家页面</a>`; });
    refreshBadges();
    $('#meBtn').onclick = (e) => { e.stopPropagation(); $('#meMenu').hidden = !$('#meMenu').hidden; };
    document.addEventListener('click', () => { const m = $('#meMenu'); if (m) m.hidden = true; }, { once: true });
  } else {
    $('#usernav').innerHTML = `<button class="btn small gray" id="langBtn" data-noconv>${state.lang === 'zh-TW' ? '简体' : '繁體'}</button><button class="btn small" id="tbLogin" ${state.restoring ? 'disabled' : ''}>${state.restoring ? '正在登录…' : '登录<span class="w-only"> / 注册</span>'}</button>`;
    $('#tbLogin').onclick = () => askLogin(); $('#tbLogin').hidden = ['/login', '/signup'].includes(path);
  }
  $('#langBtn').onclick = toggleLang;
  { const sl = $('#sosLink'); if (sl) { sl.href = '#/watch'; sl.hidden = !state.watchOn; } }

  $('#leftnav').innerHTML = `<div class="nav-main">${NAV.filter((c) => c.key !== 'watch' || state.watchOn).map((c) =>
    `<a class="nav-item ${c.cls || ''} ${path === c.path || (c.key === 'watch' && path.startsWith('/watch')) || (c.path === '/news' && newsPath(path)) ? 'on' : ''}" href="#${c.path}">${icon(c.icon)}<span>${c.label}</span></a>`).join('')}
    <button class="btn nav-post" id="navPost">${icon('plus', 's')}发布</button></div>
    <div class="nav-foot"><a href="#/settings">设置</a><a href="#/rules">帮助中心</a><a href="#/about">关于邻里圈</a><a href="#" id="inviteLink">邀请邻居</a></div>`;
  $('#navPost').onclick = openPublish;
  $('#inviteLink').onclick = (e) => { e.preventDefault(); inviteNeighbor(); };

  const tab = (c, on) => `<a class="${on ? 'on' : ''}" ${on ? 'aria-current="page"' : ''} href="#${c.path}">${icon(c.icon)}<span>${c.label}</span>${c.badge || ''}</a>`;
  $('#tabbar').innerHTML = tab({ label: '首页', icon: 'home', path: '/' }, bar === 'root') + tab(navBy('events'), path === '/events')
    + `<button class="tb-pub" id="tabPub" aria-label="发布">${icon('plus')}</button>`
    + tab({ label: '消息', icon: 'chat', path: '/messages', badge: '<b class="badge" id="tBadge" hidden></b>' }, path === '/messages' || path.startsWith('/notifications'))
    + tab({ label: '我的', icon: 'user', path: state.session ? '/u/' + meId() : '/login' }, sub && bar[0] === '我的');
  $('#tabPub').onclick = openPublish;
  // 已经在首页时再点一次“首页”：回到最上面，并看看有没有新内容
  $('#tabbar').firstElementChild.onclick = (e) => { if (path !== '/') return; e.preventDefault(); if (window.scrollY > 300) window.scrollTo({ top: 0, behavior: 'smooth' }); else { lists.clear(); route(); } };
  if (window.innerWidth > 1000) renderRightbar(); else $('#rightbar').innerHTML = '';
}
// 平时只退出这台设备；all = 所有设备都退出（手机丢了、在别人电脑上登录过）
async function logout(all) {
  if (all === true && !confirm(T('所有手机和电脑上的邻里圈都会退出登录，确定吗？'))) return;
  await forgetPush(sb); state.leaving = true;
  const { error } = await sb.auth.signOut({ scope: all === true ? 'global' : 'local' });
  if (error && all === true) { state.leaving = false; return toast(zhError(error)); }
  Object.keys(localStorage).filter((k) => k.startsWith('draft.')).forEach((k) => localStorage.removeItem(k));
  localStorage.removeItem('pending'); toast(all === true ? '所有设备都已退出' : '已退出'); location.hash = '#/';
}
async function inviteNeighbor() {
  const url = location.origin + location.pathname;
  share('邻里圈：附近华人邻居的社区', url);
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
    <div class="footlinks">邻里圈 · <a href="#/rules">社区守则</a> · <a href="#/rules">隐私</a></div>${followHTML({ inApp: isApp() })}`;
  if (hood) {
    const { count } = await sb.from('linli_profiles').select('id', { count: 'exact', head: true }).eq('neighborhood', hood);
    const s = $('#hoodSub'); if (s) s.textContent = T(`${count || 1} 位邻居`);
  }
}

// ================= 介绍页 #/about（原来的未登录首页，保留插画和品牌介绍） =================
async function renderLanding() {
  const v = $('#view');
  v.innerHTML = `<div class="hood">
<header><div class="frame">
<a class="word" href="#/" aria-label="邻里圈首页"><svg width="41" height="41" viewBox="0 0 48 48" fill="none" aria-hidden="true"><rect width="48" height="48" rx="13" fill="#106348"/><g fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 21.5L24 9.5L38.5 21.5"/><circle cx="24" cy="29" r="9.5"/></g><circle cx="24" cy="29" r="3.8" fill="#fa914f"/></svg>邻里圈</a>
<nav><a href="#/">社区动态</a><a href="#/events">附近活动</a><a href="#/business">商家中心</a></nav>
${state.watchOn ? '<a class="hood-sos" href="#/watch"><span class="hs-long">邻里守望 · </span>紧急帮助</a>' : ''}<button id="langBtn2" data-noconv>${state.lang === 'zh-TW' ? '简体' : '繁體'}</button>${state.session ? '' : '<a class="login" href="#/login">登录</a>'}
</div></header>
<section class="frame mast">
<div class="intro">
<div class="tag"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 10Q20 15 12 22Q4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>北美华人的本地生活社区</div>
<h1><span class="h1a">住得近，</span><br><span class="h1b">也能<span class="ul">走得近<svg viewBox="0 0 200 14" preserveAspectRatio="none"><path d="M1 12Q76 -6 196 6Q203 9 194 10Q100 5 1 14" fill="#f59b54"/></svg></span><em>。</em></span></h1>
<p>问问邻居哪家店好吃，给闲置找个新家，<br>或是约上附近的朋友，周末一起走走。</p>
<div class="actions">${state.session ? '<a class="join" href="#/">回到首页 <b>→</b></a>' : '<button class="join">加入邻里圈 <b>→</b></button><a href="#/">先逛逛 <b>→</b></a>'}</div>
</div>
<img src="street.webp" width="1536" height="1024" alt="街角，两位邻居牵着狗、推着自行车打招呼">
</section>
<section class="frame" id="topics" aria-label="社区分类">
<a class="tp" href="#/c/求助"><i><svg viewBox="0 0 24 24"><path d="M14 16H8l-5 4 1-6a8 8 0 1 1 14-6M14 10h4a5 5 0 0 1 3 9l1 3-5-2h-3a5 5 0 1 1 0-10Z"/></svg></i><span>邻里互助<small>有事问问邻居</small></span></a>
<a class="tp" href="#/c/二手"><i><svg viewBox="0 0 24 24"><path d="M4 8h16l1 13H3L4 8ZM8 10V6a4 4 0 0 1 8 0v4"/></svg></i><span>二手与免费<small>闲置物品再流转</small></span></a>
<a class="tp" href="#/c/商家推荐"><i><svg viewBox="0 0 24 24"><path d="M4 13v8h16v-8M2 9l3-6h14l3 6a3.33 3.33 0 0 1-6.67 0 3.33 3.33 0 0 1-6.66 0A3.33 3.33 0 0 1 2 9ZM10 21v-6h4v6"/></svg></i><span>本地好店<small>看看街坊推荐</small></span></a>
<a class="tp" href="#/t/公共服务"><i><svg viewBox="0 0 24 24"><path d="M12 2v2M5 11a7 7 0 0 1 14 0v3l2 4H3l2-4ZM10 21q2 2 4 0"/></svg></i><span>公共服务<small>留意社区通知</small></span></a>
</section>
${state.watchOn ? `<section class="frame hood-watch" aria-labelledby="hwT"><div><h2 id="hwT">邻里守望</h2><p>遇到暴力、歧视、欺凌或诈骗？不用注册，马上找到美国和加拿大的官方求助渠道。紧急危险请直接拨打 <a href="tel:911">911</a>。</p></div><a class="hw-go" href="#/watch">进入邻里守望 →</a></section>` : ''}
<div class="frame">${followHTML({ inApp: isApp() })}</div>
<footer class="frame">${state.watchOn ? '<a href="#/watch">邻里守望</a>' : ''}<a href="#/events">附近活动</a><a href="#/business">商家中心</a><a href="#/rules">社区守则与隐私</a></footer>
</div>`;
  $('#langBtn2').onclick = toggleLang;
  const j = v.querySelector('button.join'); if (j) j.onclick = () => askLogin('加入邻里圈', null, '/');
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
    shown(sb.from('linli_posts').select('id', { count: 'exact', head: true })).eq('neighborhood', found.hood).then(({ count }) => {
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
      <div class="ideas"><b>灵感</b><div class="row" style="margin-top:8px">${ideas.map(([t, e], i) => `<button class="idea" data-i="${i}">${t} ${e}</button>`).join('')}</div></div>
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
    document.body.append(m); pushOverlay(); m.stop = () => close(null);
    const close = (v) => { m.remove(); resolve(v); };
    m.querySelectorAll('[data-x]').forEach((b) => b.onclick = () => close(null));
    m.onclick = (e) => { if (e.target === m) close(null); };
    m.querySelector('#gaGo').onclick = () => close(m.querySelector('#gaMsg').value.trim());
  });
}
function bindJoin(root, joinedSet, groups = []) {
  root.querySelectorAll('[data-join]').forEach((b) => b.onclick = async () => {
    if (!state.session) return askLogin('登录后就能加入小组');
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
  v.innerHTML = `<div class="row" style="justify-content:space-between;align-items:center;gap:12px"><p class="muted" style="margin:0">按兴趣加入小组，认识志同道合的邻居。</p>
      ${state.session ? `<a class="btn small ghost" href="#/g/new">${icon('plus', 's')}创建小组</a>` : ''}</div><div id="gl"><p class="muted">加载中…</p></div>`;
  const [{ data, error }, joined] = await Promise.all([sb.from('linli_groups').select(GROUP_FIELDS).order('id'), myGroupIds()]);
  if (currentPath() !== '/groups') return; if (error) return loadFailed(error);
  const mineT = state.profile?.topics || [];
  const list = (data || []).sort((a, b) => (joined.has(b.id) - joined.has(a.id)) || (mineT.includes(b.topic) - mineT.includes(a.topic)));
  const mine = list.filter((g) => joined.has(g.id)), rest = list.filter((g) => !joined.has(g.id));
  $('#gl').innerHTML = (mine.length ? `<h3 class="sec">我加入的</h3><div class="ggrid">${mine.map((g) => groupCard(g, joined)).join('')}</div>` : '') +
    `<h3 class="sec">${mine.length ? '发现更多' : '推荐小组'}</h3><div class="ggrid">${rest.map((g) => groupCard(g, joined)).join('')}</div>`;
  bindJoin($('#gl'), joined, list);
}
// ---------- 创建 / 修改小组 ----------
async function renderGroupForm(id) {
  if (!state.session) return needLogin();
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
    redirect(id ? `/g/${data.id}/manage` : '/g/' + data.id);
  };
}
// ---------- 小组主页 ----------
async function renderGroup(id, tab) {
  const v = $('#view');
  tab = tab || sessionStorage.getItem('gTab' + id) || 'posts';
  v.innerHTML = '<p class="muted">加载中…</p>';
  const { data: g, error } = await sb.from('linli_groups').select(GROUP_FIELDS + ',created_at').eq('id', id).maybeSingle();
  if (error) return loadFailed(error);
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
          <div class="muted small">${g.join_mode === 'approval' ? `${icon('shield')}需审核加入` : `${icon('globe')}公开小组`} · ${n} 位成员${g.topic ? ' · #' + esc(g.topic) : ''}</div>
          <div class="gfaces">${faces}</div></div>
        <div class="gbtns">${canManage ? `<a class="btn small" href="#/g/${id}/manage">管理${pend ? ` <em class="gdot">${pend}</em>` : ''}</a>` : ''}
          ${role === 'site' && !joined.has(id) ? '' : `<button class="btn small ${cls}" data-join="${g.id}" data-mode="${g.join_mode}" data-owner="${g.created_by || ''}">${lab}</button>`}
          <button class="btn small gray" id="gShare">分享</button>
          ${state.session && g.created_by !== meId() ? '<button class="btn small gray" id="gRep">举报小组</button>' : ''}</div></div>
      <div class="gtabs">${[['posts', '讨论'], ['about', '关于'], ['members', `成员 ${n}`]].map(([k, t]) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${t}</button>`).join('')}</div></div>
    <div id="gtab"></div>`;
  bindJoin(v, joined, [g]);
  checkPage('g', g); $('#gShare').onclick = () => openMenu($('#gShare'), [['share', '分享给朋友', () => shareItem('g', g)], ['photo', '做成图片，发小红书', () => notePic({ tag: '邻里小组', title: g.name, facts: [], text: noContact(g.description), tags: ['华人邻居', g.topic] })], ['link', '复制链接', () => copyText(linkOf('g', g), '小组链接已复制，可以发给朋友')]]);
  if ($('#gRep')) $('#gRep').onclick = () => openReport('group', g.id, g.created_by, `${g.name}\n${g.description || ''}`);
  v.querySelectorAll('[data-tab]').forEach((b) => b.onclick = () => { sessionStorage.setItem('gTab' + id, b.dataset.tab); v.querySelectorAll('[data-tab]').forEach((x) => x.classList.toggle('on', x === b)); drawTab(b.dataset.tab); });
  const person = (uid, extra = '') => { const p = pm[uid] || { nickname: '邻居' }; return `<a class="gperson" href="#/u/${uid}">${avatar(p, uid, 'sm')}<div><b>${esc(p.nickname || '邻居')}</b>${extra}<br><span class="muted small">${esc(p.neighborhood || '')}</span></div></a>`; };
  const tag = (r) => (r === 'owner' || r === 'admin' ? ` <em class="grole ${r}">${ROLE_NAME[r]}</em>` : '');
  async function drawTab(t) {
    const box = $('#gtab'); if (!box) return;
    if (t === 'about') {
      box.innerHTML = `<div class="card panel"><h3 class="sec" style="margin-top:0">小组介绍</h3><p style="margin:0 0 10px;line-height:1.7">${esc(g.description || '组长还没有写介绍。')}</p>
          <div class="gfacts small">
            <div>${g.join_mode === 'approval' ? `${icon('shield')}<b>需审核加入</b>：申请后由组长或管理员批准，只有成员能看到帖子` : `${icon('globe')}<b>公开小组</b>：任何邻居都能加入，所有人都能看到帖子`}</div>
            <div>${icon('groups')}<b>${n}</b> 位成员</div>
            ${g.topic ? `<div>${icon('sale')}话题：<a href="#/t/${encodeURIComponent(g.topic)}">#${esc(g.topic)}</a></div>` : ''}
            <div>${icon('events')}创建于 ${new Date(g.created_at).toLocaleDateString('zh-CN')}</div></div></div>
        <div class="card panel"><h3 class="sec" style="margin-top:0">小组规则</h3>${g.rules ? `<div style="line-height:1.8">${esc(g.rules).replace(/\n/g, '<br>')}</div>` : '<p class="muted small" style="margin:0">这个小组暂时没有额外规则，请遵守<a href="#/rules">邻里圈社区规则</a>。</p>'}</div>
        <div class="card panel"><h3 class="sec" style="margin-top:0">谁在管理这个小组</h3>
          ${owner ? '' : '<p class="small" style="margin:0 0 8px">这是<b>邻里圈官方小组</b>，由网站管理。</p>'}
          ${leaders.map((m) => `<div class="blk-row">${person(m.user_id, tag(roleOf(m)))}</div>`).join('') || (owner ? '' : '')}
          <p class="muted small" style="margin:8px 0 0">组长和管理员要遵守《组长和管理员守则》，所有管理操作都有记录。觉得被不公平对待，可以点上面的「举报小组」向网站申诉。</p></div>`;
      return;
    }
    if (t === 'members') {
      if (locked) { box.innerHTML = '<div class="empty">加入后才能看到成员名单</div>'; return; }
      const sorted = [...mems].sort((a, b) => ({ owner: 0, admin: 1, member: 2 }[roleOf(a)] - { owner: 0, admin: 1, member: 2 }[roleOf(b)]));
      box.innerHTML = `<div class="card panel"><h3 class="sec" style="margin-top:0">成员（${n}）</h3>${sorted.map((m) => `<div class="blk-row">${person(m.user_id, tag(roleOf(m)))}<span class="muted small">${timeAgo(m.joined_at)}加入</span></div>`).join('') || '<div class="muted small">还没有成员，快来当第一位吧</div>'}</div>`;
      return;
    }
    // 讨论
    if (locked) { box.innerHTML = `<div class="empty">这是需审核的小组，加入后才能看到帖子<br><span class="small">可以先看看「关于」里的介绍和规则</span></div>`; return; }
    box.innerHTML = `${state.session && isMember ? `<div class="card composer" id="gCompose">${avatar(state.profile, meId())}<span class="fake">在小组里说点什么…</span></div>` : ''}
      ${state.session && !isMember ? `<div class="card panel small" style="text-align:center">加入小组后就可以在这里发帖、和组员交流</div>` : ''}
      <div id="glist"><p class="muted">加载中…</p></div>`;
    if ($('#gCompose')) $('#gCompose').onclick = () => { sessionStorage.setItem('postGroup', String(g.id)); location.hash = '#/new'; };
    const { data } = await shown(sb.from('linli_posts').select(POST_FIELDS)).eq('group_id', id).order('created_at', { ascending: false }).limit(50);
    const list = $('#glist'); if (!list) return;
    list.innerHTML = data?.length ? `<div class="feed">${data.map((p) => postCard(p, false)).join('')}</div>` : `<div class="empty">小组里还没有帖子${isMember ? '，来发第一帖吧' : ''}</div>`;
    if (data) bindPosts(list, data);
  }
  drawTab(tab);
}
// ---------- 小组管理 ----------
const GLOG_NAME = { create: '创建了小组', approve: '批准加入', reject: '拒绝申请', remove: '移出小组', ban: '禁止加入', unban: '解除禁止', make_admin: '设为管理员', remove_admin: '取消管理员', transfer: '转让组长给', delete_post: '删除帖子' };
async function renderGroupManage(id) {
  if (!state.session) return needLogin();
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
  return keys.some((e) => e !== '❤️') ? keys.join('') : '';
}
const likeLabel = (mine) => mine && mine.emoji !== '❤️' ? `<span class="em">${mine.emoji}</span>` : icon('heart');
const myReaction = (p) => (p.linli_reactions || []).find((r) => r.user_id === meId());
const nCom = (p) => p.linli_comments?.[0]?.count ?? 0;
const CAT_WORD = { 求助: '求助', 二手: '二手', 商家推荐: '推荐好店' };
const plain = (s) => withoutPics(s).replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '$1').replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim();
const priceWord = (p) => (p.price == null ? '价格面议' : money(p.price));
const isFree = (p) => p.price != null && +p.price === 0;
const nego = (p) => !!p.negotiable && +p.price > 0 && !p.sold; // 卖家说可以讲价
const canOffer = (p) => p.category === '二手' && !p.sold && (p.price == null || nego(p));
const soldWord = (p) => (isFree(p) ? '已送出' : '已售出');

function actionBar(p) {
  const mine = myReaction(p), n = p.linli_reactions?.length || 0, sv = state.saved.has(p.id);
  return `<div class="actions">
    <button class="act react ${mine ? 'on' : ''}" aria-label="点赞" aria-pressed="${!!mine}" title="点赞（长按可以选表情）">${likeLabel(mine)}<span class="n">${n || ''}</span></button>
    <div class="picker">${EMOJIS.map((e) => `<button data-e="${e}" title="${e}">${e}</button>`).join('')}</div>
    <a class="act cm" href="#/post/${p.id}" aria-label="评论">${icon('comment')}<span class="n">${nCom(p) || ''}</span></a>
    <button class="act save ${sv ? 'on' : ''}" aria-label="收藏" aria-pressed="${sv}">${icon('bookmark')}</button>
    <button class="act share" aria-label="分享">${icon('share')}</button><span class="rs">${reactionSummary(p.linli_reactions)}</span></div>`;
}
function mediaHTML(p, full, used) { // used：已经插在文字中间的图，这里不再重复
  const imgs = p.image_urls || [], rest = imgs.map((u, i) => [u, i]).filter(([, i]) => !used?.has(i)); if (!rest.length) return '';
  if (rest.length === 1) {
    const [u, i] = rest[0], r = imgRatio(u);
    return `<button class="pic one ${r ? '' : 'nr'}" data-zoom="${i}" aria-label="看大图" ${r ? `style="--r:${clamp(r, full ? 0.6 : 0.75, 2).toFixed(3)}"` : ''}><img src="${esc(thumb(u))}" alt="" loading="${full ? 'eager' : 'lazy'}" decoding="async"></button>`;
  }
  // 并排的小图，左右滑动。太宽的照片裁窄一点，让下一张露出一部分
  return `<div class="strip-w"><div class="strip" tabindex="0" aria-label="${rest.length} 张图片，左右滑动">${rest.map(([u, i]) => `<button class="pic" data-zoom="${i}" aria-label="看第 ${i + 1} 张图" style="aspect-ratio:${clamp(imgRatio(u, 0.8), 0.72, 1.2).toFixed(3)}"><img src="${esc(thumb(u))}" alt="" loading="lazy" decoding="async"></button>`).join('')}</div><span class="strip-n" aria-hidden="true">1/${rest.length}</span></div>`;
}
// 插在文字中间的图：和正文一样宽，保持原比例不裁
const inlinePic = (u, i) => { const r = imgRatio(u); return `<button class="pic inl ${r ? '' : 'nr'}" data-zoom="${i}" aria-label="看第 ${i + 1} 张图" ${r ? `style="--r:${r.toFixed(3)}"` : ''}><img src="${esc(u)}" alt="第 ${i + 1} 张图" loading="lazy" decoding="async"></button>`; };
// 详情页的正文：贴了 YouTube 网址的地方直接放播放器
const fullBody = (s, imgs = [], used = new Set()) => splitVideos(s).map((x) => (x.video ? videoHTML(x.video) : splitPics(x.text, imgs.length, used).map((y) => ('pic' in y ? inlinePic(imgs[y.pic], y.pic) : `<p class="body">${linkify(y.text)}</p>`)).join(''))).join('');
// 列表里点封面：换成播放器；同时只放一个，前一个变回封面
function playInList(box) {
  const old = document.querySelector('.yt.playing'); if (old && old._cover) { old.classList.remove('playing'); old.replaceChildren(old._cover); }
  box._cover = box.firstElementChild; box.classList.add('playing');
  box.innerHTML = playerHTML({ id: box.dataset.yt, start: +box.dataset.start }, { autoplay: true });
}
const HID_TAG = '<div class="p-hid">已下架，别人看不到</div>';
function postCard(p, full) {
  if (!full && isBlocked(p.user_id)) return '';
  if (!full && isNews(p)) return newsRow(p);
  const prof = p.linli_profiles || {}, name = prof.nickname || '邻居';
  const word = isNews(p) ? p.topic : CAT_WORD[p.category] || '', topic = p.topic && p.topic !== word ? p.topic : '';
  const showTitle = !titleRepeats(p.title, p.content), raw = showTitle && p.content === p.title ? '' : p.content || '', clips = full ? [] : videosIn(raw), body = full ? raw : withoutPics(clips.length ? withoutVideos(raw) : raw);
  const used = new Set(), article = full && body ? fullBody(body, p.image_urls || [], used) : '', media = mediaHTML(p, full, used), trade = p.category === '二手', tc = full ? null : topComment(p);
  const H = full ? 'h1' : 'h3';
  return `<article class="post ${full ? 'full' : ''}" data-id="${p.id}">
    <a class="p-av" href="#/u/${p.user_id}" tabindex="-1" aria-hidden="true">${avatar(prof, p.user_id)}</a>
    <div class="p-main">
      <header class="p-head"><a class="p-name" href="#/u/${p.user_id}">${esc(name)}</a><span class="p-meta">${esc(areaName(p.neighborhood))} · ${timeAgo(p.created_at)}</span>
        <button class="iconbtn more" aria-label="更多">${icon('dots')}</button></header>
      ${p.hidden_at && !full ? HID_TAG : ''}
      ${word || topic ? `<div class="p-tag">${word ? `<b>${esc(word)}</b>` : ''}${topic ? `<a href="#/t/${encodeURIComponent(topic)}">${esc(topic)}</a>` : ''}</div>` : ''}
      ${showTitle ? `<${H} class="ptitle">${full ? esc(p.title) : `<a href="#/post/${p.id}">${esc(p.title)}</a>`}</${H}>` : ''}
      ${trade ? `<div class="p-price">${priceWord(p)}${nego(p) ? '<i class="nego">可议价</i>' : ''}${p.orig_price != null && p.price != null && +p.orig_price > +p.price ? `<s>${money(p.orig_price)}</s>` : ''}${p.sold ? `<em>${soldWord(p)}</em>` : ''}</div>` : ''}
      ${isNews(p) ? media : ''}
      ${body ? `<div class="body-wrap">${full ? article : `<p class="body clip">${linkify(body)}</p><button class="seemore" hidden>展开</button>`}</div>` : ''}
      ${clips.length ? coverHTML(clips[0]) : ''}
      ${isNews(p) ? '' : media}
      ${actionBar(p)}
      ${tc ? `<a class="c-top" href="#/post/${p.id}"><b>${esc(tc.linli_profiles?.nickname || '邻居')}</b> ${esc(tc.text.slice(0, 90))}</a>` : ''}
    </div></article>`;
}
// 新闻、安全提醒、公共服务：紧凑的一行式，方便快速扫
function newsRow(p) {
  const img = p.image_urls?.[0], sum = plain(p.content);
  return `<article class="post news" data-id="${p.id}">
    <div class="nw-main">${p.hidden_at ? HID_TAG : ''}<h3 class="ptitle"><a href="#/post/${p.id}">${esc(p.title)}</a></h3>${titleRepeats(p.title, sum) ? '' : `<p class="nw-sum">${esc(sum.slice(0, 90))}</p>`}</div>
    ${img ? `<a class="nw-img" href="#/post/${p.id}" tabindex="-1" aria-hidden="true"><img src="${esc(thumb(img))}" alt="" loading="lazy" decoding="async"></a>` : ''}
    <div class="nw-foot"><span class="p-meta">${esc(p.topic)} · ${esc(areaName(p.neighborhood))} · ${timeAgo(p.created_at)}</span>${actionBar(p)}</div></article>`;
}
// 同一条帖子可能同时在几个列表里（首页、搜索、个人页）：改了一处，其他地方也跟着变
function patchPost(id, fields) { for (const l of lists.values()) for (const it of l.items) if (it.id === id && 'content' in it) Object.assign(it, fields); }
function dropPost(id) { for (const l of lists.values()) l.items = l.items.filter((it) => !(it.id === id && 'content' in it)); }
async function deletePost(p, el) {
  if (!confirm(T('确定删除这个帖子吗？'))) return;
  const { error } = await sb.from('linli_posts').delete().eq('id', p.id);
  if (error) return toast(zhError(error));
  dropPost(p.id); toast('已删除');
  if (currentPath().startsWith('/post/')) goBack(); else el?.remove();
}
// 帖子、活动、店铺、小组各有一个转发用的网页（/p/ /e/ /b/ /g/ 加编号），微信等从那里读标题、图片和介绍。
// 网页由 GitHub 生成，刚发布的要等一分钟左右（自动通知没开时要等几个小时）。网页还没有时，微信读不到内容，点了就没反应，
// 所以新内容先查一下网页在不在；不在就分享网站里的地址。提前查好，点分享时才不用等。
const pageOk = new Map(), DAYS2 = 2 * 864e5, PAGE_HASH = { p: 'post', e: 'e', b: 'b', g: 'g' };
const age = (x) => Date.now() - new Date(x.created_at), needCheck = (k, x) => k === 'p' && !!x.group_id || !(age(x) > DAYS2);
const hasPage = (k, x) => !!(x.title || x.name) && (!needCheck(k, x) || !!pageOk.get(k + x.id));
async function checkPage(k, x) {
  if (!IS_PROD || !(x.title || x.name) || hasPage(k, x)) return hasPage(k, x);
  try { if ((await fetch(`/${k}/${x.id}/`, { method: 'HEAD', cache: 'no-store' })).ok) pageOk.set(k + x.id, true); } catch { /* 断网：当作还没有 */ }
  return hasPage(k, x);
}
const justMade = (k, x) => IS_PROD && state.fastShare && age(x) < 6e5 && !hasPage(k, x);
async function whenPage(k, x, alive) { for (let i = 0; i < 40 && alive(); i++) { if (await checkPage(k, x)) return true; await sleep(5000); } return false; }
const linkOf = (k, x) => (IS_PROD && hasPage(k, x) ? `${location.origin}/${k}/${x.id}/` : `${location.origin}${location.pathname}#/${PAGE_HASH[k]}/${x.id}`);
const postLink = (p) => linkOf('p', p);
// 刚发布就分享：等网页生成好再发，发出去才有图片和介绍；不想等也可以先发链接
function shareItem(k, x, img) {
  const send = () => share(x.title || x.name || '邻里圈', linkOf(k, x), img);
  if (!justMade(k, x)) return send();
  let open = true;
  const s = openSheet(`<div class="sh-wait" role="status"><i class="spin" aria-hidden="true"></i><h2>正在准备图片和介绍</h2><p>刚发布的内容要等一分钟左右，发出去才会带图片和文字。</p></div><div class="iv-acts"><button type="button" class="btn big" id="shNow" disabled>分享</button><button type="button" class="btn big ghost" id="shLink">不等了，只发链接</button></div>`, { label: '准备分享', cls: 'sheet-share', onClose: () => { open = false; } });
  s.el.querySelector('#shNow').onclick = s.el.querySelector('#shLink').onclick = () => { s.close('ok'); send(); };
  whenPage(k, x, () => open).then((ok) => {
    if (!open) return; const w = s.el.querySelector('.sh-wait');
    w.innerHTML = ok ? '<h2>准备好了</h2><p>现在分享，会带上图片和文字介绍。</p>' : '<h2>还没有准备好</h2><p>可以先发链接，或者过几分钟再来分享。</p>'; convertTree(w);
    if (ok) { s.el.querySelector('#shNow').disabled = false; s.el.querySelector('#shLink').remove(); } else s.el.querySelector('#shNow').remove();
  });
}
async function copyText(text, ok) { try { await navigator.clipboard.writeText(text); toast(ok); } catch { prompt(T('复制这个链接：'), text); } }
// 分享：手机上直接打开手机自己的分享面板；在微信里或手机没有这个面板时，用我们自己的；电脑上直接复制。
const LOGOS = {
  wx: 'M8.691 2.188C3.891 2.188 0 5.476 0 9.53c0 2.212 1.17 4.203 3.002 5.55a.59.59 0 0 1 .213.665l-.39 1.48c-.019.07-.048.141-.048.213 0 .163.13.295.29.295a.326.326 0 0 0 .167-.054l1.903-1.114a.864.864 0 0 1 .717-.098 10.16 10.16 0 0 0 2.837.403c.276 0 .543-.027.811-.05-.857-2.578.157-4.972 1.932-6.446 1.703-1.415 3.882-1.98 5.853-1.838-.576-3.583-4.196-6.348-8.596-6.348zM5.785 5.991c.642 0 1.162.529 1.162 1.18a1.17 1.17 0 0 1-1.162 1.178A1.17 1.17 0 0 1 4.623 7.17c0-.651.52-1.18 1.162-1.18zm5.813 0c.642 0 1.162.529 1.162 1.18a1.17 1.17 0 0 1-1.162 1.178 1.17 1.17 0 0 1-1.162-1.178c0-.651.52-1.18 1.162-1.18zm5.34 2.867c-1.797-.052-3.746.512-5.28 1.786-1.72 1.428-2.687 3.72-1.78 6.22.942 2.453 3.666 4.229 6.884 4.229.826 0 1.622-.12 2.361-.336a.722.722 0 0 1 .598.082l1.584.926a.272.272 0 0 0 .14.047c.134 0 .24-.111.24-.247 0-.06-.023-.12-.038-.177l-.327-1.233a.582.582 0 0 1-.023-.156.49.49 0 0 1 .201-.398C23.024 18.48 24 16.82 24 14.98c0-3.21-2.931-5.837-6.656-6.088V8.89c-.135-.01-.27-.027-.407-.03zm-2.53 3.274c.535 0 .969.44.969.982a.976.976 0 0 1-.969.983.976.976 0 0 1-.969-.983c0-.542.434-.982.97-.982zm4.844 0c.535 0 .969.44.969.982a.976.976 0 0 1-.969.983.976.976 0 0 1-.969-.983c0-.542.434-.982.969-.982z',
  wa: 'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z',
  th: 'M18.263 11.097c-.03-3.486-1.92-5.586-5.111-5.586-2.13 0-3.922.963-4.863 2.499l2.062 1.438c.535-.843 1.272-1.543 2.628-1.543 1.528 0 2.318.85 2.544 2.431a15 15 0 0 0-2.236-.173c-4.125 0-6.068 1.867-6.068 4.336s1.943 3.99 4.804 3.99c3.139 0 5.013-2.115 5.781-4.735.798.361 1.348 1.204 1.348 2.47 0 3.387-3.907 5.232-7.22 5.232-4.885 0-8.077-3.207-8.077-8.424 0-6.392 4.223-10.487 9.9-10.487 3.808 0 5.69 1.671 6.97 3.914l2.108-1.475C21.44 2.078 18.331 0 13.663 0 6.227 0 1.168 5.277 1.168 12.934c0 7 4.953 11.066 10.856 11.066 4.878 0 9.809-2.846 9.809-7.716 0-2.545-1.46-4.231-3.569-5.187m-6.33 4.855c-1.077 0-2.026-.512-2.026-1.453 0-1.483 1.822-1.934 3.606-1.934.678 0 1.34.045 1.927.173-.422 1.927-1.671 3.215-3.508 3.214Z',
  ig: 'M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077',
  x: 'M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z',
};
const logo = (k) => `<svg class="lg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${LOGOS[k]}"/></svg>`;
const inWeChat = () => /MicroMessenger/i.test(navigator.userAgent), isPhone = () => isApp() || /iPhone|iPad|Android/i.test(navigator.userAgent);
// 发到微信：微信不让网页直接选好友，所以先复制好，再打开微信粘贴
async function sendWx(text, card = '', ready = () => {}) {
  try { await navigator.clipboard.writeText(text); } catch { return prompt(T('复制下面的文字，粘贴到微信：'), text); }
  const inWx = inWeChat(), phone = isPhone();
  ready(openSheet(`<div class="sh-done"><i><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></i><h2>已经复制好了</h2></div>${card}<ol class="sh-steps"><li>${inWx ? '回到微信聊天' : '打开微信'}，选一个朋友或群</li>${phone ? '<li>按住打字的地方不放</li><li>点“粘贴”，再发送</li>' : '<li>在打字的地方粘贴，再发送</li>'}</ol>${inWx || !phone ? '' : `<a class="btn wx-go" href="weixin://">${logo('wx')}打开微信</a>`}`, { label: '发到微信', cls: 'sheet-share' }).el);
}
async function share(title, url, img) {
  const copy = () => copyText(url, '链接已复制，可以发给朋友'), sys = async () => { if (!(await shareLink(title, url))) copy(); };
  if (isApp()) return sys();
  const ua = navigator.userAgent; if (!/iPhone|iPad|Android/i.test(ua)) return copy();
  if (navigator.share && !/MicroMessenger/i.test(ua)) return sys();
  const text = `${title}\n${url}`, inWx = /MicroMessenger/i.test(ua);
  const card = `<div class="sh-card"><img src="${esc(img ? thumb(img) : 'icons/icon-192.png')}" alt=""><span><b>${esc(title)}</b><small>${esc(location.host.replace(/^www\./, ''))}</small></span></div>`;
  const pic = (el) => { const i = el.querySelector('.sh-card img'); i.onerror = () => { i.onerror = null; i.src = 'icons/icon-192.png'; }; };
  const toWx = () => sendWx(text, card, pic);
  if (inWx) return toWx(); // 已经在微信里：别的方式打不开，直接复制好
  const q = encodeURIComponent(text);
  const s = openSheet(`<h2>分享给朋友</h2>${card}<div class="sh-to"><button type="button" data-s="wx"><i class="wx">${logo('wx')}</i>微信</button><a data-s="wa" href="https://wa.me/?text=${q}" target="_blank" rel="noopener"><i class="wa">${logo('wa')}</i>WhatsApp</a><a data-s="sms" href="sms:?&body=${q}"><i class="sms">${icon('comment')}</i>短信</a><a data-s="mail" href="mailto:?subject=${encodeURIComponent(title)}&body=${q}"><i>${icon('mail')}</i>邮件</a></div>
    <button type="button" class="sh-copy" data-s="link">${icon('link')}<span>${esc(url.replace(/^https?:\/\//, ''))}</span><b>复制链接</b></button>`, { label: '分享给朋友', cls: 'sheet-share' });
  pic(s.el);
  const act = { wx: toWx, link: copy };
  s.el.querySelectorAll('[data-s]').forEach((b) => b.addEventListener('click', () => { s.close('ok'); act[b.dataset.s]?.(); }));
}
// “更多”菜单：手机从底部弹出，电脑在按钮旁边展开。items: [图标, 文字, 做什么, 是否危险]
function openMenu(btn, items) {
  const html = items.map(([ic, l, , danger], i) => `<button type="button" data-i="${i}" class="${danger ? 'danger' : ''}">${icon(ic)}<span>${l}</span></button>`).join('');
  if (window.innerWidth <= 760) {
    const s = openSheet(`<div class="rows">${html}</div>`, { label: '更多操作', cls: 'sheet-menu' });
    s.el.querySelectorAll('[data-i]').forEach((b) => b.onclick = () => { s.close('ok'); items[+b.dataset.i][2](); });
    return;
  }
  document.querySelector('.popmenu')?.remove();
  const m = document.createElement('div'), r = btn.getBoundingClientRect(); m.className = 'popmenu rows'; m.innerHTML = html;
  m.style.top = `${r.bottom + window.scrollY + 4}px`; m.style.right = `${document.documentElement.clientWidth - r.right}px`;
  document.body.append(m);
  m.querySelectorAll('[data-i]').forEach((b) => b.onclick = () => items[+b.dataset.i][2]());
  setTimeout(() => document.addEventListener('click', () => m.remove(), { once: true }));
}
function postMenu(p, el) {
  const own = meId() === p.user_id, admin = state.isAdmin || (p.group_id && state.gManage === p.group_id);
  const l = [['link', '复制链接', () => copyText(postLink(p), '链接已复制，可以发给朋友')]];
  if (!p.group_id && p.title) l.push(['photo', '做成图片，发小红书', () => notePic(postNote(p))]);
  if (own && p.category === '二手') l.push(['check', p.sold ? '重新上架' : '标记为' + soldWord(p), () => markSold(p)]);
  if (!own) l.push(['warn', '举报', () => openReport('post', p.id, p.user_id, `${p.title}\n${p.content || ''}`)], ['ban', '屏蔽这个人', () => (state.session ? blockUser(p.user_id) : askLogin('登录后可以屏蔽'))]);
  if (!own && state.social && !isBlocked(p.user_id)) l.unshift([follows(p.user_id) ? 'check' : 'plus', follows(p.user_id) ? '取消关注' : `关注${p.linli_profiles?.nickname ? ' ' + esc(p.linli_profiles.nickname) : '这个人'}`, () => setFollow(p.user_id, !follows(p.user_id))]);
  if (own) l.push(['pencil', '修改帖子', () => { location.hash = `#/post/${p.id}/edit`; }]);
  if (own || state.isAdmin) l.push(p.hidden_at ? ['check', '重新发布', () => hidePost(p, false)] : ['ban', '下架帖子', () => hidePost(p, true)]);
  if (own) l.push(['trash', '删除帖子', () => deletePost(p, el), true]);
  else if (admin) l.push(['trash', `删除帖子（${state.isAdmin ? '网站管理员' : '小组管理'}）`, () => deletePost(p, el), true]);
  return l;
}
// 下架：别人看不到，内容和评论都留着，可以随时重新发布
async function setHidden(id, on) { const { error } = await sb.rpc('linli_post_hide', { pid: id, on_: on }); if (error) toast(zhError(error)); return !error; }
async function hidePost(p, on) {
  if (!(await setHidden(p.id, on))) return;
  toast(on ? (meId() === p.user_id ? '已下架，别人看不到了。想恢复，到“我的”里打开这个帖子' : '已下架，别人看不到了') : '已重新发布，大家又能看到了');
  lists.clear(); route({ keep: true });
}
async function markSold(p) {
  const { error } = await sb.from('linli_posts').update({ sold: !p.sold }).eq('id', p.id);
  if (error) return toast(zhError(error));
  toast(p.sold ? '已重新上架' : '已标记为' + soldWord(p)); lists.clear(); route({ keep: true });
}
function bindPosts(root, posts) {
  const byId = Object.fromEntries(posts.map((p) => [p.id, p]));
  root.querySelectorAll('article.post').forEach((el) => {
    const p = byId[el.dataset.id]; if (!p) return;
    const btn = el.querySelector('.react'), picker = el.querySelector('.picker');
    let holdT, held = false;
    const draw = () => {
      const now = myReaction(p);
      btn.classList.toggle('on', !!now); btn.setAttribute('aria-pressed', !!now);
      btn.innerHTML = `${likeLabel(now)}<span class="n">${p.linli_reactions?.length || ''}</span>`;
      el.querySelector('.rs').textContent = reactionSummary(p.linli_reactions);
    };
    // 先在页面上变，再存到数据库；没存成功就变回来
    const setReaction = async (emoji) => {
      picker.classList.remove('show');
      if (!state.session) return askLogin('登录后就能点赞', { act: 'like', id: p.id, emoji });
      if (btn.dataset.busy) return; btn.dataset.busy = 1;
      const before = p.linli_reactions || [], mine = myReaction(p), others = before.filter((r) => r.user_id !== meId()), off = mine && mine.emoji === emoji;
      p.linli_reactions = off ? others : [...others, { emoji, user_id: meId() }]; draw();
      if (!off) popIn(btn);
      const { error } = off ? await sb.from('linli_reactions').delete().eq('post_id', p.id).eq('user_id', meId()) : await sb.from('linli_reactions').upsert({ post_id: p.id, user_id: meId(), emoji });
      delete btn.dataset.busy;
      if (error) { p.linli_reactions = before; draw(); return toast(zhError(error)); }
      patchPost(p.id, { linli_reactions: p.linli_reactions });
    };
    btn.onclick = () => { if (held) { held = false; return; } setReaction(myReaction(p)?.emoji || '❤️'); };
    const hold = () => { clearTimeout(holdT); holdT = setTimeout(() => { held = true; picker.classList.add('show'); setTimeout(() => document.addEventListener('pointerdown', (e) => { if (!picker.contains(e.target)) { picker.classList.remove('show'); held = false; } }, { once: true }), 0); }, 450); };
    btn.addEventListener('pointerdown', () => { held = false; hold(); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((n) => btn.addEventListener(n, () => clearTimeout(holdT)));
    btn.oncontextmenu = (e) => e.preventDefault();
    picker.querySelectorAll('button').forEach((b) => b.onclick = (e) => { e.stopPropagation(); setReaction(b.dataset.e); });
    bindSave(el.querySelector('.save'), p);
    checkPage('p', p);
    el.querySelector('.share').onclick = () => shareItem('p', p, p.image_urls?.[0]);
    const body = el.querySelector('.body.clip'), sm = el.querySelector('.seemore');
    if (sm && body.scrollHeight > body.clientHeight + 4) {
      sm.hidden = false;
      sm.onclick = () => { const c = body.classList.toggle('clip'); sm.textContent = T(c ? '展开' : '收起'); if (c && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start' }); };
    }
    const more = el.querySelector('.more'); if (more) more.onclick = () => openMenu(more, postMenu(p, el));
    el.querySelectorAll('[data-zoom]').forEach((b) => b.onclick = () => openViewer(p.image_urls, +b.dataset.zoom));
    el.querySelectorAll('.yt-b').forEach((b) => b.onclick = () => playInList(b.parentElement));
    const strip = el.querySelector('.strip');
    if (strip) strip.addEventListener('scroll', () => { const max = strip.scrollWidth - strip.clientWidth, n = strip.children.length; el.querySelector('.strip-n').textContent = `${max > 0 ? Math.round(clamp(strip.scrollLeft / max, 0, 1) * (n - 1)) + 1 : 1}/${n}`; }, { passive: true });
    if (!el.classList.contains('full')) el.addEventListener('click', (e) => { // 点空白处或正文 = 打开详情
      if (!e.target.isConnected || e.target.closest('a,button,.picker,.strip') || String(getSelection())) return;
      location.hash = '#/post/' + p.id;
    });
  });
}
const popIn = (b) => { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }; // 点赞、收藏时图标轻轻弹一下
function bindSave(btn, p) {
  if (!btn) return;
  btn.onclick = async (e) => {
    e.preventDefault(); e.stopPropagation();
    if (!state.session) return askLogin('登录后就能收藏', { act: 'save', id: p.id });
    if (btn.dataset.busy) return; btn.dataset.busy = 1;
    const was = state.saved.has(p.id), draw = (on) => { on ? state.saved.add(p.id) : state.saved.delete(p.id); btn.classList.toggle('on', on); btn.setAttribute('aria-pressed', on); };
    draw(!was); if (!was) popIn(btn);
    const { error } = was ? await sb.from('linli_saved_posts').delete().eq('post_id', p.id).eq('user_id', meId()) : await sb.from('linli_saved_posts').insert({ post_id: p.id });
    delete btn.dataset.busy;
    if (error) { draw(was); return toast(zhError(error)); }
    lists.delete('u:' + meId() + ':saved'); toast(was ? '已取消收藏' : '已收藏，在"我的"里可以找到');
  };
}

// ================= 列表：分批加载，返回时接着看 =================
const lists = new Map();
// load(第几批) → { items, done }；draw(容器, 这一批, 列表状态)；empty() → 没有内容时显示什么
function pagedList(root, key, { load, draw, empty, sk = 'post' }) {
  const spot = nav.restore, old = nav.back && lists.get(key), keep = old && Date.now() - old.t < 10 * 6e4 && old.page > 0;
  const st = keep ? old : { items: [], page: 0, done: false, t: Date.now() };
  lists.set(key, st); lists.now = st;
  root.innerHTML = '<div class="list-body"></div><div class="list-tail"></div>';
  const [body, tail] = root.children; let busy = false;
  const foot = () => { tail.innerHTML = st.done && st.items.length > 6 ? '<p class="list-end">已经看完了</p>' : ''; };
  const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) more(); }, { rootMargin: '900px 0px' });
  async function more() {
    if (busy || st.done || !root.isConnected) return; busy = true;
    if (!st.page) body.innerHTML = skeleton(sk); else tail.innerHTML = skeleton(sk, 1);
    let r; try { r = await load(st.page); } catch (e) { r = { error: e }; }
    if (!root.isConnected) return io.disconnect();
    if (!st.page) body.innerHTML = '';
    busy = false;
    if (r.error) {
      io.disconnect();
      tail.innerHTML = `<div class="empty"><p>${esc(zhError(r.error))}</p><button class="btn small ghost">再试一次</button></div>`;
      tail.querySelector('button').onclick = () => { tail.innerHTML = ''; more().then(() => watch()); }; return;
    }
    const seen = new Set(st.items.map((x) => x.id)), fresh = r.items.filter((x) => !seen.has(x.id));
    st.items.push(...fresh); st.page++; st.done = r.done;
    if (fresh.length) draw(body, fresh, st);
    if (!st.items.length && st.done) { io.disconnect(); return empty(root); }
    foot(); if (st.done) io.disconnect(); else watch();
  }
  const watch = () => { io.unobserve(tail); io.observe(tail); }; // 重新观察一次：一屏没放满时会接着加载
  if (keep) {
    draw(body, st.items, st); foot();
    if (!st.items.length) empty(root); else if (!st.done) watch();
    return Promise.resolve(st);
  }
  // 刷新过、或内容重新加载：先把看过的那几批都取回来，才能回到原位置
  return more().then(async () => { for (let i = 1; spot && i < Math.min(spot.page || 0, 15) && !st.done && st.page === i && root.isConnected; i++) await more(); return st; });
}
const drawPosts = (body, items) => {
  const d = document.createElement('div'); d.className = 'feed'; d.innerHTML = items.map((p) => postCard(p, false)).join('');
  body.append(d); bindPosts(d, items);
};
const PAGE = 20;
const pageOf = (q, n, size = PAGE) => q.range(n * size, n * size + size - 1);
async function take(q, size = PAGE) { const { data, error } = await q; if (error) throw error; return { items: data || [], done: (data || []).length < size }; }
// 没有内容时：每种页面一张小插画，说清楚能做什么
function emptyHTML(title, text, acts = '', pic = artFor(currentPath())) { return `<div class="empty art">${art(pic)}<h3>${title}</h3>${text ? `<p>${text}</p>` : ''}${acts ? `<div class="e-acts">${acts}</div>` : ''}</div>`; }
const metroList = (va) => metroOf(va);
// 「全国和国际新闻」账号的帖子地区是「全国」：按城市看新闻时，每个城市都能看到
const NATIONAL = '全国';
const newsAreas = (va) => [...metroOf(va), NATIONAL];
// 按城市看时没有内容：可以看所有地区，或来发第一条
function emptyArea(root, { title, text = '', type, label }) {
  const va = viewArea();
  root.innerHTML = emptyHTML(va ? `${esc(areaName(va))}${title}` : `这里${title}`, text, `${type ? `<a class="btn small" href="#/new/${type}">${label}</a>` : ''}${va ? '<button class="btn small ghost" data-all>看所有地区</button>' : ''}`);
  const a = root.querySelector('[data-all]'); if (a) a.onclick = () => { setViewArea('*'); lists.clear(); route(); };
}

// ================= 正在看哪个城市（可以切换，不改自己的城市） =================
const homeArea = () => { const h = state.profile?.neighborhood; return h && h !== '未填写' ? h : ''; };
// '' = 不限地区；'*' 存在本地表示用户主动选了"所有地区"
function viewArea() { const v = localStorage.getItem('viewArea'); if (v === '*') return ''; return v || homeArea(); }
function setViewArea(v, byLoc = false) {
  // viewLoc = 因为“人到了那里”才换过去的时间；自己挑的城市不记，也就不会去问要不要换回来
  if (byLoc && v && v !== homeArea()) localStorage.setItem('viewLoc', Date.now()); else localStorage.removeItem('viewLoc');
  if (!v || v === homeArea()) localStorage.removeItem('viewArea'); else localStorage.setItem('viewArea', v);
}
const DAY = 864e5;
// 点过“不用了”的城市：30 天内不再问。旧版只存了一个城市名，从现在开始算
function locSkips() {
  const raw = localStorage.getItem('locSkip'); if (!raw) return {};
  let m; try { m = JSON.parse(raw); } catch { /* 旧版格式 */ }
  if (!m || typeof m !== 'object') { m = { [raw]: Date.now() }; localStorage.setItem('locSkip', JSON.stringify(m)); }
  return m;
}
const locSkipped = (a) => Date.now() - (locSkips()[a] || 0) < 30 * DAY;
const skipLoc = (a) => localStorage.setItem('locSkip', JSON.stringify({ ...locSkips(), [a]: Date.now() }));
async function areaAt(pos) {
  const r = await reverseGeo(pos.coords.latitude, pos.coords.longitude), a = areaFrom(r.address || {});
  if (a) sessionStorage.setItem('locArea', JSON.stringify({ a, t: Date.now() }));
  return a;
}
function openCity(rerender) {
  const h = homeArea(), va = viewArea();
  const s = openSheet(`<h2>想看哪个城市？</h2>${h ? '<p class="muted small">只是换个地方看看，你自己的城市不会变。</p>' : ''}
    <div class="rows city-rows"><button id="vwLoc">${icon('locate')}<span>用我现在的位置<small id="vwLocMsg" role="status">看看你现在所在城市的内容</small></span></button>${h ? `<button data-c="" class="${va === h ? 'on' : ''}">${icon('home')}<span>${esc(areaName(h))}<small>我的城市</small></span></button>` : ''}</div>
    <details class="fold" id="vwMore"><summary>选其他城市${icon('down')}</summary>${areaPicker('vwArea', va)}<button class="btn big" id="vwOk">确定</button>${va ? '<button class="plain wide" data-c="*">不限城市，看所有地区</button>' : ''}</details>`, { label: '切换城市' });
  bindAreaPicker(s.el);
  const go = (v, byLoc) => { setViewArea(v, byLoc); s.close('ok'); rerender(); };
  const more = s.el.querySelector('#vwMore'); more.ontoggle = () => { if (more.open) more.scrollIntoView({ block: 'end' }); };
  const lb = s.el.querySelector('#vwLoc'), say = (m, busy = false) => { s.el.querySelector('#vwLocMsg').textContent = T(m); lb.disabled = busy; if (!busy) more.open = true; };
  lb.onclick = () => {
    if (!navigator.geolocation) return say('这个浏览器不能定位，请在下面自己选');
    say('正在找你的位置…', true);
    navigator.geolocation.getCurrentPosition(async (pos) => {
      let a = ''; try { a = await areaAt(pos); } catch { /* 下面会提示 */ }
      if (!s.el.isConnected) return; // 等的时候已经关掉了，就不换
      if (!a) return say('没查到你在哪个城市，请在下面自己选');
      go(a, true); toast(T(`现在看的是 ${areaName(a)}`));
    }, (e) => say(e.code === 1 ? '没有得到位置允许，请在下面自己选' : '没有拿到位置，请再试一次，或在下面自己选'), { timeout: 12000, maximumAge: 6e5 });
  };
  s.el.querySelectorAll('[data-c]').forEach((b) => b.onclick = () => go(b.dataset.c));
  s.el.querySelector('#vwOk').onclick = () => { const v = areaValue('vwArea'); if (!v) return toast('请选择城市 / 地区'); go(v); };
}
// 发现人在别的城市：先问，不自动换。只在用户以前已经允许过位置时才查（不会突然弹出权限请求），平时 6 小时最多查一次。
// 因为位置换过去的，回到自己的城市时问要不要换回来；查不到位置时，过一天问一次还在不在那里。
async function checkLocation(rerender) {
  const box = $('#locAsk'), h = homeArea(); if (!box || !h) return;
  const va = viewArea(), away = !!va && va !== h && +localStorage.getItem('viewLoc');
  const ask = (title, sub, btns) => {
    if (!box.isConnected) return;
    box.innerHTML = `<div class="card locask">${icon('locate', 's')}<div><b>${title}</b><div class="small muted">${sub}</div>
      <div class="row" style="margin-top:8px;flex-wrap:wrap;gap:6px">${btns.map(([t, c], i) => `<button class="${c}" data-i="${i}">${t}</button>`).join('')}</div></div></div>`;
    box.querySelectorAll('[data-i]').forEach((b) => b.onclick = btns[+b.dataset.i][2]);
  };
  const back = [`换回${esc(areaName(h))}`, 'btn small', () => { setViewArea(''); rerender(); }];
  const stay = (fn) => [`继续看${esc(areaName(va))}`, 'plain', () => { fn(); box.innerHTML = ''; }];
  const askStill = () => {
    if (away && Date.now() - away > DAY) ask(`你还在${esc(areaName(va))}吗？`, `你现在看的是${esc(areaName(va))}的内容，你自己的城市是${esc(areaName(h))}。`, [back, stay(() => localStorage.setItem('viewLoc', Date.now()))]);
  };
  const show = (a) => {
    if (!a) return askStill();
    if (a === va) { if (away) localStorage.setItem('viewLoc', Date.now()); return; }
    const m = metroOf(h);
    if (a === h || (away && m.includes(a) && !m.includes(va))) {
      if (away) ask(`你好像回到${esc(areaName(h))}了`, `现在看的还是${esc(areaName(va))}的内容，要换回来吗？`, [back, stay(() => localStorage.removeItem('viewLoc'))]);
      return;
    }
    if (locSkipped(a)) return;
    ask(`你现在好像在 ${esc(areaName(a))}`, `要看看这里的内容吗？你自己的城市还是 ${esc(areaName(h))}。`, [
      [`看看${esc(areaName(a))}`, 'btn small', () => { setViewArea(a, true); rerender(); }],
      [`我搬家了，改成${esc(areaName(a))}`, 'btn small ghost', async () => {
        const { error } = await sb.from('linli_profiles').update({ neighborhood: a }).eq('id', meId());
        if (error) return toast(zhError(error));
        await loadProfile(); setViewArea(''); toast(T(`已把你的城市改成 ${areaName(a)}`)); rerender();
      }],
      ['不用了', 'plain', () => { skipLoc(a); box.innerHTML = ''; }]]);
  };
  const gap = (away ? 1 : 6) * 3600e3; // 正在看外地时查得勤一点，回家后能早点问
  const cached = JSON.parse(sessionStorage.getItem('locArea') || 'null');
  if (cached && Date.now() - cached.t < gap) return show(cached.a);
  if (Date.now() - (+localStorage.getItem('locChk') || 0) < gap) return askStill();
  try { const st = await navigator.permissions?.query({ name: 'geolocation' }); if (!st || st.state !== 'granted') return askStill(); } catch { return askStill(); }
  localStorage.setItem('locChk', Date.now());
  navigator.geolocation.getCurrentPosition(async (pos) => { try { show(await areaAt(pos)); } catch { askStill(); } }, askStill, { timeout: 10000, maximumAge: 6e5 });
}

// ================= 首页 / 分类 / 新闻 =================
const subnav = (items, on, extra = '') => `<div class="subnav"><div class="sn-scroll">${items.map(([k, l]) => `<button data-k="${k}" class="${k === on ? 'on' : ''}" ${k === on ? 'aria-pressed="true"' : ''}>${l}</button>`).join('')}</div>${extra}</div>`;
const bindSubnav = (root, fn) => root.querySelectorAll('.sn-scroll [data-k]').forEach((b) => b.onclick = () => fn(b.dataset.k));
// 下架的帖子：数据库不给别人看；发帖人和管理员自己看列表时也不混进来，只在自己的主页里列出
const shown = (q) => q.is('hidden_at', null);
const postsQ = (all) => (all ? (q) => q : shown)(sb.from('linli_posts').select(POST_FIELDS + ',top:linli_comments(content,user_id,linli_profiles(nickname))')).order('created_at', { ascending: false }).order('id', { ascending: false })
  .order('created_at', { ascending: false, referencedTable: 'top' }).limit(3, { referencedTable: 'top' });
// 首页等列表里多带几条评论，挑一条有内容的显示在帖子下面
const topComment = (p) => (p.top || []).filter((c) => !isBlocked(c.user_id)).map((c) => ({ ...c, text: plain(parseReply(c.content).text) })).filter((c) => c.text.length >= 6).sort((a, b) => b.text.length - a.text.length)[0];
const notNews = (q) => q.or(`topic.is.null,topic.not.in.(${LOCAL_TOPICS.join(',')})`);
// 电脑上保留一条发帖框；手机用底部的发布按钮，不重复放
const composerHTML = (ph, type) => `<div class="composer2">${avatar(state.profile, meId())}<a class="fake" href="#/new/${type}">${ph}</a><a class="btn small" href="#/new/${type}">发布</a></div>`;
function guestStrip() {
  if (state.session || localStorage.getItem('introSeen')) return '';
  return `<section class="intro-strip" id="introStrip"><a href="#/about"><b>住得近，也能走得近</b><span>了解邻里圈</span></a><button class="iconbtn" id="introX" aria-label="不再显示">${icon('x', 's')}</button></section>`;
}
function openSort() {
  const now = feedMode();
  const s = openSheet(`<h2>首页怎么排</h2><div class="rows">${sorts().map(([k, l, d]) => `<button data-k="${k}" class="${k === now ? 'on' : ''}" aria-pressed="${k === now}"><span>${l}<small>${d}</small></span>${k === now ? icon('check') : ''}</button>`).join('')}</div>`, { label: '首页怎么排' });
  s.el.querySelectorAll('[data-k]').forEach((b) => b.onclick = () => { s.close('ok'); setSort(b.dataset.k); });
}
function setSort(k) { nav.back = false; state.feedMode = k; renderChrome(); scrollTo(0, 0); renderHome(); }
async function renderHome() {
  const v = $('#view'), va = viewArea(), mode = feedMode();
  v.innerHTML = guestStrip() + (state.session ? composerHTML('邻居，有什么新鲜事？', 'life') : '') + `<div id="locAsk"></div>`
    + `<div class="desk">${subnav(sorts(), mode, mode === 'hot' ? '<span class="sn-note">不分地区</span>' : '')}</div><div id="list"></div>`;
  bindSubnav(v, setSort);
  const ix = $('#introX'); if (ix) ix.onclick = () => { localStorage.setItem('introSeen', '1'); $('#introStrip').remove(); };
  if (state.session) checkLocation(() => { lists.clear(); route(); });
  const m = newsAreas(va), near = (q) => (va ? q.eq('neighborhood', va) : q), metro = (q) => (va ? q.in('neighborhood', m) : q);
  const load = {
    // 邻居发的和新闻分开取，再合在一起，这样新闻再多也不会把邻居的话挤掉
    foryou: async (n) => {
      const [a, b] = await Promise.all([take(pageOf(near(notNews(postsQ())), n)), take(pageOf(metro(postsQ().in('topic', LOCAL_TOPICS)), n))]);
      return { items: blendHome([...a.items, ...b.items], { topics: state.profile?.topics || [], topicCat: TOPIC_CAT }), done: a.done && b.done };
    },
    recent: (n) => { let q = postsQ(); if (va) { const lst = m.map((x) => `"${x.replace(/"/g, '')}"`).join(','); q = q.or(`neighborhood.eq."${va.replace(/"/g, '')}",and(neighborhood.in.(${lst}),topic.in.(${LOCAL_TOPICS.join(',')}))`); } return take(pageOf(q, n)); },
    follow: async (n) => (state.follows.size ? take(pageOf(postsQ().in('user_id', [...state.follows].slice(0, 200)), n)) : { items: [], done: true }),
    hot: async () => { const r = await take(postsQ().limit(100)); return { items: r.items.sort(byHot).slice(0, 40), done: true }; },
  }[mode];
  const list = $('#list'), restored = nav.back;
  await pagedList(list, `home:${mode}:${va}`, { load, draw: drawPosts, empty: (r) => mode === 'follow' ? emptyFollow(r) : emptyArea(r, { title: '还没有内容', text: '来发第一条，让附近的邻居看到你。', type: 'life', label: '分享生活' }) });
  const feed = list.querySelector('.feed'); if (feed && !restored) injectFeedAd(feed);
}
// 还没有关注的人（或他们还没发过）：列几位最近发过帖子的邻居
async function emptyFollow(r) {
  r.innerHTML = emptyHTML(state.follows.size ? '你关注的邻居还没有发帖子' : '还没有关注邻居', '关注以后，他们的新帖子会集中在这里。') + '<div id="sug"></div>';
  let q = shown(sb.from('linli_posts').select('user_id,who:linli_profiles!linli_posts_user_id_fkey(id,nickname,avatar_url,neighborhood)')).neq('user_id', meId()).order('created_at', { ascending: false }).limit(100);
  const va = viewArea(); if (va) q = q.in('neighborhood', metroOf(va));
  const l = [...new Map(((await q).data || []).filter((x) => x.who && !isBlocked(x.user_id) && !follows(x.user_id)).map((x) => [x.user_id, x.who])).values()].slice(0, 6), box = r.querySelector('#sug');
  if (!box || !l.length) return;
  box.innerHTML = `<h2 class="sec-t">最近发过帖子的邻居</h2>${l.map(personRow).join('')}<div class="pp-go"><button class="btn small" id="sugGo" hidden>看他们的帖子</button></div>`;
  bindFollow(box, () => { $('#sugGo').hidden = !state.follows.size; }); $('#sugGo').onclick = () => setSort('follow');
}
// 某个分类（求助、动态）或某个话题
function renderFeed(cat, topic) {
  const v = $('#view'), va = viewArea(), type = cat === '求助' ? 'help' : 'life';
  v.innerHTML = (state.session ? composerHTML(cat === '求助' ? '需要邻居帮什么忙？' : topic ? `聊聊${esc(topic)}…` : '邻居，有什么新鲜事？', type) : '') + '<div id="list"></div>';
  const load = (n) => { let q = postsQ(); if (cat) q = q.eq('category', cat); if (topic) q = q.eq('topic', topic); if (va) q = q.in('neighborhood', newsAreas(va)); return take(pageOf(q, n)); };
  return pagedList($('#list'), `feed:${cat}:${topic}:${va}`, { load, draw: drawPosts, empty: (r) => emptyArea(r, cat === '求助'
    ? { title: '还没有人求助', text: '借个梯子、问问哪家牙医好、找人搭把手，都可以在这里说。', type: 'help', label: '发求助' }
    : { title: '还没有这类内容', text: '', type: 'life', label: '来发第一条' }) });
}
function renderNews(topic) {
  const v = $('#view'), va = viewArea();
  v.innerHTML = subnav([['', '全部'], ...LOCAL_TOPICS.map((t) => [t, t])], topic || '') + '<div id="list"></div>';
  bindSubnav(v, (k) => { location.hash = k ? '#/t/' + k : '#/news'; });
  // 「全部」：本地新闻和全国国际新闻分开取，再本地优先穿插，全国国际再多也不会把本地新闻挤到后面
  const load = topic ? (n) => { let q = postsQ().eq('topic', topic); if (va) q = q.in('neighborhood', newsAreas(va)); return take(pageOf(q, n)); }
    : async (n) => {
      const local = postsQ().in('topic', LOCAL_TOPICS), [a, b] = await Promise.all([take(pageOf(va ? local.in('neighborhood', metroOf(va)) : local.neq('neighborhood', NATIONAL), n)), take(pageOf(postsQ().in('topic', LOCAL_TOPICS).eq('neighborhood', NATIONAL), n, 10), 10)]);
      return { items: mixLocal([...a.items, ...b.items]), done: a.done && b.done };
    };
  return pagedList($('#list'), `news:${topic}:${va}`, { load, draw: drawPosts, sk: 'row', empty: (r) => emptyArea(r, { title: '还没有本地新闻' }) });
}

// ================= 搜索 =================
const recentQ = () => { try { return JSON.parse(localStorage.getItem('recentQ') || '[]'); } catch { return []; } };
function renderSearch(q) {
  const v = $('#view'), kind = state.searchKind || 'posts', s = String(q || '').replace(/[%,()"\\]/g, ' ').trim();
  const head = `<form class="searchbar" id="sbForm" role="search"><button type="button" class="iconbtn" id="sbBack" aria-label="返回">${icon('left')}</button>
    <div class="sb-in">${icon('search', 's')}<input type="search" id="sbQ" placeholder="搜帖子、好店、活动" aria-label="搜索" value="${esc(q || '')}" enterkeyhint="search"></div><button class="plain">搜索</button></form>`;
  $('#searchInput').value = q || '';
  if (q) localStorage.setItem('recentQ', JSON.stringify([q, ...recentQ().filter((x) => x !== q)].slice(0, 8)));
  const go = (x) => { const h = '/s/' + encodeURIComponent(x); if (currentPath().startsWith('/s/')) redirect(h); else location.hash = '#' + h; };
  const bind = () => { $('#sbBack').onclick = () => goBack(); $('#sbForm').onsubmit = (e) => { e.preventDefault(); const x = $('#sbQ').value.trim(); if (x) { $('#sbQ').blur(); go(x); } }; };
  if (!s) {
    const rec = recentQ();
    v.innerHTML = head + `<div class="s-home">${rec.length ? `<div class="s-h"><h3>最近搜过</h3><button class="plain small" id="sbClr">清空</button></div><div class="pillrow">${rec.map((x) => `<button class="pill" data-q="${esc(x)}">${esc(x)}</button>`).join('')}</div>` : ''}
      <div class="s-h"><h3>按话题看</h3></div><div class="pillrow">${TOPICS.slice(0, 18).map((t) => `<a class="pill" href="#/t/${encodeURIComponent(t)}">${t}</a>`).join('')}</div></div>`;
    bind(); $('#sbQ').focus({ preventScroll: true });
    const c = $('#sbClr'); if (c) c.onclick = () => { localStorage.removeItem('recentQ'); renderSearch(''); };
    v.querySelectorAll('[data-q]').forEach((b) => b.onclick = () => go(b.dataset.q)); return;
  }
  v.innerHTML = head + subnav([['posts', '帖子'], ['shops', '好店'], ['events', '活动']], kind) + '<div id="list"></div>';
  bind(); bindSubnav(v, (k) => { state.searchKind = k; renderSearch(q); });
  const none = (r) => { r.innerHTML = emptyHTML(`没有找到“${esc(q)}”`, '换个词试试，或看看别的分类。'); };
  const o = {
    posts: { load: (n) => take(pageOf(postsQ().or(`title.ilike.%${s}%,content.ilike.%${s}%`), n)), draw: drawPosts },
    shops: { load: (n) => take(pageOf(sb.from('linli_businesses').select(bizFields()).ilike('name', `%${s}%`).order('id'), n)), draw: drawShops, sk: 'row' },
    events: { load: (n) => take(pageOf(sb.from('linli_events').select(EV_FIELDS).or(`title.ilike.%${s}%,description.ilike.%${s}%`).order('starts_at', { ascending: false }), n)), draw: drawEvents },
  }[kind];
  return pagedList($('#list'), `s:${kind}:${s}`, { ...o, empty: none });
}
function renderRules() {
  $('#view').innerHTML = `<div class="card"><h2 class="page-title">社区守则与隐私说明</h2>
    <ol><li>友善待人，尊重不同意见，不人身攻击。</li><li>不发广告刷屏、虚假信息或违法内容。</li><li>保护隐私：不公开他人住址、电话等个人信息。</li><li>二手交易请当面验货，注意安全。</li></ol>
    <p class="muted">隐私：你的邮箱只用于登录，不会公开。你发的帖子、昵称和所在社区其他邻居可以看到。</p><p>完整内容请看 <a href="privacy.html">隐私政策</a> 和 <a href="terms.html">使用条款</a>。邻里圈对辱骂、骚扰、色情、诈骗等不良内容零容忍，收到举报后 24 小时内处理。有问题请联系 <a href="support.html">帮助与联系</a>。</p></div>`;
}

// ================= 帖子详情 =================
async function renderPost(id) {
  const v = $('#view');
  // 列表里已经有这条帖子时直接显示，不用再等
  const known = [...lists.values()].flatMap((l) => l.items).find((x) => x.id === id && 'content' in x);
  if (!known) v.innerHTML = skeleton('post', 1);
  const get = () => sb.from('linli_posts').select(POST_FIELDS).eq('id', id).maybeSingle();
  let p = known;
  if (!p) {
    const r = await get(); p = r.data; if (currentPath() !== '/post/' + id) return;
    if (r.error) return loadFailed(r.error);
    if (!p) { v.innerHTML = emptyHTML('找不到这个帖子', '可能已经被删除了，或者只有小组成员能看。', '<a class="btn small" href="#/">回到首页</a>'); return; }
  }
  const mine = meId() === p.user_id, trade = p.category === '二手';
  v.innerHTML = (p.hidden_at ? `<div class="hid-bar"><span><b>这个帖子已下架</b><small>别人看不到。文字、图片和评论都还在。</small></span>${mine || state.isAdmin ? '<button class="btn" id="unhideBtn">重新发布</button>' : ''}</div>` : '') + postCard(p, true)
    + (trade && !mine && !p.sold ? `<div class="deal${canOffer(p) ? ' two' : ''}"><span><b>${priceWord(p)}${nego(p) ? '<i class="nego">可议价</i>' : ''}</b><small>当面验货再付款，不要提前转账</small></span>${canOffer(p) ? `<button class="btn ghost" id="offBtn">${icon('sale', 's')}出价</button>` : ''}<button class="btn" id="dmBtn">${icon('chat', 's')}私信卖家</button></div>` : '')
    + (trade && mine ? `<div class="deal"><span><b>${p.sold ? soldWord(p) : isFree(p) ? '还在送' : '还在卖'}</b><small>${isFree(p) ? '送出' : '卖掉'}以后标记一下，邻居就不会再问了</small></span><button class="btn ghost" id="soldBtn">${p.sold ? '重新上架' : '标记为' + soldWord(p)}</button></div>` : '')
    + `<section class="comments" aria-label="评论"><h2>评论 <span id="cN">${nCom(p) || ''}</span></h2><div id="clist">${nCom(p) ? skeleton('row', 2) : ''}</div></section>
    <form class="replybar" id="cform"><div class="rb-to" id="rbTo" hidden></div><div class="rb-in">${state.session ? avatar(state.profile, meId(), 'sm') : ''}<textarea id="ctext" rows="1" maxlength="1900" placeholder="说点什么…" aria-label="写评论"></textarea><button class="btn small" id="csend" disabled>发送</button></div></form>`;
  bindPosts(v, [p]); markPhone(p.user_id, v.querySelector('article.full .p-head .p-meta'));
  if ($('#unhideBtn')) $('#unhideBtn').onclick = () => hidePost(p, false);
  if ($('#soldBtn')) $('#soldBtn').onclick = () => markSold(p);
  if ($('#dmBtn')) $('#dmBtn').onclick = () => startDM(p.user_id, { post_id: p.id });
  if ($('#offBtn')) $('#offBtn').onclick = () => makeOffer(p);
  bindReply(p); loadComments(p);
}
// 出价：填一个数，变成一条私信发给卖家
function makeOffer(p) {
  if (!state.session) return askLogin('登录后就能出价');
  if (isBlocked(p.user_id)) return toast('你屏蔽了这个人，不能出价');
  const s = openSheet(`<h2>你想出多少钱？</h2><p class="p-meta">${esc(p.title)}<br>卖家标价：${priceWord(p)}</p><form id="ofF"><label class="cp-money of-in"><span>我出 $</span><input type="number" inputmode="decimal" id="ofP" min="1" step="0.01" autocomplete="off"></label><button class="btn big wide" id="ofGo">发给卖家</button></form><p class="p-meta">会用私信发给卖家。对方同意后，再约时间当面看货、付款。</p>`, { label: '出价', cls: 'sheet-offer' });
  const inp = s.el.querySelector('#ofP'), go = s.el.querySelector('#ofGo'); inp.focus();
  s.el.querySelector('#ofF').onsubmit = async (e) => {
    e.preventDefault(); if (go.disabled) return; const n = Math.round(Number(inp.value) * 100) / 100;
    if (!(n > 0) || n > 1e7) { inp.focus(); return toast('请填写你想出的价钱'); }
    go.disabled = true;
    const { error } = await gated(() => sb.from('linli_messages').insert({ recipient_id: p.user_id, body: T(`你好，我想出 $${n.toLocaleString('en-US')} 买“${p.title}”，可以吗？`), post_id: p.id }));
    go.disabled = false; if (error) return toast(zhError(error));
    s.close('ok'); toast('出价已发给卖家'); startDM(p.user_id, { post_id: p.id });
  };
}
let replyTo = null;
function bindReply(p) {
  const ta = $('#ctext'), send = $('#csend'), key = `draft.c${p.id}`; replyTo = null; quietFocus(ta);
  const size = () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 132) + 'px'; send.disabled = !ta.value.trim(); };
  ta.value = localStorage.getItem(key) || ''; size();
  ta.oninput = () => { size(); if (ta.value.trim()) localStorage.setItem(key, ta.value); else localStorage.removeItem(key); };
  $('#cform').onsubmit = async (e) => {
    e.preventDefault(); const text = ta.value.trim(); if (!text || send.dataset.busy) return;
    if (!state.session) return askLogin('登录后就能留言，你写的内容会保留');
    send.disabled = true; send.dataset.busy = 1;
    const { error } = await sb.from('linli_comments').insert({ post_id: p.id, ...(replyTo && state.social ? { parent_id: replyTo.id, content: text } : { content: (replyTo ? replyPrefix(replyTo.name) : '') + text }) });
    delete send.dataset.busy;
    if (error) { send.disabled = false; return toast(zhError(error)); }
    localStorage.removeItem(key); ta.value = ''; ta.blur(); size(); setReply(null);
    await loadComments(p, true);
  };
}
function setReply(to) { // to = { id, name }：正在回复哪一条
  const name = to?.name; replyTo = to; const b = $('#rbTo'); if (!b) return;
  b.hidden = !name; b.innerHTML = name ? `<span>回复 <b>${esc(name)}</b></span><button type="button" class="plain small">取消</button>` : '';
  if (name) { b.querySelector('button').onclick = () => setReply(null); $('#ctext').focus({ preventScroll: true }); const c = $(`.cmt[data-c="${to.id}"]`); if (c) keepAbove(c, $('#cform')); }
}
const KEEP_REPLIES = 3;
const clikeBtn = (c) => { const n = c.linli_comment_likes?.length || 0, on = !!c.linli_comment_likes?.some((x) => x.user_id === meId()); return `<button class="c-like ${on ? 'on' : ''}" aria-label="给评论点赞" aria-pressed="${on}">${icon('heart', 's')}<span class="n">${n || ''}</span></button>`; };
function bindClike(el, c) {
  const b = el.querySelector('.c-like'); if (!b) return;
  b.onclick = async () => {
    if (!state.session) return askLogin('登录后就能点赞', { act: 'clike', id: c.id });
    if (b.dataset.busy) return; b.dataset.busy = 1;
    const was = c.linli_comment_likes || [], on = was.some((x) => x.user_id === meId());
    const draw = (l) => { c.linli_comment_likes = l; const x = l.some((y) => y.user_id === meId()); b.classList.toggle('on', x); b.setAttribute('aria-pressed', x); b.querySelector('.n').textContent = l.length || ''; };
    draw(on ? was.filter((x) => x.user_id !== meId()) : [...was, { user_id: meId() }]); if (!on) popIn(b);
    const { error } = on ? await sb.from('linli_comment_likes').delete().eq('comment_id', c.id).eq('user_id', meId()) : await sb.from('linli_comment_likes').insert({ comment_id: c.id });
    delete b.dataset.busy; if (error && error.code !== '23505') { draw(was); toast(zhError(error)); }
  };
}
async function loadComments(p, toEnd) {
  const { data, error } = await sb.from('linli_comments').select('id,content,created_at,user_id,linli_profiles(nickname,avatar_url)' + (state.social ? ',parent_id,linli_comment_likes(user_id)' : '')).eq('post_id', p.id).order('created_at');
  const box = $('#clist'); if (!box || currentPath() !== '/post/' + p.id) return;
  if (error) { box.innerHTML = `<p class="muted">评论没有加载出来。<button class="plain">再试一次</button></p>`; box.querySelector('button').onclick = () => loadComments(p); return; }
  p.linli_comments = [{ count: data.length }]; patchPost(p.id, { linli_comments: p.linli_comments });
  document.querySelectorAll('#cN,article.full .cm .n').forEach((e) => { e.textContent = data.length || ''; });
  const shown = data.filter((c) => !isBlocked(c.user_id)), hiddenN = data.length - shown.length;
  if (!data.length) { box.innerHTML = '<p class="c-none">还没有评论，来说第一句吧。</p>'; return; }
  const one = ({ c, to, text }) => `<div class="cmt" data-c="${c.id}"><a class="p-av" href="#/u/${c.user_id}" tabindex="-1" aria-hidden="true">${avatar(c.linli_profiles, c.user_id, 'sm')}</a>
    <div class="c-main"><div class="p-head"><a class="p-name" href="#/u/${c.user_id}">${esc(c.linli_profiles?.nickname || '邻居')}</a>${c.user_id === p.user_id ? '<em class="c-op">楼主</em>' : ''}<span class="p-meta">${timeAgo(c.created_at)}</span>
      ${state.session ? `<button class="iconbtn more" aria-label="更多">${icon('dots', 's')}</button>` : ''}</div>
      <p>${to ? `<span class="c-to">回复 ${esc(to)}：</span>` : ''}${linkify(text)}</p><div class="c-acts"><button class="c-re">回复</button>${state.social ? clikeBtn(c) : ''}</div></div></div>`;
  box.innerHTML = (hiddenN ? `<p class="muted small">已隐藏 ${hiddenN} 条来自被屏蔽邻居的留言</p>` : '') + threadComments(shown).map((r) => `<div class="thread">${one(r)}${r.replies.length ? `<div class="subs">${r.replies.map((x, i) => (i === KEEP_REPLIES && r.replies.length > KEEP_REPLIES + 1 ? '<div class="more-re" hidden>' : '') + one(x)).join('')}${r.replies.length > KEEP_REPLIES + 1 ? `</div><button class="plain small show-re">展开另外 ${r.replies.length - KEEP_REPLIES} 条回复</button>` : ''}</div>` : ''}</div>`).join('');
  box.querySelectorAll('.show-re').forEach((b) => b.onclick = () => { b.previousElementSibling.hidden = false; b.remove(); });
  box.querySelectorAll('.cmt').forEach((el) => {
    const c = data.find((x) => x.id === +el.dataset.c), more = el.querySelector('.more'); bindClike(el, c);
    el.querySelector('.c-re').onclick = () => setReply({ id: c.id, name: c.linli_profiles?.nickname || '邻居' });
    if (more) more.onclick = () => openMenu(more, [
      ...(meId() !== c.user_id ? [['warn', '举报', () => openReport('comment', c.id, c.user_id, c.content)], ['ban', '屏蔽这个人', () => blockUser(c.user_id)]] : []),
      ...(meId() === c.user_id || state.isAdmin ? [['trash', '删除评论', async () => { const { error: e2 } = await sb.from('linli_comments').delete().eq('id', c.id); if (e2) toast(zhError(e2)); else loadComments(p); }, true]] : [])]);
  });
  // 刚发完评论，或从通知点进来：滚到那一条，并轻轻标一下
  const focus = toEnd ? data[data.length - 1].id : state.focusC; state.focusC = null;
  if (focus) { const el = box.querySelector(`[data-c="${focus}"]`); if (!toEnd) el?.classList.add('hit'); el?.closest('.more-re')?.removeAttribute('hidden'); el?.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
}

// ================= 发布 =================
// 六种内容共用一个编辑页，按类型只显示用得到的栏目
const PUB = {
  life: { label: '分享生活', sub: '身边的新鲜事', icon: 'chat', cat: '动态', ph: '邻居，有什么新鲜事？' },
  help: { label: '邻里求助', sub: '请邻居帮忙', icon: 'help', cat: '求助', ph: '需要什么帮助？说清楚时间和大概位置，邻居更容易帮上忙。' },
  sell: { label: '发布二手', sub: '出售闲置', icon: 'sale', cat: '二手', title: '卖什么？例如：九成新婴儿车', ph: '新旧程度、尺寸、怎么取（可以不填）' },
  free: { label: '免费赠送', sub: '送给邻居', icon: 'gift', cat: '二手', title: '送什么？例如：一箱童书', ph: '新旧程度、怎么取（可以不填）' },
  shop: { label: '推荐好店', sub: '分享好去处', icon: 'store', cat: '商家推荐', title: '店名', ph: '为什么推荐？点了什么、花了多少、哪里好' },
  event: { label: '发起活动', sub: '约邻居一起玩', icon: 'events', title: '活动名称，例如：周末河边散步', ph: '活动内容、要带什么、怎么集合（可以不填）' },
};
const CAT_PUB = { 动态: 'life', 求助: 'help', 二手: 'sell', 商家推荐: 'shop' };
function openPublish() {
  if (state.publishing) return;
  sessionStorage.removeItem('postGroup'); sessionStorage.removeItem('recBiz');
  const s = openSheet(`<h2>想发布什么？</h2><div class="pub-grid">${Object.entries(PUB).map(([k, t]) => `<a href="#/new/${k}">${icon(t.icon)}<b>${t.label}</b><small>${t.sub}</small></a>`).join('')}<a href="#/card">${icon('card')}<b>做贺卡</b><small>放照片，送祝福</small></a></div>`, { label: '选择发布类型', cls: 'sheet-pub' });
  return s;
}
const composeFiles = {}; // 选好的图片只留在内存里，换类型或去登录再回来都还在
const draftOf = (k) => { try { return JSON.parse(localStorage.getItem('draft.' + k) || 'null') || {}; } catch { return {}; } };
const hasText = (d) => !!(d.title || d.content || d.price);
// 修改自己发过的帖子或活动：用同一个编辑页，先填好原来的内容
async function renderEdit(kind, id) {
  if (!state.session) return needLogin();
  const v = $('#view'), isEv = kind === 'e', at = currentPath(); v.innerHTML = skeleton('post', 1);
  const { data: p, error } = await sb.from(isEv ? 'linli_events' : 'linli_posts').select('*').eq('id', id).maybeSingle();
  if (currentPath() !== at) return; if (error) return loadFailed(error);
  if (!p || (isEv ? p.created_by : p.user_id) !== meId()) { v.innerHTML = emptyHTML('只有发布的人才能修改', '', '<a class="btn small" href="#/">回到首页</a>'); return; }
  const local = (iso) => { const x = new Date(iso); return new Date(x - x.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); };
  const link = isEv && isOnline(p) ? (await sb.from('linli_event_links').select('url').eq('event_id', id).maybeSingle()).data?.url || '' : ''; if (currentPath() !== at) return;
  if (isEv) return renderCompose('event', { id, imgs: p.image_url ? [p.image_url] : [], d: { title: p.title, content: p.description, at: local(p.starts_at), online: isOnline(p), link, loc: p.location, pos: hasPos(p) ? { lat: p.lat, lon: p.lon, approx: !!p.loc_approx } : null, etype: p.type, area: p.neighborhood } });
  const trade = p.category === '二手', type = trade ? (p.price != null && +p.price === 0 ? 'free' : 'sell') : CAT_PUB[p.category] || 'life';
  return renderCompose(type, { id, imgs: [...p.image_urls], auto: titleRepeats(p.title, p.content),
    d: { title: p.title, content: trade && p.content === p.title ? '' : p.content, price: p.price, orig: p.orig_price, nego: !!p.negotiable, mcat: p.market_cat, topic: p.topic || '', area: p.neighborhood } });
}
// 选图片的格子：发布页和商家资料共用。files 里可以是新选的文件，也可以是已经上传的网址
// text 是正文输入框：给了的话，点一下图片就把它插到光标那一段后面
function photoGrid(box, files, max, label, after, text) {
  const setText = (v) => { if (v !== text.value) { text.value = v; text.dispatchEvent(new Event('input', { bubbles: true })); } };
  const tip = text && Object.assign(document.createElement('p'), { className: 'cp-tip', hidden: true, textContent: T('想让图片出现在文字中间：先在正文里点一下要放的位置，再点图片上的「插入」。正文里会多一行 [图1]，发布后那里就是图片。没插的图片放在最后。') });
  if (text) { box.after(tip); ['click', 'keyup', 'select', 'blur'].forEach((e) => text.addEventListener(e, () => { text.dataset.at = text.selectionStart; })); }
  const draw = () => {
    box.innerHTML = files.map((f, i) => `<div><img src="${typeof f === 'string' ? esc(thumb(f)) : URL.createObjectURL(f)}" alt="第 ${i + 1} 张图片">${text ? `<button type="button" class="cp-ins" data-ins="${i}" aria-label="把第 ${i + 1} 张图插到文字中间"><b>${i + 1}</b><span>插入</span></button>` : ''}<button type="button" data-i="${i}" aria-label="删掉第 ${i + 1} 张图片">${icon('x', 's')}</button></div>`).join('')
      + (files.length < max ? `<label class="cp-add">${icon('photo')}<span>${files.length ? `${files.length}/${max}` : label}</span><input type="file" accept="image/*" ${max > 1 ? 'multiple' : ''}></label>` : '');
    box.querySelectorAll('[data-i]').forEach((b) => b.onclick = () => { files.splice(+b.dataset.i, 1); if (text) setText(dropPic(text.value, +b.dataset.i)); draw(); });
    box.querySelectorAll('[data-ins]').forEach((b) => b.onclick = () => { const x = putPic(text.value, text.dataset.at ? +text.dataset.at : null, +b.dataset.ins); setText(x.text); text.dataset.at = x.at; text.focus(); text.setSelectionRange(x.at, x.at); toast(`第 ${+b.dataset.ins + 1} 张图已插进正文`); });
    if (text) tip.hidden = !files.length;
    const inp = box.querySelector('input'); if (inp) inp.onchange = () => {
      const got = [...inp.files].filter((f) => f.type.startsWith('image/')); if (files.length + got.length > max) toast(`最多 ${max} 张图片`);
      files.push(...got.slice(0, max - files.length)); draw();
    };
    after?.();
  };
  draw(); return draw;
}
// 活动海报：没有图片时可以让 AI 画一张。改了名称、时间、地点，海报上的字会跟着改
function bindPoster({ box, files, read, redraw, save, was }) {
  let busy = false, left = null, tm, seq = 0, last = '';
  const seen = (x) => JSON.stringify([x.title, x.at, x.loc]);
  const show = () => {
    const f = files[0], mine = f?.art; box.classList.toggle('busy', busy); $('#cpPics').hidden = busy || !!mine;
    const btn = (l) => `<button type="button" class="btn small ghost" id="cpAi">${icon('spark', 's')}${l}</button>`;
    const html = T(busy ? `<div class="po-wait" role="status">${icon('spark')}<b>正在画海报…</b><span>大约要几秒到十几秒，可以接着填别的</span></div>`
      : mine ? `<button type="button" class="po-pic" id="cpAiSee" aria-label="看大图"><img src="${URL.createObjectURL(f)}" alt="AI 画的活动海报"></button><div class="po-acts">${left === 0 ? '' : btn('换一张')}<button type="button" class="btn small ghost" id="cpAiX">不用这张</button><small>${left == null ? '' : left ? `今天还能画 ${left} 张。` : '今天的次数用完了。'}改了名称、时间或地点，海报会自动更新。</small></div>`
        : f ? (was && typeof f === 'string' && seen(read()) !== was ? '<p class="po-tip">图片上如果写了名称、时间或地点，不会自动更改。需要的话请换一张图。</p>' : '') : `${btn('AI 帮我画海报')}<small>免费。填好活动名称就能画，也可以上传自己的图片。</small>`);
    if (html === last) return; box.innerHTML = last = html; // 没变就不重画，免得正要点按钮时按钮被换掉
    if ($('#cpAi')) $('#cpAi').onclick = make;
    if ($('#cpAiX')) $('#cpAiX').onclick = () => { files.length = 0; redraw(); };
    if ($('#cpAiSee')) $('#cpAiSee').onclick = () => openViewer([URL.createObjectURL(files[0])]);
  };
  const paint = async (art) => { const my = ++seq, x = read(), f = await drawPoster(art, { ...x, type: x.etype, zone: x.online && x.at ? zoneName(x.at) : '' }, T); if (my === seq) files[0] = f; };
  async function make() {
    if (busy) return; const x = read();
    if (!x.title) { $('#cpT').focus(); return toast('请先填写活动名称，AI 才知道画什么'); }
    if (!state.session) { save(); return askLogin('登录后就能让 AI 画海报，你写的内容会保留'); }
    busy = true; show();
    try {
      const { data, error } = await sb.functions.invoke('linli-poster', { body: { title: x.title, type: x.etype, about: x.content.slice(0, 300) } });
      if (error || !data?.image) toast(posterWhy(data?.err)); else { left = data.left; await paint(await posterArt(data.image)); }
    } catch { toast(posterWhy('busy')); }
    busy = false; if (box.isConnected) redraw();
  }
  return { show, busy: () => busy, sync: () => paint(files[0].art), // 发布前再写一次字，保证和填的一样
    changed: () => { clearTimeout(tm); tm = setTimeout(async () => { if (busy || !box.isConnected) return; if (files[0]?.art) await paint(files[0].art).catch(() => {}); if (box.isConnected && !busy) show(); }, 500); } };
}
async function renderCompose(type, edit) {
  const v = $('#view'), t = PUB[type], gid = edit ? null : +sessionStorage.getItem('postGroup') || null, recBiz = edit ? null : JSON.parse(sessionStorage.getItem('recBiz') || 'null');
  const ctx = gid || recBiz || edit, files = edit ? edit.imgs : (composeFiles[type] ||= []), d = edit ? edit.d : ctx ? {} : draftOf(type);
  const home = homeArea(), area = d.area || home || viewArea(), topic = d.topic ?? (sessionStorage.getItem('lastTopic') || '');
  const isEv = type === 'event', online = isEv && !!d.online, trade = type === 'sell' || type === 'free', isGift = trade && (d.gift ?? type === 'free');
  const opt = (l, on) => l.map((x) => `<option ${x === on ? 'selected' : ''}>${x}</option>`).join('');
  const when = () => { const x = new Date(Date.now() + 864e5); x.setHours(18, 0, 0, 0); return new Date(x - x.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); };
  v.innerHTML = `<form class="compose" id="cpForm"><header class="cbar"><button type="button" class="plain" id="cpX">取消</button><b>${edit ? (isEv ? '修改活动' : '修改帖子') : t.label}</b><button class="btn small" id="cpGo">${edit ? '保存' : '发布'}</button></header>
    ${ctx ? '' : `<div class="cp-types" aria-label="换一种类型">${Object.entries(PUB).map(([k, x]) => `<button type="button" data-k="${k}" class="${k === type ? 'on' : ''}">${x.label}</button>`).join('')}</div>`}
    ${recBiz ? `<p class="cp-note">${icon('store', 's')}${recBiz.own ? '以商家身份发布' : '推荐商家'}：<b>${esc(recBiz.name)}</b></p>` : ''}${gid ? `<p class="cp-note">${icon('groups', 's')}发到小组：<b id="cpG">…</b></p>` : ''}
    <div class="cp-note" id="cpDraft" hidden>${icon('pencil', 's')}<span>已恢复上次没写完的内容</span><button type="button" class="plain small" id="cpClr">清空</button></div>
    ${t.title || (edit && !edit.auto) ? `<input class="cp-title" id="cpT" maxlength="100" aria-label="${isEv ? '活动名称' : '标题'}" placeholder="${recBiz ? '标题' : t.title || '标题'}" value="${esc(d.title || '')}">` : ''}
    ${type === 'shop' && !recBiz && !edit ? '<div id="cpBiz"></div>' : ''}
    ${trade ? `<div class="cp-deal"><div class="seg" role="radiogroup" aria-label="卖还是送">${[['1', '要卖'], ['', '免费送']].map(([k, l]) => `<label><input type="radio" name="cpSell" value="${k}" ${!!k === !isGift ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
      <div id="cpSale" ${isGift ? 'hidden' : ''}><label class="cp-money cp-ask"><span>价格 $</span><input type="number" inputmode="decimal" id="cpP" min="0" step="0.01" placeholder="不填就是面议" value="${esc(+d.price ? d.price : '')}"></label>
      <label class="cp-row cp-nego">${icon('chat')}<span>可以讲价</span><input type="checkbox" id="cpN" ${d.nego ? 'checked' : ''}></label>
      <label class="cp-row"><span>原价 $</span><input type="number" inputmode="decimal" id="cpO" min="0" step="0.01" placeholder="可以不填" value="${esc(d.orig ?? '')}"></label></div></div>` : ''}
    ${isEv ? `<label class="cp-row">${icon('events')}<span>开始时间</span><input type="datetime-local" id="cpAt" value="${esc(d.at || when())}"></label><div class="cp-row cp-where">${icon(online ? 'globe' : 'pin')}<span>在哪里</span><div class="seg" role="radiogroup" aria-label="在哪里举办">${[['', '线下'], ['1', '线上']].map(([k, l]) => `<label><input type="radio" name="cpOn" value="${k}" ${!!k === online ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div></div>
      <div id="cpOff" ${online ? 'hidden' : ''}><label class="cp-row">${icon('pin')}<span>地点</span><input id="cpLoc" maxlength="200" autocomplete="off" enterkeyhint="done" placeholder="例如：Exhibition Park 野餐区" value="${esc(d.loc === ONLINE ? '' : d.loc || '')}"></label><div class="pl" id="cpPlace"></div></div>
      <div id="cpNet" ${online ? '' : 'hidden'}><label class="cp-row">${icon('link')}<span>链接</span><input id="cpLink" maxlength="3000" inputmode="url" autocapitalize="off" autocomplete="off" spellcheck="false" enterkeyhint="done" placeholder="贴上 Zoom 等会议链接" value="${esc(d.link || '')}"></label><p class="pl-tip">登录的邻居才能看到链接。还没有链接可以先空着，之后再补，或者<a href="https://meet.google.com/new" target="_blank" rel="noopener">用 Google Meet 新建一个会议</a>。</p></div>` : ''}
    <textarea class="cp-text" id="cpC" maxlength="${isEv ? 3000 : 5000}" aria-label="内容" placeholder="${t.ph}">${esc(d.content || '')}</textarea>
    ${isEv ? '' : '<div class="cp-yt" id="cpYt" aria-live="polite"></div>'}<div class="cp-pics" id="cpPics"></div>${isEv ? '<div class="cp-poster" id="cpPoster"></div>' : ''}
    <div class="cp-rows">
      <button type="button" class="cp-row" id="cpArea" aria-expanded="false">${icon('pin')}<span>发到</span><b>${esc(areaName(area) || '选择城市')}</b>${icon('right', 's')}</button><div class="cp-area" id="cpAreaBox" ${area ? 'hidden' : ''}>${areaPicker('cpHood', area, home ? { lock: lockFor(home) } : {})}</div>
      ${trade ? `<label class="cp-row">${icon('sale')}<span>物品分类</span><select id="cpM">${opt(MARKET_CATS, d.mcat || '其他')}</select></label>` : ''}
      ${isEv ? `<label class="cp-row">${icon('groups')}<span>活动类型</span><select id="cpE">${opt(EVENT_TYPES, d.etype)}</select></label>` : ''}
      ${trade || isEv ? '' : `<label class="cp-row">${icon('news')}<span>话题</span><select id="cpK"><option value="">不选</option>${opt(!topic || TOPICS.includes(topic) ? TOPICS : [topic, ...TOPICS], topic)}</select></label>`}
    </div></form>`;
  bindAreaPicker(v);
  { const x = v.querySelector('.cp-types'); if (x) x.scrollLeft = x.querySelector('.on').offsetLeft - 120; }
  const val = (id) => $(id)?.value.trim() ?? '', max = isEv ? 1 : 6, go = $('#cpGo');
  if (gid) sb.from('linli_groups').select('name').eq('id', gid).maybeSingle().then(({ data }) => { const e = $('#cpG'); if (e) e.textContent = data?.name || '小组'; });
  let poster = null, pos = isEv && hasPos(d.pos) ? d.pos : null; const hadPos = !!pos;
  const net = () => !!v.querySelector('[name=cpOn]:checked')?.value, gift = () => trade && !v.querySelector('[name=cpSell]:checked')?.value;
  const read = () => ({ online: net(), link: val('#cpLink'), title: val('#cpT'), content: val('#cpC'), price: val('#cpP'), orig: val('#cpO'), ...(trade ? { gift: gift(), nego: !!$('#cpN')?.checked } : {}), at: val('#cpAt'), loc: net() ? ONLINE : val('#cpLoc'), pos: net() ? null : pos, mcat: val('#cpM'), etype: val('#cpE'), topic: val('#cpK'), area: areaValue('cpHood') });
  const ready = () => { const x = read(); go.classList.toggle('dim', !(t.title ? x.title && (type !== 'shop' || x.content) : x.content)); };
  const save = () => { ready(); if (ctx) return; const x = read(); if (hasText(x)) localStorage.setItem('draft.' + type, JSON.stringify(x)); else localStorage.removeItem('draft.' + type); };
  const grow = (e) => { e.style.height = 'auto'; e.style.height = Math.max(e.scrollHeight, 120) + 'px'; };
  // 贴了 YouTube 网址：马上显示封面，让人知道发出去可以播放
  let ytNow = null;
  const showYt = () => {
    const box = $('#cpYt'); if (!box) return;
    const vs = videosIn(val('#cpC')), key = vs.map((x) => x.id).join(); if (key === ytNow) return; ytNow = key;
    box.innerHTML = vs.length ? vs.map((x) => `<div class="cp-yt-i"><img src="https://i.ytimg.com/vi/${x.id}/mqdefault.jpg" alt=""><span>${icon('check', 's')}视频已加上，发布后可以直接播放</span></div>`).join('') : '<p>想放视频？把 YouTube 链接贴在上面的文字里就行。</p>';
  };
  showYt();
  $('#cpForm').addEventListener('input', () => { save(); grow($('#cpC')); showYt(); }); $('#cpForm').addEventListener('change', save);
  if (!edit && (hasText(d) || files.length)) $('#cpDraft').hidden = false;
  $('#cpClr').onclick = () => { localStorage.removeItem('draft.' + type); files.length = 0; renderCompose(type); };
  $('#cpArea').onclick = () => { const b = $('#cpAreaBox'); b.hidden = !b.hidden; $('#cpArea').setAttribute('aria-expanded', !b.hidden); };
  $('#cpAreaBox').addEventListener('change', () => { const a = areaValue('cpHood'); if (a) $('#cpArea b').textContent = T(areaName(a)); });
  // 换类型时，把已经写的文字和图片带过去
  v.querySelectorAll('.cp-types [data-k]').forEach((b) => b.onclick = () => {
    const k = b.dataset.k; if (k === type) return; const x = read(), n = draftOf(k); delete x.gift;
    if (!hasText(n) && hasText(x)) { localStorage.setItem('draft.' + k, JSON.stringify(x)); localStorage.removeItem('draft.' + type); }
    if (files.length && !composeFiles[k]?.length) { composeFiles[k] = files.slice(0, k === 'event' ? 1 : 6); composeFiles[type] = []; }
    redirect('/new/' + k);
  });
  $('#cpX').onclick = () => { if (!ctx && hasText(read())) toast('草稿已保存，下次可以接着写'); else files.length = 0; goBack(edit ? (isEv ? '/e/' : '/post/') + edit.id : '/'); };
  if (trade) v.querySelectorAll('[name=cpSell]').forEach((x) => x.onchange = () => { $('#cpSale').hidden = gift(); if (!gift()) $('#cpP').focus(); });
  if (isEv) v.querySelectorAll('[name=cpOn]').forEach((x) => x.onchange = () => { $('#cpOff').hidden = net(); $('#cpNet').hidden = !net(); v.querySelector('.cp-where > .i').outerHTML = icon(net() ? 'globe' : 'pin'); });
  if (isEv) $('#cpLink').onblur = (e) => { const u = pickLink(e.target.value); if (u && u !== e.target.value) { e.target.value = u; save(); } }; // 贴了整段邀请，只留下链接
  if (isEv) $('#cpLink').onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); e.target.blur(); } };
  if (isEv) bindPlace({ input: $('#cpLoc'), box: $('#cpPlace'), pos, area: () => areaValue('cpHood') || home, change: (p) => { pos = p; save(); poster?.changed(); }, esc, icon });
  const drawPics = photoGrid($('#cpPics'), files, max, isEv ? '活动海报' : '加图片', () => poster?.show(), isEv ? null : $('#cpC'));
  if (isEv) { poster = bindPoster({ box: $('#cpPoster'), files, read, redraw: () => drawPics(), save, was: edit ? JSON.stringify([read().title, read().at, read().loc]) : '' }); poster.show(); $('#cpForm').addEventListener('input', () => poster.changed()); $('#cpForm').addEventListener('change', () => poster.changed()); }
  ready(); grow($('#cpC'));
  let biz = recBiz; if (type === 'shop' && !recBiz && !edit) biz = bindShopPick((b) => { biz = b; ready(); });
  let giftSure = false; // 选了免费送，文字却像要卖：先问一句
  const askGift = () => {
    const s = openSheet('<h2>这件东西是免费送吗？</h2><p>你写的内容像是要卖钱，但现在选的是“免费送”。</p><div class="iv-acts"><button type="button" class="btn big" id="gfNo">要卖，去填价格</button><button type="button" class="btn big ghost" id="gfYes">对，免费送</button></div>', { label: '确认价格' });
    s.el.querySelector('#gfNo').onclick = () => { s.close('ok'); v.querySelector('[name=cpSell][value="1"]').click(); $('#cpP').scrollIntoView({ block: 'center' }); };
    s.el.querySelector('#gfYes').onclick = () => { giftSure = true; s.close('ok'); $('#cpForm').requestSubmit(); };
  };
  $('#cpForm').onsubmit = async (e) => {
    e.preventDefault(); if (state.publishing) return;
    const x = read();
    if (t.title && !x.title) { $('#cpT').focus(); return toast(isEv ? '请填写活动名称' : type === 'shop' ? '请填写店名' : '请写一下是什么东西'); }
    if ((!t.title || type === 'shop') && !x.content) { $('#cpC').focus(); return toast(type === 'shop' ? '写一句为什么推荐吧' : '写点内容再发布吧'); }
    if (x.gift && !giftSure && /出售|低价|售价|要价|便宜卖|\$\s*\d/.test(x.title + x.content)) return askGift();
    if (trade && !x.gift && x.price !== '' && !(+x.price > 0)) { $('#cpP').focus(); return toast('价格要大于 0。不要钱的话，请选“免费送”'); }
    if (isEv && !x.at) return toast('请选择开始时间');
    const url = x.online ? pickLink(x.link) : ''; if (x.online && x.link && !url) { $('#cpLink').focus(); return toast('这个链接好像不对，请重新复制一次'); }
    if (poster?.busy()) return toast('海报还在画，画好就能发布');
    const neighborhood = x.area || home; if (!neighborhood) { $('#cpAreaBox').hidden = false; return toast('请选择发到哪个城市'); }
    if (!state.session) { save(); return askLogin('登录后就能发布，你写的内容会保留'); }
    state.publishing = true; go.disabled = true;
    try {
      if (files[0]?.art && isEv) await poster.sync();
      const urls = [];
      for (let i = 0; i < files.length; i++) { go.textContent = T(`图片 ${i + 1}/${files.length}`); urls.push(typeof files[i] === 'string' ? files[i] : await uploadImage(files[i])); }
      go.textContent = T(edit ? '保存中…' : '发布中…');
      const num = (s) => (s === '' ? null : Math.max(0, Number(s) || 0));
      const row = isEv ? { title: x.title, type: x.etype, starts_at: new Date(x.at).toISOString(), location: x.loc || null, ...(x.pos && x.loc ? { lat: x.pos.lat, lon: x.pos.lon, loc_approx: x.pos.approx } : hadPos ? { lat: null, lon: null, loc_approx: false } : {}), neighborhood, description: x.content || null, image_url: urls[0] || null }
        : { topic: x.topic || null, title: t.title ? x.title : edit && !edit.auto && x.title ? x.title : deriveTitle(withoutPics(x.content) || '图片'), content: x.content || x.title, neighborhood, image_urls: urls,
          price: !trade ? null : x.gift ? 0 : num(x.price), orig_price: trade && !x.gift ? num(x.orig) : null, market_cat: trade ? x.mcat : null, ...(trade ? { negotiable: !x.gift && x.nego && +x.price > 0 } : {}) };
      const tb = sb.from(isEv ? 'linli_events' : 'linli_posts');
      const { data, error } = await gated(() => (edit ? tb.update(row).eq('id', edit.id) : tb.insert(isEv ? row : { ...row, business_id: biz?.id || null, group_id: gid, category: t.cat })).select('id').single());
      if (error) throw error;
      if (isEv && (url || edit)) { // 链接没存上：新活动就撤回，免得发出一个没有链接的活动
        const lk = sb.from('linli_event_links'), { error: bad } = await (url ? lk.upsert({ event_id: data.id, url }) : lk.delete().eq('event_id', data.id));
        if (bad) { if (!edit) await sb.from('linli_events').delete().eq('id', data.id); throw bad; }
      }
      if (!edit) { ['postGroup', 'recBiz'].forEach((k) => sessionStorage.removeItem(k)); localStorage.removeItem('draft.' + type); files.length = 0; }
      lists.clear(); if (isEv && !edit) sessionStorage.setItem('newEvent', data.id);
      state.publishing = false; toast(edit ? '已保存' : isEv ? '活动已发布！' : '发布成功！'); redirect((isEv ? '/e/' : '/post/') + data.id);
    } catch (err) { state.publishing = false; toast(zhError(err)); go.disabled = false; go.textContent = T(edit ? '保存' : '发布'); }
  };
  if (!edit && (window.innerWidth > 760 || !hasText(d))) ($('#cpT') || $('#cpC')).focus({ preventScroll: true });
}
// 推荐好店：输入店名时，看看是不是已经有这家店的页面，有就连起来
function bindShopPick(set) {
  let tm, seq = 0; const box = $('#cpBiz'), inp = $('#cpT');
  inp.addEventListener('input', () => {
    set(null); clearTimeout(tm); box.innerHTML = ''; const s = inp.value.replace(/[%_,()"\\]/g, ' ').trim(); if (s.length < 2) return;
    tm = setTimeout(async () => {
      const my = ++seq; let q = sb.from('linli_businesses').select('id,name,category,neighborhood').ilike('name', `%${s}%`); const a = homeArea() || viewArea(); if (a) q = q.in('neighborhood', metroOf(a));
      const { data } = await q.limit(4); if (my !== seq || !box.isConnected || !data?.length) return;
      box.innerHTML = `<div class="rows cp-found">${data.map((b) => `<button type="button" data-b="${b.id}">${icon('store')}<span>${esc(b.name)}<small>${esc(b.category || '')} · ${esc(areaName(b.neighborhood))}</small></span></button>`).join('')}</div>`;
      box.querySelectorAll('[data-b]').forEach((x) => x.onclick = () => { const b = data.find((y) => y.id === +x.dataset.b); inp.value = b.name; box.innerHTML = `<p class="cp-note">${icon('check', 's')}会显示在 <b>${esc(b.name)}</b> 的页面上</p>`; set(b); $('#cpC').focus(); });
    }, 350);
  });
  return null;
}

// ================= 个人主页 =================
async function renderProfile(uid, tab = 'posts') {
  const v = $('#view'), mine = meId() === uid, memo = nav.back && state.profMemo?.id === uid ? state.profMemo : null;
  if (!memo) v.innerHTML = skeleton('row', 1);
  const got = memo ? { data: memo } : await sb.from('linli_profiles').select('*').eq('id', uid).maybeSingle(), prof = got.data;
  if (currentPath() !== '/u/' + uid) return; if (got.error) return loadFailed(got.error);
  if (!prof) { v.innerHTML = emptyHTML('找不到这位邻居', ''); return; }
  state.profMemo = prof; if (memo && state.profTab?.[0] === uid) tab = state.profTab[1];
  const tabs = [['posts', '帖子'], ['replies', '回复'], ...(mine ? [['saved', '收藏']] : []), ['events', '活动']];
  v.innerHTML = `<header class="prof"><div class="pf-top"><div><h1>${esc(prof.nickname)}</h1><p class="p-meta">${esc(areaName(prof.neighborhood))} · ${new Date(prof.created_at).toLocaleDateString('zh-CN', { year: 'numeric', month: 'long' })}加入</p>${prof.phone_ok ? phoneTag() : ''}</div>${avatar(prof, uid, 'lg')}</div>
    <p class="pf-bio">${prof.bio ? esc(prof.bio) : mine ? '<a href="#/me">写一句介绍，让邻居认识你</a>' : '<span class="muted">这位邻居还没有写简介</span>'}</p>
    <p class="p-meta" id="pfN">&nbsp;</p>
    <div class="pf-acts">${mine ? `<a class="btn small ghost" href="#/me">编辑资料</a><a class="btn small ghost" href="#/settings">${icon('gear', 's')}设置</a>` : `${isBlocked(uid) ? '' : `${state.social ? followBtn(uid) : ''}<button class="btn small ${state.social ? 'ghost' : ''}" id="profDM">发私信</button>`}<button class="iconbtn" id="profMore" aria-label="更多">${icon('dots')}</button>`}</div></header>
    <div class="tabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" data-k="${k}" aria-selected="${k === tab}" class="${k === tab ? 'on' : ''}">${l}</button>`).join('')}</div><div id="list"></div>`;
  bindFollow(v); if ($('#profDM')) $('#profDM').onclick = () => startDM(uid);
  if ($('#profMore')) $('#profMore').onclick = () => openMenu($('#profMore'), [['link', '复制主页链接', () => copyText(location.href, '链接已复制')], ['warn', '举报这个人', () => openReport('user', uid, uid, `${prof.nickname}\n${prof.bio || ''}`)],
    ['ban', isBlocked(uid) ? '取消屏蔽' : '屏蔽这个人', async () => { if (!state.session) return askLogin('登录后可以屏蔽'); if (isBlocked(uid)) { await unblockUser(uid); route(); } else blockUser(uid); }]]);
  shown(sb.from('linli_posts').select('id', { count: 'exact', head: true })).eq('user_id', uid).then(async ({ count }) => {
    const { count: got } = await sb.from('linli_reactions').select('post_id,linli_posts!inner(user_id)', { count: 'exact', head: true }).eq('linli_posts.user_id', uid);
    const e = $('#pfN'); if (e) e.innerHTML = `<b>${count || 0}</b> 条帖子 · 获得 <b>${got || 0}</b> 个赞${mine && state.social ? ` · <a href="#/following">关注 <b>${state.follows.size}</b> 位邻居</a>` : ''}`;
  });
  if (!mine && isBlocked(uid)) { $('#list').innerHTML = '<div class="empty">你已屏蔽这位邻居，看不到 TA 的帖子。</div>'; return; }
  const none = (t, x = '', a = '', pic) => (r) => { r.innerHTML = emptyHTML(t, x, a, pic); };
  let going = null;
  const views = {
    posts: { load: (n) => take(pageOf(postsQ(mine).eq('user_id', uid), n)), draw: drawPosts, empty: none(mine ? '你还没有发过帖子' : '还没有发过帖子', '', mine ? '<a class="btn small" href="#/new/life">分享生活</a>' : '') },
    replies: { load: (n) => take(pageOf(sb.from('linli_comments').select('id,content,created_at,post_id,linli_posts(id,title)').eq('user_id', uid).order('created_at', { ascending: false }), n)), sk: 'row', draw: drawReplies, empty: none('还没有回复过别人', '', '', 'chat') },
    saved: { load: async (n) => { // 按收藏时间从新到旧
      const { data, error } = await pageOf(sb.from('linli_saved_posts').select('post_id').eq('user_id', uid).order('created_at', { ascending: false }), n); if (error) throw error;
      const ids = (data || []).map((x) => x.post_id); if (!ids.length) return { items: [], done: true };
      const r = await take(postsQ().in('id', ids)); return { items: r.items.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)), done: ids.length < PAGE };
    }, draw: drawPosts, empty: none('还没有收藏', '看到有用的帖子，点一下收藏图标，就会存在这里。只有你自己看得到。', '<a class="btn small ghost" href="#/">去首页看看</a>', 'saved') },
    events: { load: async (n) => { // 自己的主页：连同点了“感兴趣”的活动一起列出来
      let q = sb.from('linli_events').select(EV_FIELDS);
      if (mine) { going ||= ((await sb.from('linli_event_rsvps').select('event_id').eq('user_id', uid)).data || []).map((x) => x.event_id).concat(-1); q = q.or(`created_by.eq.${uid},id.in.(${going.join(',')})`); } else q = q.eq('created_by', uid);
      return take(pageOf(q.order('starts_at', { ascending: false }), n));
    }, draw: drawEvents, empty: none(mine ? '还没有活动' : '还没有发起过活动', mine ? '你发起的，和你点了“感兴趣”的活动，都会在这里。' : '', mine ? '<a class="btn small" href="#/new/event">发起活动</a><a class="btn small ghost" href="#/events">看看附近的活动</a>' : '', 'event') },
  };
  const show = (k) => { state.profTab = [uid, k]; v.querySelectorAll('.tabs button').forEach((b) => { b.classList.toggle('on', b.dataset.k === k); b.setAttribute('aria-selected', b.dataset.k === k); }); return pagedList($('#list'), `u:${uid}:${k}`, views[k]); };
  v.querySelectorAll('.tabs button').forEach((b) => b.onclick = () => { nav.back = false; show(b.dataset.k); });
  return show(tab);
}
function drawReplies(body, items) {
  body.insertAdjacentHTML('beforeend', items.map((c) => { const { to, text } = parseReply(c.content); return `<a class="rp-row" href="#/post/${c.post_id}"><span class="p-meta">评论了「${esc(c.linli_posts?.title || '已删除的帖子')}」 · ${timeAgo(c.created_at)}</span><p>${to ? `<span class="c-to">回复 ${esc(to)}：</span>` : ''}${esc(text)}</p></a>`; }).join(''));
}
// 提醒设置：三类内容，App 和邮件分开开关。点一下马上保存
const NOTIFY_KINDS = [['act', '评论和互动', '评论、回复、点赞、活动报名等。点赞和关注不发邮件'], ['dm', '私信', '邮件里只写谁发来的，不写内容'], ['new', '本地新内容', 'App 每天最多一次，邮件每周最多一封']];
async function renderNotifySettings() {
  if (!state.session) return askLogin('登录后才能改提醒设置', null, '/settings/notify');
  const v = $('#view'); v.innerHTML = `<div class="set-page">${skeleton('row', 3)}</div>`;
  const cols = NOTIFY_KINDS.flatMap(([k]) => ['push_' + k, 'mail_' + k]);
  const [{ data, error }, perm] = await Promise.all([sb.from('linli_notify_prefs').select(cols.join(',')).eq('user_id', meId()).maybeSingle(), pushState()]);
  if (currentPath() !== '/settings/notify') return;
  if (error) return loadFailed(error);
  const cur = Object.fromEntries(cols.map((c) => [c, data ? data[c] : true]));
  const sw = (c, l) => `<label class="nf-sw"><span>${l}</span><input type="checkbox" role="switch" data-c="${c}" ${cur[c] ? 'checked' : ''}><i></i></label>`;
  v.innerHTML = `<div class="set-page nf">
    ${perm === 'denied' ? '<p class="nf-tip">这台手机关掉了邻里圈的通知，App 提醒收不到。要打开，请到 iPhone 的 设置 → 通知 → 邻里圈，打开“允许通知”。</p>' : ''}
    ${NOTIFY_KINDS.map(([k, t, d]) => `<section><h2 class="sec-t">${t}</h2><p class="p-meta">${d}</p>${sw('push_' + k, 'App 提醒')}${sw('mail_' + k, '邮件提醒')}</section>`).join('')}
    <p class="p-meta nf-foot">能收到 App 提醒时，不会再发邮件。收不到 App 提醒，才会发到你的登录邮箱：${esc(state.session.user.email || '')}</p></div>`;
  v.querySelectorAll('[data-c]').forEach((i) => i.onchange = async () => {
    i.disabled = true; cur[i.dataset.c] = i.checked;
    const { error: e } = await sb.from('linli_notify_prefs').upsert({ user_id: meId(), ...cur }, { onConflict: 'user_id' });
    i.disabled = false; if (e) { i.checked = !i.checked; cur[i.dataset.c] = i.checked; toast(zhError(e)); }
  });
}
function renderSettings() {
  const on = !!state.session, row = (h, i, l) => `<a href="${h}">${icon(i)}<span>${l}</span>${icon('right', 's')}</a>`;
  $('#view').innerHTML = `<div class="set-page">${on ? `<h2 class="sec-t">账号</h2><nav class="rows">${row('#/me', 'user', '编辑资料、删除账号')}${row('#/blocked', 'ban', '屏蔽名单')}${row('#/settings/notify', 'bell', '提醒设置（App 和邮件）')}<span id="stPh"></span></nav>` : ''}
    <h2 class="sec-t">显示</h2><nav class="rows"><button id="stLang" data-noconv>${icon('globe')}<span>${state.lang === 'zh-TW' ? '切换到简体' : '切換到繁體'}</span></button><button id="stCity">${icon('pin')}<span>正在看：${esc(viewArea() ? areaName(viewArea()) : '所有地区')}</span>${icon('right', 's')}</button></nav>
    <h2 class="sec-t">商家</h2><nav class="rows"><span id="stBiz"></span>${row(on ? '#/biz/claim' : '#/business', 'store', on ? '创建商家页面' : '商家中心')}</nav>
    ${state.isAdmin ? `<h2 class="sec-t">网站管理</h2><nav class="rows">${row('#/admin', 'shield', '管理后台')}</nav>` : ''}
    <h2 class="sec-t">关于</h2><nav class="rows">${state.watchOn ? row('#/watch', 'warn', '邻里守望 · 紧急帮助') : ''}${row('#/about', 'home', '关于邻里圈')}${row('#/rules', 'check', '社区守则')}${row('privacy.html', 'shield', '隐私政策')}${row('support.html', 'help', '帮助与联系')}<button id="stInv">${icon('share')}<span>邀请邻居</span></button></nav>
    ${on ? `<nav class="rows"><button id="stOut" class="danger">${icon('logout')}<span>退出登录</span></button><button id="stOutAll">${icon('phone')}<span>退出所有设备<small>手机丢了，或在别人的电脑上登录过时用</small></span></button></nav><p class="p-meta set-mail">登录邮箱：${esc(state.session.user.email || '')}</p>` : '<button class="btn big" id="stIn">登录 / 注册</button>'}${followHTML({ inApp: isApp() })}</div>`;
  $('#stLang').onclick = toggleLang; $('#stInv').onclick = inviteNeighbor; $('#stCity').onclick = () => openCity(() => { lists.clear(); route(); });
  if (on) sb.rpc('linli_my_phone').then(({ data }) => { const e = $('#stPh'); if (e && data) e.outerHTML = T(`<div class="st-ph">${icon('phone')}<span>已验证手机<small>${data.last2 ? `号码最后两位是 ${esc(data.last2)}，` : ''}其他用户看不到号码</small></span></div>`); });
  if (on) { $('#stOut').onclick = () => logout(); $('#stOutAll').onclick = () => logout(true); myBusinesses().then((l) => { const e = $('#stBiz'); if (e) e.outerHTML = l.map((x) => row('#/ba/' + x.id, 'store', esc(x.name))).join(''); }); } else $('#stIn').onclick = () => askLogin('', null, '/');
}
function renderEditProfile() {
  if (!state.session) return needLogin();
  const p = state.profile || {};
  let newAvatar = null;
  $('#view').innerHTML = `<div class="card panel"><h2 class="page-title desk">编辑资料</h2>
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
      await loadProfile(); state.profMemo = null; toast('已保存'); redirect('/u/' + meId());
    } catch (e) { toast(zhError(e)); btn.disabled = false; }
  };
}

// ================= 登录 / 注册 =================
// 登录表单只有一份：弹层、登录页、介绍页都用它。老用户直接登录，新邮箱自动注册。
// 登录和注册是两件事：登录失败绝不会自动注册，注册也不会顺便登录别人的账号
function joinHTML(why, mode = 'login') {
  return `<div class="join"><h2>${esc(why || '欢迎来到邻里圈')}</h2>
    <div class="jm-tabs" role="tablist">${[['login', '登录'], ['signup', '注册']].map(([k, l]) => `<button type="button" role="tab" data-mode="${k}" aria-selected="${k === mode}">${l}</button>`).join('')}</div>
    <form id="joinForm" novalidate>
      <label class="jm-l" for="jemail">邮箱</label>
      <input type="email" id="jemail" placeholder="name@example.com" autocomplete="username" inputmode="email" autocapitalize="off" spellcheck="false" enterkeyhint="next" required>
      <div class="jm-row"><label class="jm-l" for="jpass">密码</label><a href="#/forgot" id="jforgot">忘记密码？</a></div>
      <div class="pw"><input type="password" id="jpass" minlength="6" enterkeyhint="go" required><button type="button" id="pwEye" aria-label="显示密码">${icon('eye')}</button></div>
      <div class="jm-err" role="alert" id="jerr" hidden></div>
      <button class="btn big" id="jgo"></button>
    </form>${socialBlock()}
    <p class="terms">登录或注册即表示你同意<a href="terms.html">使用条款</a>、<a href="#/rules">社区守则</a>和<a href="privacy.html">隐私政策</a>。我们不会公开你的邮箱。</p></div>`;
}
const readyPath = (p) => (['/login', '/signup', '/forgot', '/reset'].includes(p) ? '/' : p);
// back = 登录后回到哪一页（弹窗里登录时已经记好了，不用再传）
function bindJoinForm(root, back) {
  const q = (s) => root.querySelector(s); let mode;
  const showErr = (html) => { const e = q('#jerr'); if (!e) return; e.innerHTML = html; e.hidden = !html; if (html) e.scrollIntoView({ block: 'nearest' }); };
  const setMode = (m) => {
    mode = m; showErr('');
    root.querySelectorAll('[data-mode]').forEach((b) => { b.classList.toggle('on', b.dataset.mode === m); b.setAttribute('aria-selected', b.dataset.mode === m); });
    q('#jgo').textContent = m === 'login' ? '登录' : '注册'; q('#jforgot').hidden = m !== 'login';
    q('#jpass').placeholder = m === 'login' ? '你的密码' : '自己设一个，至少 6 位'; q('#jpass').autocomplete = m === 'login' ? 'current-password' : 'new-password';
  };
  root.querySelectorAll('[data-mode]').forEach((b) => b.onclick = () => setMode(b.dataset.mode));
  setMode(q('[data-mode][aria-selected=true]').dataset.mode);
  const pend = () => readPending(localStorage.getItem('pending'));
  const keepPath = () => { if (back && back !== '/' && !pend()) localStorage.setItem('pending', JSON.stringify({ path: back, act: null, t: Date.now() })); };
  fillSocial(root, keepPath);
  q('#pwEye').onclick = () => { const p = q('#jpass'); p.type = p.type === 'password' ? 'text' : 'password'; q('#pwEye').setAttribute('aria-label', p.type === 'password' ? '显示密码' : '隐藏密码'); };
  const confirmUrl = () => mailUrl('confirm', pend()?.path || back || '');
  const resend = async (email, btn, say) => {
    btn.disabled = true;
    const { error } = await sb.auth.resend({ type: 'signup', email, options: { emailRedirectTo: confirmUrl() } });
    btn.disabled = false;
    say(error ? (/security purposes|rate limit/i.test(error.message) ? '刚刚发过了，请等一分钟再试' : zhError(error)) : '已经重新发送，请看看收件箱和垃圾邮件');
  };
  const mailSent = (email) => {
    state.mailSent = true; const box = q('.join'), old = [...box.childNodes], v = document.createElement('div'); v.className = 'jm-mail';
    v.innerHTML = `${icon('mail', 'big')}<h2>请查收邮件</h2><p>确认邮件已经发到 <b data-noconv>${esc(email)}</b>。点邮件里的链接，就完成注册了，用哪个手机或浏览器打开都可以。</p>
      <p class="muted small" id="jmsg" role="status">没收到的话，看看垃圾邮件文件夹。</p><button type="button" class="btn big" id="jback">我点过链接了，去登录</button><button type="button" class="plain wide" id="jagain">重新发送邮件</button>`;
    box.replaceChildren(v);
    v.querySelector('#jagain').onclick = (e) => resend(email, e.currentTarget, (m) => { v.querySelector('#jmsg').textContent = T(m); });
    v.querySelector('#jback').onclick = () => { state.mailSent = false; box.replaceChildren(...old); setMode('login'); q('#jpass').value = ''; q('#jpass').focus(); };
  };
  q('#joinForm').onsubmit = async (e) => {
    e.preventDefault();
    const email = q('#jemail').value.trim(), password = q('#jpass').value, btn = q('#jgo'); if (btn.disabled) return;
    if (!/^\S+@\S+\.\S+$/.test(email)) { q('#jemail').focus(); return showErr('请填写正确的邮箱地址'); }
    if (password.length < 6) { q('#jpass').focus(); return showErr('密码至少需要 6 位'); }
    btn.disabled = true; showErr(''); btn.textContent = T(mode === 'login' ? '正在登录…' : '正在注册…');
    keepPath(); const m = mode; let html = '';
    try {
      if (m === 'login') {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error && /Email not confirmed/i.test(error.message)) html = '这个邮箱还没有验证。请点确认邮件里的链接。<br><button type="button" class="plain" id="jresend">重新发送确认邮件</button>';
        else if (error && /Invalid login credentials/i.test(error.message)) html = `邮箱或密码不对。${q('.social-box')?.hidden === false ? '<br>以前用谷歌或苹果登录的，请点下面的谷歌或苹果按钮。' : ''}<br>忘了密码可以<a href="#/forgot">重新设置</a>；还没有账号请先<button type="button" class="plain" id="jto">注册</button>`;
        else if (error) html = esc(zhError(error));
      } else {
        const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: confirmUrl() } });
        // 已经注册过的邮箱：服务器不报错，只是不给登录、也不发邮件（identities 是空的）
        const taken = error ? /already registered/i.test(error.message) : !data.session && data.user && !data.user.identities?.length;
        if (taken) html = '这个邮箱已经注册过了，请<button type="button" class="plain" id="jto">直接登录</button>。<br>以前用谷歌或苹果登录的，点下面的按钮；忘了密码可以<a href="#/forgot">重新设置</a>。';
        else if (error) html = esc(zhError(error));
        else if (data.session) sessionStorage.setItem('newUser', '1');
        else mailSent(email);
      }
    } catch (err) { html = esc(zhError(err)); }
    if (!btn.isConnected && !state.mailSent) return;
    btn.disabled = false; btn.textContent = T(m === 'login' ? '登录' : '注册');
    if (!html) return;
    showErr(html);
    const to = q('#jto'); if (to) to.onclick = () => setMode(m === 'login' ? 'signup' : 'login');
    const re = q('#jresend'); if (re) re.onclick = () => resend(email, re, (x) => showErr(esc(T(x))));
  };
}
// 需要登录时弹出来。todo = 登录后接着做的事，例如 { act:'like', id }；path = 登录后回到哪一页
function askLogin(why, todo, path) {
  state.mailSent = false;
  localStorage.setItem('pending', JSON.stringify({ path: path || readyPath(currentPath()), act: todo || null, t: Date.now() }));
  const s = openSheet(joinHTML(why), { label: '登录或注册', cls: 'sheet-join', onClose: (r) => { if (r === 'x' && !state.mailSent && !state.session) localStorage.removeItem('pending'); } });
  bindJoinForm(s.el);
  return false;
}
// 这一页必须登录才能看：先去登录，登录后自动回到这里
function needLogin(path = currentPath()) {
  localStorage.setItem('pending', JSON.stringify({ path, act: null, t: Date.now() }));
  redirect('/login');
}
// 登录成功后，把登录前点的那一下补上
async function doTodo(t) {
  if (!t?.act) return;
  const me = meId(), id = +t.id; let r = {};
  if (t.act === 'like') r = await sb.from('linli_reactions').upsert({ post_id: id, user_id: me, emoji: EMOJIS.includes(t.emoji) ? t.emoji : '❤️' });
  if (t.act === 'save' && !state.saved.has(id)) { r = await sb.from('linli_saved_posts').insert({ post_id: id }); if (!r.error) state.saved.add(id); }
  if (t.act === 'fave') { const { data } = await sb.from('linli_business_faves').select('business_id').eq('business_id', id).eq('user_id', me); if (!data?.length) r = await sb.from('linli_business_faves').insert({ business_id: id }); }
  if (t.act === 'rsvp') { const { data } = await sb.from('linli_event_rsvps').select('event_id').eq('event_id', id).eq('user_id', me); if (!data?.length) r = await sb.from('linli_event_rsvps').insert({ event_id: id }); }
  if (t.act === 'clike') { r = await sb.from('linli_comment_likes').insert({ comment_id: id }); if (r.error?.code === '23505') r = {}; }
  if (t.act === 'follow' && t.id !== me && !follows(t.id)) { r = await sb.from('linli_follows').insert({ followed_id: t.id }); if (!r.error) state.follows.add(t.id); }
  const ok = { like: '已帮你点赞', clike: '已帮你点赞', follow: '已帮你关注', save: '已帮你收藏', fave: '已帮你收藏这家店', rsvp: '已帮你标记感兴趣' }[t.act];
  if (r.error) toast(zhError(r.error)); else if (ok) toast(ok);
  lists.clear();
}
function renderLogin(mode = 'login') {
  const old = state.linkOld; state.linkOld = false;
  $('#view').innerHTML = `<div class="login-page"><img class="lp-art" src="street-s.webp" width="720" height="480" alt="">
    ${joinHTML('', mode)}
    <nav class="rows">${[['about', 'home', '关于邻里圈'], ['rules', 'shield', '社区守则与隐私'], ['business', 'store', '商家中心']].map(([p, i, l]) => `<a href="#/${p}">${icon(i)}<span>${l}</span>${icon('right', 's')}</a>`).join('')}
      ${state.watchOn ? `<a href="#/watch">${icon('warn')}<span>邻里守望 · 紧急帮助</span>${icon('right', 's')}</a>` : ''}
      <button id="lpLang" data-noconv>${icon('globe')}<span>${state.lang === 'zh-TW' ? '切换到简体' : '切換到繁體'}</span></button></nav></div>`;
  bindJoinForm($('#view'), state.joinBack || readyPath(prevPath())); $('#lpLang').onclick = toggleLang;
  if (old) { const e = $('#jerr'); e.textContent = '这个邮件链接已经用过或过期了。如果之前点过确认，直接登录就可以；还没确认的，登录时可以重新发送。'; e.hidden = false; }
}
// 新用户登录前正要做一件事（点赞、发帖…）：只问城市和昵称，马上接着做；完整的欢迎引导可以以后再看
function renderQuickStart() {
  const p = state.profile || {}, nick = p.nickname && p.nickname !== '新邻居' && !/@/.test(p.nickname) ? p.nickname : '';
  $('#view').innerHTML = `<div class="ob qs"><h1>最后一步，马上接着看</h1><p class="muted">告诉我们你在哪个城市，邻居怎么称呼你。</p>
    <div class="field"><label>你的城市 / 地区</label>${areaPicker('qsHood', viewArea())}</div>
    <div class="field"><label for="qsNick">昵称</label><input type="text" id="qsNick" maxlength="20" placeholder="例如：王阿姨、Kevin、小李" value="${esc(nick)}"></div>
    <p class="small muted">继续即表示你会遵守<a href="#/rules">社区守则</a>：互相尊重，不发虚假信息，不公开别人的隐私。</p>
    <button class="btn big" id="qsGo">继续</button><button class="plain wide" id="qsFull">看完整的新邻居引导</button></div>`;
  bindAreaPicker($('#view'));
  $('#qsFull').onclick = () => renderOnboard(1);
  $('#qsGo').onclick = async () => {
    const nickname = $('#qsNick').value.trim(), neighborhood = areaValue('qsHood');
    if (!neighborhood) return toast('请选择你的城市 / 地区');
    if (!nickname) return toast('请填写昵称');
    const b = $('#qsGo'); b.disabled = true;
    const { error } = await sb.from('linli_profiles').update({ nickname, neighborhood, guidelines_accepted_at: new Date().toISOString() }).eq('id', meId());
    if (error) { b.disabled = false; return toast(zhError(error)); }
    sessionStorage.removeItem('newUser'); await loadProfile(); route();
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
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: mailUrl('reset') });
    $('#fgo').disabled = false;
    if (error) return toast(/rate limit|security purposes/i.test(error.message) ? '发送太频繁了，请过一会儿再试' : zhError(error));
    $('#fdone').innerHTML = `<div class="okbox">邮件已发出，请打开 <b>${esc(email)}</b> 的邮箱查收（几分钟内到达，也看看垃圾邮件）。点邮件里的链接，就会回到这里设置新密码。</div>`;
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

// ================= 商家页面 =================
const BIZ_CATS = ['餐饮美食', '超市杂货', '奶茶甜品', '装修维修', '搬家运输', '清洁家政', '汽车服务', '美容美发', '健康医疗', '教育培训', '房产地产', '法律会计', '保险理财', '宠物服务', '摄影婚庆', '电脑手机', '其他'];
const BIZ_ALL_CATS = ["中餐馆", "粤菜馆", "川菜馆", "湘菜馆", "东北菜馆", "上海菜馆", "台湾菜馆", "港式茶餐厅", "早茶点心", "火锅店", "烧烤店", "麻辣烫", "面馆", "饺子馆", "包子铺", "粥店", "小吃店", "日本料理", "寿司店", "韩国料理", "越南粉店", "泰国菜", "印度菜", "意大利餐厅", "法国餐厅", "墨西哥餐厅", "披萨店", "汉堡快餐", "西餐厅", "素食餐厅", "清真餐厅", "自助餐", "奶茶店", "咖啡馆", "甜品店", "面包店", "蛋糕店", "冰淇淋店", "酒吧", "外卖送餐", "私房菜", "宴会酒席", "餐饮外烩", "中超亚洲超市", "超市杂货", "水果店", "生鲜肉铺", "海鲜店", "便利店", "烟酒店", "茶叶店", "保健品店", "中药店", "药房", "礼品店", "花店", "服装店", "鞋店", "饰品配件", "珠宝首饰", "眼镜店", "化妆品店", "母婴用品", "玩具店", "书店文具", "家具店", "家居用品", "五金建材", "电器店", "手机店", "电脑维修", "手机维修", "二手店", "典当行", "装修公司", "室内设计", "水管工", "电工", "暖通空调", "冷气维修", "屋顶维修", "地板安装", "油漆粉刷", "木工", "门窗安装", "车库门维修", "家电维修", "锁匠", "园艺绿化", "铲雪服务", "除虫灭鼠", "泳池维护", "清洁家政", "地毯清洗", "搬家公司", "货运物流", "仓储", "垃圾清运", "保安监控", "汽车维修", "汽车保养", "汽车美容", "洗车", "轮胎店", "汽车钣金喷漆", "二手车行", "新车经销商", "驾校", "拖车救援", "汽车租赁", "代驾", "美发店", "美甲店", "美容院", "按摩推拿", "足疗", "纹绣", "SPA", "健身房", "瑜伽馆", "舞蹈室", "武术馆", "游泳馆", "家庭医生诊所", "牙科诊所", "中医诊所", "针灸诊所", "推拿理疗", "物理治疗", "脊椎矫正", "眼科验光", "听力中心", "心理咨询", "宠物医院", "宠物美容", "宠物寄养", "遛狗服务", "养老院", "居家护理", "补习班", "课后托管", "幼儿园", "托儿所", "早教中心", "语言学校", "英语培训", "中文学校", "音乐培训", "美术培训", "编程培训", "留学咨询", "驾驶培训", "成人教育", "体育培训", "地产经纪", "房屋贷款", "物业管理", "租房中介", "房屋验收", "律师事务所", "移民咨询", "会计师", "报税服务", "保险代理", "理财规划", "银行", "换汇", "翻译公证", "签证代办", "摄影工作室", "婚纱摄影", "婚庆策划", "活动策划", "打印复印", "广告设计", "网站开发", "网络营销", "印刷", "招牌制作", "裁缝改衣", "干洗店", "洗衣店", "修鞋配钥匙", "钟表维修", "旅行社", "机票代理", "酒店民宿", "KTV", "棋牌室", "桌游室", "电影院", "游乐场", "农场采摘", "宗教场所", "社区中心", "非营利组织", "其他服务"].sort((a, b) => a.localeCompare(b, 'zh-Hans-CN-u-co-pinyin'));
const BIZ_DEMO_PHOTO = 'https://images.unsplash.com/photo-1753161029695-f1d1e6881257?auto=format&fit=crop&w=720&q=70';
const BIZ_FIELDS = 'id,owner_id,source,claimed_at,name,category,categories,description,show_address,neighborhood,phone,website,cover_url,views,created_at,lat,lon,linli_business_faves(user_id)';
const bizFields = () => BIZ_FIELDS + (state.social ? ',photo_urls' : '');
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
    <div class="ba-dash"><div class="ba-hi">${icon('store', 's')} 你好，小林服装店 <span class="muted small">（示例，不是真实数据）</span></div>
      <b>你的口碑</b><div class="ba-stats"><div><b>24</b><span>收藏</span></div><div><b>12</b><span>提及</span></div></div>
      <div class="ba-views">↗ <b>436</b> 次浏览</div><hr>
      <small>保持互动</small><b>回复邻居</b>
      <div class="ba-note">${icon('check', 's')}<div><b>陈先生</b><br>收藏了你的商家<br><span>1 小时前</span></div></div></div>
    <div class="ba-card"><div class="ba-photo" style="background-image:url('${BIZ_DEMO_PHOTO}')"><span class="ba-logo">${icon('store', 's')}</span><b>小林服装店</b><em>${icon('comment', 's')} 123</em></div>
      <div class="ba-btns"><span class="on">收藏 ${icon('heart', 's')}</span><span>私信 ${icon('chat', 's')}</span><span>电话 ${icon('phone', 's')}</span></div></div></div>`;
}
function renderBizClaim() {
  if (!state.session) { redirect('/business'); return askLogin('先登录，再创建商家页面', null, '/biz/claim'); }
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
  if (!state.session) { redirect('/b/' + id); return askLogin('先登录，再认领这家店', null, `/b/${id}/claim`); }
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
      const { error } = await gated(() => sb.from('linli_biz_claims').insert({ business_id: b.id, contact_name: $('#clName').value.trim(), contact_phone: $('#clPhone').value.trim(), role: $('#clRole').value, note: $('#clNote').value.trim() || null, proof_url }));
      if (error) throw error;
      toast('申请已提交，核实后会通知你'); redirect(`/b/${b.id}`);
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
      let auto = true; setTimeout(() => { auto = false; }, 50); // 页面自动放光标时不弹出名单，免得挡住“继续”
      q.onfocus = () => { if (auto) return; dd.hidden = false; drawDD(); }; q.onclick = () => { dd.hidden = false; drawDD(); };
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
      const { data, error } = await gated(() => sb.from('linli_businesses').insert(row).select('id').single());
      if (error) throw error;
      renderBizNew._file = null; sessionStorage.removeItem('bizDraft');
      state.myBiz = null; toast('商家页面创建好了！'); redirect(`/ba/${data.id}`);
    } catch (e) { toast(zhError(e)); btn.disabled = false; btn.textContent = T(s.cta || '继续'); }
  };
}
function bizThumb(b) {
  return b.cover_url ? `<img src="${esc(thumb(b.cover_url))}" alt="" loading="lazy">` : `<span class="bt-ph">${esc(b.name.slice(0, 1))}</span>`;
}
function bizMini(b) {
  return `<a class="bmini" href="#/b/${b.id}">${bizThumb(b)}<div><b>${esc(b.name)}</b><span>${esc(b.category || '')}${b.neighborhood ? ' · ' + esc(areaName(b.neighborhood)) : ''}</span>
    <span>${icon('heart', 's')} ${b.linli_business_faves?.length || 0} 位邻居收藏</span></div></a>`;
}
async function bizStrip() {
  const { data } = await sb.from('linli_businesses').select(bizFields()).not('owner_id', 'is', null).order('created_at', { ascending: false }).limit(12);
  const list = data || [];
  if (list.length < 12) { const { data: more } = await sb.from('linli_businesses').select(bizFields()).is('owner_id', null).not('cover_url', 'is', null).limit(12 - list.length); list.push(...(more || [])); }
  return `<div class="card bstrip"><div class="bs-head"><b>本地商家</b><a class="btn small ghost" href="#/biz/claim">${icon('plus', 's')}创建商家页面</a></div>
    ${list.length ? `<div class="bs-row">${list.map(bizMini).join('')}</div>` : '<p class="muted small" style="margin:4px 0 0">还没有商家页面，有生意的邻居快来创建第一个吧！</p>'}</div>`;
}
async function renderBizEdit(id) {
  const v = $('#view');
  const { data: b } = await sb.from('linli_businesses').select(bizFields()).eq('id', id).maybeSingle();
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
    ${state.social ? '<div class="field"><label>更多照片（最多 9 张）</label><p class="muted small" style="margin:0 0 6px">店面、菜品、环境、价目表都可以，邻居会更放心。</p><div class="cp-pics" id="eMore"></div></div>' : ''}
    <div class="row"><button class="btn" id="eSave">保存</button><a class="btn ghost" href="#/b/${b.id}">取消</a></div></div>`;
  bindAreaPicker($('#view'));
  let cats = [...(b.categories || [])];
  const drawCats = () => { $('#eCats').innerHTML = cats.map((c, i) => `<button type="button" class="tchip on" data-i="${i}">${esc(c)} ✕</button>`).join(''); $('#eCats').querySelectorAll('button').forEach((x) => x.onclick = () => { cats.splice(+x.dataset.i, 1); drawCats(); }); };
  drawCats();
  $('#eAdd').onchange = (e) => { const c = e.target.value; e.target.value = ''; if (!c || cats.includes(c)) return; if (cats.length >= 10) return toast('最多选择 10 个类别'); cats.push(c); drawCats(); };
  const shots = [...(b.photo_urls || [])];
  if ($('#eMore')) photoGrid($('#eMore'), shots, 9, '加照片');
  $('#ePhoto').onchange = (e) => { file = e.target.files[0] || null; if (file) { $('#ePhotoBox').innerHTML = `<img src="${URL.createObjectURL(file)}" alt="">`; } };
  $('#eSave').onclick = async () => {
    const name = $('#eName').value.trim(); if (!name) return toast('请填写商家名称');
    const btn = $('#eSave'); btn.disabled = true;
    try {
      if (!cats.length) { btn.disabled = false; return toast('至少选择 1 个类别'); }
      const row = { name, category: cats[0], categories: cats, phone: $('#ePhone').value.trim() || null, address: $('#eAddr').value.trim() || null, neighborhood: areaValue('eHood') || null, website: $('#eWeb').value.trim() || null, description: $('#eDesc').value.trim() || null };
      if (file) row.cover_url = await uploadImage(file, 1600);
      if (state.social) { row.photo_urls = []; for (let i = 0; i < shots.length; i++) { btn.textContent = T(`照片 ${i + 1}/${shots.length}`); if (typeof shots[i] !== 'string') shots[i] = await uploadImage(shots[i]); row.photo_urls.push(shots[i]); } }
      if (!row.cover_url && !b.cover_url && row.photo_urls?.length) row.cover_url = row.photo_urls[0]; // 没放封面就用第一张
      if (row.address && (row.address !== b.address || !hasPos(b))) { try { const g = (await lookupOnce(row.address, 1))[0]; if (g) { row.lat = +g.lat; row.lon = +g.lon; } } catch { /* 查不到就不更新地图位置 */ } }
      if (!row.address) { row.lat = null; row.lon = null; }
      const { error } = await sb.from('linli_businesses').update(row).eq('id', id);
      if (error) throw error;
      toast('已保存'); redirect(`/b/${id}`);
    } catch (e) { toast(zhError(e)); btn.disabled = false; btn.textContent = T('保存'); }
  };
}
async function renderBiz(id) {
  const v = $('#view');
  if (!v.querySelector(`[data-biz="${id}"]`)) v.innerHTML = skeleton('row', 4);
  const { data: b, error } = await sb.from('linli_businesses').select(bizFields()).eq('id', id).maybeSingle();
  if (error) return loadFailed(error);
  if (!b) { v.innerHTML = emptyHTML('找不到这个商家', '可能已经关掉了页面。', '<a class="btn small" href="#/c/商家推荐">看其他好店</a>'); return; }
  sb.rpc('linli_biz_view', { bid: id });
  b.address = (await sb.rpc('linli_biz_address', { bid: b.id })).data || '';
  const mine = !!b.owner_id && b.owner_id === meId();
  const unclaimed = !b.owner_id;
  const myClaim = unclaimed && state.session ? (await sb.from('linli_biz_claims').select('id,status').eq('business_id', id).eq('user_id', meId()).order('created_at', { ascending: false }).limit(1)).data?.[0] : null;
  const faved = !!b.linli_business_faves?.some((f) => f.user_id === meId());
  const faves = b.linli_business_faves?.length || 0;
  const { data: recs, count: mentions } = await shown(sb.from('linli_posts').select(POST_FIELDS, { count: 'exact' })).eq('business_id', id).order('created_at', { ascending: false }).limit(30);
  // 店主放的照片在前，邻居推荐时拍的在后
  const shots = [...(b.photo_urls || []).map((u) => ({ u })), ...(recs || []).filter((p) => !isBlocked(p.user_id) && p.user_id !== b.owner_id).flatMap((p) => (p.image_urls || []).map((u) => ({ u, by: p.linli_profiles?.nickname || '邻居' })))].slice(0, 18);
  const web = b.website ? (/^https?:\/\//.test(b.website) ? `<a href="${esc(b.website)}" target="_blank" rel="noopener">${esc(b.website)}</a>` : esc(b.website)) : '';
  v.innerHTML = `${mine ? `<div class="card bdash"><div class="ba-hi">${icon('store', 's')} 你好，${esc(b.name)}</div><b>你的口碑</b>
      <div class="ba-stats"><div><b>${faves}</b><span>收藏</span></div><div><b>${mentions || 0}</b><span>提及</span></div><div><b>${b.views + 1}</b><span>浏览</span></div></div>
      <p class="muted small" style="margin:8px 0 0">把这个页面分享给老顾客，请他们在邻里圈推荐你，口碑会越来越好。</p></div>` : ''}
    <div class="card bpage" data-biz="${id}">
      <div class="bp-cover ${b.cover_url ? '' : 'plain-bg'}" ${b.cover_url ? `style="background-image:url('${esc(b.cover_url)}')"` : ''}>
        <button class="rbtn sm" data-back aria-label="返回">${icon('left')}</button>
        <div class="bp-name"><span class="s-ic">${icon(bizIcon(b))}</span><div><h1>${esc(b.name)}</h1>
          <p>${esc((b.categories?.length ? b.categories.slice(0, 3) : [b.category || '']).filter(Boolean).join(' · '))}${b.neighborhood ? ' · ' + esc(areaName(b.neighborhood)) : ''}${unclaimed ? '<span class="bp-unclaimed">待认领</span>' : ''}</p></div></div></div>
      <div class="bp-info bp-first">
        ${b.address && (b.show_address !== false || mine) ? `<div>${icon('pin')}<span>${esc(b.address)}${b.show_address === false ? ' <span class="muted small">（只有你能看到）</span>' : ''}</span></div>` : ''}
        ${b.phone ? `<a href="tel:${esc(b.phone.replace(/[^\d+]/g, ''))}">${icon('phone')}<span>${esc(b.phone)}</span></a>` : ''}
        ${b.travels ? `<div>${icon('car')}<span>上门服务${b.service_km ? `，${b.service_km} 公里以内` : ''}</span></div>` : ''}</div>
      <div class="bp-btns">
        ${exact(b) ? `<a class="go" href="${navUrl(b)}" target="_blank" rel="noopener">${icon('locate')}导航</a>` : ''}
        ${b.phone ? `<a href="tel:${esc(b.phone.replace(/[^\d+]/g, ''))}">${icon('phone')}电话</a>` : ''}
        ${unclaimed ? '' : `<button id="bpMsg">${icon('chat')}私信</button>`}
        <button class="fave ${faved ? 'on' : ''}" id="bpFave" aria-pressed="${faved}">${icon('bookmark')}${faved ? '已收藏' : '收藏'}${faves ? ` ${faves}` : ''}</button>
        <button id="bpShare">${icon('share')}分享</button></div>
      ${shots.length ? `<section class="bp-pics" aria-label="照片"><div class="strip" tabindex="0" aria-label="${shots.length} 张照片，左右滑动">${shots.map((x, i) => `<button class="pic" data-shot="${i}" aria-label="看第 ${i + 1} 张照片" style="aspect-ratio:${clamp(imgRatio(x.u, 1), 0.8, 1.4).toFixed(3)}"><img src="${esc(thumb(x.u))}" alt="" loading="lazy" decoding="async">${x.by ? `<span>${esc(x.by)} 拍的</span>` : ''}</button>`).join('')}</div></section>` : ''}
      <div class="bp-info">
        ${b.description ? `<p class="bp-desc">${esc(b.description)}</p>` : ''}
        ${hasPos(b) ? `<div class="bp-map" id="bpMap"></div>${exact(b) ? '' : '<div class="muted small">地图上显示的是大概位置</div>'}` : ''}
        ${web ? `<div>${icon('globe')}<span>${web}</span></div>` : ''}
        ${unclaimed ? `<div class="bp-claim">${myClaim?.status === 'pending' ? `<b>你的认领申请正在审核</b><p>我们会打这家店公开的电话核实，通过后会在「通知」里告诉你。</p>`
          : `<b>这是你的店吗？</b><p>免费认领后可以修改资料、上传照片、回复邻居、投放广告。${myClaim?.status === 'rejected' ? '（你上次的申请没有通过，可以再试一次）' : ''}</p><a class="btn" href="#/b/${b.id}/claim" id="bpClaim">免费认领这家店</a>`}</div>` : ''}
        ${b.source ? `<div class="muted small bp-src">${b.claimed_at ? '部分资料最初来自公开地图数据。' : '资料来自公开地图数据（Overture Maps、OpenStreetMap 贡献者），可能有出入，以店主确认的为准。'}</div>` : ''}
        ${mine ? `<div class="row" style="margin-top:10px"><a class="btn small" href="#/ba/${b.id}">进入商家后台</a><a class="btn small gray" href="#/b/${b.id}/edit">编辑商家资料</a><button class="btn small gray" id="bpDel">删除这个商家页面</button></div>` : ''}
        <button class="plain small bp-rep" id="bpNote">${icon('photo', 's')} 做成图片，发小红书</button>
        ${!mine && !unclaimed ? `<button class="plain small bp-rep" id="bpRep">${icon('warn', 's')} 举报这个商家</button>` : ''}
        ${state.isAdmin && !mine ? '<div><button class="btn small danger" id="bpDel">删除这个商家页面（管理员）</button></div>' : ''}</div></div>
    <div class="bp-recs-head"><h2 class="page-title" style="margin:0">邻居的推荐 <span class="muted">${mentions || 0}</span></h2>
      ${!mine ? `<a class="btn small" href="#/new" id="bpRec">推荐这家店</a>` : ''}</div>
    <div id="list">${recs?.length ? recs.map((p) => postCard(p, false)).join('') : emptyHTML('还没有邻居推荐', mine ? '把页面分享给老顾客，请他们来写第一条。' : '去过的话，写一句、拍张照片，对邻居很有帮助。')}</div>`;
  if (recs?.length) bindPosts($('#list'), recs);
  v.querySelectorAll('[data-shot]').forEach((x) => x.onclick = () => openViewer(shots.map((y) => y.u), +x.dataset.shot));
  if ($('#bpMap')) bizMiniMap($('#bpMap'), b, esc).catch(() => { $('#bpMap').remove(); });
  const rec = $('#bpRec'); if (rec) rec.onclick = () => { sessionStorage.setItem('lastCat', '商家推荐'); sessionStorage.setItem('recBiz', JSON.stringify({ id: b.id, name: b.name })); };
  if ($('#bpMsg')) $('#bpMsg').onclick = () => { if (mine) return toast('这是你自己的商家'); startDM(b.owner_id, { business_id: b.id }); };
  if ($('#bpClaim') && !state.session) $('#bpClaim').onclick = (e) => { e.preventDefault(); askLogin('先登录，再认领这家店', null, `/b/${b.id}/claim`); };
  if ($('#bpRep')) $('#bpRep').onclick = () => openReport('business', b.id, b.owner_id, `${b.name}\n${b.description || ''}`);
  checkPage('b', b); $('#bpShare').onclick = () => shareItem('b', b, b.cover_url);
  $('#bpNote').onclick = () => notePic({ tag: b.categories?.[0] || '本地好店', title: b.name, facts: [(b.categories || []).slice(0, 3).join(' · '), areaName(b.neighborhood)].filter(Boolean), text: noContact(b.description), image: b.cover_url || b.photo_urls?.[0], tags: ['华人好店', areaName(b.neighborhood), b.categories?.[0]] });
  $('#bpFave').onclick = async () => {
    if (!state.session) return askLogin('登录后就能收藏好店', { act: 'fave', id });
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
  const { data: b, error } = await sb.from('linli_businesses').select(bizFields()).eq('id', id).maybeSingle();
  if (error) { loadFailed(error); return null; }
  if (!b || b.owner_id !== meId()) { $('#view').innerHTML = '<div class="card empty">只有店主才能进入商家后台</div>'; return null; }
  const items = [['dash', '数据概览', 'chart', `/ba/${id}`], ['ads', '广告', 'mega', `/ba/${id}/ads`], ['feed', '动态', 'news', `/ba/${id}/feed`], ['page', '商家页面', 'store', `/b/${id}`]];
  $('#leftnav').innerHTML = `<div class="nav-main"><div class="ba-who">${icon('store', 's')}<b>${esc(b.name)}</b></div>
    ${items.map(([k, l, ic, p]) => `<a class="nav-item ${k === active ? 'on' : ''}" href="#${p}">${icon(ic)}<span>${l}</span></a>`).join('')}
    <a class="btn nav-post" href="#/new" id="baPost">发布</a></div>
    <div class="nav-foot"><a href="#/b/${id}/edit">设置</a><a href="#/rules">帮助中心</a><a href="#/">回到个人账号</a></div>`;
  // 手机上没有左边栏，栏目放在顶栏下面
  const cats = $('#cats'); cats.innerHTML = '<div class="cat-row">' + items.map(([k, l, , p]) => `<a href="#${p}" class="${k === active ? 'on' : ''}">${l}</a>`).join('') + '<a href="#/new" id="baPost2">发动态</a></div>'; cats.hidden = false;
  $('#baPost2').onclick = $('#baPost').onclick = () => { sessionStorage.setItem('lastCat', '商家推荐'); sessionStorage.setItem('recBiz', JSON.stringify({ id: b.id, name: b.name, own: true })); };
  const mb = $('#meBtn'); if (mb) mb.innerHTML = `<span class="avatar sm biz-av">${icon('store', 's')}</span><span class="caret">${icon('down', 's')}</span>`;
  $('#rightbar').innerHTML = `<div class="card side-card res-card"><b class="res-h">资源</b>
    <a href="#/rules">广告帮助中心 ${icon('right', 's')}</a><a href="#/rules">商家使用条款 ${icon('right', 's')}</a></div>`;
  return b;
}
async function renderBizDash(id) {
  const b = await bizAdminChrome(id, 'dash'); if (!b) return;
  const { count: mentions } = await shown(sb.from('linli_posts').select('id', { count: 'exact', head: true })).eq('business_id', id);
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
      <button class="ai-link" id="adHw" type="button">${icon('pencil')}帮我写一个</button>
      <label class="ad-l">描述 <span class="info" title="用 1 到 3 句话介绍你提供什么。">i</span></label>
      <textarea id="adB" maxlength="1700" placeholder="用 1 到 3 句话介绍你提供的服务">${esc(cur.body)}</textarea><div class="cnt"><span id="adBc">0</span>/1700</div>
      <button class="ai-link" id="adBw" type="button">${icon('pencil')}帮我写一段</button>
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
  const { data } = await shown(sb.from('linli_posts').select(POST_FIELDS)).eq('business_id', id).order('created_at', { ascending: false }).limit(40);
  $('#view').innerHTML = `<h2 class="page-title">动态</h2><p class="muted" style="margin:-6px 0 12px">你发布的商家动态和邻居对你的推荐都在这里。</p>
    <div id="list">${data?.length ? data.map((p) => postCard(p, false)).join('') : '<div class="empty">还没有动态。点左边"发布"，发第一条商家动态吧！</div>'}</div>`;
  if (data?.length) bindPosts($('#list'), data);
}

const BIZ_GROUPS = {"美食饮品": ["中餐馆", "粤菜馆", "川菜馆", "湘菜馆", "东北菜馆", "上海菜馆", "台湾菜馆", "港式茶餐厅", "早茶点心", "火锅店", "烧烤店", "麻辣烫", "面馆", "饺子馆", "包子铺", "粥店", "小吃店", "日本料理", "寿司店", "韩国料理", "越南粉店", "泰国菜", "印度菜", "意大利餐厅", "法国餐厅", "墨西哥餐厅", "披萨店", "汉堡快餐", "西餐厅", "素食餐厅", "清真餐厅", "自助餐", "奶茶店", "咖啡馆", "甜品店", "面包店", "蛋糕店", "冰淇淋店", "酒吧", "外卖送餐", "私房菜", "宴会酒席", "餐饮外烩"], "购物": ["中超亚洲超市", "超市杂货", "水果店", "生鲜肉铺", "海鲜店", "便利店", "烟酒店", "茶叶店", "保健品店", "中药店", "药房", "礼品店", "花店", "服装店", "鞋店", "饰品配件", "珠宝首饰", "眼镜店", "化妆品店", "母婴用品", "玩具店", "书店文具", "家具店", "家居用品", "五金建材", "电器店", "手机店", "电脑维修", "手机维修", "二手店", "典当行"], "家居服务": ["装修公司", "室内设计", "水管工", "电工", "暖通空调", "冷气维修", "屋顶维修", "地板安装", "油漆粉刷", "木工", "门窗安装", "车库门维修", "家电维修", "锁匠", "园艺绿化", "铲雪服务", "除虫灭鼠", "泳池维护", "清洁家政", "地毯清洗", "搬家公司", "货运物流", "仓储", "垃圾清运", "保安监控"], "汽车": ["汽车维修", "汽车保养", "汽车美容", "洗车", "轮胎店", "汽车钣金喷漆", "二手车行", "新车经销商", "驾校", "拖车救援", "汽车租赁", "代驾"], "个人护理": ["美发店", "美甲店", "美容院", "按摩推拿", "足疗", "纹绣", "SPA", "健身房", "瑜伽馆", "舞蹈室", "武术馆", "游泳馆"], "健康医疗": ["家庭医生诊所", "牙科诊所", "中医诊所", "针灸诊所", "推拿理疗", "物理治疗", "脊椎矫正", "眼科验光", "听力中心", "心理咨询", "宠物医院", "宠物美容", "宠物寄养", "遛狗服务", "养老院", "居家护理"], "教育培训": ["补习班", "课后托管", "幼儿园", "托儿所", "早教中心", "语言学校", "英语培训", "中文学校", "音乐培训", "美术培训", "编程培训", "留学咨询", "驾驶培训", "成人教育", "体育培训"], "专业服务": ["地产经纪", "房屋贷款", "物业管理", "租房中介", "房屋验收", "律师事务所", "移民咨询", "会计师", "报税服务", "保险代理", "理财规划", "银行", "换汇", "翻译公证", "签证代办", "摄影工作室", "婚纱摄影", "婚庆策划", "活动策划", "打印复印", "广告设计", "网站开发", "网络营销", "印刷", "招牌制作", "裁缝改衣", "干洗店", "洗衣店", "修鞋配钥匙", "钟表维修"], "休闲娱乐": ["旅行社", "机票代理", "酒店民宿", "KTV", "棋牌室", "桌游室", "电影院", "游乐场", "农场采摘", "宗教场所", "社区中心", "非营利组织", "其他服务"]};
// ================= 二手与免费 =================
const MARKET_CATS = ['家具', '家电', '电子数码', '母婴儿童', '服装鞋包', '家居装饰', '厨房用品', '运动户外', '图书文具', '玩具游戏', '汽车配件', '工具园艺', '宠物用品', '房屋出租', '其他'];
const mk = { tab: 'all', cat: '', free: false, near: false, sort: 'new', max: '', disc: false };
// 没有照片时的底色：按内容固定选一种淡色，不是随机闪动
const tint = (s) => { let h = 0; for (const c of String(s || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0; return 't' + (h % 5); };
const saveBtn = (id) => `<button class="act save ${state.saved.has(id) ? 'on' : ''}" data-save="${id}" aria-label="收藏" aria-pressed="${state.saved.has(id)}">${icon('bookmark')}</button>`;
const tileRatio = (p) => (p.image_urls?.[0] ? clamp(imgRatio(p.image_urls[0], 0.86), 0.72, 1.34) : 1.12);
function marketCard(p) {
  const img = p.image_urls?.[0], disc = p.orig_price != null && p.price != null && +p.orig_price > +p.price, trade = p.category === '二手';
  return `<article class="mcard ${p.sold ? 'sold' : ''}" data-id="${p.id}"><a href="#/post/${p.id}"><div class="mimg ${img ? '' : 'txt ' + tint(p.market_cat || p.title)}" style="aspect-ratio:${tileRatio(p).toFixed(3)}">${img ? `<img src="${esc(thumb(img))}" alt="" loading="lazy" decoding="async">` : `<small>${esc(p.market_cat || (trade ? '闲置' : '好店'))}</small><b>${esc(p.title)}</b>`}
      ${p.sold ? `<em class="msold">${soldWord(p)}</em>` : trade && isFree(p) ? '<em class="mfree">免费</em>' : disc ? `<em class="moff">省 ${money(+p.orig_price - +p.price)}</em>` : ''}</div>
    ${img ? `<h3 class="mtitle">${esc(p.title)}</h3>` : ''}${trade ? '' : `<p class="msum">${esc(plain(p.content).slice(0, 46))}</p>`}</a>
    <div class="mfoot">${trade ? `<b class="mprice ${isFree(p) ? 'free' : ''}">${priceWord(p)}${nego(p) ? '<i class="nego">可议价</i>' : ''}</b>` : ''}<span class="p-meta">${esc(areaName(p.neighborhood))} · ${timeAgo(p.created_at)}</span>${saveBtn(p.id)}</div></article>`;
}
const colCount = () => (window.innerWidth < 640 ? 2 : window.innerWidth < 1000 ? 3 : 4);
function drawWaterfall(body, items, st) {
  let w = body.querySelector('.wfall');
  if (!w) {
    w = document.createElement('div'); w.className = 'wfall'; const n = colCount(); w.innerHTML = '<div></div>'.repeat(n); body.append(w); st.h = Array(n).fill(0);
    const re = () => { if (!body.isConnected) return window.removeEventListener('resize', re); if (colCount() !== w.children.length) { window.removeEventListener('resize', re); body.innerHTML = ''; drawWaterfall(body, st.items, st); } };
    window.addEventListener('resize', re);
  }
  items = items.filter((p) => !isBlocked(p.user_id));
  placeInColumns(items, st.h, (p) => 1 / tileRatio(p) + (p.image_urls?.[0] ? 0.5 : 0.28)).forEach((c, i) => {
    w.children[c].insertAdjacentHTML('beforeend', marketCard(items[i])); bindSave(w.children[c].lastElementChild.querySelector('.save'), items[i]);
  });
}
async function renderMarket() {
  const v = $('#view'), va = viewArea(), prices = [['', '不限'], ['20', '$20 以下'], ['50', '$50 以下'], ['100', '$100 以下'], ['500', '$500 以下']], sorts = [['new', '最新'], ['low', '价格从低到高'], ['high', '价格从高到低']];
  // 已经选了哪些条件：显示成小标签，点一下就取消
  const on = [mk.cat && ['cat', mk.cat], mk.max && ['max', prices.find(([k]) => k === mk.max)[1]], mk.disc && ['disc', '降价的'], mk.sort !== 'new' && ['sort', sorts.find(([k]) => k === mk.sort)[1]]].filter(Boolean), n = on.length;
  const clear = (k) => { if (!k || k === 'cat') mk.cat = ''; if (!k || k === 'max') mk.max = ''; if (!k || k === 'disc') mk.disc = false; if (!k || k === 'sort') mk.sort = 'new'; };
  v.innerHTML = subnav([['', '全部'], ['free', '免费送'], ['mine', '我发布的'], ['saved', '收藏']], mk.tab !== 'all' ? mk.tab : mk.free ? 'free' : '', `<a class="btn small desk" href="#/new/sell">${icon('plus', 's')}发布商品</a><button class="sn-btn ${n ? 'on' : ''}" id="mkF">${icon('filter', 's')}筛选${n ? ` ${n}` : ''}</button>`)
    + (n ? `<div class="chips">${on.map(([k, l]) => `<button class="pill on" data-x="${k}" aria-label="取消：${l}">${l}${icon('x', 's')}</button>`).join('')}</div>` : '') + '<div id="list"></div>';
  bindSubnav(v, (k) => { const own = k === 'mine' || k === 'saved'; if (own && !state.session) return askLogin('登录后就能看自己的商品和收藏'); nav.back = false; mk.tab = own ? k : 'all'; mk.free = k === 'free'; renderMarket(); });
  v.querySelectorAll('[data-x]').forEach((b) => b.onclick = () => { clear(b.dataset.x); renderMarket(); });
  $('#mkF').onclick = () => {
    const pick = (name, opts, val) => `<div class="pillrow">${opts.map(([k, l]) => `<label class="pill"><input type="radio" name="${name}" value="${k}" ${String(val) === k ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>`;
    const s = openSheet(`<h2>筛选</h2><h3 class="sh-sub">分类</h3>${pick('ct', [['', '全部'], ...MARKET_CATS.map((c) => [c, c])], mk.cat)}
      <h3 class="sh-sub">价格</h3>${pick('mx', prices, mk.max)}<div class="pillrow" style="margin-top:8px"><label class="pill"><input type="checkbox" id="mkD" ${mk.disc ? 'checked' : ''}><span>只看降价的</span></label></div>
      <h3 class="sh-sub">排序</h3>${pick('so', sorts, mk.sort)}
      <div class="sh-acts"><button class="btn ghost big" id="mkR">重置</button><button class="btn big" id="mkOk">看结果</button></div>`, { label: '筛选商品' });
    const q = (x) => s.el.querySelector(x);
    q('#mkR').onclick = () => { clear(); s.close('ok'); renderMarket(); };
    q('#mkOk').onclick = () => { mk.cat = q('[name=ct]:checked').value; mk.sort = q('[name=so]:checked').value; mk.max = q('[name=mx]:checked').value; mk.disc = q('#mkD').checked; s.close('ok'); renderMarket(); };
  };
  let savedIds = null;
  const load = async (pg) => {
    let q = sb.from('linli_posts').select(POST_FIELDS).eq('category', '二手'); if (mk.tab !== 'mine') q = shown(q);
    if (mk.tab === 'mine') q = q.eq('user_id', meId());
    if (mk.tab === 'saved') { savedIds ||= [...state.saved, -1]; q = q.in('id', savedIds); }
    if (mk.tab === 'all') { q = q.eq('sold', false); if (va) q = q.in('neighborhood', metroOf(va)); }
    if (mk.cat) q = q.eq('market_cat', mk.cat);
    if (mk.free) q = q.eq('price', 0);
    if (mk.max) q = q.lte('price', Number(mk.max));
    q = mk.sort === 'low' ? q.order('price', { ascending: true, nullsFirst: false }) : mk.sort === 'high' ? q.order('price', { ascending: false, nullsFirst: false }) : q.order('created_at', { ascending: false });
    const r = await take(pageOf(q.order('id', { ascending: false }), pg)); if (mk.disc) r.items = r.items.filter((p) => p.orig_price != null && +p.orig_price > +p.price);
    return r;
  };
  const any = n || (mk.tab === 'all' && mk.free);
  return pagedList($('#list'), `mk:${JSON.stringify(mk)}:${va}`, { load, draw: drawWaterfall, sk: 'tile', empty: (r) => {
    if (mk.tab !== 'all') r.innerHTML = any ? emptyHTML('没有符合条件的商品', '换个分类或放宽筛选条件看看。') : mk.tab === 'saved' ? emptyHTML('还没有收藏商品', '看到喜欢的，点一下收藏图标，下次好找。', '', 'saved') : emptyHTML('你还没有发布商品', '', '<a class="btn small" href="#/new/sell">发布二手</a>');
    else if (any) r.innerHTML = emptyHTML('没有符合条件的商品', '换个分类或放宽筛选条件看看。');
    else emptyArea(r, { title: '还没有二手和免费物品', text: '家里用不上的东西，可能正好有邻居需要。', ...(mk.free ? { type: 'free', label: '送出第一件' } : { type: 'sell', label: '发布第一件' }) });
  } });
}

// ================= 本地好店 =================
let favesFilter = '';
let favesView = 'list'; let favesMe = null;
const BIZ_ICON = { 美食饮品: 'food', 购物: 'bag', 家居服务: 'tool', 汽车: 'car', 个人护理: 'scissors', 健康医疗: 'health', 教育培训: 'book', 专业服务: 'brief', 休闲娱乐: 'ticket' };
const bizIcon = (b) => BIZ_ICON[bizGroupOf(b)] || 'store';
const pgList = (l) => `{${l.map((x) => `"${x}"`).join(',')}}`;
// 按城市、分类取商家；不再一次下载全部
function bizQ(cols, opts, va = viewArea()) {
  let q = sb.from('linli_businesses').select(cols, opts); if (va) q = q.in('neighborhood', metroOf(va));
  const l = BIZ_GROUPS[favesFilter]; if (l) q = q.or(`categories.ov.${pgList(l)},category.in.(${l.map((x) => `"${x}"`).join(',')})`);
  return q;
}
function bizGroupOf(b) {
  const cats = b.categories?.length ? b.categories : [b.category];
  for (const [g, l] of Object.entries(BIZ_GROUPS)) if (cats.some((c) => l.includes(c))) return g;
  return '其他';
}
// 知道自己的位置时，显示离得多远；没有公开地址的店只说大概
const awayText = (b) => (favesMe && hasPos(b) ? `<span class="away">${exact(b) ? '' : '约 '}${fmtKm(distKm(favesMe, b))}</span>` : '');
// 有封面图的店用图片卡片（两列），没有图的店用紧凑的一行，一屏能看更多
function shopHTML(b) {
  const on = b.linli_business_faves?.some((f) => f.user_id === meId()), n = b.linli_business_faves?.length || 0, cat = b.categories?.[0] || b.category || '';
  const btn = `<button class="act fave ${on ? 'on' : ''}" data-fave="${b.id}" aria-label="收藏" aria-pressed="${!!on}">${icon('bookmark')}</button>`;
  const rec = b.linli_posts?.[0]?.count || 0, info = [esc(cat), esc(areaName(b.neighborhood)), awayText(b)].filter(Boolean).join(' · ') + (n || rec ? `<br>${[rec && `${rec} 位邻居推荐`, n && `${n} 人收藏`].filter(Boolean).join(' · ')}` : '');
  return b.cover_url ? `<div class="shop pic"><a href="#/b/${b.id}"><span class="s-img"><img src="${esc(thumb(b.cover_url))}" alt="" loading="lazy" decoding="async"></span><b>${esc(b.name)}</b><small>${info}</small></a>${btn}</div>`
    : `<div class="shop"><a href="#/b/${b.id}"><span class="s-ic">${icon(bizIcon(b))}</span><span class="s-tx"><b>${esc(b.name)}</b><small>${info}</small></span></a>${btn}</div>`;
}
function drawShops(body, items) {
  const d = document.createElement('div'), a = items.filter((b) => b.cover_url), z = items.filter((b) => !b.cover_url);
  d.innerHTML = (a.length ? `<div class="s-grid">${a.map(shopHTML).join('')}</div>` : '') + (z.length ? `<div class="s-list">${z.map(shopHTML).join('')}</div>` : ''); body.append(d);
  d.querySelectorAll('[data-fave]').forEach((h) => h.onclick = async () => {
    const id = +h.dataset.fave, b = items.find((x) => x.id === id), was = h.classList.contains('on');
    if (!state.session) return askLogin('登录后就能收藏好店', { act: 'fave', id });
    const draw = (on) => { h.classList.toggle('on', on); h.setAttribute('aria-pressed', on); }; draw(!was); if (!was) popIn(h);
    const r = was ? await sb.from('linli_business_faves').delete().eq('business_id', id).eq('user_id', meId()) : await sb.from('linli_business_faves').insert({ business_id: id });
    if (r.error) { draw(was); return toast(zhError(r.error)); }
    b.linli_business_faves = was ? b.linli_business_faves.filter((f) => f.user_id !== meId()) : [...(b.linli_business_faves || []), { user_id: meId() }];
  });
}
const MAP_FIELDS = 'id,name,category,categories,neighborhood,lat,lon,owner_id,show_address';
// 离我最近的店：从身边一小块开始找，不够就扩大范围
async function nearShops() {
  let l = [];
  for (const d of [0.004, 0.015, 0.06, 0.25, 1]) {
    const { data, error } = await bizQ(bizFields() + ',linli_posts(count)', {}, '').gte('lat', favesMe.lat - d).lte('lat', favesMe.lat + d).gte('lon', favesMe.lon - d * 1.4).lte('lon', favesMe.lon + d * 1.4).limit(1000);
    if (error) throw error; l = data; if (l.length >= 40) break;
  }
  return { items: l.sort((a, b) => distKm(favesMe, a) - distKm(favesMe, b)).slice(0, 100), done: true };
}
async function renderFaves() {
  const v = $('#view'), va = viewArea(), map = favesView === 'map';
  v.innerHTML = subnav([['', '全部'], ['mine', '我的收藏'], ...Object.keys(BIZ_GROUPS).map((g) => [g, g])], favesFilter)
    + `<div class="shop-bar"><span class="p-meta" id="fN">&nbsp;</span><div class="fseg"><button data-v="list" class="${map ? '' : 'on'}">列表</button><button data-v="map" class="${map ? 'on' : ''}">地图</button></div>${favesFilter === 'mine' ? '' : `<button class="fnear ${favesMe ? 'on' : ''}" id="fNear" aria-pressed="${!!favesMe}">${icon('locate', 's')} 我附近</button>`}<a class="btn small ghost desk" href="#/biz/claim">创建商家页面</a></div>
    ${!favesFilter && !map && !favesMe ? `<section id="recs"></section><a class="rec-row" href="#/new/shop">${icon('pencil', 's')}<span>去过好店？写一句推荐给邻居</span>${icon('right', 's')}</a>` : ''}<div id="fRows"></div>`;
  bindSubnav(v, (k) => { if (k === 'mine' && !state.session) return askLogin('登录后就能收藏好店'); favesFilter = k; renderFaves(); });
  v.querySelectorAll('.fseg button').forEach((x) => x.onclick = () => { favesView = x.dataset.v; renderFaves(); });
  if (favesMe && !map && favesFilter !== 'mine') $('#fN').textContent = T('从近到远');
  else if (favesFilter !== 'mine') bizQ('id', { count: 'exact', head: true }).then(({ count }) => { const e = $('#fN'); if (e && count) e.textContent = T(`${count.toLocaleString()} 家店`); });
  let ids = null;
  const mineIds = async () => { ids ||= ((await sb.from('linli_business_faves').select('business_id').eq('user_id', meId())).data || []).map((x) => x.business_id).concat(-1); return ids; };
  if ($('#fNear')) $('#fNear').onclick = async () => {
      nav.back = false; if (favesMe) { favesMe = null; return renderFaves(); }
      const btn = $('#fNear'); btn.disabled = true; btn.textContent = T('正在定位…');
      try { favesMe = await myPosition(); renderFaves(); }
      catch (e) { toast(e.message); btn.disabled = false; btn.innerHTML = `${icon('locate', 's')} ${T('我附近')}`; }
  };
  if (map) {
    $('#fRows').innerHTML = `<div class="bm-wrap"><div class="bm-map bm-sk" role="status"><i></i><i></i><i></i><i></i><i></i><span>${icon('pin')}正在把店铺放到地图上…</span></div></div>` + skeleton('row', 3);
    // 一次最多取 1000 家：先问总数，再同时取回所有批次，保证每家店都在地图上
    const mine = favesFilter === 'mine' && await mineIds(), src = (o) => (mine ? sb.from('linli_businesses').select(MAP_FIELDS, o).in('id', mine) : bizQ(MAP_FIELDS, o));
    const box = $('#fRows'), first = await src({ count: 'exact' }).order('id').range(0, 999);
    const rest = first.error ? [] : await Promise.all(Array.from({ length: Math.ceil((first.count || 0) / 1000) - 1 }, (_, i) => src().order('id').range((i + 1) * 1000, i * 1000 + 1999)));
    if (!box.isConnected) return;
    const err = first.error || rest.find((x) => x.error)?.error;
    if (err) { box.innerHTML = `<div class="empty"><p>${esc(zhError(err))}</p><button class="btn small ghost">再试一次</button></div>`; box.querySelector('button').onclick = renderFaves; return; }
    const all = [first, ...rest].flatMap((x) => x.data);
    return $('#fRows') && renderFavesMap(all);
  }
  const recs = $('#recs');
  if (recs) { // 邻居写的推荐放在最上面
    let q = postsQ().eq('category', '商家推荐'); if (va) q = q.in('neighborhood', metroOf(va));
    q.limit(6).then(({ data }) => { if (!recs.isConnected || !data?.length) return; recs.innerHTML = '<h2 class="sec-t">邻居推荐</h2><div></div>'; drawWaterfall(recs.lastElementChild, data, { items: data }); });
  }
  const load = async (n) => (favesMe && favesFilter !== 'mine' ? nearShops() : favesFilter === 'mine' ? take(pageOf(sb.from('linli_businesses').select(bizFields()).in('id', await mineIds()).order('id'), n))
    : take(pageOf(bizQ(bizFields() + ',linli_posts(count)').order('cover_url', { nullsFirst: false }).order('owner_id', { nullsFirst: false }).order('id'), n)));
  return pagedList($('#fRows'), `shop:${favesFilter}:${va}:${favesMe ? 'near' : ''}`, { load, draw: drawShops, sk: 'row', empty: (r) => {
    if (favesFilter === 'mine') r.innerHTML = emptyHTML('你还没有收藏好店', '看到喜欢的店，点一下收藏图标，下次好找。', '', 'saved');
    else if (favesMe) r.innerHTML = emptyHTML('附近没有找到这类店', '换个分类，或者关掉“我附近”看整个城市。');
    else emptyArea(r, { title: '还没有这类商家', text: '有生意的邻居可以<a href="#/biz/claim">免费创建商家页面</a>。', type: 'shop', label: '推荐一家店' });
  } });
}

function favesPopup(b) {
  const d = favesMe && hasPos(b) ? ` · 距你 ${fmtKm(distKm(favesMe, b))}` : '';
  return `<div class="bm-pop"><b>${esc(b.name)}</b><span>${esc(b.categories?.[0] || b.category || '')}${d}</span>
    ${exact(b) ? '' : '<span class="muted">大概位置（店主没有公开地址）</span>'}
    <div><a href="#/b/${b.id}">查看店铺</a>${exact(b) ? `<a href="${navUrl(b)}" target="_blank" rel="noopener" class="go">导航</a>` : ''}</div></div>`;
}
async function renderFavesMap(list) {
  const onMap = list.filter(hasPos), off = list.filter((b) => !hasPos(b)), STEP = 40;
  const row = (b) => `<a class="bm-item" href="#/b/${b.id}"><span class="s-ic">${icon(bizIcon(b))}</span><div><b>${esc(b.name)}</b><span>${esc(b.categories?.[0] || b.category || '')}${b.neighborhood ? ' · ' + esc(areaName(b.neighborhood)) : ''}</span></div>
    ${favesMe && hasPos(b) ? `<em>${fmtKm(distKm(favesMe, b))}</em>` : ''}</a>`;
  const box = $('#fRows'), total = onMap.length.toLocaleString(); let seen = [], shown = STEP;
  box.innerHTML = `<div class="bm-wrap"><div id="fMap" class="bm-map"></div></div><p class="bm-n" id="bmN" role="status"></p><div class="bm-list"><div id="bmL"></div>
    ${onMap.length ? '' : `<p class="muted">${list.length ? '这些商家还没有填写地址' : '这个分类还没有商家'}</p>`}
    ${off.length ? `<h2 class="sec-t">没有地址的商家（上门服务等） <span class="muted">${off.length}</span></h2>${off.slice(0, 60).map(row).join('')}` : ''}</div>`;
  const draw = () => {
    const l = $('#bmL'); if (!l) return;
    l.innerHTML = seen.slice(0, shown).map(row).join('') + (seen.length > shown ? `<button class="btn small ghost wide" id="bmMore">再看 ${Math.min(STEP, seen.length - shown)} 家</button>` : onMap.length && !seen.length ? '<p class="muted">这一块没有店，把地图移一移，或缩小看看。</p>' : '');
    if ($('#bmMore')) $('#bmMore').onclick = () => { shown += STEP; draw(); };
  };
  // 地图移动后：下面的列表和数字跟着换成看得见的那些店
  const onView = (now, mid) => {
    const from = favesMe || mid, d = new Map(now.map((b) => [b, from ? distKm(from, b) : 0]));
    seen = [...now].sort((x, y) => d.get(x) - d.get(y)); shown = STEP;
    if ($('#bmN')) $('#bmN').innerHTML = `共 <b>${total}</b> 家 · 当前范围 <b>${now.length.toLocaleString()}</b> 家`;
    draw();
  };
  try {
    const m = await bizMap($('#fMap'), onMap, { esc, popup: favesPopup, onView });
    if (favesMe) m.showMe(favesMe);
  } catch (e) { console.warn('地图加载失败', e); const el = $('#fMap'); if (el) { el.outerHTML = '<div class="empty"><p>地图暂时加载不出来，下面的列表可以照常看。</p></div>'; onView(onMap); } }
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
// 线上活动的人在不同时区：每个人看到的都是自己当地的时间，后面写明是哪里的时间
const zoneName = (iso) => { try { return new Intl.DateTimeFormat('zh-CN', { timeZoneName: 'longGeneric' }).formatToParts(new Date(iso)).find((p) => p.type === 'timeZoneName').value.replace(/（.*）/, ''); } catch { return ''; } };
const evWhen = (e) => evTime(e.starts_at) + (isOnline(e) && zoneName(e.starts_at) ? `（${zoneName(e.starts_at)}）` : '');
// 邀请朋友：写好一段话，选发到哪里。微信放第一个，手机面板里的微信可以再选朋友或朋友圈；Instagram 点不开网址，所以发带二维码的图片
function inviteTo(e, fresh) {
  let link = linkOf('e', e), open = true; const on = isOnline(e), lead = T(`邀请你参加：${e.title}\n时间：${evWhen(e)}\n地点：${evWhere(e)}`), words = () => lead + T(`\n${on ? '打开链接，登录后点“加入线上活动”：' : '活动详情：'}`) + '\n' + link; let text = words();
  const phone = isPhone(), inWx = inWeChat(), sys = phone && !inWx && (isApp() || !!navigator.share), out = 'target="_blank" rel="noopener"';
  const to = [['wx', '微信', logo('wx')], ['xhs', '小红书', '<b>小红书</b>'], ...(inWx ? [] : [['ig', 'Instagram', logo('ig')], ['th', 'Threads', logo('th'), (q) => `https://www.threads.com/intent/post?text=${q}`], ['wa', 'WhatsApp', logo('wa'), (q) => `https://wa.me/?text=${q}`], ['x', 'X', logo('x'), (q) => `https://x.com/intent/post?text=${q}`],
    ...(phone ? [['sms', '短信', icon('comment'), (q) => `sms:?&body=${q}`], ['more', '更多', icon('dots')]] : [['mail', '邮件', icon('mail'), (q) => `mailto:?subject=${encodeURIComponent(T('邀请你参加：') + e.title)}&body=${q}`]])])];
  const s = openSheet(`<h2>${fresh ? '活动已发布，邀请朋友来参加' : '邀请朋友'}</h2><div class="sh-to">${to.map(([k, n, ic, href]) => (href ? `<a data-s="${k}" href="${esc(href(encodeURIComponent(text)))}" ${/^(sms|mail)$/.test(k) ? '' : out}>` : `<button type="button" data-s="${k}">`) + `<i class="${k}">${ic}</i>${n}` + (href ? '</a>' : '</button>')).join('')}</div>
    <div class="iv-text" data-noconv>${esc(text)}</div>${on ? '<p class="p-meta iv-tip">会议链接没有写在里面。朋友登录后，在活动页上就能看到。</p>' : ''}
    <div class="iv-acts"><button type="button" class="btn big ghost" id="ivCopy">复制邀请文字</button></div>`, { label: '邀请朋友', cls: 'sheet-share', onClose: () => { open = false; } });
  // 先把 Instagram 的图片做好，点一下就能直接打开手机面板；还没做好就先看到图片页
  let pic = null; const ready = async () => { const url = link, f = await inviteFile(e, url).catch(() => null); if (f && url === link && await canSendPic(f)) pic = f; };
  if (sys) ready();
  // 刚发布时网页还没好：好了以后，把文字和按钮里的地址换成带图片的那个
  if (justMade('e', e)) whenPage('e', e, () => open).then((ok) => { if (!ok || !open) return; link = linkOf('e', e); text = words(); pic = null; if (sys) ready(); s.el.querySelector('.iv-text').textContent = text; for (const [k, , , href] of to) if (href) s.el.querySelector(`[data-s=${k}]`).href = href(encodeURIComponent(text)); });
  s.el.querySelector('#ivCopy').onclick = () => { s.close('ok'); copyText(text, '已复制，可以贴到微信群里'); };
  const act = { wx: () => (sys ? shareItem('e', e, e.image_url) : sendWx(text)), ig: () => (pic ? sendPic(pic) : invitePic(e, link)), xhs: () => notePic(eventNote(e)), more: () => shareItem('e', e, e.image_url) };
  s.el.querySelectorAll('[data-s]').forEach((b) => b.addEventListener('click', () => { s.close('ok'); act[b.dataset.s]?.(); }));
}
// 小红书不收网址和二维码：做一张图片，再配一段可以粘贴的文字
const postNote = (p) => ({ tag: p.topic || p.category, title: p.title, price: p.category === '二手' ? priceWord(p) + (p.sold ? ' · ' + soldWord(p) : nego(p) ? '（可议价）' : '') : '', facts: [areaName(p.neighborhood)].filter(Boolean), text: noContact(withoutPics(p.content)), image: p.image_urls?.[0], tags: ['华人邻居', areaName(p.neighborhood), p.topic || p.category] });
const eventNote = (e) => ({ tag: e.type || '活动', title: e.title, facts: [`时间：${evWhen(e)}`, `地点：${evWhere(e)}`], text: noContact(e.description), image: e.image_url, tags: ['华人活动', areaName(e.neighborhood), e.type] });
async function notePic(n) {
  const text = T(noteText(n)), s = openSheet(`<h2>发到小红书</h2><div class="iv-pic"><p class="p-meta">正在做图片…</p></div><div class="iv-foot"></div><div class="iv-text" data-noconv>${esc(text)}</div><p class="p-meta iv-tip">小红书不让留网址、电话和微信号，发之前看一下文字里有没有。</p><div class="iv-acts"><button type="button" class="btn big ghost" id="ntCopy">复制文字</button></div>`, { label: '发到小红书', cls: 'sheet-share' }), box = s.el.querySelector('.iv-pic'), foot = s.el.querySelector('.iv-foot');
  s.el.querySelector('#ntCopy').onclick = () => copyText(text, '文字已复制，到小红书里粘贴');
  try {
    const f = await drawNote({ ...n, title: noContact(n.title) }, T), src = await fileSrc(f); if (!s.el.isConnected) return;
    box.innerHTML = `<img src="${src}" alt="${esc(T('图片：') + n.title)}">`;
    if (await canSendPic(f)) {
      foot.innerHTML = '<ol class="sh-steps"><li>点“发送图片”，选小红书。文字会自动复制</li><li>没看到小红书，就选“存储图像”，再到小红书里发这张图</li><li>在小红书写正文的地方按住不放，点“粘贴”</li></ol><button type="button" class="btn big" id="ivPic">发送图片</button>';
      foot.querySelector('#ivPic').onclick = () => { navigator.clipboard?.writeText(text).catch(() => {}); sendPic(f); };
    } else foot.innerHTML = isPhone() ? `<ol class="sh-steps"><li>${isApp() ? '截屏保存这张图' : '按住图片不放，保存到手机'}</li><li>点下面的“复制文字”</li><li>打开小红书，选这张图，再粘贴文字</li></ol>`
      : `<ol class="sh-steps"><li>保存图片，再复制下面的文字</li><li>打开小红书，选这张图，粘贴文字</li></ol><a class="btn big" id="ivPic" href="${src}" download="linliquan.jpg">保存图片</a>`;
    convertTree(foot);
  } catch (x) { console.warn('小红书图片', x); box.innerHTML = '<p>图片没有做成，请关掉再试一次。</p>'; }
}
const fileSrc = (f) => new Promise((ok, bad) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = bad; r.readAsDataURL(f); }); // 不用 blob 地址，微信里才能长按保存
const canSendPic = async (f) => !inWeChat() && isPhone() && await canSavePic() && !!navigator.canShare && navigator.canShare({ files: [f] });
const sendPic = (f) => navigator.share({ files: [f] }).catch((x) => { if (!/abort|cancel/i.test(`${x.name}${x.message}`)) toast('没有打开，请截屏保存这张图'); });
// ================= 做贺卡 =================
async function renderCard() {
  if (!document.getElementById('cardCss')) { const l = document.createElement('link'); l.id = 'cardCss'; l.rel = 'stylesheet'; l.href = 'modules/card/card.css?v=124'; document.head.append(l); }
  $('#view').innerHTML = skeleton(1); const { mountCard } = await import('./modules/card/index.js?v=125'); if (currentPath() !== '/card') return;
  const v = $('#view'), box = document.createElement('div'); box.className = 'card-page'; v.replaceChildren(box);
  mountCard(box, { T, tw: state.lang === 'zh-TW', toast, save: cardPic });
}
async function cardPic(f) { // 做好的贺卡：手机上打开系统面板选微信；微信里长按；电脑上复制或下载
  const src = await fileSrc(f), can = await canSendPic(f), down = (c) => `<a class="btn big ${c}" href="${src}" download="${f.name}">保存图片</a>`, steps = (l) => `<ol class="sh-steps">${l.map((t) => `<li>${t}</li>`).join('')}</ol>`;
  const foot = can ? steps(['点“发到微信”，在弹出的面板里选微信', '选“发送给朋友”或“分享到朋友圈”', /android/i.test(navigator.userAgent) ? '想留一张，就点“保存图片”' : '想留一张，就在面板里选“存储图像”']) + '<button type="button" class="btn big" id="ivPic">发到微信</button>' + (!isApp() && /android/i.test(navigator.userAgent) ? down('ghost') : '')
    : inWeChat() ? steps(['按住上面的贺卡不放', '选“发送给朋友”，或者先“保存图片”，再发朋友圈'])
    : isPhone() ? steps(isApp() ? ['截屏保存这张贺卡', '打开微信，选这张图发给朋友或发朋友圈'] : ['按住上面的贺卡不放，保存到手机', '打开微信，选这张图发给朋友或发朋友圈'])
    : steps(['点“复制图片”', '打开电脑上的微信，在聊天框里粘贴，就能发出去']) + `<button type="button" class="btn big" id="ivCopyPic">复制图片</button>${down('ghost')}`;
  const s = openSheet(`<h2>贺卡做好了</h2><div class="iv-pic"><img src="${src}" alt="做好的贺卡"></div><div class="iv-foot">${foot}<button type="button" class="btn big ghost" id="ivBack">返回再改一改</button></div>`, { label: '贺卡做好了', cls: 'sheet-share' });
  convertTree(s.el); const q = (x) => s.el.querySelector(x);
  q('#ivBack').onclick = () => s.close();
  if (can) q('#ivPic').onclick = () => sendPic(f);
  if (q('#ivCopyPic')) q('#ivCopyPic').onclick = async () => { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngOf(src) })]); toast('已复制，到微信里粘贴'); } catch { toast('没有复制成，请点“保存图片”'); } };
}
const pngOf = async (src) => { const i = new Image(); i.src = src; await i.decode(); const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; c.getContext('2d').drawImage(i, 0, 0); return new Promise((r) => c.toBlob(r, 'image/png')); }; // 剪贴板只收 PNG
async function inviteFile(e, link) {
  if (!window.qrcode) await loadScript('vendor/qrcode-generator-1.4.4.js');
  return drawInvite({ title: T(e.title), type: e.type, when: T(evWhen(e)), where: T(evWhere(e)), image: e.image_url }, link, T);
}
async function invitePic(e, link) {
  const s = openSheet('<h2>发到 Instagram</h2><div class="iv-pic"><p class="p-meta">正在做邀请图片…</p></div><div class="iv-foot"></div>', { label: '邀请图片', cls: 'sheet-share' }), box = s.el.querySelector('.iv-pic'), foot = s.el.querySelector('.iv-foot');
  try {
    const f = await inviteFile(e, link), src = await fileSrc(f);
    if (!s.el.isConnected) return;
    box.innerHTML = `<img src="${src}" alt="${esc(T('邀请图片：') + e.title)}">`;
    if (await canSendPic(f)) {
      foot.innerHTML = '<ol class="sh-steps"><li>点“发送图片”，选 Instagram</li><li>没看到 Instagram，就选“存储图像”，再到 Instagram 里发到动态或快拍</li></ol><button type="button" class="btn big" id="ivPic">发送图片</button>';
      foot.querySelector('#ivPic').onclick = () => sendPic(f);
    } else if (isPhone()) foot.innerHTML = `<ol class="sh-steps"><li>${isApp() ? '截屏保存这张图' : '按住图片不放，保存到手机'}</li><li>打开 Instagram，选这张图发到动态或快拍</li></ol>`;
    else foot.innerHTML = `<ol class="sh-steps"><li>先保存图片</li><li>打开 Instagram，选这张图发到动态或快拍</li></ol><a class="btn big" id="ivPic" href="${src}" download="linliquan-event.jpg">保存图片</a>`;
    convertTree(foot);
  } catch (x) { console.warn('邀请图片', x); box.innerHTML = '<p>图片没有做成，请关掉再试一次。</p>'; }
}
const goingHTML = (e) => { const on = e.linli_event_rsvps?.some((r) => r.user_id === meId()); return `<button class="btn small egoing ${on ? 'on' : 'ghost'}" data-id="${e.id}" aria-pressed="${!!on}">${on ? '已感兴趣' : '感兴趣'}</button>`; };
const evWhere = (e) => (isOnline(e) ? '线上活动' : [e.location, areaName(e.neighborhood)].filter(Boolean).join(' · ') || '地点待定');
function eventCard(e) {
  const d = new Date(e.starts_at), n = e.linli_event_rsvps?.length || 0, past = d < Date.now() - 3 * 36e5;
  return `<article class="ecard" data-id="${e.id}">${e.image_url ? `<a href="#/e/${e.id}" class="eimg${imgRatio(e.image_url, 1) < 0.95 ? ' tall' : ''}" tabindex="-1" aria-hidden="true"><img src="${esc(thumb(e.image_url))}" alt="" loading="lazy" decoding="async"></a>` : ''}
    <div class="e-in"><a class="e-date" href="#/e/${e.id}" tabindex="-1" aria-hidden="true"><b>${d.getDate()}</b><small>${d.getMonth() + 1}月</small></a>
    <a class="e-tx" href="#/e/${e.id}"><h3>${esc(e.title)}</h3><span>${evWhen(e)}</span><span>${esc(evWhere(e))}</span></a></div>
    <div class="e-foot"><span class="p-meta">${esc(e.type || '活动')} · ${n ? `${n} 位邻居感兴趣` : '还没有人标记感兴趣'}</span>${past ? '<span class="p-meta">已结束</span>' : goingHTML(e)}</div></article>`;
}
function drawEvents(body, items) { const d = document.createElement('div'); d.className = 'events'; d.innerHTML = items.map(eventCard).join(''); body.append(d); bindGoing(d, items); }
function bindGoing(root, items, after) {
  root.querySelectorAll('.egoing').forEach((b) => b.onclick = async () => {
    const id = +b.dataset.id, e = items.find((x) => x.id === id);
    if (!state.session) return askLogin('登录后就能标记感兴趣', { act: 'rsvp', id });
    const was = b.classList.contains('on'); b.disabled = true;
    const r = was ? await sb.from('linli_event_rsvps').delete().eq('event_id', id).eq('user_id', meId()) : await sb.from('linli_event_rsvps').insert({ event_id: id });
    b.disabled = false; if (r.error) return toast(zhError(r.error));
    e.linli_event_rsvps = was ? e.linli_event_rsvps.filter((x) => x.user_id !== meId()) : [...(e.linli_event_rsvps || []), { user_id: meId() }];
    if (after) return after();
    const el = document.createElement('div'); el.innerHTML = eventCard(e); const card = b.closest('.ecard'); card.replaceWith(el.firstElementChild); bindGoing(root, items);
  });
}
async function renderEvents() {
  const v = $('#view'), va = viewArea(), n = [ev.type, ev.mine].filter(Boolean).length;
  v.innerHTML = subnav([['', '即将开始'], ['week', '7 天内'], ['month', '30 天内'], ['past', '已结束']], ev.when, `<button class="sn-btn ${n ? 'on' : ''}" id="evF">${icon('filter', 's')}筛选${n ? ` ${n}` : ''}</button>`) + '<div id="list"></div>';
  bindSubnav(v, (k) => { ev.when = k; renderEvents(); });
  $('#evF').onclick = () => {
    const pick = (name, opts, val) => `<div class="pillrow">${opts.map(([k, l]) => `<label class="pill"><input type="radio" name="${name}" value="${k}" ${val === k ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>`;
    const s = openSheet(`<h2>筛选活动</h2><h3 class="sh-sub">和我有关</h3>${pick('em', [['', '全部'], ['going', '我感兴趣的'], ['hosting', '我发起的']], ev.mine)}<h3 class="sh-sub">类型</h3>${pick('et', [['', '全部'], ...EVENT_TYPES.map((t) => [t, t])], ev.type)}
      <div class="sh-acts"><button class="btn ghost big" id="evR">重置</button><button class="btn big" id="evOk">看结果</button></div>`, { label: '筛选活动' });
    s.el.querySelector('#evR').onclick = () => { ev.mine = ev.type = ''; s.close('ok'); renderEvents(); };
    s.el.querySelector('#evOk').onclick = () => {
      const m = s.el.querySelector('[name=em]:checked').value, t = s.el.querySelector('[name=et]:checked').value; s.close('ok');
      if (m && !state.session) return askLogin('登录后就能看自己的活动'); ev.mine = m; ev.type = t; renderEvents();
    };
  };
  const load = async (pg) => {
    const now = new Date(); let q = sb.from('linli_events').select(EV_FIELDS);
    if (ev.when === 'past') q = q.lt('starts_at', now.toISOString()).order('starts_at', { ascending: false });
    else {
      q = q.gte('starts_at', new Date(now - 3 * 36e5).toISOString()).order('starts_at', { ascending: true });
      if (ev.when) q = q.lte('starts_at', new Date(+now + (ev.when === 'week' ? 7 : 30) * 864e5).toISOString());
    }
    if (ev.type) q = q.eq('type', ev.type);
    if (va && !ev.mine) q = q.or(`neighborhood.in.(${metroOf(va).map((x) => `"${x.replace(/["\\]/g, '')}"`).join(',')}),location.eq.${ONLINE}`); // 线上活动不限地区，哪里都能看到
    if (ev.mine === 'hosting') q = q.eq('created_by', meId());
    if (ev.mine === 'going') { const { data } = await sb.from('linli_event_rsvps').select('event_id').eq('user_id', meId()); q = q.in('id', (data || []).map((x) => x.event_id).concat(-1)); }
    return take(pageOf(q, pg));
  };
  return pagedList($('#list'), `ev:${JSON.stringify(ev)}:${va}`, { load, draw: drawEvents, empty: (r) => (ev.type || ev.mine || ev.when ? (r.innerHTML = emptyHTML('没有符合条件的活动', '换个时间或类型看看。')) : emptyArea(r, { title: '还没有活动', text: '散步、火锅、亲子手工，约上几位邻居就能开始。', type: 'event', label: '发起活动' })) });
}
async function showLink(e) {
  const box = $('#evNet');
  if (!state.session) { box.innerHTML = `<button class="btn big" id="evIn">登录后查看链接</button>`; $('#evIn').onclick = () => askLogin('登录后就能看到线上活动的链接'); return; }
  const { data, error } = await sb.from('linli_event_links').select('url').eq('event_id', e.id).maybeSingle(); if (!box.isConnected) return;
  const url = pickLink(data?.url);
  if (!url) { box.innerHTML = `<p class="p-meta">${error ? '链接暂时打不开，请刷新再试' : e.created_by === meId() ? `还没有放链接。<a href="#/e/${e.id}/edit">现在补上</a>` : '发起人还没有放链接，开始前再来看看'}</p>`; return; }
  box.innerHTML = `<a class="btn big" href="${esc(url)}" target="_blank" rel="noopener nofollow">${icon('link', 's')}加入线上活动</a><p class="p-meta"><span>会打开 ${esc(linkHost(url))}</span><button type="button" class="plain" id="evCopy">复制链接</button></p>`;
  $('#evCopy').onclick = () => copyText(url, '链接已复制');
}
async function renderEvent(id) {
  const v = $('#view'); v.innerHTML = skeleton('post', 1);
  const { data: e, error: bad } = await sb.from('linli_events').select('*,linli_event_rsvps(user_id),linli_profiles!linli_events_created_by_fkey(nickname,avatar_url)').eq('id', id).maybeSingle();
  if (currentPath() !== '/e/' + id) return; if (bad) return loadFailed(bad);
  if (!e) { v.innerHTML = emptyHTML('找不到这个活动', '可能已经被取消了。', '<a class="btn small" href="#/events">看其他活动</a>'); return; }
  const mine = e.created_by === meId(), n = e.linli_event_rsvps?.length || 0, link = () => linkOf('e', e); checkPage('e', e);
  const where = hasPos(e) ? { lat: e.lat, lon: e.lon, name: '活动', show_address: !e.loc_approx } : null;
  v.innerHTML = `<article class="ev-page">${e.image_url ? `<button class="ev-hero${imgRatio(e.image_url, 1) < 0.95 ? ' tall' : ''}" id="evPic" aria-label="看大图"><img src="${esc(e.image_url)}" alt=""></button>` : ''}
    <p class="p-tag"><b>${esc(e.type || '活动')}</b></p><h1>${esc(e.title)}</h1>
    <div class="facts"><div>${icon('events')}<span>${evWhen(e)}</span></div><div>${icon(isOnline(e) ? 'globe' : 'pin')}<span>${esc(evWhere(e))}</span></div><div>${icon('groups')}<span>${n ? `${n} 位邻居感兴趣` : '还没有人标记感兴趣'}</span></div></div>
    ${isOnline(e) ? '<div class="ev-net" id="evNet"></div>' : ''}
    ${where ? `<div class="ev-where"><div class="bp-map" id="evMap"></div>${exact(where) ? `<a class="btn small" href="${navUrl(where)}" target="_blank" rel="noopener">${icon('locate', 's')}导航</a>` : '<p class="p-meta">地图上是大概位置，详细地址请私信问发起人</p>'}</div>` : ''}
    <a class="ev-host" href="#/u/${e.created_by}">${avatar(e.linli_profiles, e.created_by, 'sm')}<span>${esc(e.linli_profiles?.nickname || '邻居')}<small>发起人</small></span></a>
    ${e.description ? `<p class="body">${linkify(e.description)}</p>` : ''}
    <div class="ev-acts">${goingHTML(e)}<button class="btn small ghost" id="evShare">${icon('share', 's')}邀请朋友</button>${mine ? '' : `<button class="btn small ghost" id="evAsk">${icon('chat', 's')}问发起人</button>`}<button class="iconbtn" id="evMore" aria-label="更多">${icon('dots')}</button></div></article>`;
  if (isOnline(e)) showLink(e);
  markPhone(e.created_by, $('.ev-host small'));
  if (where) bizMiniMap($('#evMap'), where, esc).catch(() => $('#evMap')?.remove());
  bindGoing(v, [e], () => renderEvent(id));
  if ($('#evPic')) $('#evPic').onclick = () => openViewer([e.image_url]);
  $('#evShare').onclick = () => inviteTo(e);
  if (mine && sessionStorage.getItem('newEvent') === String(id)) { sessionStorage.removeItem('newEvent'); inviteTo(e, true); }
  if ($('#evAsk')) $('#evAsk').onclick = () => startDM(e.created_by);
  $('#evMore').onclick = () => openMenu($('#evMore'), [['link', '复制链接', () => copyText(link(), '链接已复制，可以发给朋友')], ...(mine ? [['pencil', '修改活动', () => { location.hash = `#/e/${id}/edit`; }]] : [['warn', '举报', () => openReport('event', e.id, e.created_by, `${e.title}\n${e.description || ''}`)]]),
    ...(mine || state.isAdmin ? [['trash', mine ? '取消活动' : '删除活动', async () => {
      if (!confirm(T('确定取消这个活动吗？取消后活动页面会删除，不能恢复。'))) return;
      const { error } = await sb.from('linli_events').delete().eq('id', id);
      if (error) toast(zhError(error)); else { lists.clear(); toast('已删除'); location.hash = '#/events'; }
    }, true]] : [])]);
}

// ================= 商家中心（商家注册介绍页） =================
function renderBizLanding() {
  const goClaim = '#/biz/claim';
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
  if (!state.session) v.querySelectorAll('[data-claim]').forEach((a) => a.onclick = (e) => { e.preventDefault(); askLogin('先登录，再创建商家页面', null, '/biz/claim'); });
  v.querySelectorAll('.bl-bar nav a, .bl-acts a[href^="#bl"]').forEach((a) => a.onclick = (e) => { e.preventDefault(); document.querySelector(a.getAttribute('href'))?.scrollIntoView({ behavior: 'smooth' }); });
}

// ================= 私信 =================
const MSG_FIELDS = 'id,sender_id,recipient_id,body,kind,media,post_id,business_id,read_at,created_at';
async function refreshBadges() {
  if (!state.session) return;
  const [m, n] = await Promise.all([
    sb.from('linli_messages').select('id', { count: 'exact', head: true }).eq('recipient_id', meId()).is('read_at', null),
    sb.from('linli_notifications').select('type', { count: 'exact' }).eq('user_id', meId()).is('read_at', null).limit(500),
  ]);
  const put = (id, c) => { const el = $(id); if (el) { el.textContent = c > 99 ? '99+' : c || ''; el.hidden = !c; } };
  const u = state.unread = { dm: m.count || 0 }; for (const x of n.data || []) { const k = noteKind(x.type); u[k] = (u[k] || 0) + 1; }
  put('#mBadge', u.dm); put('#nBadge', n.count || 0); put('#tBadge', u.dm + (n.count || 0)); drawInboxCounts();
}
setInterval(() => { if (document.visibilityState === 'visible') refreshBadges(); }, 30000);

// ================= 自动换成新版 =================
// 手机上的 App 和微信会一直开着旧网页，新功能（例如私信里的地图）就显示不出来。
// 回到页面、换页或每 10 分钟查一次；有新版就在不打扰人的时候刷新：正在打字、录音、发送、开着弹窗时先等着。
const VER = +(new URL(import.meta.url).searchParams.get('v') || 0);
let newVer = 0, askedAt = Date.now();
const busyNow = () => !!document.querySelector('.sheet-bg,.modal-bg,.viewer,.msg.wait,.dm-rec:not([hidden]),.dm-voice.on') || /^\/(new|welcome|e\/new|g\/new|ba|biz|admin|me|signup|login|forgot|reset)(\/|$)|\/(edit|claim)$/.test(currentPath())
  || [...document.querySelectorAll('textarea,input:not([type=hidden]):not([type=checkbox]):not([type=radio])')].some((e) => e.offsetParent && e.value !== e.defaultValue);
function useNew() {
  if (!(newVer > VER) || busyNow()) return;
  try { if (+sessionStorage.getItem('newVer') === newVer) return; sessionStorage.setItem('newVer', newVer); } catch { return; } // 每个新版最多刷新一次，不会反复刷新
  location.reload();
}
async function checkNew(gap = 6e4) {
  if (newVer <= VER && VER && !document.hidden && Date.now() - askedAt >= gap) {
    askedAt = Date.now();
    try { const r = await fetch(location.pathname, { cache: 'reload' }); if (r.ok) newVer = +((await r.text()).match(/app\.js\?v=(\d+)/) || [])[1] || 0; } catch { /* 没有网络，下次再查 */ }
  }
  useNew();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkNew(); });
addEventListener('pageshow', (e) => { if (e.persisted) checkNew(); });
addEventListener('hashchange', () => setTimeout(() => checkNew(), 0));
setInterval(() => checkNew(6e5), 6e4);
function startDM(uid, ctx) {
  if (!state.session) return askLogin('登录后就能发私信', null, '/messages/' + uid);
  if (uid === meId()) { toast('不能给自己发私信'); return; }
  if (ctx) sessionStorage.setItem('dmCtx', JSON.stringify(ctx)); else sessionStorage.removeItem('dmCtx');
  location.hash = '#/messages/' + uid;
}
async function renderMessages(otherId) {
  if (!state.session) return guestInbox('dm');
  const v = $('#view'), here = currentPath();
  if (!otherId) { v.innerHTML = inboxTabs('dm') + skeleton('row', 6); drawInboxCounts(); }
  const { data: msgs, error: bad } = await sb.from('linli_messages').select(MSG_FIELDS).or(`sender_id.eq.${meId()},recipient_id.eq.${meId()}`).order('created_at', { ascending: false }).limit(500);
  if (currentPath() !== here) return; if (bad) return loadFailed(bad);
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
  if (currentPath() !== here) return;
  v.innerHTML = `${inboxTabs('dm')}<div class="card chat ${otherId ? 'open' : ''}"><aside class="chat-list"><h2>私信</h2>
      ${ids.length ? ids.map((id) => { const c = convs.get(id), p = P[id] || {};
        return `<a class="conv ${id === otherId ? 'on' : ''}" href="#/messages/${id}">${avatar(p, id)}<div><b>${esc(p.nickname || '邻居')}</b>
          <span>${c.last ? (c.last.sender_id === meId() ? '我：' : '') + esc(c.last.body.slice(0, 30)) : '新对话'}</span></div>
          <em>${c.last ? timeAgo(c.last.created_at) : ''}${c.unread ? `<i>${c.unread}</i>` : ''}</em></a>`; }).join('')
        : emptyHTML('还没有私信', '看到想要的二手，或想认识一位邻居，点"私信"就能开始聊。')}</aside>
    <section class="chat-main" id="chatMain">${otherId ? '' : `<div class="chat-empty">${icon('chat')}<p>选一个对话开始聊天</p></div>`}</section></div>`;
  drawInboxCounts();
  if (!otherId) return;
  const other = P[otherId] || {};
  const ctx = JSON.parse(sessionStorage.getItem('dmCtx') || 'null');
  let ctxHtml = '';
  if (ctx?.post_id) { const { data: p } = await sb.from('linli_posts').select('id,title,price,sold,negotiable,image_urls').eq('id', ctx.post_id).maybeSingle(); if (p) ctxHtml = `<a class="chat-ctx" href="#/post/${p.id}">${p.image_urls?.[0] ? `<img src="${esc(thumb(p.image_urls[0]))}" alt="">` : icon('sale')}<div><span class="muted small">关于这个商品</span><b>${esc(p.title)}</b>${p.price != null ? `<span>${money(p.price)}${nego(p) ? '（可议价）' : ''}</span>` : ''}</div></a>`; }
  if (ctx?.business_id) { const { data: b } = await sb.from('linli_businesses').select('id,name').eq('id', ctx.business_id).maybeSingle(); if (b) ctxHtml = `<a class="chat-ctx" href="#/b/${b.id}">${icon('store')}<div><span class="muted small">联系商家</span><b>${esc(b.name)}</b></div></a>`; }
  $('#chatMain').innerHTML = `<header class="chat-head"><button type="button" class="iconbtn back-btn" data-back="/messages" aria-label="返回">${icon('left')}</button><a href="#/u/${otherId}">${avatar(other, otherId, 'sm')}</a>
      <div><b>${esc(other.nickname || '邻居')}</b><span class="muted small">${esc(areaName(other.neighborhood))}</span></div></header>
    ${ctxHtml}<div class="chat-thread" id="thread"></div>
    <div class="dm-rec" id="dmRec" hidden></div>
    <form class="chat-send" id="chatForm">${canRecord() ? `<button type="button" class="dm-ic" id="dmMic" aria-label="发语音">${icon('mic')}</button>` : ''}
      <textarea id="chatText" rows="1" maxlength="2000" placeholder="写私信…"></textarea><button type="button" class="dm-hold" id="dmHold" data-noconv hidden></button>
      <button type="button" class="dm-ic" id="dmPlus" aria-label="发照片或位置" aria-expanded="false" aria-controls="dmPanel">${icon('plus')}</button><button class="btn" id="chatBtn">发送</button></form>
    <div class="dm-panel" id="dmPanel" hidden><button type="button" data-p="pic"><i>${icon('photo')}</i>照片</button>${matchMedia('(pointer:coarse)').matches ? `<button type="button" data-p="cam"><i>${icon('camera')}</i>拍照</button>` : ''}<button type="button" data-p="loc"><i>${icon('pin')}</i>位置</button></div>
    <input type="file" id="dmPic" accept="image/*" multiple hidden><input type="file" id="dmCam" accept="image/*" capture="environment" hidden>`;
  const kit = { esc, icon, openSheet }, thread = $('#thread'), here2 = () => currentPath() === '/messages/' + otherId && thread.isConnected;
  const rows = new Map(), urls = new Map(); // 已经画好的消息；文件的临时地址（一小时有效）
  const urlOf = (path) => { const u = urls.get(path); return u && u.until > Date.now() ? u.url : ''; };
  async function sign(paths) {
    const need = [...new Set(paths)].filter((p) => !(urls.get(p)?.until > Date.now() + 6e5)); if (!need.length) return;
    const { data } = await sb.storage.from(DM_BUCKET).createSignedUrls(need, 3600);
    for (const x of data || []) if (x.signedUrl) urls.set(x.path, { url: x.signedUrl, until: Date.now() + 35e5 });
  }
  function showPic(b) {
    const img = b.querySelector('img'), u = urlOf(b.dataset.path); if (!u || img.getAttribute('src')) return;
    img.onload = () => { img.hidden = false; }; img.onerror = () => { b.classList.add('bad'); }; img.src = u;
  }
  let stick = true; // 本来就在最下面：键盘、录音条弹出来时跟着往上，最后一条不被挡住
  const bottom = () => { thread.scrollTop = thread.scrollHeight; stick = true; };
  thread.addEventListener('scroll', () => { stick = thread.scrollHeight - thread.scrollTop - thread.clientHeight < 60; }, { passive: true });
  new ResizeObserver(() => { if (stick) bottom(); }).observe(thread);
  thread.onclick = async (e) => {
    const pic = e.target.closest('.dm-pic[data-path]'), v = e.target.closest('[data-voice]'), loc = e.target.closest('.dm-loc');
    if (pic) { const all = [...thread.querySelectorAll('.dm-pic[data-path]')].filter((b) => urlOf(b.dataset.path)); if (all.includes(pic)) openViewer(all.map((b) => urlOf(b.dataset.path)), all.indexOf(pic)); }
    if (v) { if (!urlOf(v.dataset.voice)) await sign([v.dataset.voice]); const u = urlOf(v.dataset.voice), bad = () => toast('这条语音现在放不出来，请检查网络后再试'); if (u) playVoice(v, u, bad); else bad(); }
    if (loc) { const m = rows.get(+loc.closest('.msg').dataset.id)?.m; if (m) showLocation(m.media, kit); }
  };
  thread.addEventListener('error', (e) => { if (e.target.closest?.('.dm-map')) e.target.remove(); }, true); // 地图图片没打开：只留底色和标记
  const drawThread = async () => {
    if (!here2()) return false;
    const { data: got } = await sb.from('linli_messages').select(MSG_FIELDS).or(`and(sender_id.eq.${meId()},recipient_id.eq.${otherId}),and(sender_id.eq.${otherId},recipient_id.eq.${meId()})`).order('created_at', { ascending: false }).limit(300);
    if (!here2()) return false; if (!got) return true; // 网络断了：已经显示的不动，下次再取
    const data = got.reverse(), t = thread;
    const atBottom = t.scrollHeight - t.scrollTop - t.clientHeight < 60;
    // 只加新的，旧的不重画：正在听的语音不会断，照片不会闪
    for (const m of data) {
      let r = rows.get(m.id);
      if (!r) {
        const el = document.createElement('div'); el.className = `msg ${m.sender_id === meId() ? 'me' : ''}`; el.dataset.id = m.id;
        el.innerHTML = dmHTML(m, kit) + '<span></span>'; r = { el, m }; rows.set(m.id, r);
        t.insertBefore(el, t.querySelector('.msg.wait'));
      }
      const s = timeAgo(m.created_at) + (m.sender_id === meId() && m.read_at ? ' · 已读' : ''), sp = r.el.lastElementChild; if (r.s !== s) sp.textContent = r.s = s;
    }
    const hi = t.querySelector('.dm-hi'); if (data.length) hi?.remove(); else if (!hi && !t.querySelector('.msg')) t.innerHTML = `<p class="muted dm-hi" style="text-align:center">给 ${esc(other.nickname || '邻居')} 打个招呼吧 👋</p>`;
    if (atBottom || !drawThread.done) bottom();
    drawThread.done = true;
    sign(data.map((m) => m.media?.path).filter(Boolean)).then(() => t.querySelectorAll('.dm-pic[data-path]').forEach(showPic));
    const unread = data.filter((m) => m.recipient_id === meId() && !m.read_at).map((m) => m.id);
    if (unread.length) { await sb.from('linli_messages').update({ read_at: new Date().toISOString() }).in('id', unread); refreshBadges(); }
    return true;
  };
  markPhone(otherId, $('#chatMain .chat-head .muted'));
  await drawThread(); if (!here2()) return;
  const tick = async () => { if (await drawThread()) setTimeout(tick, 8000); };
  setTimeout(tick, 8000);
  const sendRow = async (more) => {
    const row = { recipient_id: otherId, ...more };
    if (ctx && !sessionStorage.getItem('dmCtxSent')) { row.post_id = ctx.post_id || null; row.business_id = ctx.business_id || null; }
    const { error } = await gated(() => sb.from('linli_messages').insert(row));
    if (!error) sessionStorage.removeItem('dmCtx');
    return error;
  };
  // 照片、语音、位置：先在聊天里显示“发送中”，没发出去可以点一下重发。一条一条发，顺序不会乱
  let line = Promise.resolve();
  function post(m, file) {
    const el = document.createElement('div'); el.className = 'msg me wait'; el.innerHTML = dmHTML({ ...m, media: { path: 'x', ...m.media } }, kit) + '<span></span>';
    el.querySelectorAll('[data-path],[data-voice]').forEach((x) => { x.removeAttribute('data-path'); x.removeAttribute('data-voice'); });
    let local = ''; if (m.kind === 'image') { local = URL.createObjectURL(file); const i = el.querySelector('img'); i.src = local; i.hidden = false; }
    thread.querySelector('.dm-hi')?.remove(); thread.append(el); bottom();
    const note = el.lastElementChild; let path = '';
    const go = async () => {
      note.textContent = '发送中…'; el.classList.remove('fail');
      let error = null;
      try {
        if (file && !path) {
          const p = `${meId()}/${otherId}/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${m.kind === 'voice' ? audioExt(file.type) : (file.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg')}`;
          ({ error } = await sb.storage.from(DM_BUCKET).upload(p, file, { contentType: file.type, cacheControl: '3600', upsert: false }));
          if (!error) path = p; else if (/row-level|policy/i.test(error.message)) error = new Error('msg not blocked');
        }
        if (!error) error = await sendRow({ kind: m.kind, body: m.body, media: path ? { ...m.media, path } : m.media });
      } catch (e) { error = e; }
      if (!error) { el.remove(); drawThread.done = false; await drawThread(); if (local) setTimeout(() => URL.revokeObjectURL(local), 1000); return; }
      el.classList.add('fail'); note.innerHTML = '<button type="button" class="plain">没发出去，点这里重发</button>'; toast(zhError(error));
      note.firstElementChild.onclick = () => { line = line.then(go); };
    };
    line = line.then(go);
  }
  async function sendPics(files) {
    const l = [...files].filter((f) => /^image\//.test(f.type) || /\.(heic|heif|jpe?g|png|webp|gif)$/i.test(f.name)); if (l.length > 9) toast('一次最多发 9 张');
    for (const f of l.slice(0, 9)) {
      const b = await shrink(f, 1600, 0.82), [, w, h] = (b.size2 || '').match(/_(\d+)x(\d+)/) || [];
      if (!/^image\/(jpeg|png|webp|gif)$/.test(b.type)) { toast('这张照片打不开，请换一张'); continue; }
      if (b.size > 10485760) { toast('这张照片太大了，请换一张'); continue; }
      if (here2()) post({ kind: 'image', body: '[图片]', media: { w: +w || 0, h: +h || 0 } }, b);
    }
  }
  const ta = $('#chatText'), form = $('#chatForm'), panel = $('#dmPanel'), plus = $('#dmPlus'), mic = $('#dmMic'), hold = $('#dmHold');
  const fit = () => form.classList.toggle('has', !!ta.value.trim()), openPanel = (on) => { panel.hidden = !on; plus.setAttribute('aria-expanded', on); form.classList.toggle('open', on); if (on) ta.blur(); };
  plus.onclick = () => openPanel(panel.hidden); ta.addEventListener('focus', () => openPanel(false)); ta.addEventListener('input', fit);
  panel.querySelectorAll('[data-p]').forEach((b) => b.onclick = () => { openPanel(false); if (b.dataset.p === 'pic') $('#dmPic').click(); else if (b.dataset.p === 'cam') $('#dmCam').click(); else pickLocation({ ...kit, send: (x) => post({ kind: 'location', body: `[位置] ${x.name}`, media: x }) }); });
  for (const id of ['#dmPic', '#dmCam']) $(id).onchange = (e) => { const l = [...e.target.files]; e.target.value = ''; sendPics(l); };
  ta.addEventListener('paste', (e) => { const l = [...(e.clipboardData?.files || [])]; if (l.length) { e.preventDefault(); sendPics(l); } });
  if (mic) {
    const voice = bindVoice({ hold, box: $('#dmRec'), toast, send: (blob, sec) => post({ kind: 'voice', body: `[语音] ${sec} 秒`, media: { sec } }, blob) });
    const setMic = (on) => { hold.hidden = !on; ta.hidden = on; form.classList.toggle('voice', on); mic.innerHTML = icon(on ? 'keyboard' : 'mic'); mic.setAttribute('aria-label', on ? '改成打字' : '发语音'); };
    mic.onclick = async () => {
      if (!hold.hidden) { voice.cancel(); setMic(false); return ta.focus(); }
      if (!await canMic()) return toast('这个版本的 App 还不能发语音，更新 App 后就可以了');
      openPanel(false); setMic(true);
    };
    const leave = () => { voice.cancel(); stopVoice(); };
    const gone = () => { if (!here2()) { leave(); removeEventListener('hashchange', gone); document.removeEventListener('visibilitychange', hide); } }, hide = () => { if (document.hidden) leave(); };
    addEventListener('hashchange', gone); document.addEventListener('visibilitychange', hide);
  }
  ta.focus();
  ta.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('#chatForm').requestSubmit(); } };
  $('#chatForm').onsubmit = async (e) => {
    e.preventDefault();
    const btn = $('#chatBtn'), body = ta.value.trim(); if (!body || btn.disabled) return; // 连按回车也只发一次
    btn.disabled = true;
    const error = await sendRow({ body });
    btn.disabled = false;
    if (error) return toast(zhError(error));
    ta.value = ''; fit(); drawThread.done = false; await drawThread();
  };
}

// ================= 通知 =================
// 消息页的分类：每一类只显示对应的通知，看过哪一类才算已读哪一类
const NOTE_KIND = { comment: ['comment', 'reply'], like: ['reaction', 'fave', 'comment_like', 'follow'], event: ['rsvp'] };
const noteKind = (t) => Object.keys(NOTE_KIND).find((k) => NOTE_KIND[k].includes(t)) || 'system';
const INBOX = [['dm', '私信', '/messages'], ['all', '全部通知', '/notifications'], ['comment', '评论与回复', '/notifications/comment'], ['like', '赞和关注', '/notifications/like'], ['event', '活动', '/notifications/event'], ['system', '系统', '/notifications/system']];
const inboxTabs = (on) => `<div class="tabs inbox-tabs" role="tablist">${INBOX.map(([k, l, p]) => `<a role="tab" href="#${p}" data-k="${k}" aria-selected="${k === on}" class="${k === on ? 'on' : ''}">${l}<i hidden></i></a>`).join('')}</div>`;
function drawInboxCounts() {
  const c = state.unread; if (!c) return;
  document.querySelectorAll('.inbox-tabs [data-k]').forEach((a) => { const n = a.dataset.k === 'dm' ? c.dm : a.dataset.k === 'all' ? 0 : c[a.dataset.k] || 0, i = a.querySelector('i'); i.hidden = !n; i.textContent = n > 99 ? '99+' : n || ''; });
}
function guestInbox(on) {
  $('#view').innerHTML = inboxTabs(on) + emptyHTML('登录后可以收发私信', '有人回复、点赞，或想买你的闲置，也会在这里告诉你。', '<button class="btn small" id="giGo">登录 / 注册</button>');
  $('#giGo').onclick = () => askLogin('登录后可以收发私信');
}
async function renderNotifications(kind = 'all') {
  if (!state.session) return guestInbox(kind);
  const v = $('#view'), here = currentPath();
  v.innerHTML = inboxTabs(kind) + '<div id="nList">' + skeleton('row', 6) + '</div>'; drawInboxCounts();
  { const t = v.querySelector('.tabs'), a = t.querySelector('.on'); if (a) t.scrollLeft = a.offsetLeft - (t.clientWidth - a.offsetWidth) / 2; }
  const { data: all, error } = await sb.from('linli_notifications').select('id,type,read_at,created_at,post_id,business_id,event_id,group_id,' + (state.social ? 'comment_id,linli_comments(content),' : '') + 'actor:linli_profiles!linli_notifications_actor_id_fkey(id,nickname,avatar_url),linli_posts(title),linli_businesses(name),linli_events(title),linli_groups(name)')
    .eq('user_id', meId()).order('created_at', { ascending: false }).limit(100);
  const box = $('#nList'); if (!box || currentPath() !== here) return;
  if (error) return loadFailed(error);
  const data = kind === 'all' ? all : all.filter((n) => noteKind(n.type) === kind);
  const text = (n) => {
    const t = (s) => `「${esc((s || '').slice(0, 24))}」`;
    if (n.type === 'comment') return [`评论了你的帖子${t(n.linli_posts?.title)}`, `#/post/${n.post_id}`, 'comment'];
    if (n.type === 'reply') return [`回复了你：${esc(plain(parseReply(n.linli_comments?.content).text).slice(0, 60))}`, `#/post/${n.post_id}`, 'comment'];
    if (n.type === 'comment_like') return [`赞了你的评论${t(plain(parseReply(n.linli_comments?.content).text))}`, `#/post/${n.post_id}`, 'heart'];
    if (n.type === 'follow') return ['关注了你', `#/u/${n.actor?.id}`, 'user'];
    if (n.type === 'reaction') return [`赞了你的帖子${t(n.linli_posts?.title)}`, `#/post/${n.post_id}`, 'heart'];
    if (n.type === 'fave') return [`收藏了你的商家${t(n.linli_businesses?.name)}`, `#/b/${n.business_id}`, 'store'];
    if (n.type === 'group_request') return [`申请加入你管理的小组${t(n.linli_groups?.name)}`, `#/g/${n.group_id}/manage`, 'groups'];
    if (n.type === 'group_approved') return [`批准你加入小组${t(n.linli_groups?.name)}`, `#/g/${n.group_id}`, 'groups'];
    if (n.type === 'claim_ok') return [`你认领的商家${t(n.linli_businesses?.name)}已通过审核，点这里确认一下资料`, `#/b/${n.business_id}/edit`, 'store'];
    if (n.type === 'claim_no') return [`你对${t(n.linli_businesses?.name)}的认领申请没有通过，如有疑问可以再提交一次`, `#/b/${n.business_id}`, 'store'];
    if (n.type === 'rsvp') return [`对你的活动${t(n.linli_events?.title)}感兴趣`, `#/e/${n.event_id}`, 'events'];
    return ['给你发了私信', `#/messages/${n.actor?.id}`, 'chat'];
  };
  const none = { all: ['暂时没有通知', '有人回复、点赞或收藏时，会在这里告诉你。'], comment: ['还没有评论', '发一条帖子，听听邻居怎么说。'], like: ['还没有赞、收藏和关注', ''], event: ['还没有活动消息', '你发起的活动有人感兴趣时，会出现在这里。'], system: ['没有系统通知', '小组审批、商家认领的结果会出现在这里。'] }[kind] || ['暂时没有通知', ''];
  box.innerHTML = data.length ? data.map((n) => { const [s, href, ic] = text(n);
    return `<a class="notif ${n.read_at ? '' : 'new'}" href="${href}" ${n.comment_id ? `data-cid="${n.comment_id}"` : ''}><span class="nav-av">${avatar(n.actor, n.actor?.id, 'sm')}<i>${icon(ic, 's')}</i></span>
      <div><p><b>${esc(n.actor?.nickname || (/^claim/.test(n.type) ? '邻里圈' : '邻居'))}</b> ${s}</p><span class="p-meta">${timeAgo(n.created_at)}</span></div></a>`; }).join('') + `<p class="list-end"><button class="plain small" id="nClear">清空${kind === 'all' ? '全部通知' : '这一类通知'}</button></p>`
    : emptyHTML(...none);
  box.querySelectorAll('[data-cid]').forEach((a) => a.onclick = () => { state.focusC = +a.dataset.cid; });
  const unread = data.filter((n) => !n.read_at).map((n) => n.id);
  if (unread.length) { await sb.from('linli_notifications').update({ read_at: new Date().toISOString() }).in('id', unread); refreshBadges(); }
  const c = $('#nClear'); if (c) c.onclick = async () => {
    if (!confirm(T('确定清空吗？清空后不能恢复。'))) return;
    const q = sb.from('linli_notifications').delete().eq('user_id', meId()); const { error: e2 } = await (kind === 'all' ? q : q.in('id', data.map((n) => n.id)));
    if (e2) toast(zhError(e2)); else renderNotifications(kind);
  };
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
    if (!confirm(T('确定删除这个推广活动吗？'))) return;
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
  state.blocked = new Set(); state.follows = new Set(); state.isAdmin = false;
  if (!state.session) return;
  const [{ data: bl }, { data: adm }, { data: sv }] = await Promise.all([
    sb.from('linli_blocks').select('blocked_id').eq('blocker_id', meId()),
    sb.rpc('linli_is_admin'),
    sb.from('linli_saved_posts').select('post_id').eq('user_id', meId()).limit(1000),
  ]);
  state.saved = new Set((sv || []).map((x) => x.post_id));
  state.blocked = new Set((bl || []).map((x) => x.blocked_id));
  state.isAdmin = adm === true;
  await settingsReady;
  if (state.social && state.session) state.follows = new Set(((await sb.from('linli_follows').select('followed_id').eq('follower_id', meId()).order('id', { ascending: false }).limit(1000)).data || []).map((x) => x.followed_id));
}
const follows = (uid) => !!state.follows?.has(uid);
async function setFollow(uid, on) {
  if (!state.session) { askLogin('登录后就能关注邻居', { act: 'follow', id: uid }); return false; }
  const { error } = on ? await sb.from('linli_follows').insert({ followed_id: uid }) : await sb.from('linli_follows').delete().eq('follower_id', meId()).eq('followed_id', uid);
  if (error && error.code !== '23505') { toast(zhError(error)); return false; }
  on ? state.follows.add(uid) : state.follows.delete(uid);
  for (const k of lists.keys()) if (k.startsWith('home:follow')) lists.delete(k);
  toast(on ? '已关注，首页选“关注”就能看到 TA 的新帖子' : '已取消关注'); return true;
}
const followBtn = (uid, cls = 'btn small') => `<button class="${cls} ${follows(uid) ? 'ghost' : ''}" data-follow="${uid}" aria-pressed="${follows(uid)}">${follows(uid) ? '已关注' : '关注'}</button>`;
function bindFollow(root, after) {
  root.querySelectorAll('[data-follow]').forEach((b) => b.onclick = async () => {
    const uid = b.dataset.follow, on = !follows(uid); if (b.disabled) return; b.disabled = true;
    const ok = await setFollow(uid, on); b.disabled = false; if (!ok) return;
    b.classList.toggle('ghost', on); b.setAttribute('aria-pressed', on); b.textContent = T(on ? '已关注' : '关注'); after?.(uid, on);
  });
}
const personRow = (p) => `<div class="pp-row"><a href="#/u/${p.id}">${avatar(p, p.id)}<span><b>${esc(p.nickname)}</b><small>${esc(areaName(p.neighborhood))}</small></span></a>${p.id === meId() ? '' : followBtn(p.id)}</div>`;
// 我关注的邻居 / 关注我的邻居（只有自己看得到）
async function renderFollowing(kind = 'following') {
  if (!state.session) return needLogin();
  if (!state.social) return redirect('/u/' + meId());
  const v = $('#view'), here = currentPath(), mine = kind === 'following';
  v.innerHTML = `<div class="tabs ppl-tabs" role="tablist">${[['following', '我关注的'], ['followers', '关注我的']].map(([k, l]) => `<a role="tab" href="#/${k}" data-k="${k}" aria-selected="${k === kind}" class="${k === kind ? 'on' : ''}">${l}</a>`).join('')}</div><div id="ppl">${skeleton('row', 5)}</div>`;
  v.querySelectorAll('.tabs a').forEach((a) => a.onclick = (e) => { e.preventDefault(); redirect('/' + a.dataset.k); });
  const who = mine ? 'followed' : 'follower';
  const { data, error } = await sb.from('linli_follows').select(`id,who:linli_profiles!linli_follows_${who}_id_fkey(id,nickname,avatar_url,neighborhood)`).eq(mine ? 'follower_id' : 'followed_id', meId()).order('id', { ascending: false }).limit(500);
  if (currentPath() !== here) return; if (error) return loadFailed(error);
  const l = data.map((x) => x.who).filter((x) => x && !isBlocked(x.id));
  $('#ppl').innerHTML = (l.length ? l.map(personRow).join('') : mine ? emptyHTML('还没有关注邻居', '点开邻居的头像，再点“关注”，就能在首页看到 TA 的新帖子。', '<a class="btn small ghost" href="#/">去首页看看</a>') : emptyHTML('还没有人关注你', '多分享身边的事，邻居会慢慢认识你。', '<a class="btn small" href="#/new/life">分享生活</a>'))
    + '<p class="list-end">关注名单只有你自己看得到</p>';
  bindFollow($('#ppl'));
}
// 网站功能开关（管理后台 → 功能开关）。读不到时按“关闭”处理。
// 新功能（评论互动、关注、商家相册）要等数据库升级后才显示：升级时会写入 social 这个开关
let settled; const settingsReady = new Promise((r) => { settled = r; });
async function loadSettings() {
  try {
    const { data } = await Promise.race([sb.from('linli_settings').select('key,value'), sleep(4000).then(() => ({ data: null }))]);
    const m = Object.fromEntries((data || []).map((r) => [r.key, r.value]));
    state.watchOn = m.watch_enabled === true; state.social = m.social === true; state.fastShare = m.fast_share === true; state.phoneGate = m.phone_gate;
    state.mapGoogle = m.map_google === true; state.gmapsKey = typeof m.google_maps_key === 'string' ? m.google_maps_key : '';
  } catch { state.watchOn = false; state.mapGoogle = false; }
  settled(); setMapProvider({ google: state.mapGoogle, key: state.gmapsKey });
}
const isBlocked = (uid) => !!state.blocked?.has(uid);
function openReport(type, targetId, targetUser, snapshot) {
  if (!state.session) return askLogin('登录后就能举报');
  const m = document.createElement('div');
  m.className = 'modal-bg';
  m.innerHTML = `<div class="rmodal card"><div class="row" style="justify-content:space-between;align-items:center"><h3 style="margin:0">举报</h3><button class="iconbtn" data-x aria-label="关闭">✕</button></div>
    <p class="muted small" style="margin:6px 0 12px">你的举报是匿名的，对方不会知道是谁举报的。</p>
    <div class="rp-list">${REPORT_REASONS.map((r, i) => `<label class="rp"><input type="radio" name="rpR" value="${r}" ${i === 0 ? 'checked' : ''}> ${r}</label>`).join('')}</div>
    <textarea id="rpD" maxlength="1000" placeholder="补充说明（可选）" style="margin-top:10px;min-height:70px"></textarea>
    ${targetUser && targetUser !== meId() ? `<label class="rp" style="margin-top:6px"><input type="checkbox" id="rpBlock"> 同时屏蔽这个人</label>` : ''}
    <div class="row" style="justify-content:flex-end;margin-top:12px;gap:8px"><button class="btn gray" data-x>取消</button><button class="btn" id="rpGo">提交举报</button></div></div>`;
  document.body.append(m); pushOverlay();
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
  state.blocked.add(uid); state.follows?.delete(uid);
  toast(quiet ? '已举报并屏蔽' : '已屏蔽，可以在"设置 → 屏蔽名单"里取消');
  nav.back = false; lists.clear(); route();
}
async function unblockUser(uid) {
  const { error } = await sb.from('linli_blocks').delete().eq('blocker_id', meId()).eq('blocked_id', uid);
  if (error) return toast(zhError(error));
  state.blocked.delete(uid); toast('已取消屏蔽');
}
async function renderBlocked() {
  if (!state.session) return needLogin();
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
  const plain = withoutPics(p.content).replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '$1').replace(/https?:\/\/\S+/g, '').replace(/来源：[\s\S]*$/, '').replace(/\s+/g, ' ').trim();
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
  const topicOpts = (cur) => ['<option value="">（不选话题）</option>'].concat(TOPICS.concat(LOCAL_TOPICS).filter((v, i, a) => a.indexOf(v) === i).map((t) => `<option ${t === cur ? 'selected' : ''}>${esc(t)}</option>`)).join('');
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
      ${ro ? ((d.image_urls || []).length ? `<div class="dr-imgs">${d.image_urls.map((u) => `<img src="${esc(u)}" alt="">`).join('')}</div>` : '') : '<div class="field"><label>图片 <span class="muted small">（最多 6 张，按这里的顺序显示）</span></label><div class="cp-pics" data-pics></div></div>'}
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
    const files = [...(d.image_urls || [])], pics = el.querySelector('[data-pics]'), redraw = pics && photoGrid(pics, files, 6, '加图片', null, el.querySelector('[data-f=content]'));
    const vals = () => { const o = {}; el.querySelectorAll('[data-f]').forEach((f) => { o[f.dataset.f] = f.value.trim() || null; }); o.title = o.title || ''; o.content = o.content || ''; return o; };
    const save = async () => {
      const v = vals();
      if (!v.title || !v.content) { toast('标题和正文不能空'); return false; }
      if (!v.neighborhood) { toast('请填地区'); return false; }
      try { for (let i = 0; i < files.length; i++) if (typeof files[i] !== 'string') { toast(`正在传图片 ${i + 1}/${files.length}`); files[i] = await uploadImage(files[i]); } } catch (x) { toast(zhError(x)); return false; }
      v.image_urls = [...files]; redraw?.();
      const { error: e } = await sb.from('linli_post_drafts').update({ ...v, updated_at: new Date().toISOString() }).eq('id', d.id);
      if (e) { toast(zhError(e)); return false; } Object.assign(d, v); return true;
    };
    const act = (a) => el.querySelector(`[data-a="${a}"]`);
    let busy = false; // 传图片要几秒，这时候不能重复点
    const once = (f) => async () => { if (busy) return; busy = true; try { await f(); } finally { busy = false; } };
    if (act('save')) act('save').onclick = once(async () => { if (await save()) toast('已保存'); });
    if (act('drop')) act('drop').onclick = async () => { if (!confirm(T('放弃这篇草稿？以后还可以在「已放弃」里找回来。'))) return; await sb.from('linli_post_drafts').update({ status: 'discarded' }).eq('id', d.id); el.remove(); toast('已放弃'); };
    if (act('back')) act('back').onclick = async () => { await sb.from('linli_post_drafts').update({ status: 'draft' }).eq('id', d.id); el.remove(); toast('已放回待发布'); };
    if (act('wx')) act('wx').onclick = () => copyWechat(wechatText({ ...d, id: d.post_id }, d.wechat_text));
    if (act('pub')) act('pub').onclick = once(async () => {
      if (!(await save())) return;
      if (!confirm(T('确定发布？发布后所有人都能看到这篇帖子。'))) return;
      const { data: pid, error: e } = await sb.rpc('linli_publish_draft', { did: d.id });
      if (e) return toast(zhError(e));
      d.post_id = pid; d.status = 'published';
      el.querySelector('.row:last-child').innerHTML = `<b class="ok-txt">✓ 已发布</b><button class="btn small" data-a="wx2">复制微信文字</button><a class="btn small ghost" href="#/post/${pid}">查看帖子</a>`;
      el.querySelectorAll('[data-f]').forEach((f) => f.disabled = true);
      el.querySelector('[data-a="wx2"]').onclick = () => copyWechat(wechatText({ ...d, id: pid }, d.wechat_text));
      el.querySelector('[data-pics]')?.closest('.field').remove(); lists.clear();
      toast('已发布！点「复制微信文字」去群里分享');
    });
  });
}

async function renderAdmin(tab = 'overview') {
  if (!state.session) return needLogin();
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
    <div id="admBody">${skeleton('row', 3)}</div>`;
  const body = $('#admBody'), bar = $('#view .adm-tabs'), cur = bar.querySelector('.on'); if (cur) bar.scrollLeft = cur.offsetLeft - (bar.clientWidth - cur.offsetWidth) / 2;
  if (tab === 'features') {
    await loadSettings();
    body.innerHTML = `<div class="card adm-card"><div class="row" style="justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
      <div><b>邻里守望（紧急求助、事件追踪、声援）</b><p class="muted small" style="margin:4px 0 0">关闭时：导航、顶栏“紧急帮助”、首页介绍和菜单里都看不到，访问链接会回到首页。打开后所有人立即可见。</p></div>
      <label class="row" style="gap:8px;align-items:center;cursor:pointer"><input type="checkbox" id="ftWatch" ${state.watchOn ? 'checked' : ''} style="width:22px;height:22px"> <b id="ftWatchTxt">${state.watchOn ? '已开启' : '已关闭'}</b></label></div>
      <p class="muted small" style="margin-top:10px">管理员关闭时也可以先 <a href="#/watch">预览</a>。</p></div>
    ${state.phoneGate ? `<div class="card adm-card"><b>手机短信验证</b>
      <p class="muted small" style="margin:4px 0 10px">发二手或求助、第一次私信陌生人、发起活动、认领或添加店铺之前，要验证一次手机号。每验证一个人大约 7 到 8 美分。</p>
      ${[['off', '关闭', '谁都不用验证'], ['test', '只有我测试', '只有管理员会被要求验证，其他人没有变化'], ['on', '对所有人打开', '管理员不用验证']].map(([k, l, d]) => `<label class="row" style="gap:8px;align-items:center;flex-wrap:nowrap;cursor:pointer;margin-bottom:6px"><input type="radio" name="ftPhone" value="${k}" ${state.phoneGate === k ? 'checked' : ''} style="width:20px;height:20px;flex:none"> <span><b>${l}</b><span class="muted small">　${d}</span></span></label>`).join('')}</div>` : ''}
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
    body.querySelectorAll('[name=ftPhone]').forEach((i) => i.onchange = async () => {
      const k = i.value, back = () => { body.querySelector(`[name=ftPhone][value="${state.phoneGate}"]`).checked = true; };
      if (!confirm(T({ on: '确定对所有人打开手机验证吗？每验证一个人都会产生短信费。', test: '确定打开测试吗？只有管理员会被要求验证。', off: '确定关闭手机验证吗？' }[k]))) return back();
      const { error } = await sb.from('linli_settings').upsert({ key: 'phone_gate', value: k, updated_at: new Date().toISOString() });
      if (error) { back(); return toast('保存失败：' + zhError(error)); }
      state.phoneGate = k; toast('已保存');
    });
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
    const { data: every } = await sb.from('linli_reports').select('*, reporter:linli_profiles!linli_reports_reporter_id_fkey(nickname), target:linli_profiles!linli_reports_target_user_fkey(id,nickname)').order('status').order('created_at', { ascending: false }).limit(100);
    const st = { open: '待处理', resolved: '已处理', dismissed: '已忽略' };
    const want = state.admRep || 'open', data = (every || []).filter((r) => want === 'all' || r.status === want);
    const chips = `<div class="pillrow adm-chips">${[...Object.entries(st), ['all', '全部']].map(([k, l]) => `<button class="pill ${k === want ? 'on' : ''}" data-st="${k}">${l} ${(every || []).filter((r) => k === 'all' || r.status === k).length}</button>`).join('')}</div>`;
    body.innerHTML = chips + (data.length ? data.map((r) => `<div class="card adm-card ${r.status}" data-id="${r.id}">
      <div class="row" style="justify-content:space-between"><b>${TARGET_NAME[r.target_type]} · ${esc(r.reason)}</b><em class="st ${r.status === 'open' ? 'pending' : ''}">${st[r.status]}</em></div>
      <p class="muted small">举报人：${esc(r.reporter?.nickname || '邻居')} · ${timeAgo(r.created_at)}${r.target ? ` · 被举报：<a href="#/u/${r.target.id}">${esc(r.target.nickname)}</a>` : ''}</p>
      ${r.snapshot ? `<blockquote>${esc(r.snapshot)}</blockquote>` : ''}${r.details ? `<p>补充：${esc(r.details)}</p>` : ''}
      <div class="row adm-acts">${targetLink(r) ? `<a class="btn small gray" href="${targetLink(r)}">查看</a>` : ''}
        ${r.status === 'open' ? `${['post', 'comment', 'business', 'event'].includes(r.target_type) ? '<button class="btn small danger" data-a="del">删除内容</button>' : ''}
        <button class="btn small" data-a="ok">标记已处理</button><button class="btn small gray" data-a="ign">忽略</button>` : ''}</div></div>`).join('')
      : `<div class="card empty">${want === 'open' ? '没有待处理的举报，都处理完了。' : '这里还没有举报。'}</div>`);
    body.querySelectorAll('[data-st]').forEach((b) => b.onclick = () => { state.admRep = b.dataset.st; renderAdmin('reports'); });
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
      const ok = b.dataset.a === 'ok', live = el.querySelector('.st').classList.contains('active');
      if (!confirm(T(ok ? '确定通过吗？通过后广告马上开始展示。' : live ? '这条广告正在投放，确定停掉并改为不通过吗？' : '确定不通过这条广告吗？'))) return;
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
    let seq = 0, tm;
    body.innerHTML = `<div class="card adm-filters"><input type="search" id="apQ" placeholder="搜索标题或内容" aria-label="搜索帖子">
        <select id="apCat" class="fsel" aria-label="分类"><option value="">全部分类</option>${['动态', '求助', '二手', '商家推荐'].map((c) => `<option value="${c}">${catLabel(c)}</option>`).join('')}</select></div><p class="muted small" id="apN"></p><div class="card" id="apL"></div>`;
    const draw = async () => {
      const my = ++seq, k = $('#apQ').value.replace(/[%_,()"\\]/g, ' ').trim(), c = $('#apCat').value;
      let q = sb.from('linli_posts').select('id,title,content,created_at,hidden_at,user_id,category,neighborhood,linli_profiles!linli_posts_user_id_fkey(nickname)', { count: 'exact' });
      if (k) q = q.or(`title.ilike.%${k}%,content.ilike.%${k}%`); if (c) q = q.eq('category', c);
      const { data, error, count } = await q.order('created_at', { ascending: false }).limit(60), box = $('#apL'); if (my !== seq || !box) return;
      if (error) { box.innerHTML = `<div class="empty">${esc(zhError(error))}</div>`; return; }
      $('#apN').textContent = T(`共 ${(count || 0).toLocaleString()} 条${count > 60 ? '，下面是最近的 60 条，可以搜索找到其他的' : ''}`);
      box.innerHTML = data.map((p) => `<div class="adm-row" data-id="${p.id}"><div class="ar-tx"><a href="#/post/${p.id}"><b>${esc(p.title)}</b></a>
      <p class="muted small">${esc(p.linli_profiles?.nickname || '邻居')} · ${esc(catLabel(p.category))} · ${timeAgo(p.created_at)}${p.hidden_at ? ' · <b class="p-hid">已下架</b>' : ''}</p></div><button class="btn small ghost" data-wx>复制微信文字</button><button class="btn small ghost" data-hide>${p.hidden_at ? '重新发布' : '下架'}</button><button class="btn small danger" data-a="del">删除</button></div>`).join('') || '<div class="empty">没有找到帖子</div>';
      box.querySelectorAll('.adm-row').forEach((el) => {
        const p = data.find((x) => String(x.id) === el.dataset.id); el.querySelector('[data-wx]').onclick = () => copyWechat(wechatText(p));
        el.querySelector('[data-hide]').onclick = async (e) => { e.target.disabled = true; if (await setHidden(p.id, !p.hidden_at)) { toast(p.hidden_at ? '已重新发布' : '已下架，别人看不到了'); lists.clear(); return draw(); } e.target.disabled = false; };
        el.querySelector('[data-a]').onclick = async () => {
          if (!confirm(T(`确定删除「${(p.title || '').slice(0, 30)}」吗？删除后不能恢复。`))) return;
          const { error: e2 } = await adminDelete('post', p.id); if (e2) return toast(zhError(e2)); toast('已删除'); el.remove();
        };
      });
    };
    $('#apQ').oninput = () => { clearTimeout(tm); tm = setTimeout(draw, 300); }; $('#apCat').onchange = draw;
    return draw();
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
    const todo = [[openN, '条举报', 'reports'], [clN, '个商家认领', 'claims'], [adN, '条广告', 'ads'], [drN, '篇草稿', 'drafts']].filter(([n]) => n);
    body.innerHTML = `<section class="ov-todo"><b>${todo.length ? '等你处理' : '没有等着处理的事'}</b>${todo.map(([n, l, k]) => `<a href="#/admin/${k}"><span><b>${n}</b> ${l}</span>${icon('right', 's')}</a>`).join('')}</section>
      <div class="ov-grid">${stat(users.length, '注册邻居', '#/admin/users')}${stat(newW, '最近 7 天新加入', '#/admin/users')}${stat(activeM, '30 天内登录过', '')}
      ${stat(bizUsers, '商家用户', '#/admin/users')}${stat(bizN, '商家页面', '#/admin/biz')}${stat(posts, '帖子', '#/admin/posts')}
      ${stat(events, '活动', '')}${stat(openN || 0, '待处理举报', '#/admin/reports')}${stat(adN || 0, '待审核广告', '#/admin/ads')}</div>
      <div class="card ov-card"><b>各地区的邻居人数</b>${top.map(([r, n]) => `<a class="ov-bar" href="#/admin/users" data-r="${esc(r)}"><span>${esc(areaName(r))}</span><i style="width:${Math.max(4, n / max * 100)}%"></i><em>${n}</em></a>`).join('')}</div>`;
    body.querySelectorAll('.ov-bar').forEach((a) => a.onclick = () => sessionStorage.setItem('admRegion', a.dataset.r));
  }
  if (tab === 'users') {
    const { data: users, error } = await sb.rpc('linli_admin_users');
    if (error) { body.innerHTML = `<div class="card empty">${esc(zhError(error))}</div>`; return; }
    const ph = state.phoneGate ? new Map(((await sb.rpc('linli_admin_phones')).data || []).map((x) => [x.user_id, x.method])) : null;
    const regions = [...new Set(users.map((u) => u.neighborhood || '未填写'))].sort();
    const f = { q: '', type: '', region: sessionStorage.getItem('admRegion') || '', status: '' };
    sessionStorage.removeItem('admRegion');
    body.innerHTML = `<div class="card adm-filters">
        <input type="search" id="auQ" placeholder="搜索昵称或邮箱" aria-label="搜索邻居">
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
        <td class="small" data-l="邮箱">${esc(u.email || '')}</td><td data-l="地区">${esc(areaName(u.neighborhood) || '未填写')}</td>
        <td data-l="类别">${u.is_admin ? '<em class="st">管理员</em> ' : ''}${u.businesses > 0 ? `<em class="st active" title="${esc(u.business_names || '')}">商家 ${u.businesses}</em>` : '<span class="muted small">普通用户</span>'}</td>
        <td data-l="帖子">${u.posts}</td><td class="small" data-l="注册">${d(u.created_at)}</td><td class="small" data-l="最近登录">${u.last_sign_in_at ? timeAgo(u.last_sign_in_at) : '—'}</td>
        <td data-l="状态">${u.banned_at ? `<em class="st rejected" title="${esc(u.ban_reason || '')}">已封禁</em>` : u.reports ? `<em class="st pending">被举报 ${u.reports}</em>` : '<span class="muted small">正常</span>'}</td>
        <td>${u.is_admin ? '' : `<button class="btn small ${u.banned_at ? '' : 'gray'}" data-ban="${u.banned_at ? 0 : 1}">${u.banned_at ? '解封' : '封禁'}</button>`}${ph ? `<button class="btn small ghost" data-ph="${ph.has(u.id) ? 0 : 1}">${ph.has(u.id) ? '取消手机验证' : '手机验证通过'}</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="9" class="empty">没有符合条件的邻居</td></tr>';
      $('#auBody').querySelectorAll('[data-ph]').forEach((b) => b.onclick = async () => {
        const uid = b.closest('tr').dataset.id, pass = b.dataset.ph === '1', name = users.find((x) => x.id === uid).nickname;
        if (!confirm(T(pass ? `确定让「${name}」不用短信，直接通过手机验证吗？` : `确定取消「${name}」的手机验证吗？TA 以后要重新验证。`))) return;
        const { error: e } = await sb.rpc('linli_admin_set_phone', { target: uid, pass }); if (e) return toast(zhError(e));
        if (pass) ph.set(uid, 'manual'); else ph.delete(uid); toast('已保存'); draw();
      });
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
    const f = { q: '', own: '' }; let seq = 0;
    body.innerHTML = `<div class="card adm-filters"><input type="search" id="abQ" placeholder="搜索店名或电话" aria-label="搜索商家">
        <select id="abOwn" class="fsel" aria-label="认领状态"><option value="">全部商家</option><option value="1">有店主的</option><option value="0">待认领的</option></select></div>
      <p class="muted small" id="abCount"></p><div class="card adm-table-wrap" id="abList"></div>`;
    const draw = async () => {
      const my = ++seq, k = f.q.replace(/[%_,()"\\]/g, ' ').trim();
      let q = sb.from('linli_businesses').select('id,name,categories,category,neighborhood,phone,views,created_at,owner_id,linli_profiles!linli_businesses_owner_id_fkey(nickname),linli_business_faves(count)', { count: 'exact' });
      if (k) q = q.or(`name.ilike.%${k}%,phone.ilike.%${k}%`);
      if (f.own) q = f.own === '1' ? q.not('owner_id', 'is', null) : q.is('owner_id', null);
      const { data, error, count } = await q.order('created_at', { ascending: false }).order('id', { ascending: false }).limit(100);
      const box = $('#abList'); if (my !== seq || !box) return;
      if (error) { box.innerHTML = `<div class="empty">${esc(zhError(error))}</div>`; return; }
      $('#abCount').textContent = T(`共 ${(count || 0).toLocaleString()} 家${count > 100 ? '，下面是最近的 100 家，可以搜索店名找到其他的' : ''}`);
      box.innerHTML = `<table class="adm-table"><thead><tr><th>商家</th><th>类别</th><th>地区</th><th>店主</th><th>浏览</th><th>收藏</th><th>创建时间</th><th></th></tr></thead><tbody>
      ${data.map((b) => `<tr data-id="${b.id}"><td><a href="#/b/${b.id}"><b>${esc(b.name)}</b></a></td><td class="small" data-l="类别">${esc((b.categories?.length ? b.categories.slice(0, 2) : [b.category || '']).join('、'))}</td>
        <td data-l="地区">${esc(areaName(b.neighborhood))}</td><td data-l="店主">${b.owner_id ? `<a href="#/u/${b.owner_id}">${esc(b.linli_profiles?.nickname || '')}</a>` : '<span class="muted">待认领</span>'}</td><td data-l="浏览">${b.views}</td><td data-l="收藏">${b.linli_business_faves?.[0]?.count || 0}</td>
        <td class="small" data-l="创建">${new Date(b.created_at).toLocaleDateString('zh-CN')}</td><td><button class="btn small danger" data-del>删除</button></td></tr>`).join('') || '<tr><td colspan="8" class="empty">没有找到商家</td></tr>'}</tbody></table>`;
      box.querySelectorAll('[data-del]').forEach((b) => b.onclick = async () => {
        const tr = b.closest('tr'); if (!confirm(T(`确定删除「${tr.querySelector('b').textContent}」这个商家页面吗？删除后不能恢复。`))) return;
        const { error: e2 } = await adminDelete('business', tr.dataset.id);
        if (e2) return toast(zhError(e2)); toast('已删除'); tr.remove();
      });
    };
    let tm; $('#abQ').oninput = () => { f.q = $('#abQ').value; clearTimeout(tm); tm = setTimeout(draw, 300); };
    $('#abOwn').onchange = () => { f.own = $('#abOwn').value; draw(); };
    return draw();
  }
}

// ================= 路由 =================
// 邻里守望页面：不放广告，右栏换成求助信息
function renderWatchPage(h) {
  const deps = { state, view: $('#view'), T, toast, rerender: () => { if (currentPath() === h) renderWatchPage(h); } };
  $('#rightbar').innerHTML = watchRightbar(deps);
  return showWatch(h, deps).catch((e) => { console.warn('守望页面加载失败', e); $('#view').innerHTML = '<div class="card empty">页面加载失败。紧急情况请拨打 911，或打开 <a href="help.html">简易求助页</a>。</div>'; });
}
// 页面没有加载出来：说清楚，给一个重试按钮，不留空白也不卡住
function loadFailed(e) {
  console.warn('页面加载失败', e);
  $('#view').innerHTML = `<div class="empty"><h3>没有加载出来</h3><p>${/fetch|network|load failed|timeout/i.test(e?.message || '') ? '网络好像不太稳定，请再试一次。' : '请再试一次。如果一直这样，过一会儿再来。'}</p><div class="e-acts"><button class="btn small" id="again">再试一次</button><a class="btn small ghost" href="#/">回到首页</a></div></div>`;
  $('#again').onclick = () => route();
}
function route(o) {
  const at = currentPath();
  try { const r = paint(at, o?.keep === true); if (r?.catch) r.catch((e) => { if (currentPath() === at) loadFailed(e); }); } catch (e) { loadFailed(e); }
}
function closeOverlays(why) {
  closeSheets(why); document.querySelectorAll('.popmenu').forEach((m) => m.remove()); document.querySelectorAll('.modal-bg').forEach((m) => (m.stop ? m.stop() : m.remove()));
}
function paint(h, keep) {
  closeOverlays();
  trackNav(h, keep); if (!nav.restore?.y) window.scrollTo(0, 0);
  // 守望公开页优先：不进选区引导，也不消费登录后跳转
  if (!state.watchOn && !state.isAdmin && (h === '/watch' || h.startsWith('/watch/') || h === '/admin/watch')) { redirect('/'); return; }
  const wg = watchGuard(h, { signedIn: watchSignedIn(state) });
  document.body.classList.toggle('is-watch', wg.action === 'watch' || h === '/admin/watch');
  if (wg.action === 'login') return needLogin(wg.target);
  if (wg.action === 'watch') {
    ['is-landing', 'is-onboard', 'wide', 'is-bizland'].forEach((c) => document.body.classList.remove(c));
    renderChrome();
    return renderWatchPage(h);
  }
  if (!h.startsWith('/new')) { sessionStorage.removeItem('recBiz'); if (!h.startsWith('/g/')) sessionStorage.removeItem('postGroup'); }
  const landing = h === '/about';
  const needHood = state.session && state.profile && state.profile.neighborhood === '未填写';
  const onboard = state.session && (h === '/welcome' || (needHood && !['/me', '/login', '/rules', '/reset', '/settings', '/settings/notify', '/about'].includes(h)));
  document.body.classList.toggle('is-landing', landing);
  document.body.classList.toggle('is-onboard', !!onboard);
  document.body.classList.toggle('wide', ['/c/二手', '/c/商家推荐'].includes(h) || h.startsWith('/messages') || h.startsWith('/admin'));
  document.body.classList.toggle('is-bizland', h === '/business');
  const pend = state.session && readPending(localStorage.getItem('pending'));
  if (onboard) return pend && h !== '/welcome' ? renderQuickStart() : renderOnboard(1);
  if (pend) { // 登录前正要做的事：先补上，再回到原来的页面
    localStorage.removeItem('pending');
    doTodo(pend.act).catch(() => {}).then(() => { if (currentPath() === pend.path) route(); else redirect(pend.path); }); return;
  }
  const from = /^\/signup\/(\d+)$/.exec(h); // 从分享出去的帖子网页点“加入邻里圈”进来：直接注册，完成后回到那条帖子
  if (from) { state.joinBack = '/post/' + from[1]; redirect(state.session ? state.joinBack : '/signup'); return; }
  if (!['/login', '/signup', '/forgot'].includes(h)) state.joinBack = null;
  if (state.session && ['/login', '/signup'].includes(h)) { redirect('/'); return; }
  if (h === '/business') return renderBizLanding();
  renderChrome();
  if (landing) return renderLanding();
  if (h === '/settings') return renderSettings();
  if (h === '/settings/notify') return renderNotifySettings();
  if (h === '/search') return renderSearch('');
  if (h === '/notifications' || h.startsWith('/notifications/')) return renderNotifications(INBOX.some(([k]) => k !== 'dm' && k === h.slice(15)) ? h.slice(15) : 'all');
  if (h === '/blocked') return renderBlocked();
  if (h === '/following' || h === '/followers') return renderFollowing(h.slice(1));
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
  if (h === '/news') return renderNews('');
  if (h === '/c/二手') { sessionStorage.setItem('lastCat', '二手'); return renderMarket(); }
  if (h === '/c/商家推荐') { sessionStorage.setItem('lastCat', '商家推荐'); return renderFaves(); }
  if (h === '/events') return renderEvents();
  if (h === '/card') return renderCard();
  if (h === '/e/new') return renderCompose('event');
  if (/^\/e\/\d+$/.test(h)) return renderEvent(+h.slice(3));
  { const m = h.match(/^\/(post|e)\/(\d+)\/edit$/); if (m) return renderEdit(m[1], +m[2]); }
  if (h.startsWith('/c/')) { sessionStorage.setItem('lastCat', h.slice(3)); return renderFeed(h.slice(3)); }
  if (h.startsWith('/s/')) return renderSearch(h.slice(3));
  if (h.startsWith('/t/')) { const t = h.slice(3); sessionStorage.setItem('lastTopic', t); return LOCAL_TOPICS.includes(t) ? renderNews(t) : renderFeed('', t); }
  if (h.startsWith('/post/')) return renderPost(Number(h.split('/')[2]));
  if (h.startsWith('/u/')) return renderProfile(h.slice(3));
  if (h === '/new' || h.startsWith('/new/')) return renderCompose(PUB[h.slice(5)] ? h.slice(5) : CAT_PUB[sessionStorage.getItem('lastCat')] || 'life');
  if (!h.startsWith('/t/')) sessionStorage.removeItem('lastTopic');
  if (h === '/me') return renderEditProfile();
  if (h === '/rules') return renderRules();
  if (h === '/login') return renderLogin();
  if (h === '/signup') return renderLogin('signup');
  sessionStorage.setItem('lastCat', '动态');
  if (state.session && sessionStorage.getItem('newUser')) { sessionStorage.removeItem('newUser'); location.hash = '#/welcome'; return; }
  return renderHome();
}

$('#searchForm').onsubmit = (e) => {
  e.preventDefault();
  const q = $('#searchInput').value.trim();
  if (q) location.hash = '#/s/' + encodeURIComponent(q);
};

history.scrollRestoration = 'manual';
bindNav(route, () => (lists.now ? lists.now.page : 0));
window.addEventListener('hashchange', () => route());
document.addEventListener('click', (e) => { const b = e.target.closest('[data-back]'); if (b) goBack(b.dataset.back || '/'); });
bindHideOnScroll(); bindKeyboard();
onOverlay(pushOverlay); bindOverlay(() => document.documentElement.classList.contains('sheet-open') || !!document.querySelector('.modal-bg'), () => closeOverlays('x'));
// 简繁转换、登录状态、网站设置同时准备；哪一样慢都不能让页面一直空着
const hasSaved = Object.keys(localStorage).some((k) => /^sb-.*-auth-token$/.test(k));
const [, { data: { session } }] = await Promise.all([
  Promise.race([setupLang(), sleep(3000)]),
  Promise.race([sb.auth.getSession(), sleep(5000).then(() => ({ data: { session: null }, late: true }))]).then((r) => { state.restoring = !!r.late && hasSaved; return r; }).catch(() => ({ data: { session: null } })),
  Promise.race([loadSettings(), sleep(5000)]),
]);
convertTree(document.body); document.title = T(document.title);
state.session = session;
await Promise.race([loadProfile(), sleep(5000)]);
const land = (path) => history.replaceState(null, '', location.pathname + '#' + path);
if (AUTH_ERR && FLOW !== 'reset' && !RECOVERY && (FLOW === 'confirm' || AUTH_ERR === 'otp_expired')) { land(state.session ? '/' : '/login'); state.linkOld = !state.session; }
else if (RECOVERY || (AUTH_ERR && FLOW === 'reset')) land('/reset');
else if (AUTH_ERR) { land('/'); setTimeout(() => toast('快速登录没有完成，可以再试一次，或用邮箱登录'), 300); }
else if (OAUTH_BACK || FLOW) {
  // 换了一个浏览器点确认邮件时，这里没有记录，按邮件里带的页面回去
  if (/^\/[^/\\]/.test(NEXT) && !readPending(localStorage.getItem('pending'))) localStorage.setItem('pending', JSON.stringify({ path: NEXT, act: null, t: Date.now() }));
  land('/');
}
route();
// 手机 App：标记一下（样式用），登录后开启推送通知
if (isApp()) document.body.classList.add('is-app');
{ const st = document.createElement('style'); st.textContent = FOLLOW_CSS; document.head.append(st); }
const goHash = (h) => { location.hash = h; };
initKeyboard();
if (state.session && isApp()) initPush(sb, goHash);
// 网页版：注册离线支持（“添加到主屏幕”后更像 App）
if (!isApp() && 'serviceWorker' in navigator && IS_PROD) navigator.serviceWorker.register('sw.js').catch(() => {});

// 登录状态变化。这里不能直接等数据库：登录库在通知时还锁着，等它会互相卡住，所以先放手再处理
sb.auth.onAuthStateChange((evt, s) => { setTimeout(() => onAuth(evt, s).catch((e) => console.warn('登录状态处理失败', e))); });
async function onAuth(evt, s) {
  const was = state.session?.user?.id || null, now = s?.user?.id || null, waiting = state.restoring; state.restoring = false;
  if (evt === 'PASSWORD_RECOVERY' && currentPath() !== '/reset') { state.session = s; location.hash = '#/reset'; return; }
  state.myBiz = null; state.session = s;
  if (was === now) { if (waiting) renderChrome(); return; }
  if (was && !now && !state.leaving) toast('登录已过期，请重新登录');
  state.leaving = false;
  await loadProfile(); lists.clear(); route({ keep: true });
  if (s && isApp()) initPush(sb, goHash);
}
