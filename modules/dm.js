// 私信里的照片、位置、语音：录音、播放、选位置，以及它们在聊天里的样子。
import { suggest, reverse } from './geocode.js?v=97';
import { placeLabel, blur } from './place.js?v=110';
import { pickMap, bizMiniMap, navUrl, hasPos } from './bizmap.js?v=110';

export const DM_BUCKET = 'linli-dm', MAX_SEC = 60;
const num = (n) => (Number.isFinite(+n) ? +n : 0), clamp = (n, a, b) => Math.min(b, Math.max(a, n));
export const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// 照片在聊天里占多大：先留好位置，图片到了页面不会跳
export function picBox(w, h) {
  w = num(w); h = num(h); if (w <= 0 || h <= 0) return [180, 180];
  const k = Math.min(220 / w, 260 / h, 1); return [Math.round(clamp(w * k, 90, 220)), Math.round(clamp(h * k, 90, 260))];
}
export const voiceWidth = (sec) => Math.round(92 + clamp(num(sec), 1, MAX_SEC) * 2.2);
// 位置卡片上的小地图：直接拼几张地图图片，比放一个完整的地图轻很多
export function tiles(lat, lon, z = 15, w = 240, h = 120) {
  const n = 2 ** z, r = (clamp(num(lat), -85, 85) * Math.PI) / 180;
  const x = ((num(lon) + 180) / 360) * n * 256, y = ((1 - Math.asinh(Math.tan(r)) / Math.PI) / 2) * n * 256, l = x - w / 2, t = y - h / 2, out = [];
  for (let i = Math.floor(l / 256); i <= Math.floor((l + w - 1) / 256); i++) for (let j = Math.floor(t / 256); j <= Math.floor((t + h - 1) / 256); j++)
    if (j >= 0 && j < n) out.push({ url: `https://tile.openstreetmap.org/${z}/${((i % n) + n) % n}/${j}.png`, x: Math.round(i * 256 - l), y: Math.round(j * 256 - t) });
  return out;
}

export function dmHTML(m, { esc, icon }) {
  const x = m.media || {};
  if (m.kind === 'image' && x.path) { const [w, h] = picBox(x.w, x.h); return `<button type="button" class="dm-pic" data-path="${esc(x.path)}" style="width:${w}px;height:${h}px" aria-label="看大图"><img alt="照片" hidden></button>`; }
  if (m.kind === 'voice' && x.path) { const s = clamp(Math.round(num(x.sec)), 1, MAX_SEC); return `<button type="button" class="bub dm-voice" data-voice="${esc(x.path)}" style="width:${voiceWidth(s)}px" aria-label="播放语音，${s} 秒">${WAVE}<b>${s}″</b></button>`; }
  if (m.kind === 'location' && Number.isFinite(x.lat) && Number.isFinite(x.lon)) return `<button type="button" class="dm-loc"><strong>${esc(x.name || '位置')}</strong>${x.addr ? `<small>${esc(x.addr)}</small>` : ''}
    <span class="dm-map" aria-hidden="true">${tiles(x.lat, x.lon, x.approx ? 13 : 15).map((t) => `<img src="${t.url}" alt="" loading="lazy" style="left:${t.x}px;top:${t.y}px">`).join('')}${x.approx ? '<i class="ring"></i>' : icon('pin')}<em>© OpenStreetMap</em></span></button>`;
  return `<div class="bub">${esc(m.body)}</div>`;
}
const WAVE = '<svg class="i wave" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 10.5a3 3 0 0 1 0 3"/><path d="M10 7.5a7 7 0 0 1 0 9"/><path d="M14 4.5a11 11 0 0 1 0 15"/></svg>';

// ---------- 播放：同一时间只放一条，再点一下停 ----------
let audio = null, playing = null;
export function stopVoice() { audio?.pause(); playing?.classList.remove('on'); playing = null; }
export function playVoice(btn, url, fail) {
  const again = playing === btn; stopVoice(); if (again) return;
  audio ||= new Audio(); playing = btn; btn.classList.add('on');
  const mine = () => playing === btn;
  audio.onended = () => { if (mine()) stopVoice(); };
  audio.onerror = () => { if (mine()) { stopVoice(); fail(); } };
  audio.src = url;
  audio.play().catch((e) => { if (e.name !== 'AbortError' && mine()) { stopVoice(); fail(); } });
}

// ---------- 录音 ----------
const TYPES = ['audio/mp4;codecs=mp4a.40.2', 'audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg'];
export const canRecord = () => !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
export const audioExt = (t) => (/mp4|aac/.test(t) ? 'm4a' : /ogg/.test(t) ? 'ogg' : 'webm');
async function record() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  const off = () => stream.getTracks().forEach((t) => t.stop());
  try {
    const type = TYPES.find((t) => MediaRecorder.isTypeSupported(t)), rec = new MediaRecorder(stream, { ...(type && { mimeType: type }), audioBitsPerSecond: 32000 }), parts = [];
    rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    await new Promise((ok, bad) => { rec.onstart = ok; rec.onerror = () => bad(new Error('record')); rec.start(); });
    const t0 = Date.now();
    return {
      secs: () => (Date.now() - t0) / 1000,
      stop: () => new Promise((ok) => {
        const sec = (Date.now() - t0) / 1000, base = (rec.mimeType || type || 'audio/webm').split(';')[0];
        const end = () => { off(); ok({ blob: new Blob(parts, { type: base }), sec }); }; // 类型不带 codecs，服务器才认得
        if (rec.state === 'inactive') return end();
        rec.onstop = end; rec.stop();
      }),
    };
  } catch (e) { off(); throw e; }
}

// “按住说话”：按住录、松开发、往上滑取消。轻点一下则一直录，再点“发送”（不方便一直按着的人、用键盘的人）。
// hold：按钮；box：录音时出现的提示条；send(blob, 秒)
export function bindVoice({ hold, box, send, toast }) {
  let st = null, seq = 0;
  const draw = () => {
    box.hidden = !st || st.phase !== 'rec'; hold.classList.toggle('on', !!st); hold.classList.toggle('off', !!st?.away);
    hold.textContent = !st ? '按住说话' : st.phase !== 'rec' ? '正在打开麦克风…' : st.free ? '正在录音' : st.away ? '松开手指，取消发送' : '松开发送，上滑取消';
    if (box.hidden) return;
    if (box.dataset.free !== String(!!st.free)) {
      box.dataset.free = String(!!st.free);
      box.innerHTML = `<i class="dm-dot"></i><b role="timer">0:00</b><span></span>${st.free ? '<button type="button" class="btn gray" data-no>取消</button><button type="button" class="btn" data-yes>发送</button>' : ''}`;
      if (st.free) { box.querySelector('[data-no]').onclick = () => finish(false); box.querySelector('[data-yes]').onclick = () => finish(true); }
    }
    box.classList.toggle('off', !!st.away);
    const s = st.rec.secs(), left = Math.ceil(MAX_SEC - s);
    box.querySelector('b').textContent = mmss(s);
    box.querySelector('span').textContent = left <= 10 ? `还能说 ${Math.max(0, left)} 秒` : '';
  };
  async function begin(free) {
    if (st) return; stopVoice();
    const me = st = { id: ++seq, phase: 'ask', free, at: Date.now() }; draw();
    let rec;
    try { rec = await record(); } catch (e) {
      if (st === me) { st = null; draw(); }
      return toast(/NotAllowed|Security/.test(e.name) ? '麦克风没有打开。请在手机或浏览器的设置里，允许邻里圈使用麦克风' : /NotFound/.test(e.name) ? '没有找到麦克风' : '现在录不了音，请再试一次');
    }
    if (st !== me) { rec.stop(); return; } // 等的时候已经离开了
    if (me.drop) { rec.stop(); st = null; draw(); return toast('麦克风已经打开，再按住说一次'); }
    me.rec = rec; me.phase = 'rec'; draw(); navigator.vibrate?.(15);
    me.tm = setInterval(() => { if (me.rec.secs() >= MAX_SEC) finish(!me.away); else draw(); }, 200);
  }
  async function finish(ok) {
    const me = st; if (!me?.rec) return;
    clearInterval(me.tm); st = null; box.dataset.free = ''; draw();
    const { blob, sec } = await me.rec.stop(); if (!ok) return;
    if (sec < 0.8 || !blob.size) return toast('说话时间太短');
    send(blob, clamp(Math.round(sec), 1, MAX_SEC));
  }
  const cancel = () => { if (!st) return; if (st.rec) finish(false); else { st = null; draw(); } };
  hold.addEventListener('pointerdown', (e) => {
    if (e.button || st) return; e.preventDefault(); hold.setPointerCapture?.(e.pointerId); begin(false); st.y = e.clientY;
  });
  hold.addEventListener('pointermove', (e) => { if (!st || st.free || st.y == null) return; const a = st.y - e.clientY > 60; if (a !== !!st.away) { st.away = a; draw(); } });
  hold.addEventListener('pointerup', () => {
    if (!st || st.free) return;
    if (Date.now() - st.at < 350) { st.free = true; draw(); return; }
    if (st.phase === 'rec') finish(!st.away); else st.drop = true;
  });
  // 系统弹出窗口打断了按住的动作：已经在录的不丢，改成点“发送”
  hold.addEventListener('pointercancel', () => { if (!st || st.free) return; if (st.phase === 'rec') { st.free = true; st.away = false; draw(); } else st.drop = true; });
  hold.addEventListener('click', (e) => { if (e.detail === 0 && !st) begin(true); }); // 键盘和读屏
  hold.addEventListener('contextmenu', (e) => e.preventDefault());
  draw();
  return { cancel, busy: () => !!st };
}

// ---------- 选位置 ----------
const at = (o) => new Promise((ok, bad) => { if (!navigator.geolocation) return bad(new Error('no')); navigator.geolocation.getCurrentPosition((p) => ok({ lat: p.coords.latitude, lon: p.coords.longitude }), bad, o); });
const six = (n) => +(+n).toFixed(6);
export function pickLocation({ openSheet, esc, icon, send }) {
  let r = null, pos = null, approx = false, map = null, seq = 0, tm, moved = false;
  const s = openSheet(`<h2>发送位置</h2>
    <div class="dl-q">${icon('search', 's')}<input type="search" id="dlQ" placeholder="搜索别的地点或地址" autocomplete="off" enterkeyhint="search"></div><div class="pl-list" id="dlList" hidden></div>
    <div class="pl-map" id="dlMap" role="img" aria-label="地图"></div><p class="dl-at" id="dlAt" role="status"></p>
    <div class="seg dl-seg"><button type="button" data-a="" class="on" aria-pressed="true">准确位置</button><button type="button" data-a="1" aria-pressed="false">大概位置</button></div>
    <button type="button" class="btn big" id="dlGo" disabled>发送</button>`, { label: '发送位置', cls: 'sheet-loc', onClose: () => { seq++; clearTimeout(tm); map?.remove(); map = null; } });
  const $ = (q) => s.el.querySelector(q), q = $('#dlQ'), list = $('#dlList');
  const say = (h) => { $('#dlAt').innerHTML = h; };
  // 发出去的内容：大概位置只留路名，坐标取整（误差约 1 公里以内）
  function out() {
    if (approx) { const b = r ? blur(r, pos) : null; return { lat: Math.round(pos.lat * 100) / 100, lon: Math.round(pos.lon * 100) / 100, name: b && b.text !== '附近' ? b.text : '大概位置', addr: '大概范围', approx: true }; }
    const l = r ? placeLabel(r) : { title: '', sub: '' };
    return { lat: six(pos.lat), lon: six(pos.lon), name: (l.title || '地图上的位置').slice(0, 120), addr: (l.sub || '').slice(0, 200), approx: false };
  }
  async function draw() {
    const o = out(), my = ++seq; map?.remove(); map = null;
    let el = $('#dlMap'); const n = el.cloneNode(false); n.className = 'pl-map'; el.replaceWith(n); el = n;
    label(); $('#dlGo').disabled = false;
    try { const m = await pickMap(el, o, (p) => { pos = p; r = null; moved = true; label(); name(); }, moved ? '这' : '你'); if (my !== seq || !el.isConnected) m.remove(); else map = m; }
    catch { if (my === seq) el.innerHTML = '<p class="pl-no">地图暂时打不开，位置仍然可以发送</p>'; }
  }
  const label = () => { const o = out(); say(`<b>${esc(o.name)}</b><span>${esc(approx ? '对方只会看到一个大概的范围' : o.addr)}</span>`); };
  async function name() { const p = pos; try { const x = await reverse(p.lat, p.lon); if (pos === p && x?.address) { r = x; label(); } } catch { /* 没有地名也能发 */ } }
  s.el.querySelectorAll('[data-a]').forEach((b) => b.onclick = () => { approx = !!b.dataset.a; s.el.querySelectorAll('[data-a]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); if (pos) draw(); });
  $('#dlGo').onclick = () => { if (!pos) return; const o = out(); s.close('ok'); send(o); };
  async function find() {
    const t = q.value.trim(); if (t.length < 2) { list.hidden = true; return; }
    let rs = [], bad = false; try { rs = (await suggest(t, 5, pos, true)).filter(hasPos); } catch { bad = true; }
    if (q.value.trim() !== t || !s.el.isConnected) return;
    list.innerHTML = rs.length ? rs.map((x, i) => { const l = placeLabel(x); return `<button type="button" data-i="${i}">${icon('pin', 's')}<span>${esc(l.title)}<small>${esc(l.sub)}</small></span></button>`; }).join('') : `<p class="pl-no">${bad ? '现在查不到，请稍后再试' : '没有找到，换个写法试试'}</p>`;
    list.hidden = false;
    list.querySelectorAll('[data-i]').forEach((b) => b.onclick = () => { r = rs[+b.dataset.i]; pos = { lat: +r.lat, lon: +r.lon }; moved = true; list.hidden = true; q.value = ''; q.blur(); draw(); });
  }
  q.oninput = (e) => { clearTimeout(tm); if (!e.isComposing) tm = setTimeout(find, 450); };
  q.addEventListener('compositionend', () => { clearTimeout(tm); tm = setTimeout(find, 450); });
  q.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); clearTimeout(tm); find(); } };
  say('正在找你的位置…');
  at({ enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 }).then((p) => { if (moved || !s.el.isConnected) return; pos = p; draw(); name(); })
    .catch((e) => { if (!moved && s.el.isConnected) say(e.code === 1 ? '没有允许定位。可以在上面搜索一个地点，或到手机设置里打开定位' : '没有找到你的位置，可以在上面搜索一个地点'); });
}

// 点开位置：大一点的地图和导航
export function showLocation(x, { openSheet, esc, icon }) {
  const b = { lat: num(x.lat), lon: num(x.lon), name: String(x.name || '位置'), show_address: !x.approx };
  const s = openSheet(`<h2>${esc(b.name)}</h2>${x.addr ? `<p class="dl-ad">${esc(x.addr)}</p>` : ''}<div class="pl-map dl-big"></div><a class="btn big" href="${navUrl(b)}" target="_blank" rel="noopener">${icon('locate', 's')}导航</a>`, { label: '位置', cls: 'sheet-loc' });
  const el = s.el.querySelector('.pl-map'); bizMiniMap(el, b, esc).catch(() => { el.outerHTML = '<p class="pl-no">地图暂时打不开，可以直接点导航</p>'; });
}
