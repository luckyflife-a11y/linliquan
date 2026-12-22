// 记住走过的页面：判断是前进还是返回，返回时回到原来的位置。
// 每一条浏览记录带一个编号（history.state.n），走过的页面存在 sessionStorage，所以刷新后也不会忘。
const KEY = 'nav';
const read = () => { try { const x = JSON.parse(sessionStorage.getItem(KEY)); return x && Array.isArray(x.list) ? x : null; } catch { return null; } };
const s = read() || { list: [], at: -1 }; // list[编号] = { path, y, id, off, page, root }
const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(s)); } catch { /* 无痕模式存不了也不影响使用 */ } };
let moves = 0, started = false, replacing = false, onRoute = () => {}, pageOf = () => 0;

export const nav = { back: false, restore: null };
export function currentPath() {
  const h = location.hash.replace(/^#/, '') || '/';
  try { return decodeURIComponent(h); } catch { return h; } // 网址里有不完整的 % 时也不报错
}
export function bindNav(route, pages) { onRoute = route; pageOf = pages; }

// 记下现在看到哪里：滚动位置，加上屏幕上第一条内容（图片高度变了也能找准）
function remember() {
  const e = s.list[s.at]; if (!e) return;
  const el = [...document.querySelectorAll('#view [data-id]')].find((x) => x.getBoundingClientRect().bottom > 80);
  Object.assign(e, { y: Math.round(scrollY), page: pageOf(), id: el?.dataset.id, off: el ? Math.round(el.getBoundingClientRect().top) : 0 });
}
const mark = () => history.replaceState({ ...history.state, n: s.at }, '');

// 每次换页时调用一次。keep = 内容变了但还在这一页（例如登录后重新显示），位置不动
export function trackNav(h, keep) {
  const n = history.state?.n, known = Number.isInteger(n);
  nav.back = false; nav.restore = null; moves++;
  if (!started) { // 刚打开或刚刷新
    started = true;
    if (known) { s.at = n; if (s.list[n]?.path === h) { nav.back = true; nav.restore = s.list[n]; } else s.list[n] = { path: h, root: !s.list[n - 1] }; }
    else { s.at++; s.list.length = s.at; s.list.push({ path: h, root: true }); mark(); } // root = 从外面直接进来的，前面没有本站的页面
  } else {
    // 前进、后退时，苹果的浏览器会先把页面滚回顶部再通知我们，所以用滑动时记下的位置
    const jumped = known && n !== s.at;
    if (!replacing && !(jumped && s.list[s.at]?.y != null)) remember();
    if (replacing) { s.list[s.at] = { path: h, root: s.list[s.at]?.root }; replacing = false; }
    else if (!known) { s.at++; s.list.length = s.at; s.list.push({ path: h }); mark(); }
    else if (n !== s.at) { nav.back = n < s.at; s.at = n; if (s.list[n]?.path === h) nav.restore = s.list[n]; else s.list[n] = { path: h, root: !s.list[n - 1] }; }
    else if (keep) nav.restore = s.list[n];
  }
  save();
  if (nav.restore?.y) settle(nav.restore);
}
// 换成另一页，不留下当前这一条记录（登录后跳转、发布后看帖子）
export function redirect(path) {
  if (history.state?.ov) { addEventListener('popstate', () => redirect(path), { once: true }); skip = true; return history.back(); } // 先退掉弹窗那一步
  const prev = s.list[s.at - 1];
  if (started && prev && !s.list[s.at]?.root && prev.path === safe(path)) return history.back(); // 上一页就是它：直接退回去，免得按返回时看到两遍
  replacing = started;
  history.replaceState({ n: Math.max(0, s.at) }, '', '#' + path);
  onRoute();
}
const safe = (p) => { try { return decodeURIComponent(p); } catch { return p; } };
// 返回：有上一页就退回去；直接打开的链接没有上一页，就去 fallback
export function goBack(fallback = '/') {
  const at = s.at, m = moves;
  if (!s.list[at - 1] || s.list[at].root) return redirect(fallback);
  history.back();
  setTimeout(() => { if (moves === m) redirect(fallback); }, 700); // 浏览器没有反应时也一定能离开这一页
}

// 内容是慢慢加载出来的：在几秒内不断对准原来的位置，用户一动手就停
let stop = () => {};
function settle(r) {
  stop();
  const until = Date.now() + 6000; let on = true, calm = 0;
  const off = () => { on = false; ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach((k) => removeEventListener(k, off, true)); };
  stop = off;
  ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach((k) => addEventListener(k, off, { capture: true, passive: true }));
  const step = () => {
    if (!on) return;
    const el = r.id && document.querySelector(`#view [data-id="${CSS.escape(r.id)}"]`), max = document.documentElement.scrollHeight - innerHeight;
    const want = el ? scrollY + el.getBoundingClientRect().top - r.off : r.y;
    if (el || max >= r.y) { if (Math.abs(want - scrollY) > 2) { scrollTo(0, want); calm = 0; } else calm++; }
    if (calm > 40 || Date.now() > until) return off();
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
// 弹窗、大图也算一步：按手机的返回键先关弹窗，不会离开这一页
let wasOv = !!history.state?.ov, skip = false, closeAll = () => {}, isOpen = () => false;
export function bindOverlay(opened, close) { isOpen = opened; closeAll = close; }
export function pushOverlay() {
  if (!history.state?.ov) history.pushState({ ...history.state, ov: 1 }, '');
  wasOv = true;
}
addEventListener('popstate', () => {
  const was = wasOv; wasOv = !!history.state?.ov;
  if (skip) { skip = false; return; }
  if (!was || wasOv || history.state?.n !== s.at) return;
  if (isOpen()) closeAll(); else history.back(); // 弹窗早就关了，这一步是空的，接着退
});
// 本站里的上一页（没有就是首页）
export const prevPath = () => (s.list[s.at]?.root ? '/' : s.list[s.at - 1]?.path || '/');
let resting = 0;
addEventListener('scroll', () => { clearTimeout(resting); resting = setTimeout(() => { if (started && !replacing && history.state?.n === s.at && s.list[s.at]?.path === currentPath()) remember(); }, 120); }, { passive: true });
addEventListener('pagehide', () => { if (started) { remember(); save(); } });
document.addEventListener('visibilitychange', () => { if (started && document.hidden) { remember(); save(); } });
