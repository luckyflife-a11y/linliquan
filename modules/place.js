// 发起活动时的“地点”：边写边提示匹配的地方，选好后显示小地图，可以拖动标记；找不到的地方只写文字也行。
import { suggest } from './geocode.js?v=97';
import { shortAddr } from './location-labels.js';
import { pickMap, hasPos, distKm } from './bizmap.js?v=110';

const HAN = /[\u3400-\u9fff]/;
// “Exhibition Park 野餐区”：用英文部分去查地图，中文部分是补充说明，选好以后留着
export function splitQuery(s) {
  const t = String(s || '').trim(), han = t.split(/\s+/).filter((w) => HAN.test(w)), en = t.split(/\s+/).filter((w) => !HAN.test(w)).join(' ');
  return /[a-z]{3}/i.test(en) && han.length ? { q: en, note: han.join(' ') } : { q: t, note: '' };
}
// 只有门牌号、没有名字的地方，很可能是住家
export const isHouse = (r) => !!(r.address?.house_number && !r.name);
const noCity = (r) => shortAddr({ ...r, name: '', address: { ...r.address, city: '', town: '', village: '', municipality: '', state: '' } });
export function placeLabel(r) {
  const street = noCity(r), city = r.address?.city || '';
  return { title: r.name || street || city, sub: [r.name && street !== r.name ? street : '', city, r.address?.state].filter(Boolean).join(', ') };
}
// 写进活动里的地点：名字 + 补充说明 + 街道
export function placeText(r, note = '') {
  const street = noCity(r), name = r.name || street || r.address?.city || '';
  return [name + (note ? ' ' + note : ''), r.name && street !== r.name ? street : ''].filter(Boolean).join(', ').slice(0, 200);
}
// 隐藏门牌号：文字只留路名，位置取大概（误差约 1 公里以内），地图上画一个圈
export function blur(r, pos) {
  const road = noCity({ ...r, address: { ...r.address, house_number: '' } }), two = (n) => Math.round(n * 100) / 100;
  return { text: `${road || r.address?.city || ''} 附近`.trim(), pos: { lat: two(pos.lat), lon: two(pos.lon), approx: true } };
}

const centers = new Map(); // 城市中心，用来把附近的结果排在前面
async function centerOf(area) {
  if (!area) return null;
  if (!centers.has(area)) centers.set(area, suggest(area, 1).then((r) => (hasPos(r[0]) ? r[0] : null)).catch(() => { centers.delete(area); return null; }));
  return centers.get(area);
}

// input：地点输入框；box：放提示和地图的地方；pos：已有的位置；area()：发到哪个城市；change(pos)：位置变了
export function bindPlace({ input, box, pos = null, area, change, esc, icon }) {
  let tm, seq = 0, picked = null, key = pos ? input.value.trim().split(', ')[0] : '', map = null;
  const row = input.closest('.cp-row');
  box.innerHTML = `<div class="pl-list" role="group" aria-label="匹配的地点" hidden></div><div class="pl-pick" hidden></div>
    <p class="pl-tip">在家办活动写附近路口就好，门牌号请用私信说</p>`;
  const list = box.querySelector('.pl-list'), card = box.querySelector('.pl-pick'), tip = box.querySelector('.pl-tip');
  const hide = () => { clearTimeout(tm); seq++; list.hidden = true; list.innerHTML = ''; };
  const drop = () => { map?.remove(); map = null; card.hidden = true; card.innerHTML = ''; tip.hidden = false; };
  const set = (p) => { pos = p; change(p); };
  const forget = () => { picked = null; key = ''; drop(); if (pos) set(null); };

  function draw() {
    drop(); if (!pos) return; card.hidden = false; tip.hidden = true; // 选好以后，门牌号的提醒只在真的是门牌地址时出现
    const house = picked && isHouse(picked) && !pos.approx;
    card.innerHTML = `${house ? `<div class="pl-warn"><b>这是一个门牌地址，发布后所有人都能看到。</b><span>如果是你家，建议只显示大概位置。</span><button type="button" class="btn small" data-blur>隐藏门牌号，只显示大概位置</button></div>` : ''}
      ${input.scrollWidth > input.clientWidth + 1 ? `<p class="pl-full">${esc(input.value)}</p>` : ''}<div class="pl-map" role="img" aria-label="地点的小地图"></div>
      <div class="pl-foot"><span>${pos.approx ? '别人只会看到这个大概范围' : '位置不准可以拖动标记'}</span><button type="button" class="plain" data-off>不要地图</button></div>`;
    card.querySelector('[data-off]').onclick = forget;
    const b = card.querySelector('[data-blur]');
    if (b) b.onclick = () => { const x = blur(picked, pos); input.value = key = x.text; set(x.pos); draw(); };
    const el = card.querySelector('.pl-map'), mine = pos;
    pickMap(el, pos, (p) => { set(p); card.querySelector('.pl-foot span').textContent = '好了，会用你放的位置'; })
      .then((m) => { if (pos !== mine || !el.isConnected) m.remove(); else map = m; })
      .catch(() => { el.outerHTML = '<p class="pl-no">地图暂时打不开，位置已经记下了</p>'; });
  }
  function choose(r, note) {
    hide(); picked = r; input.value = placeText(r, note); key = input.value.split(', ')[0]; if (note) key = key.slice(0, -note.length).trim();
    input.blur(); set({ lat: +r.lat, lon: +r.lon, approx: false }); draw();
  }
  function show(rs, note, failed) {
    const own = input.value.trim();
    list.innerHTML = rs.map((r, i) => { const l = placeLabel(r); return `<button type="button" data-i="${i}">${icon('pin', 's')}<span>${esc(l.title)}<small>${esc(l.sub)}</small></span></button>`; }).join('')
      + (rs.length ? `<button type="button" data-text>${icon('pencil', 's')}<span>就写“${esc(own)}”<small>只显示文字，不放地图</small></span></button>`
        : `<p class="pl-no">${failed ? '现在查不到地图，直接写文字也可以' : '地图上没找到，直接写文字也可以'}</p>`);
    list.hidden = false;
    list.querySelectorAll('[data-i]').forEach((b) => b.onclick = () => choose(rs[+b.dataset.i], note));
    const t = list.querySelector('[data-text]'); if (t) t.onclick = () => { hide(); input.blur(); };
    // 手机键盘会挡住下半屏：把地点这一行移到上面，露出提示
    if (rs.length && matchMedia('(pointer:coarse)').matches && document.activeElement === input) row.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }
  async function find() {
    const my = ++seq, { q, note } = splitQuery(input.value); if (q.length < 2) return hide();
    let rs = [], failed = false, near = null;
    try {
      near = await centerOf(area()); if (my !== seq) return;
      const ask = () => suggest(q, 8, near, true);
      rs = await ask().catch(() => new Promise((ok) => setTimeout(ok, 1200)).then(() => (my === seq ? ask() : []))); // 免费服务偶尔会忙，等一下再试一次
    } catch { failed = true; }
    if (my !== seq || !box.isConnected) return;
    const seen = new Set(); rs = rs.map((r) => (r.name && r.name === r.address.road ? { ...r, name: '' } : r)).filter((r) => { const l = placeLabel(r), k = l.title + '|' + l.sub; return hasPos(r) && l.title && !seen.has(k) && seen.add(k); });
    if (near) { const far = (r) => distKm(near, r) > 15; rs.sort((a, b) => far(a) - far(b)); } // 同城的排前面，其他顺序不变
    rs = rs.slice(0, 4);
    show(rs, note, failed);
  }
  input.addEventListener('input', (e) => {
    // 选好以后只是补几个字（比如“2 楼”），位置还算数；改成别的地方就重新找
    if (pos && key && input.value.includes(key)) return;
    if (pos) forget(); hide(); if (e.isComposing) return;
    tm = setTimeout(find, 450);
  });
  input.addEventListener('compositionend', () => { if (pos) return; hide(); tm = setTimeout(find, 450); });
  // 键盘上的“换行 / 前往”只收起键盘，不会直接把活动发出去
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); input.blur(); } });
  draw();
}
