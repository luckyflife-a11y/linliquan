import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

const sb = createClient(SUPABASE_URL, SUPABASE_KEY);
const BUCKET = 'linli-images';

const CATS = [
  { key: '', label: '首页动态', icon: '🏠', path: '/' },
  { key: '动态', label: '邻里动态', icon: '💬', path: '/c/动态' },
  { key: '二手', label: '二手市场', icon: '🛍️', path: '/c/二手' },
  { key: '商家推荐', label: '商家推荐', icon: '⭐', path: '/c/商家推荐' },
  { key: '求助', label: '求助问答', icon: '🙋', path: '/c/求助' },
];
const EMOJIS = ['👍', '❤️', '😂', '😮', '🙏'];
const COLORS = ['#c8553d', '#4f7c5a', '#3f78a8', '#d9952a', '#8a5a9e', '#2f8f8a'];
const POST_FIELDS = 'id,category,title,content,price,neighborhood,image_urls,created_at,user_id,linli_profiles!linli_posts_user_id_fkey(nickname,avatar_url),linli_comments(count),linli_reactions(emoji,user_id)';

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
  document.title = T('邻里圈 · 华人邻居的社区');
  convertTree(document.body); route();
}

// ================= 小工具 =================
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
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
const catLabel = (k) => (CATS.find((c) => c.key === k) || {}).label || k;
function zhError(e) {
  const m = (e && e.message) || String(e);
  if (/Invalid login credentials/i.test(m)) return '邮箱或密码不对，请再试一次';
  if (/Email not confirmed/i.test(m)) return '邮箱还没验证，请先去邮箱点确认链接';
  if (/already registered/i.test(m)) return '这个邮箱已经注册过了，请直接登录';
  if (/Password should be/i.test(m)) return '密码至少需要 6 位';
  if (/rate limit/i.test(m)) return '操作太频繁了，请稍后再试';
  if (/valid email|invalid format/i.test(m)) return '邮箱格式不对';
  if (/exceeded the maximum allowed size|too large/i.test(m)) return '图片太大了';
  return '出错了：' + m;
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
  state.profile = null;
  if (!state.session) return;
  const u = state.session.user;
  let { data } = await sb.from('linli_profiles').select('*').eq('id', u.id).maybeSingle();
  if (!data) {
    const meta = u.user_metadata || {};
    const res = await sb.from('linli_profiles').insert({
      id: u.id,
      nickname: (meta.nickname || (u.email || '').split('@')[0] || '新邻居').slice(0, 20),
      neighborhood: (meta.neighborhood || '未填写').slice(0, 40),
    }).select('*').single();
    data = res.data;
  }
  state.profile = data;
}

// ================= 页面框架 =================
function currentPath() { return decodeURIComponent(location.hash.replace(/^#/, '') || '/'); }
function renderChrome() {
  const path = currentPath();
  const langBtn = `<button class="btn small ghost" id="langBtn" data-noconv title="简体 / 繁體">${state.lang === 'zh-TW' ? '简体' : '繁體'}</button>`;
  if (state.session) {
    $('#usernav').innerHTML = `${langBtn}<a class="me" href="#/u/${meId()}">${avatar(state.profile, meId(), 'sm')}<span>${esc(state.profile?.nickname || '')}</span></a>
      <button class="btn small ghost" id="logout">退出</button>`;
    $('#logout').onclick = async () => { await sb.auth.signOut(); toast('已退出'); location.hash = '#/'; };
  } else {
    $('#usernav').innerHTML = `${langBtn}<a class="btn small ghost" href="#/login">登录</a><a class="btn small" href="#/signup">注册</a>`;
  }
  $('#langBtn').onclick = toggleLang;

  const items = [...CATS, ...(state.session ? [{ label: '我的主页', icon: '👤', path: '/u/' + meId() }] : [])];
  $('#leftnav').innerHTML = items.map((c) =>
    `<a class="nav-item ${path === c.path ? 'on' : ''}" href="#${c.path}"><span class="ico">${c.icon}</span>${c.label}</a>`).join('') +
    `<a class="btn nav-post" href="#/new">＋ 发帖</a>
     <div class="nav-hood">${state.profile ? '📍 ' + esc(state.profile.neighborhood) : '登录后选择你的社区'}</div>`;

  const tabs = [CATS[0], CATS[2], { label: '发帖', icon: '➕', path: '/new' }, CATS[3],
    state.session ? { label: '我的', icon: '👤', path: '/u/' + meId() } : { label: '登录', icon: '👤', path: '/login' }];
  $('#tabbar').innerHTML = tabs.map((c) => `<a class="${path === c.path ? 'on' : ''}" href="#${c.path}"><span class="ico">${c.icon}</span>${c.label}</a>`).join('');
  renderRightbar();
}
async function renderRightbar() {
  const rb = $('#rightbar');
  const hood = state.profile?.neighborhood;
  let hoodCard;
  if (hood) {
    const { count } = await sb.from('linli_profiles').select('id', { count: 'exact', head: true }).eq('neighborhood', hood);
    hoodCard = `<div class="card hood-card"><div class="muted small">我的社区</div><div class="big">${esc(hood)}</div>
      <div class="small muted">${count ?? 1} 位邻居已加入</div>
      <label class="row small" style="margin-top:10px;cursor:pointer"><input type="checkbox" id="onlyMine" ${state.onlyMine ? 'checked' : ''}> 只看我社区的帖子</label></div>`;
  } else {
    hoodCard = `<div class="card hood-card"><div class="big">加入你的社区</div><p class="small muted">注册后就能认识附近的邻居，发帖、买卖二手、推荐好商家。</p><a class="btn small" href="#/signup">免费注册</a></div>`;
  }
  const { data: sale } = await sb.from('linli_posts').select('id,title,price,image_urls').eq('category', '二手').order('created_at', { ascending: false }).limit(4);
  const { data: biz } = await sb.from('linli_posts').select('id,title,image_urls').eq('category', '商家推荐').order('created_at', { ascending: false }).limit(3);
  const mini = (p, extra = '') => `<a class="mini" href="#/post/${p.id}">${p.image_urls?.[0] ? `<img src="${esc(p.image_urls[0])}" alt="">` : ''}<div><div class="t">${esc(p.title)}</div>${extra}</div></a>`;
  rb.innerHTML = hoodCard +
    (sale?.length ? `<div class="card"><h4>🛍️ 最新二手</h4>${sale.map((p) => mini(p, p.price != null ? `<div class="small" style="color:var(--brand-dark);font-weight:700">${Number(p.price) === 0 ? '免费送' : '$' + Number(p.price).toLocaleString()}</div>` : '')).join('')}<a class="small muted" href="#/c/二手">查看全部 →</a></div>` : '') +
    (biz?.length ? `<div class="card"><h4>⭐ 邻居推荐的商家</h4>${biz.map((p) => mini(p)).join('')}</div>` : '') +
    `<div class="card"><h4>邻里守则</h4><ol class="rules"><li>友善待人，尊重不同意见</li><li>不发广告刷屏和虚假信息</li><li>保护隐私，不公开他人住址电话</li><li>交易当面验货，注意安全</li></ol></div>`;
  const om = $('#onlyMine');
  if (om) om.onchange = (e) => { state.onlyMine = e.target.checked; localStorage.setItem('onlyMine', state.onlyMine ? '1' : '0'); route(); };
}

// ================= 帖子卡片 =================
function reactionSummary(list) {
  const counts = {};
  for (const r of list || []) counts[r.emoji] = (counts[r.emoji] || 0) + 1;
  const keys = EMOJIS.filter((e) => counts[e]);
  return keys.length ? keys.join('') + ' ' + (list.length) : '';
}
function postCard(p, full) {
  const prof = p.linli_profiles || {};
  const name = prof.nickname || '邻居';
  const count = p.linli_comments?.[0]?.count ?? 0;
  const mine = (p.linli_reactions || []).find((r) => r.user_id === meId());
  const imgs = p.image_urls || [];
  return `<article class="card post" data-id="${p.id}">
    <div class="post-head"><a href="#/u/${p.user_id}">${avatar(prof, p.user_id)}</a>
      <div class="post-meta"><a href="#/u/${p.user_id}"><b>${esc(name)}</b></a><span class="tag ${esc(p.category)}">${esc(catLabel(p.category))}</span><br>
      📍 ${esc(p.neighborhood)} · ${timeAgo(p.created_at)}</div></div>
    <h3>${full ? esc(p.title) : `<a href="#/post/${p.id}">${esc(p.title)}</a>`}</h3>
    ${p.price != null ? `<div class="price">${Number(p.price) === 0 ? '免费送' : '$' + Number(p.price).toLocaleString()}</div>` : ''}
    <p class="body ${full ? '' : 'clip'}">${esc(p.content)}</p>
    ${imgs.length ? `<div class="gallery ${imgs.length === 1 ? 'one' : ''}">${(full ? imgs : imgs.slice(0, 4)).map((u) => `<img src="${esc(u)}" alt="" loading="lazy" data-zoom>`).join('')}</div>` : ''}
    <div class="react-sum"><span class="rs">${reactionSummary(p.linli_reactions)}</span>${count ? `<a href="#/post/${p.id}">${count} 条留言</a>` : '<span></span>'}</div>
    <div class="actions">
      <button class="act react ${mine ? 'on' : ''}" data-emoji="${mine ? mine.emoji : ''}">${mine ? mine.emoji + ' 已回应' : '👍 赞'}</button>
      <div class="picker">${EMOJIS.map((e) => `<button data-e="${e}" title="${e}">${e}</button>`).join('')}</div>
      <a class="act" href="#/post/${p.id}${full ? '' : ''}">💬 留言</a>
      <button class="act share">↗ 分享</button>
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
      btn.textContent = T(now ? now.emoji + ' 已回应' : '👍 赞');
      el.querySelector('.rs').textContent = reactionSummary(p.linli_reactions);
    };
    btn.onclick = () => { const m = (p.linli_reactions || []).find((r) => r.user_id === meId()); setReaction(m ? m.emoji : '👍'); };
    btn.onmouseenter = () => { holdT = setTimeout(() => picker.classList.add('show'), 450); };
    btn.oncontextmenu = (e) => { e.preventDefault(); picker.classList.add('show'); };
    el.querySelector('.actions').onmouseleave = () => { clearTimeout(holdT); picker.classList.remove('show'); };
    btn.addEventListener('touchstart', () => { holdT = setTimeout(() => picker.classList.add('show'), 450); }, { passive: true });
    btn.addEventListener('touchend', () => clearTimeout(holdT));
    picker.querySelectorAll('button').forEach((b) => b.onclick = (e) => { e.stopPropagation(); setReaction(b.dataset.e); });
    el.querySelector('.share').onclick = async () => {
      const url = location.origin + location.pathname + '#/post/' + p.id;
      try { await navigator.clipboard.writeText(url); toast('链接已复制，可以发给朋友'); } catch { prompt(T('复制这个链接：'), url); }
    };
  });
  root.querySelectorAll('[data-zoom]').forEach((img) => img.onclick = () => {
    const lb = $('#lightbox'); lb.querySelector('img').src = img.src; lb.hidden = false;
  });
}
$('#lightbox').onclick = () => { $('#lightbox').hidden = true; };

// ================= 首页 / 分类 / 搜索 =================
async function renderFeed(cat, search) {
  const v = $('#view');
  let top = '';
  if (!search) {
    top = state.session
      ? `<div class="card composer" onclick="location.hash='#/new'">${avatar(state.profile, meId())}<span class="fake">${cat === '二手' ? '有东西要卖或送人吗？' : cat === '商家推荐' ? '推荐一家你喜欢的店吧' : cat === '求助' ? '有什么想问邻居的？' : '分享点什么给邻居们？'}</span><span class="btn small">发帖</span></div>`
      : `<div class="welcome"><h2>欢迎来到邻里圈 👋</h2><p>和附近的华人邻居交流动态、买卖二手、推荐好商家。</p><a class="btn" href="#/signup">免费注册</a> <a class="btn ghost" href="#/login">登录</a></div>`;
  }
  const title = search ? `<h2 class="page-title">搜索 “${esc(search)}”</h2>` : cat ? `<h2 class="page-title">${esc(catLabel(cat))}</h2>` : '';
  v.innerHTML = title + top + `<div id="list"><p class="muted">加载中…</p></div>`;

  let q = sb.from('linli_posts').select(POST_FIELDS).order('created_at', { ascending: false }).limit(50);
  if (cat) q = q.eq('category', cat);
  if (search) {
    const s = search.replace(/[%,()]/g, ' ');
    q = q.or(`title.ilike.%${s}%,content.ilike.%${s}%`);
  }
  if (state.onlyMine && state.profile && !search) q = q.eq('neighborhood', state.profile.neighborhood);
  const { data, error } = await q;
  const list = $('#list'); if (!list) return;
  if (error) { list.innerHTML = `<div class="empty">${esc(zhError(error))}</div>`; return; }
  if (!data.length) { list.innerHTML = `<div class="empty">${search ? '没有找到相关内容' : '这里还没有内容。'}${state.session && !search ? ' <a href="#/new">来发第一帖吧！</a>' : ''}</div>`; return; }
  list.innerHTML = data.map((p) => postCard(p, false)).join('');
  bindPosts(list, data);
}

// ================= 帖子详情 =================
async function renderPost(id) {
  const v = $('#view');
  v.innerHTML = '<p class="muted">加载中…</p>';
  const { data: p, error } = await sb.from('linli_posts').select(POST_FIELDS).eq('id', id).maybeSingle();
  if (error || !p) { v.innerHTML = '<div class="empty">找不到这个帖子，可能已经被删除了。<br><a href="#/">返回首页</a></div>'; return; }
  const mine = meId() === p.user_id;
  v.innerHTML = `<p style="margin:0 0 10px"><a href="javascript:history.back()" class="muted">← 返回</a></p>` + postCard(p, true).replace(/<\/article>$/,
    `<div class="comments"><div id="clist"></div>${state.session
      ? `<div class="row" style="margin-top:8px;align-items:flex-start">${avatar(state.profile, meId(), 'sm')}<textarea id="ctext" placeholder="写下你的留言…" style="min-height:44px;flex:1"></textarea><button class="btn" id="csend">发送</button></div>`
      : '<p class="muted"><a href="#/login">登录</a> 后可以留言</p>'}
      ${mine ? '<p style="text-align:right;margin:8px 0 4px"><button class="linkbtn" id="delPost">🗑 删除这个帖子</button></p>' : ''}</div></article>`);
  bindPosts(v, [p]);
  if (mine) $('#delPost').onclick = async () => {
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
  if (!data.length) { box.innerHTML = '<p class="muted small">还没有留言，来说第一句吧。</p>'; return; }
  box.innerHTML = data.map((c) => `<div class="comment"><a href="#/u/${c.user_id}">${avatar(c.linli_profiles, c.user_id, 'sm')}</a>
    <div class="c-body"><span class="post-meta"><a href="#/u/${c.user_id}"><b>${esc(c.linli_profiles?.nickname || '邻居')}</b></a> · ${timeAgo(c.created_at)}
    ${meId() === c.user_id ? ` · <button class="linkbtn" data-del="${c.id}">删除</button>` : ''}</span>
    <p>${esc(c.content)}</p></div></div>`).join('');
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
  v.innerHTML = `<div class="card panel"><h2 class="page-title">发布新帖</h2>
    <div class="field"><label>分类</label><div class="chips" id="pcats">
      ${CATS.slice(1).map((c) => `<button type="button" class="chip ${c.key === fromCat ? 'on' : ''}" data-k="${c.key}">${c.icon} ${c.label}</button>`).join('')}
    </div></div>
    <div class="field"><label>标题</label><input type="text" id="ptitle" maxlength="100" placeholder="一句话说清楚，比如：出九成新婴儿车"></div>
    <div class="field" id="priceField"><label>价格（加元，填 0 表示免费送）</label><input type="number" id="pprice" min="0" step="0.01" placeholder="例如 50"></div>
    <div class="field"><label>内容</label><textarea id="pcontent" maxlength="5000" placeholder="详细说说…"></textarea></div>
    <div class="field"><label>图片（最多 6 张）</label>
      <label class="upload-btn">📷 添加图片<input type="file" id="pfiles" accept="image/*" multiple></label>
      <div class="thumbs" id="thumbs"></div></div>
    <div class="field"><label>社区</label><input type="text" id="phood" maxlength="40" value="${esc(state.profile?.neighborhood || '')}"></div>
    <div class="row"><button class="btn" id="psend">发布</button><a class="btn ghost" href="#/">取消</a></div></div>`;
  let category = fromCat;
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
    const neighborhood = $('#phood').value.trim() || state.profile?.neighborhood || '未填写';
    const priceRaw = $('#pprice').value;
    if (!title) return toast('请填写标题');
    if (!content) return toast('请填写内容');
    const btn = $('#psend'); btn.disabled = true;
    try {
      const image_urls = [];
      for (let i = 0; i < files.length; i++) { btn.textContent = T(`上传图片 ${i + 1}/${files.length}…`); image_urls.push(await uploadImage(files[i])); }
      btn.textContent = T('发布中…');
      const row = { category, title, content, neighborhood, image_urls, price: category === '二手' && priceRaw !== '' ? Number(priceRaw) : null };
      const { data, error } = await sb.from('linli_posts').insert(row).select('id').single();
      if (error) throw error;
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
      <div class="muted">📍 ${esc(prof.neighborhood)} · ${new Date(prof.created_at).toLocaleDateString('zh-CN')} 加入</div></div>
      ${mine ? '<a class="btn small ghost" href="#/me">编辑资料</a>' : ''}</div>
    <p style="margin:12px 0 0;white-space:pre-wrap">${prof.bio ? esc(prof.bio) : `<span class="muted">${mine ? '还没有写简介，点“编辑资料”介绍一下自己吧' : '这位邻居还没有写简介'}</span>`}</p>
    <div class="stats"><span><b>${posts?.length || 0}</b> 帖子</span><span><b>${likes}</b> 获得回应</span></div></div>
    <h3 style="margin:18px 0 10px">${mine ? '我的帖子' : 'TA 的帖子'}</h3><div id="ulist"></div>`;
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
    <div class="field"><label>所在社区</label><input type="text" id="mhood" maxlength="40" value="${esc(p.neighborhood || '')}"></div>
    <div class="field"><label>个人简介</label><textarea id="mbio" maxlength="300" placeholder="比如：住在这里 5 年了，喜欢做饭和遛狗">${esc(p.bio || '')}</textarea></div>
    <p class="muted small">登录邮箱：${esc(state.session.user.email)}（只有你自己看得到）</p>
    <div class="row"><button class="btn" id="msave">保存</button><a class="btn ghost" href="#/u/${meId()}">取消</a></div></div>`;
  $('#mavatar').onchange = (e) => {
    const f = e.target.files[0]; if (!f) return;
    newAvatar = f; $('#avPrev').innerHTML = `<img class="avatar lg" src="${URL.createObjectURL(f)}" alt="">`;
  };
  $('#msave').onclick = async () => {
    const nickname = $('#mnick').value.trim(), neighborhood = $('#mhood').value.trim(), bio = $('#mbio').value.trim();
    if (!nickname || !neighborhood) return toast('昵称和社区都要填');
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
  $('#view').innerHTML = `<div class="card panel"><h2 class="page-title">登录</h2>
    <div class="field"><label>邮箱</label><input type="email" id="lemail" autocomplete="email"></div>
    <div class="field"><label>密码</label><input type="password" id="lpass" autocomplete="current-password"></div>
    <div class="row"><button class="btn" id="lgo">登录</button><span class="muted">还没有账号？<a href="#/signup">注册</a></span></div></div>`;
  $('#lgo').onclick = async () => {
    $('#lgo').disabled = true;
    const { error } = await sb.auth.signInWithPassword({ email: $('#lemail').value.trim(), password: $('#lpass').value });
    $('#lgo').disabled = false;
    if (error) return toast(zhError(error));
    toast('欢迎回来！'); location.hash = '#/';
  };
}
function renderSignup() {
  $('#view').innerHTML = `<div class="card panel"><h2 class="page-title">加入邻里圈</h2>
    <div class="field"><label>昵称</label><input type="text" id="snick" maxlength="20" placeholder="邻居们怎么称呼你"></div>
    <div class="field"><label>所在社区</label><input type="text" id="shood" maxlength="40" placeholder="例如：North York、万锦、列治文山"></div>
    <div class="field"><label>邮箱</label><input type="email" id="semail" autocomplete="email"></div>
    <div class="field"><label>密码（至少 6 位）</label><input type="password" id="spass" autocomplete="new-password"></div>
    <div class="row"><button class="btn" id="sgo">注册</button><span class="muted">已有账号？<a href="#/login">登录</a></span></div></div>`;
  $('#sgo').onclick = async () => {
    const nickname = $('#snick').value.trim(), neighborhood = $('#shood').value.trim();
    if (!nickname) return toast('请填写昵称');
    if (!neighborhood) return toast('请填写所在社区');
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

// ================= 路由 =================
function route() {
  const h = currentPath();
  window.scrollTo(0, 0);
  renderChrome();
  if (h.startsWith('/c/')) { sessionStorage.setItem('lastCat', h.slice(3)); return renderFeed(h.slice(3)); }
  if (h.startsWith('/s/')) return renderFeed('', h.slice(3));
  if (h.startsWith('/post/')) return renderPost(Number(h.split('/')[2]));
  if (h.startsWith('/u/')) return renderProfile(h.slice(3));
  if (h === '/new') return renderNew();
  if (h === '/me') return renderEditProfile();
  if (h === '/login') return renderLogin();
  if (h === '/signup') return renderSignup();
  sessionStorage.setItem('lastCat', '动态');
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
const { data: { session } } = await sb.auth.getSession();
state.session = session;
await loadProfile();
route();

sb.auth.onAuthStateChange(async (_evt, s) => {
  const changed = (s?.user?.id || null) !== (state.session?.user?.id || null);
  state.session = s;
  if (changed) { await loadProfile(); route(); }
});
