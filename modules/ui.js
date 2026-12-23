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
  v.onclick = close;
  v.onkeydown = (e) => {
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') track.scrollBy({ left: (e.key === 'ArrowRight' ? 1 : -1) * track.clientWidth, behavior: 'smooth' });
  };
  v.focus({ preventScroll: true }); opened();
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
  const typing = () => document.activeElement?.matches?.('input,textarea,select,.typebox');
  const run = () => {
    const kb = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)), on = typing() && vv.scale < 1.05 && kb > 120;
    root.style.setProperty('--kb', on ? kb + 'px' : '0px'); root.classList.toggle('kb', on);
  };
  vv.addEventListener('resize', run); vv.addEventListener('scroll', run);
  document.addEventListener('focusout', () => setTimeout(run, 60)); document.addEventListener('focusin', () => setTimeout(run, 300));
}

// ---------- 苹果手机上的 Chrome、谷歌 App、Edge：普通打字框的键盘上面总会出现“密码、信用卡、地址”图标，网页的设置关不掉 ----------
// 它们只认 input 和 textarea，所以在这几个浏览器里，把写评论、私信、帖子的框换成可编辑的文字区域；用法不变（value、focus、oninput）。其他浏览器不动。
const AUTOFILL_BAR = /CriOS|GSA\/|EdgiOS/.test(navigator.userAgent);
export function plainBox(el, T = (s) => s) {
  if (!el || !AUTOFILL_BAR) return el;
  const d = document.createElement('div'), one = el.tagName === 'INPUT', max = el.maxLength > 0 ? el.maxLength : Infinity, ph = T(el.placeholder);
  d.id = el.id; d.className = `${el.className} typebox`.trim(); d.tabIndex = 0;
  d.setAttribute('contenteditable', 'plaintext-only'); if (d.contentEditable !== 'plaintext-only') d.contentEditable = 'true';
  d.setAttribute('role', 'textbox'); d.setAttribute('aria-multiline', String(!one)); d.setAttribute('aria-label', T(el.getAttribute('aria-label')) || ph);
  d.dataset.ph = ph; d.dataset.noconv = ''; // 自己写的字不做简繁转换
  const read = () => { const s = d.innerText.replace(/\r/g, '').replace(/\u00a0/g, ' ').replace(/\n$/, ''); return one ? s.replace(/\n+/g, ' ') : s; };
  const mark = () => d.classList.toggle('is-blank', !d.textContent && !read());
  const toEnd = () => { const s = getSelection(); s.selectAllChildren(d); s.collapseToEnd(); };
  const cut = () => { const s = read(); if (s.length > max) { d.textContent = s.slice(0, max); toEnd(); } };
  Object.defineProperty(d, 'value', { get: read, set: (v) => { d.textContent = v ?? ''; mark(); } });
  d.focus = (o) => { HTMLElement.prototype.focus.call(d, o); toEnd(); };
  d.addEventListener('input', (e) => { if (!e.isComposing) cut(); mark(); });
  d.addEventListener('compositionend', () => { cut(); mark(); });
  if (one) d.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); d.closest('form')?.requestSubmit(); } });
  d.value = el.value; el.replaceWith(d); return d;
}

export const skeleton = (kind = 'post', n = 5) => `<div class="sk sk-${kind}" aria-hidden="true">${'<div class="sk-i"><i></i><div><b></b><b></b><b></b></div></div>'.repeat(n)}</div><p class="sr" role="status">加载中…</p>`;
