// 做贺卡：选节日和背景，放自己的照片（自动抠人像），选祝福语和字体，存成图片
import { FESTIVALS, openFestivals, windowOf, ZH_FONTS, EN_FONTS, COLORS } from './data.js?v=125';
import { drawCard, personBox, homeOf, W, H } from './draw.js?v=122';
import { readPhoto, cutOut, whiteEdge, warmUp } from './cutout.js?v=120';
import { quietFocus } from '../ui.js?v=113';
import { retouch } from './retouch.js?v=120';
const BG = new URL('./bg/', import.meta.url).href, KEY = 'card';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const load = (src) => new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => bad(new Error('图片没有打开')); i.src = src; });
function useFont(name, w) { // 用到哪个字体才下载哪个
  const id = 'f-' + name.replace(/\W/g, ''); let l = document.getElementById(id);
  if (!l) { l = document.createElement('link'); l.id = id; l.rel = 'stylesheet'; l.href = `https://fonts.googleapis.com/css2?family=${name.replace(/ /g, '+')}${w !== 400 ? ':wght@' + (w === 900 ? '700;900' : w) : ''}&display=swap`; l.ready = new Promise((r) => { l.onload = l.onerror = r; }); document.head.append(l); }
  return l.ready || Promise.resolve();
}
let kept = null; // 照片只留在内存里，离开页面再回来还在；关掉网页就没有了

// T：简繁转换；save(file)：把做好的图片交给外面保存或发送；toast：小提示；start：先打开哪个节日；all：不管日期，全部节日都显示（试用版）
export function mountCard(root, { T = (s) => s, tw = false, save, toast = () => {}, start, all = false } = {}) {
  const fests = all ? FESTIVALS : openFestivals();
  const fontSet = tw ? ZH_FONTS.filter((f) => f.trad).map((f) => ({ ...f, f: f.t || f.f })) : ZH_FONTS, pick = (l, k) => l.find((f) => f.k === k) || l[0];
  let saved = {}; try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* 存不了也能用 */ }
  const s = { tab: 'bg', say: 0, mine: false, upright: false, cut: true, edge: true, face: 1, photo: null, raw: null, body: null, look: null, back: null, ...kept, from: kept?.from ?? saved.from ?? '' };
  const fest = () => FESTIVALS.find((f) => f.k === s.k), remember = () => { kept = s; };
  function setFest(k) { s.k = k; const f = fest(); s.zh = f.zh; s.en = f.en; setBg(0); setSay(0); }
  function setBg(i) { s.bg = i; s.back = null; s.ink = fest().bg[i][2]; }
  function setSay(i) { const [a, b, c] = fest().say[i]; Object.assign(s, { say: i, title: T(a), eng: b, words: T(c) }); }
  if (!fests.some((f) => f.k === s.k)) setFest((fests.find((f) => f.k === start) || fests[0]).k);

  root.innerHTML = `<div class="cardmk" data-noconv><div class="cm-stage"><canvas class="cm-cv" width="${W}" height="${H}" role="img"></canvas><button type="button" class="cm-done" data-done>${T('写好了')}</button><p class="cm-busy" role="status" hidden></p></div>
    <div class="cm-side"><div class="cm-tabs" role="tablist" aria-label="${T('做贺卡的步骤')}">${[['bg', '节日背景'], ['pic', '照片'], ['say', '祝福语'], ['font', '字体']].map(([k, n]) => `<button type="button" role="tab" data-tab="${k}">${T(n)}</button>`).join('')}</div>
    <div class="cm-panel" role="tabpanel"></div><div class="cm-foot"><button type="button" class="btn big" data-save>${T('做好了，去发送')}</button></div></div>
    <input type="file" accept="image/*" hidden data-file="photo"><input type="file" accept="image/*" hidden data-file="back"></div>`;
  const $ = (q) => root.querySelector(q), cv = $('.cm-cv'), panel = $('.cm-panel'), busyEl = $('.cm-busy');
  const mk = $('.cardmk');
  const busy = (t) => { busyEl.hidden = !t; busyEl.textContent = t ? T(t) : ''; };

  let bgImg = null, bgKey = '', turn = 0, queued = false;
  const small = () => { const f = pick(fontSet, /^(xing|cao)$/.test(s.zh) ? 'kai' : s.zh); return { ...f, w: Math.min(f.w, 700) }; }; // 行书、草书写小字认不清，小字改用楷体
  const spec = () => ({ bg: bgImg, person: s.body, look: s.look, title: s.title.trim(), en: s.eng.trim(), words: s.words.trim(), from: s.from.trim(), zh: pick(fontSet, s.zh), small: small(), enf: pick(EN_FONTS, s.en), ink: [s.ink, COLORS[s.ink][1]], upright: s.upright, veil: s.back ? 0 : fest().bg[s.bg][3], brand: T('邻里圈') + ' fongbee.com' });
  const paint = () => { cv.classList.toggle('can-move', !!s.body); if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; drawCard(cv, spec()); }); };
  async function ready() { // 背景和字体都到了再画一遍，保存前也等它
    const me = ++turn, c = spec(), key = s.back ? 'mine' : fest().bg[s.bg][0];
    cv.setAttribute('aria-label', `${T('贺卡预览：')}${c.title}，${c.words}`);
    const jobs = [];
    if (s.back) { bgImg = s.back; bgKey = key; } else if (key !== bgKey) jobs.push(load(`${BG}${key}.webp`).then((i) => { if (me === turn) { bgImg = i; bgKey = key; paint(); } }).catch(() => toast(T('背景没有打开，请再点一次'))));
    jobs.push(Promise.race([new Promise((r) => setTimeout(r, 6000)), Promise.all([[c.zh, c.title, c.zh.w], [c.small, c.words + c.from + '—', c.small.w], [c.enf, c.en, c.enf.w]].map(([f, t, w]) => useFont(f.f, f.w).then(() => document.fonts.load(`${w} 60px "${f.f}"`, t || 'a')).catch(() => {})))]));
    paint(); await Promise.all(jobs); if (me === turn) paint();
  }
  const change = () => { remember(); ready(); };

  // ---------- 照片 ----------
  function person(rim) { // 美颜和白边做过一次就留着，来回切换不用再等
    const made = s.photo.made ||= {}, face = made[s.face] ||= s.face ? retouch(s.photo.pic, s.face) : s.photo.pic; return rim ? (made['e' + s.face] ||= whiteEdge(face, rim)) : face;
  }
  function place(keep) { // 按现在的选择准备好要画的人像
    if (!s.raw) { s.body = null; return; }
    const cut = s.cut && s.photo, rim = cut && s.edge ? Math.max(4, Math.round(Math.max(s.photo.pic.width, s.photo.pic.height) * 0.011)) : 0; s.body = cut ? person(rim) : s.raw;
    const look = { framed: !cut, foot: cut && s.photo.foot, rim, upright: s.upright }; s.look = keep && s.look ? { ...look, x: s.look.x, y: s.look.y, k: s.look.k } : { ...look, ...homeOf(s.body, look) };
  }
  async function takePhoto(file) {
    busy('正在打开照片…');
    try { s.raw = await readPhoto(file); } catch { busy(''); return toast(T('这张照片打不开，请换一张')); }
    await doCut(); tab('pic');
  }
  async function doCut() {
    s.photo = null; s.cut = true; busy('正在抠出人像，第一次要等几秒…'); await new Promise((r) => setTimeout(r, 40));
    try { s.photo = await cutOut(s.raw); if (!s.photo) toast(T('照片里没有找到人，先放整张照片')); } catch (e) { console.warn('抠像', e); toast(T('这次没有抠成，先放整张照片')); }
    if (!s.photo) s.cut = false; place(); busy(''); change();
  }
  // 手指拖动人像，两根手指放大缩小
  const fingers = new Map(); let pinch = 0, from = null;
  const at = (e) => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height }; };
  const resize = (k) => { const b = personBox(s.body, s.look), foot = s.look.y + b.h / 2; s.look.k = Math.max(0.4, Math.min(2.2, k)); s.look.y = foot - personBox(s.body, s.look).h / 2; const r = $('[data-size]'); if (r) r.value = s.look.k; paint(); };
  // 发送之前随时能改：不管停在哪一栏，按住贺卡任何地方都能挪人像；轻点人像去“照片”，轻点上面的字去“祝福语”
  cv.addEventListener('touchstart', (e) => { if (s.body || mk.classList.contains('typing')) e.preventDefault(); }, { passive: false }); // 不让浏览器把它当成翻页或长按
  cv.addEventListener('pointerdown', (e) => {
    if (mk.classList.contains('typing')) { from = null; document.activeElement?.blur(); return untype(); } // 正在打字时碰一下贺卡：收起键盘，贺卡恢复原样
    const p = at(e); if (e.isPrimary) { fingers.clear(); from = { ...p, moved: false }; } else if (from) from.moved = true; pinch = 0;
    if (!s.body) return; try { cv.setPointerCapture(e.pointerId); } catch { /* 手指已经抬起 */ } fingers.set(e.pointerId, p);
  });
  cv.addEventListener('pointermove', (e) => { const was = fingers.get(e.pointerId); if (!was) return; const p = at(e); if (from && !from.moved) { if (fingers.size === 1 && Math.hypot(p.x - from.x, p.y - from.y) < 24) return; from.moved = true; } fingers.set(e.pointerId, p);
    if (fingers.size === 1) { s.look.x = Math.max(0, Math.min(W, s.look.x + p.x - was.x)); s.look.y = Math.max(300, Math.min(H + 300, s.look.y + p.y - was.y)); paint(); }
    else { const [a, b] = [...fingers.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) resize(s.look.k * d / pinch); pinch = d; } });
  for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, (e) => {
    fingers.delete(e.pointerId); pinch = 0; remember(); const t = from; if (!e.isPrimary) return; from = null; if (!t || t.moved || n !== 'pointerup') return;
    const b = s.body && personBox(s.body, s.look), on = b && Math.abs(t.x - s.look.x) < b.w / 2 && Math.abs(t.y - s.look.y) < b.h / 2, k = on ? 'pic' : t.y < 700 ? 'say' : ''; if (k && k !== s.tab) tab(k);
  });

  // ---------- 下面四栏 ----------
  const on = (x) => `class="${x ? 'on' : ''}" aria-pressed="${!!x}"`;
  const md = (d) => `${d.getMonth() + 1}月${d.getDate()}日`, when = () => { const w = windowOf(s.k); return w ? `上线后，${fest().n}模板从 ${w.from.getFullYear()} 年 ${md(w.from)} 显示到 ${md(w.to)}，过后自动收起` : `${fest().n}全年都显示`; };
  const views = {
    bg: () => `<div class="cm-row" data-keep="fest">${fests.map((f) => `<button type="button" ${on(f.k === s.k)} data-fest="${f.k}">${T(f.n)}</button>`).join('')}</div>${all ? `<p class="cm-note">${when()}</p>` : ''}
      <h3>${T('推荐的背景')}</h3><div class="cm-bgs">${fest().bg.map(([, n], i) => `<button type="button" ${on(!s.back && i === s.bg)} data-bg="${i}"><i aria-hidden="true" style="background:url(${BG}${s.k}-all.webp?n=${fest().bg.length}) ${(i * 1.02 + 0.01) / (fest().bg.length * 1.02 - 1) * 100}% 0/${fest().bg.length * 102}% 100%"></i><span>${T(n)}</span></button>`).join('')}<button type="button" ${on(s.back)} data-pick="back"><i aria-hidden="true">＋</i><span>${T('用我的照片')}</span></button></div>`,
    pic: () => !s.raw ? `<button type="button" class="cm-drop" data-pick="photo"><b>${T('选一张照片')}</b><span>${T('会自动把人像抠出来，放到贺卡上')}</span></button><p class="cm-note">${T('照片只在你的手机里处理，不会上传。')}</p>`
      : `<div class="cm-row wrap">${s.photo ? `<button type="button" ${on(s.cut)} data-cut="1">${T('只要人像')}</button>` : ''}<button type="button" ${on(!s.cut)} data-cut="0">${T('整张照片')}</button>${s.cut ? `<button type="button" ${on(s.edge)} data-edge>${T('白边')}</button>` : ''}</div>
      ${s.cut ? `<div class="cm-row wrap cm-face"><span>${T('美颜')}</span>${['不用', '自然', '明显'].map((n, i) => `<button type="button" ${on(i === s.face)} data-face="${i}">${T(n)}</button>`).join('')}</div>` : ''}
      <label class="cm-size"><span>${T('大小')}</span><input type="range" min="0.4" max="2.2" step="0.01" value="${s.look.k}" data-size></label><p class="cm-note">${T('按住贺卡就能挪照片，两根手指能放大缩小。发送之前随时都能改。')}</p>
      <div class="cm-row wrap"><button type="button" data-pick="photo">${T('换一张照片')}</button><button type="button" data-drop>${T('不放照片')}</button></div>`,
    say: () => `<h3>${T(`推荐的${fest().n}${s.k === 'hi' ? '' : '祝福语'}`)}</h3><div class="cm-says">${fest().say.map(([a, b, c, w], i) => `<button type="button" ${on(i === s.say)} data-say="${i}"><b>${T(a)}</b><em>${b}</em><i>${T(w)}</i><span>${T(c)}</span></button>`).join('')}</div>
      <h3>${T('也可以自己写')}</h3><div class="cm-form" data-noconv>${[['title', '大字', 10], ['eng', '英文', 40]].map(([k, n, m]) => `<label>${T(n)}<input id="cm-${k}" data-in="${k}" enterkeyhint="done" maxlength="${m}" value="${esc(s[k])}"></label>`).join('')}<label>${T('祝福语')}<textarea id="cm-words" data-in="words" maxlength="70" rows="3">${esc(s.words)}</textarea></label><label>${T('落款')}<input id="cm-from" data-in="from" enterkeyhint="done" maxlength="16" value="${esc(s.from)}" placeholder="${T('例如：小王一家')}"></label></div>`,
    font: () => `<h3>${T('中文字体')}</h3><div class="cm-fonts" data-keep="zh">${fontSet.map((f) => `<button type="button" ${on(f.k === pick(fontSet, s.zh).k)} data-zh="${f.k}"><b style="font-family:'${f.f}';font-weight:${f.w}">${T('祝福')}</b><span>${T(f.n)}</span></button>`).join('')}</div>
      <h3>${T('英文字体')}</h3><div class="cm-fonts en">${EN_FONTS.map((f) => `<button type="button" ${on(f.k === s.en)} data-en="${f.k}"><b style="font-family:'${f.f}';font-weight:${f.w}">Best Wishes</b></button>`).join('')}</div>
      <h3>${T('排列')}</h3><div class="cm-row wrap"><button type="button" ${on(!s.upright)} data-up="0">${T('横排')}</button><button type="button" ${on(s.upright)} data-up="1">${T('竖排')}</button></div>
      <h3>${T('文字颜色')}</h3><div class="cm-row wrap">${Object.entries(COLORS).map(([k, [n, c]]) => `<button type="button" ${on(k === s.ink)} data-ink="${k}"><i class="cm-dot" style="background:${c}"></i>${T(n)}</button>`).join('')}</div>`,
  };
  function tab(k, same) {
    const row = panel.querySelector('[data-keep]'), left = same && row ? row.scrollLeft : null; s.tab = k;
    root.querySelectorAll('[data-tab]').forEach((b) => { b.setAttribute('aria-selected', b.dataset.tab === k); b.classList.toggle('on', b.dataset.tab === k); });
    panel.innerHTML = views[k]();
    const r = panel.querySelector('[data-keep]'), sel = r?.querySelector('.on'); if (r) r.scrollLeft = left ?? (sel ? sel.offsetLeft - r.clientWidth / 2 + sel.offsetWidth / 2 : 0);
    if (k === 'say') panel.querySelectorAll('[data-in]').forEach(quietFocus);
    untype(); // 正在写的框被换掉时，苹果手机不一定会通知
    if (k === 'font') for (const f of [...fontSet, ...EN_FONTS]) useFont(f.f, f.w);
    if (k === 'pic') warmUp().catch(() => {});
  }
  root.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b || !root.contains(b)) return; const d = b.dataset;
    if (d.tab) { tab(d.tab); if (panel.getBoundingClientRect().top < 0) panel.scrollIntoView({ block: 'nearest' }); return; }
    if (d.pick) return $(`[data-file=${d.pick}]`).click();
    if ('done' in d) return document.activeElement?.blur();
    if ('save' in d) return finish(b);
    if (d.fest) setFest(d.fest); else if (d.bg) setBg(+d.bg); else if (d.say) setSay(+d.say);
    else if (d.zh) s.zh = d.zh; else if (d.en) s.en = d.en; else if (d.ink) s.ink = d.ink;
    else if (d.up) { s.upright = d.up === '1'; place(); } else if (d.cut) { s.cut = d.cut === '1'; place(); } else if ('edge' in d) { s.edge = !s.edge; place(true); }
    else if (d.face) { s.face = +d.face; if (s.face && !s.photo.made[s.face]) { busy('正在美颜…'); await new Promise((r) => setTimeout(r, 40)); } place(true); busy(''); }
    else if ('drop' in d) { s.raw = s.photo = s.body = null; } else return;
    const key = Object.keys(d)[0]; change(); tab(s.tab, true); root.querySelector(`[data-${key}="${d[key]}"]`)?.focus({ preventScroll: true });
  });
  // 手机上打字：键盘会占掉半个屏幕，所以贺卡先收成上半截（文字都在那里），正在写的框紧贴在它下面
  const phone = () => matchMedia('(pointer: coarse)').matches && mk.clientWidth < 800, field = () => { const a = document.activeElement; return a?.dataset?.in && panel.contains(a) ? a : null; };
  const settle = () => { const f = field(); if (!f || !mk.classList.contains('typing')) return; const d = f.closest('label').getBoundingClientRect().top - $('.cm-stage').getBoundingClientRect().bottom - 6; if (Math.abs(d) > 4) window.scrollBy(0, d); };
  root.addEventListener('focusin', () => { if (!field() || !phone()) return; mk.classList.add('typing'); settle(); for (const t of [120, 350, 700]) setTimeout(settle, t); });
  function untype() { if (field() || !mk.classList.contains('typing')) return; const l = panel.querySelector('.cm-form'), was = l?.getBoundingClientRect().top; mk.classList.remove('typing'); if (l) window.scrollBy(0, l.getBoundingClientRect().top - Math.max(was, $('.cm-stage').getBoundingClientRect().bottom + 6)); }
  root.addEventListener('focusout', () => setTimeout(untype, 200));
  let keys = false; const html = document.documentElement, eye = new MutationObserver(() => { if (!mk.isConnected) return eye.disconnect(); const up = html.classList.contains('kb'); if (keys && !up) { field()?.blur(); untype(); } keys = up; }); eye.observe(html, { attributes: true, attributeFilter: ['class'] }); // 键盘收起了，有的手机不会告诉输入框
  root.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229 && e.target.matches('input[data-in]')) { e.preventDefault(); e.target.blur(); } });
  root.addEventListener('input', (e) => {
    const d = e.target.dataset; if (d.size !== undefined) return s.body && resize(+e.target.value);
    if (!d.in) return; s[d.in] = e.target.value; if (d.in !== 'from') { s.say = -1; panel.querySelectorAll('[data-say]').forEach((b) => { b.className = ''; b.setAttribute('aria-pressed', 'false'); }); }
    else try { localStorage.setItem(KEY, JSON.stringify({ from: s.from })); } catch { /* 存不了也能用 */ }
    change();
  });
  root.addEventListener('change', async (e) => {
    const k = e.target.dataset.file, f = e.target.files?.[0]; if (!k || !f) return; e.target.value = '';
    if (k === 'photo') return takePhoto(f);
    try { s.back = await readPhoto(f); s.ink = 'w'; change(); tab(s.tab, true); } catch { toast(T('这张照片打不开，请换一张')); }
  });
  async function finish(b) {
    if (b.disabled) return; b.disabled = true; b.textContent = T('正在做图片…');
    try {
      await ready(); const out = document.createElement('canvas'); out.width = W; out.height = H; drawCard(out, spec());
      const blob = await new Promise((r) => out.toBlob(r, 'image/jpeg', 0.92)); if (!blob) throw new Error('图片没有生成');
      await save(new File([blob], `linliquan-card-${s.k}.jpg`, { type: 'image/jpeg' }));
    } catch (x) { console.warn('贺卡', x); toast(T('图片没有做成，请再试一次')); }
    b.disabled = false; b.textContent = T('做好了，去发送');
  }
  tab(s.tab); ready();
}
