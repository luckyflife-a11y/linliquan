// 本地好店地图：免费的 OpenStreetMap 地图 + Leaflet（不需要 API key，不收费）
// 导航按钮直接打开 Google 地图路线（手机会打开 Google Maps App，电脑打开网页版）
const LEAFLET = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/';
let loading = null;

// 地图类型：管理后台可以切换。默认免费的 OpenStreetMap；
// 选 Google 地图并填了 API 密钥才会用 Google，加载失败会自动退回免费地图。
const cfg = { google: false, key: '' };
let gLoading = null, gBroken = false;
const redraws = new Set();
function setMapProvider({ google, key }) { cfg.google = !!google; cfg.key = (key || '').trim(); }
const useGoogle = () => cfg.google && !!cfg.key && !gBroken;

function loadGoogle() {
  if (window.google?.maps?.Map) return Promise.resolve(window.google.maps);
  if (gLoading) return gLoading;
  gLoading = new Promise((ok, fail) => {
    window.__linliGmaps = () => ok(window.google.maps);
    // 密钥错误或没开通时 Google 会调用这个函数：改用免费地图重画
    window.gm_authFailure = () => { gBroken = true; redraws.forEach((f) => f()); redraws.clear(); };
    const s = document.createElement('script');
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(cfg.key)}&callback=__linliGmaps&language=zh-CN&loading=async`;
    s.async = true;
    s.onerror = () => { gBroken = true; gLoading = null; fail(new Error('Google 地图加载失败')); };
    document.head.append(s);
  });
  return gLoading;
}
const PIN_PATH = 'M12 0C5.4 0 0 5.2 0 11.6 0 20.3 12 32 12 32s12-11.7 12-20.4C24 5.2 18.6 0 12 0z';
function gPin(g, b) {
  return { position: { lat: b.lat, lng: b.lon }, title: b.name,
    icon: { path: PIN_PATH, fillColor: '#106348', fillOpacity: 1, strokeColor: '#fff', strokeWeight: 2, scale: 1.2, anchor: new g.Point(12, 32), labelOrigin: new g.Point(12, 12) },
    label: { text: (b.name || '店').replace(/^测试：/, '').slice(0, 1), color: '#fff', fontWeight: '700', fontSize: '13px' } };
}
const gOpts = { mapTypeControl: false, streetViewControl: false, fullscreenControl: false, clickableIcons: false, gestureHandling: 'cooperative' };

function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  if (loading) return loading;
  loading = new Promise((ok, fail) => {
    const css = document.createElement('link');
    css.rel = 'stylesheet'; css.href = LEAFLET + 'leaflet.css';
    document.head.append(css);
    const s = document.createElement('script');
    s.src = LEAFLET + 'leaflet.js';
    s.onload = () => ok(window.L);
    s.onerror = () => { loading = null; fail(new Error('地图加载失败')); };
    document.head.append(s);
  });
  return loading;
}

const hasPos = (b) => b && b.lat != null && b.lon != null;
// 不公开地址的商家只显示大概范围，不给精确导航
const exact = (b) => hasPos(b) && b.show_address !== false;

function navUrl(b) {
  return `https://www.google.com/maps/dir/?api=1&destination=${b.lat},${b.lon}`;
}

// 两点距离（公里）
function distKm(a, b) {
  const R = 6371, r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}
const fmtKm = (k) => (k < 1 ? `${Math.round(k * 1000)} 米` : `${k < 10 ? k.toFixed(1) : Math.round(k)} 公里`);

function tiles(L, map) {
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
  }).addTo(map);
}

function pinIcon(L, b, esc) {
  return L.divIcon({ className: 'bm-pin', html: `<span><i>${esc((b.name || '店').replace(/^测试：/, '').slice(0, 1))}</i></span>`, iconSize: [34, 42], iconAnchor: [17, 40], popupAnchor: [0, -36] });
}

// 大地图：返回 { map, showMe(pos) }
async function bizMap(el, list, opts) {
  if (useGoogle()) {
    try {
      let me = null;
      const api = await googleBizMap(el, list, opts);
      redraws.add(async () => { el.innerHTML = ''; el.className = el.className.replace(/\s*gm-\S+/g, ''); const o = await osmBizMap(fresh(el), list, opts); if (me) o.showMe(me); });
      return { ...api, showMe(p) { me = p; api.showMe(p); } };
    } catch { /* 退回免费地图 */ }
  }
  return osmBizMap(el, list, opts);
}
// Google 出错后需要一个干净的容器给 Leaflet
function fresh(el) { const n = el.cloneNode(false); n.removeAttribute('style'); el.replaceWith(n); return n; }

async function googleBizMap(el, list, { popup }) {
  const g = await loadGoogle();
  const map = new g.Map(el, { ...gOpts, center: { lat: 45, lng: -95 }, zoom: 3 });
  const info = new g.InfoWindow();
  const bounds = new g.LatLngBounds();
  const pts = list.filter(hasPos);
  for (const b of pts) {
    const pos = { lat: b.lat, lng: b.lon };
    bounds.extend(pos);
    const open = (anchorPos, m) => { info.setContent(popup(b)); if (m) info.open({ map, anchor: m }); else { info.setPosition(anchorPos); info.open({ map }); } };
    if (!b.owner_id && exact(b)) { const m = new g.Marker({ map, position: pos, title: b.name, icon: { path: g.SymbolPath.CIRCLE, scale: 6, fillColor: '#106348', fillOpacity: 0.85, strokeColor: '#fff', strokeWeight: 1.5 } }); m.addListener('click', () => open(pos, m)); }
    else if (exact(b)) { const m = new g.Marker({ ...gPin(g, b), map, zIndex: 1000 }); m.addListener('click', () => open(pos, m)); }
    else { const c = new g.Circle({ map, center: pos, radius: 900, strokeColor: '#106348', strokeWeight: 1.5, fillColor: '#106348', fillOpacity: 0.12 }); c.addListener('click', () => open(pos)); }
  }
  if (pts.length > 1) map.fitBounds(bounds, 40);
  else if (pts.length === 1) { map.setCenter({ lat: pts[0].lat, lng: pts[0].lon }); map.setZoom(14); }
  let me = null;
  return {
    map,
    showMe(p) {
      const pos = { lat: p.lat, lng: p.lon };
      if (me) me.setPosition(pos); else me = new g.Marker({ map, position: pos, title: '你在这里', icon: { path: g.SymbolPath.CIRCLE, scale: 8, fillColor: '#2f6fde', fillOpacity: 1, strokeColor: '#fff', strokeWeight: 3 } });
      const bb = new g.LatLngBounds(); bb.extend(pos);
      const near = pts.filter((b) => distKm(p, b) < 30);
      near.forEach((b) => bb.extend({ lat: b.lat, lng: b.lon }));
      if (near.length) map.fitBounds(bb, 40); else { map.setCenter(pos); map.setZoom(13); }
    },
  };
}

async function osmBizMap(el, list, { esc, popup }) {
  const L = await loadLeaflet();
  const map = L.map(el, { scrollWheelZoom: false, tap: true, preferCanvas: true });
  tiles(L, map);
  const pts = [];
  for (const b of list.filter(hasPos)) {
    const ll = [b.lat, b.lon];
    pts.push(ll);
    if (!b.owner_id && exact(b)) L.circleMarker(ll, { radius: 6, color: '#fff', weight: 1.5, fillColor: '#106348', fillOpacity: 0.85 }).addTo(map).bindPopup(popup(b)).bindTooltip(b.name);
    else if (exact(b)) L.marker(ll, { icon: pinIcon(L, b, esc), title: b.name, zIndexOffset: 1000 }).addTo(map).bindPopup(popup(b));
    else L.circle(ll, { radius: 900, color: '#106348', weight: 1.5, fillOpacity: 0.12 }).addTo(map).bindPopup(popup(b));
  }
  if (pts.length > 1) map.fitBounds(pts, { padding: [40, 40], maxZoom: 15 });
  else if (pts.length === 1) map.setView(pts[0], 14);
  else map.setView([45, -95], 3);
  let me = null;
  return {
    map,
    showMe(pos) {
      const ll = [pos.lat, pos.lon];
      if (me) me.setLatLng(ll); else me = L.circleMarker(ll, { radius: 8, color: '#fff', weight: 3, fillColor: '#2f6fde', fillOpacity: 1 }).addTo(map).bindTooltip('你在这里');
      const near = list.filter(hasPos).map((b) => [b.lat, b.lon]).filter((p) => distKm(pos, { lat: p[0], lon: p[1] }) < 30);
      if (near.length) map.fitBounds([ll, ...near], { padding: [40, 40], maxZoom: 15 });
      else map.setView(ll, 13);
    },
  };
}

// 商家页里的小地图
async function bizMiniMap(el, b, esc) {
  if (useGoogle()) {
    try {
      const g = await loadGoogle();
      const pos = { lat: b.lat, lng: b.lon };
      const map = new g.Map(el, { ...gOpts, center: pos, zoom: exact(b) ? 15 : 13, zoomControl: true });
      if (exact(b)) new g.Marker({ ...gPin(g, b), map });
      else new g.Circle({ map, center: pos, radius: 900, strokeColor: '#106348', strokeWeight: 1.5, fillColor: '#106348', fillOpacity: 0.12 });
      redraws.add(() => osmMiniMap(fresh(el), b, esc));
      return map;
    } catch { /* 退回免费地图 */ }
  }
  return osmMiniMap(el, b, esc);
}
async function osmMiniMap(el, b, esc) {
  const L = await loadLeaflet();
  const map = L.map(el, { scrollWheelZoom: false, dragging: !L.Browser.mobile, zoomControl: false, attributionControl: true });
  tiles(L, map);
  if (exact(b)) { L.marker([b.lat, b.lon], { icon: pinIcon(L, b, esc) }).addTo(map); map.setView([b.lat, b.lon], 15); }
  else { L.circle([b.lat, b.lon], { radius: 900, color: '#106348', weight: 1.5, fillOpacity: 0.12 }).addTo(map); map.setView([b.lat, b.lon], 13); }
  return map;
}

function myPosition() {
  return new Promise((ok, fail) => {
    if (!navigator.geolocation) return fail(new Error('你的浏览器不支持定位'));
    navigator.geolocation.getCurrentPosition((p) => ok({ lat: p.coords.latitude, lon: p.coords.longitude }),
      () => fail(new Error('没能获取你的位置，请在浏览器里允许定位')), { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
  });
}

export { setMapProvider, bizMap, bizMiniMap, myPosition, navUrl, distKm, fmtKm, hasPos, exact };
