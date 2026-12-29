// 通用界面零件：底部弹层、看大图、顶栏随滚动收起、占位骨架。不依赖业务数据。
import { thumb } from './feed-logic.js?v=90';
const ICON_X = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

// ---------- 底部弹层（手机从下面滑出，电脑居中） ----------
const open = [];
let opened = () => {};
export const onOverlay = (f) => { opened = f; }; // 弹层或大图打开时通知一声（用来接手机的返回键）
export function openSheet(html, { label = '', cls = '', onClose } = {}) {
  const opener = document.activeElement;
  const m = document.createElement('div');
  m.className = `sheet-bg ${cls}`;
  m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${label}" tabindex="-1">
    <div class="sheet-grip" aria-hidden="true"></div><button class="sheet-x" type="button" aria-label="关闭">${ICON_X}</button>
    <div class="sheet-in">${html}</div></div>`;
  document.body.append(m);
  document.documentElement.classList.add('sheet-open');
  const box = m.firstElementChild;
  let done = false;
  const close = (reason) => {
    if (done) return; done = true;
    open.splice(open.indexOf(close), 1);
    if (!open.length) document.documentElement.classList.remove('sheet-open');
    m.classList.remove('in');
    setTimeout(() => m.remove(), 220);
    onClose?.(reason);
    if (reason !== 'route' && opener?.isConnected) opener.focus({ preventScroll: true });
  };
  open.push(close);
  m.querySelector('.sheet-x').onclick = () => close('x');
  m.addEventListener('click', (e) => { if (e.target === m) close('x'); });
  m.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); close('x'); }
    if (e.key !== 'Tab') return;
    const f = [...box.querySelectorAll('a[href],button,input,select,textarea')].filter((x) => !x.disabled && x.offsetParent);
    if (!f.length) return;
    const last = f[f.length - 1];
    if (e.shiftKey && (document.activeElement === f[0] || document.activeElement === box)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); f[0].focus(); }
  });
  // 按住顶部往下拖可以关掉
  let y0 = null, dy = 0;
  box.addEventListener('touchstart', (e) => { y0 = box.scrollTop <= 0 && e.target.closest('.sheet-grip,h2') ? e.touches[0].clientY : null; dy = 0; }, { passive: true });
  box.addEventListener('touchmove', (e) => { if (y0 == null) return; dy = Math.max(0, e.touches[0].clientY - y0); box.style.transition = 'none'; box.style.transform = `translateY(${dy}px)`; }, { passive: true });
  box.addEventListener('touchend', () => { if (y0 == null) return; box.style.transition = ''; box.style.transform = ''; if (dy > 90) close('x'); y0 = null; });
  requestAnimationFrame(() => m.classList.add('in'));
  box.focus({ preventScroll: true }); opened();
  return { el: box, close };
}
export const closeSheets = (why = 'route') => [...open].forEach((c) => c(why));

// ---------- 全屏看图：左右滑动，点一下或按 Esc 关闭 ----------
export function openViewer(urls, start = 0) {
  const opener = document.activeElement;
  const v = document.createElement('div');
  v.className = 'viewer'; v.tabIndex = -1;
  v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); v.setAttribute('aria-label', '查看图片');
  const track = document.createElement('div'); track.className = 'vw-track';
  urls.forEach((u, k) => { const d = document.createElement('div'), i = new Image(); i.alt = '';
    if (Math.abs(k - start) > 1) i.loading = 'lazy'; // 旁边的先准备好，远的等滑到再加载
    const s = thumb(u); if (s !== u) { d.style.backgroundImage = `url("${encodeURI(decodeURI(s))}")`; i.onload = () => { d.style.backgroundImage = ''; }; } // 大图没到之前先显示小图
    i.src = u; d.append(i); track.append(d); });
  v.innerHTML = `<button class="vw-x" type="button" aria-label="关闭">${ICON_X}</button><span class="vw-n"></span>`;
  v.prepend(track); document.body.append(v);
  document.documentElement.classList.add('sheet-open');
  const n = v.querySelector('.vw-n'), at = () => Math.round(track.scrollLeft / track.clientWidth);
  const count = () => { n.textContent = urls.length > 1 ? `${at() + 1} / ${urls.length}` : ''; };
  const close = () => { if (!v.isConnected) return; open.splice(open.indexOf(close), 1); v.remove(); if (!open.length) document.documentElement.classList.remove('sheet-open'); opener?.focus?.({ preventScroll: true }); };
  open.push(close);
  track.scrollLeft = start * track.clientWidth; count();
  track.addEventListener('scroll', count, { passive: true });
  const zoom = pinchZoom(track);
  v.onclick = () => { if (zoom.on()) zoom.reset(); else close(); };
  v.onkeydown = (e) => {
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') track.scrollBy({ left: (e.key === 'ArrowRight' ? 1 : -1) * track.clientWidth, behavior: 'smooth' });
  };
  v.focus({ preventScroll: true }); opened();
}

// 看大图时两指放大缩小（App 里整页不能缩放，所以图片自己处理）；放大后单指拖动，点一下复原
function pinchZoom(track) {
  let img = null, s = 1, x = 0, y = 0, st = null;
  const apply = () => { if (img) { img.style.transition = st ? 'none' : 'transform 150ms'; img.style.transform = s > 1 ? `translate(${x}px,${y}px) scale(${s})` : ''; } track.style.overflowX = s > 1 ? 'hidden' : ''; };
  const reset = () => { s = 1; x = y = 0; st = null; apply(); img = null; };
  const dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  const grab = (t) => { st = s > 1 ? { px: t.clientX - x, py: t.clientY - y } : null; };
  track.addEventListener('touchstart', (e) => {
    const im = e.target.closest('.vw-track>div')?.querySelector('img'); if (!im) return;
    if (img && img !== im) reset(); img = im;
    if (e.touches.length === 2) { st = { d: dist(e.touches), s }; e.preventDefault(); } else if (e.touches.length === 1) grab(e.touches[0]);
  }, { passive: false });
  track.addEventListener('touchmove', (e) => {
    if (!img || !st) return;
    if (e.touches.length === 2 && st.d) { e.preventDefault(); s = Math.min(5, Math.max(1, st.s * dist(e.touches) / st.d)); if (s === 1) x = y = 0; apply(); }
    else if (e.touches.length === 1 && st.px != null && s > 1) { e.preventDefault(); x = e.touches[0].clientX - st.px; y = e.touches[0].clientY - st.py; apply(); }
  }, { passive: false });
  track.addEventListener('touchend', (e) => { if (!e.touches.length) { st = null; if (s < 1.05) reset(); else apply(); } else if (e.touches.length === 1) grab(e.touches[0]); });
  return { on: () => s > 1, reset };
}

// ---------- 往下滑收起顶栏，往上滑马上回来 ----------
export function bindHideOnScroll(body = document.body) {
  let last = 0, acc = 0, tick = false;
  const run = () => {
    tick = false;
    const y = Math.max(0, window.scrollY), d = y - last; last = y;
    if (document.documentElement.classList.contains('sheet-open')) return;
    if (y < 80) { acc = 0; body.classList.remove('bar-up'); return; }
    acc = Math.sign(d) === Math.sign(acc) ? acc + d : d;
    if (acc > 24) body.classList.add('bar-up'); else if (acc < -16) body.classList.remove('bar-up');
  };
  window.addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(run); } }, { passive: true });
}

// ---------- 手机键盘：弹出时把底部的输入栏抬到键盘上面，收起后放回去 ----------
export function bindKeyboard(root = document.documentElement) {
  const vv = window.visualViewport; if (!vv) return;
  const C = window.Capacitor; if (C && C.isNativePlatform && C.isNativePlatform() && C.Plugins && C.Plugins.Keyboard) return; // App 里由键盘插件处理（native.js）
  const typing = () => document.activeElement?.matches?.('input,textarea,select');
  const run = () => {
    const kb = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)), on = typing() && vv.scale < 1.05 && kb > 120;
    root.style.setProperty('--kb', on ? kb + 'px' : '0px'); root.classList.toggle('kb', on);
  };
  vv.addEventListener('resize', run); vv.addEventListener('scroll', run);
  document.addEventListener('focusout', () => setTimeout(run, 60)); document.addEventListener('focusin', () => setTimeout(run, 300));
}

// iPhone 的 Safari 点打字框时会自己把整页往上推，帖子被推走，只剩一片空白。底部的输入栏本来就会抬到键盘上面，不需要它推：由我们来聚焦，并告诉它不要滚动。
export function quietFocus(el) {
  let at = null;
  el.addEventListener('touchstart', (e) => { const t = e.touches[0]; at = e.touches.length === 1 ? [t.clientX, t.clientY] : null; }, { passive: true });
  el.addEventListener('touchend', (e) => {
    const t = e.changedTouches[0], tap = at && Math.hypot(t.clientX - at[0], t.clientY - at[1]) < 10; at = null;
    if (!tap || document.activeElement === el) return; // 已经在打字：照常点选文字
    e.preventDefault(); el.focus({ preventScroll: true }); el.setSelectionRange(el.value.length, el.value.length);
  });
}
// 键盘弹出后，如果正在回复的那条被输入栏挡住，往上挪到刚好看得见
export function keepAbove(el, bar, ms = 500) {
  setTimeout(() => {
    if (!el.isConnected || !bar.isConnected || !bar.contains(document.activeElement)) return;
    const over = el.getBoundingClientRect().bottom + 10 - bar.getBoundingClientRect().top; if (over > 0) window.scrollBy({ top: over, behavior: 'smooth' });
  }, ms);
}

export const skeleton = (kind = 'post', n = 5) => `<div class="sk sk-${kind}" aria-hidden="true">${'<div class="sk-i"><i></i><div><b></b><b></b><b></b></div></div>'.repeat(n)}</div><p class="sr" role="status">加载中…</p>`;
