import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

const sb = createClient(SUPABASE_URL, SUPABASE_KEY);

const CATS = [
  { key: '', label: '全部', icon: '🏠' },
  { key: '动态', label: '邻里动态', icon: '💬' },
  { key: '二手', label: '二手市场', icon: '🛍️' },
  { key: '商家推荐', label: '商家推荐', icon: '⭐' },
  { key: '求助', label: '求助问答', icon: '🙋' },
];
const COLORS = ['#c8553d', '#4f7c5a', '#3f78a8', '#e0a43a', '#8a5a9e', '#2f8f8a'];

const state = { session: null, profile: null, cat: '', onlyMine: localStorage.getItem('onlyMine') === '1' };

// ---------- 小工具 ----------
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2600);
}
function avatar(name, id) {
  const n = name || '邻';
  let h = 0; for (const ch of String(id || n)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return `<span class="avatar" style="background:${COLORS[h % COLORS.length]}">${esc(n.slice(0, 1))}</span>`;
}
function timeAgo(iso) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return '刚刚';
  if (s < 3600) return Math.floor(s / 60) + ' 分钟前';
  if (s < 86400) return Math.floor(s / 3600) + ' 小时前';
  if (s < 86400 * 7) return Math.floor(s / 86400) + ' 天前';
  return new Date(iso).toLocaleDateString('zh-CN');
}
function catLabel(k) { return (CATS.find((c) => c.key === k) || {}).label || k; }
function zhError(e) {
  const m = (e && e.message) || String(e);
  if (/Invalid login credentials/i.test(m)) return '邮箱或密码不对，请再试一次';
  if (/Email not confirmed/i.test(m)) return '邮箱还没验证，请先去邮箱点确认链接';
  if (/already registered/i.test(m)) return '这个邮箱已经注册过了，请直接登录';
  if (/Password should be/i.test(m)) return '密码至少需要 6 位';
  if (/rate limit/i.test(m)) return '操作太频繁了，请稍后再试';
  if (/valid email|invalid format/i.test(m)) return '邮箱格式不对';
  return '出错了：' + m;
}

// ---------- 账号 ----------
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
function renderNav() {
  const nav = $('#usernav');
  if (state.session) {
    const p = state.profile || {};
    nav.innerHTML = `<span class="who">${esc(p.nickname || '')} · ${esc(p.neighborhood || '')}</span>
      <a class="btn small ghost" href="#/me">我的资料</a>
      <button class="btn small ghost" id="logout">退出</button>`;
    $('#logout').onclick = async () => { await sb.auth.signOut(); toast('已退出'); location.hash = '#/'; };
  } else {
    nav.innerHTML = `<a class="btn small ghost" href="#/login">登录</a><a class="btn small" href="#/signup">注册</a>`;
  }
  $('#myHood').textContent = state.profile ? '我的社区：' + state.profile.neighborhood : '登录后可以只看自己社区的内容';
}
function renderCats() {
  $('#cats').innerHTML = CATS.map((c) =>
    `<button class="cat ${state.cat === c.key ? 'on' : ''}" data-k="${c.key}">${c.icon} ${c.label}</button>`).join('');
  document.querySelectorAll('.cat').forEach((b) => b.onclick = () => {
    state.cat = b.dataset.k; renderCats();
    if (location.hash === '' || location.hash === '#/') renderFeed(); else location.hash = '#/';
  });
}

// ---------- 页面：首页 ----------
async function renderFeed() {
  const v = $('#view');
  const hello = state.session
    ? `<div class="compose-bar" onclick="location.hash='#/new'">${avatar(state.profile?.nickname, state.session.user.id)}<span class="fake">分享点什么给邻居们？</span><span class="btn small">发帖</span></div>`
    : `<div class="welcome"><h2>欢迎来到邻里圈 👋</h2><p>和附近的华人邻居交流动态、买卖二手、推荐好商家。<a href="#/signup"><b>免费注册</b></a> 就能发帖和留言。</p></div>`;
  v.innerHTML = hello + `<div id="list"><p class="muted">加载中…</p></div>`;

  let q = sb.from('linli_posts')
    .select('id,category,title,content,price,neighborhood,created_at,user_id,linli_profiles(nickname),linli_comments(count)')
    .order('created_at', { ascending: false }).limit(50);
  if (state.cat) q = q.eq('category', state.cat);
  if (state.onlyMine && state.profile) q = q.eq('neighborhood', state.profile.neighborhood);
  const { data, error } = await q;
  const list = $('#list');
  if (!list) return;
  if (error) { list.innerHTML = `<div class="empty">${esc(zhError(error))}</div>`; return; }
  if (!data.length) {
    list.innerHTML = `<div class="empty">这里还没有内容。${state.session ? '<a href="#/new">来发第一帖吧！</a>' : ''}</div>`; return;
  }
  list.innerHTML = data.map((p) => postCard(p, true)).join('');
}
function postCard(p, clip) {
  const name = p.linli_profiles?.nickname || '邻居';
  const count = p.linli_comments?.[0]?.count ?? 0;
  return `<article class="post">
    <div class="post-head">${avatar(name, p.user_id)}
      <div class="post-meta"><b>${esc(name)}</b><span class="tag ${esc(p.category)}">${esc(catLabel(p.category))}</span><br>
      📍 ${esc(p.neighborhood)} · ${timeAgo(p.created_at)}</div></div>
    <h3>${clip ? `<a href="#/post/${p.id}">${esc(p.title)}</a>` : esc(p.title)}</h3>
    ${p.price != null ? `<div class="price">${Number(p.price) === 0 ? '免费送' : '$' + Number(p.price).toLocaleString()}</div>` : ''}
    <p class="body ${clip ? 'clip' : ''}">${esc(p.content)}</p>
    ${clip ? `<div class="post-foot"><a href="#/post/${p.id}">💬 ${count} 条留言</a></div>` : ''}
  </article>`;
}

// ---------- 页面：帖子详情 ----------
async function renderPost(id) {
  const v = $('#view');
  v.innerHTML = '<p class="muted">加载中…</p>';
  const { data: p, error } = await sb.from('linli_posts')
    .select('id,category,title,content,price,neighborhood,created_at,user_id,linli_profiles(nickname)').eq('id', id).maybeSingle();
  if (error || !p) { v.innerHTML = '<div class="empty">找不到这个帖子，可能已经被删除了。<br><a href="#/">返回首页</a></div>'; return; }
  const mine = state.session && state.session.user.id === p.user_id;
  v.innerHTML = `<p><a href="#/" class="muted">← 返回</a></p>` + postCard(p, false).replace('</article>',
    `${mine ? '<div class="post-foot"><button class="linkbtn" id="delPost">🗑 删除这个帖子</button></div>' : ''}
     <div class="comments"><div id="clist"></div>${state.session
      ? `<div class="row" style="margin-top:10px"><textarea id="ctext" placeholder="写下你的留言…" style="min-height:60px;flex:1"></textarea>
         <button class="btn" id="csend">留言</button></div>`
      : '<p class="muted"><a href="#/login">登录</a> 后可以留言</p>'}</div></article>`);
  if (mine) $('#delPost').onclick = async () => {
    if (!window.confirm('确定删除这个帖子吗？')) return;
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
  const { data, error } = await sb.from('linli_comments').select('id,content,created_at,user_id,linli_profiles(nickname)')
    .eq('post_id', postId).order('created_at');
  if (error) { box.innerHTML = `<p class="muted">${esc(zhError(error))}</p>`; return; }
  if (!data.length) { box.innerHTML = '<p class="muted">还没有留言，来说第一句吧。</p>'; return; }
  box.innerHTML = data.map((c) => `<div class="comment">${avatar(c.linli_profiles?.nickname, c.user_id)}
    <div class="c-body"><span class="post-meta"><b>${esc(c.linli_profiles?.nickname || '邻居')}</b> · ${timeAgo(c.created_at)}
    ${state.session && state.session.user.id === c.user_id ? ` · <button class="linkbtn" data-del="${c.id}">删除</button>` : ''}</span>
    <p>${esc(c.content)}</p></div></div>`).join('');
  box.querySelectorAll('[data-del]').forEach((b) => b.onclick = async () => {
    const { error } = await sb.from('linli_comments').delete().eq('id', b.dataset.del);
    if (error) return toast(zhError(error));
    loadComments(postId);
  });
}

// ---------- 页面：发帖 ----------
function renderNew() {
  if (!state.session) { location.hash = '#/login'; return; }
  const v = $('#view');
  const pre = state.cat || '动态';
  v.innerHTML = `<div class="panel"><h2>发布新帖</h2>
    <div class="field"><label>分类</label><select id="pcat">
      ${CATS.slice(1).map((c) => `<option value="${c.key}" ${c.key === pre ? 'selected' : ''}>${c.icon} ${c.label}</option>`).join('')}
    </select></div>
    <div class="field"><label>标题</label><input type="text" id="ptitle" maxlength="100" placeholder="一句话说清楚，比如：出九成新婴儿车"></div>
    <div class="field" id="priceField"><label>价格（加元，填 0 表示免费送）</label><input type="number" id="pprice" min="0" step="0.01" placeholder="例如 50"></div>
    <div class="field"><label>内容</label><textarea id="pcontent" maxlength="5000" placeholder="详细说说…"></textarea></div>
    <div class="field"><label>社区</label><input type="text" id="phood" value="${esc(state.profile?.neighborhood || '')}"></div>
    <div class="row"><button class="btn" id="psend">发布</button><a class="btn ghost" href="#/">取消</a></div></div>`;
  const togglePrice = () => { $('#priceField').style.display = $('#pcat').value === '二手' ? '' : 'none'; };
  $('#pcat').onchange = togglePrice; togglePrice();
  $('#psend').onclick = async () => {
    const category = $('#pcat').value, title = $('#ptitle').value.trim(), content = $('#pcontent').value.trim();
    const neighborhood = $('#phood').value.trim() || state.profile?.neighborhood || '未填写';
    const priceRaw = $('#pprice').value;
    if (!title) return toast('请填写标题');
    if (!content) return toast('请填写内容');
    const row = { category, title, content, neighborhood, price: category === '二手' && priceRaw !== '' ? Number(priceRaw) : null };
    $('#psend').disabled = true;
    const { data, error } = await sb.from('linli_posts').insert(row).select('id').single();
    $('#psend').disabled = false;
    if (error) return toast(zhError(error));
    toast('发布成功！'); location.hash = '#/post/' + data.id;
  };
}

// ---------- 页面：登录 / 注册 / 资料 ----------
function renderLogin() {
  $('#view').innerHTML = `<div class="panel"><h2>登录</h2>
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
  $('#view').innerHTML = `<div class="panel"><h2>注册邻里圈</h2>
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
      options: { data: { nickname, neighborhood }, emailRedirectTo: location.origin },
    });
    $('#sgo').disabled = false;
    if (error) return toast(zhError(error));
    if (data.session) { toast('注册成功！'); location.hash = '#/'; }
    else $('#view').innerHTML = `<div class="panel"><h2>📧 快完成了！</h2><p>我们给你的邮箱发了一封确认邮件，点击邮件里的链接就能完成注册。</p><p class="muted">没收到的话，看看垃圾邮件文件夹。</p></div>`;
  };
}
function renderMe() {
  if (!state.session) { location.hash = '#/login'; return; }
  const p = state.profile || {};
  $('#view').innerHTML = `<div class="panel"><h2>我的资料</h2>
    <div class="field"><label>昵称</label><input type="text" id="mnick" maxlength="20" value="${esc(p.nickname || '')}"></div>
    <div class="field"><label>所在社区</label><input type="text" id="mhood" maxlength="40" value="${esc(p.neighborhood || '')}"></div>
    <p class="muted">登录邮箱：${esc(state.session.user.email)}</p>
    <button class="btn" id="msave">保存</button></div>`;
  $('#msave').onclick = async () => {
    const nickname = $('#mnick').value.trim(), neighborhood = $('#mhood').value.trim();
    if (!nickname || !neighborhood) return toast('昵称和社区都要填');
    const { error } = await sb.from('linli_profiles').update({ nickname, neighborhood }).eq('id', state.session.user.id);
    if (error) return toast(zhError(error));
    await loadProfile(); renderNav(); toast('已保存');
  };
}

// ---------- 路由 ----------
function route() {
  const h = location.hash.replace(/^#/, '') || '/';
  window.scrollTo(0, 0);
  if (h.startsWith('/post/')) return renderPost(Number(h.split('/')[2]));
  if (h === '/new') return renderNew();
  if (h === '/login') return renderLogin();
  if (h === '/signup') return renderSignup();
  if (h === '/me') return renderMe();
  return renderFeed();
}

$('#onlyMine').checked = state.onlyMine;
$('#onlyMine').onchange = (e) => {
  state.onlyMine = e.target.checked; localStorage.setItem('onlyMine', state.onlyMine ? '1' : '0');
  if (state.onlyMine && !state.profile) toast('登录后才能按社区筛选');
  if (location.hash === '' || location.hash === '#/') renderFeed();
};

window.addEventListener('hashchange', route);
const { data: { session } } = await sb.auth.getSession();
state.session = session;
await loadProfile();
renderNav(); renderCats(); route();

sb.auth.onAuthStateChange(async (_evt, s) => {
  const changed = (s?.user?.id || null) !== (state.session?.user?.id || null);
  state.session = s;
  if (changed) { await loadProfile(); renderNav(); route(); }
});
