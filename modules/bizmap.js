// 本地好店地图：免费的 OpenStreetMap 地图 + Leaflet（不需要 API key，不收费）
// 导航按钮直接打开 Google 地图路线（手机会打开 Google Maps App，电脑打开网页版）
const VENDOR = new URL('../vendor/leaflet/', import.meta.url).href; // 地图程序放在自己网站里，不靠外部网站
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
    icon: { path: PIN_PATH, fillColor: '#17634B', fillOpacity: 1, strokeColor: '#fff', strokeWeight: 2, scale: 1.2, anchor: new g.Point(12, 32), labelOrigin: new g.Point(12, 12) },
    label: { text: (b.name || '店').replace(/^测试：/, '').slice(0, 1), color: '#fff', fontWeight: '700', fontSize: '13px' } };
}
const gOpts = { mapTypeControl: false, streetViewControl: false, fullscreenControl: false, clickableIcons: false, gestureHandling: 'cooperative' };

function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  if (loading) return loading;
  const add = (tag, o) => new Promise((ok, fail) => { const e = Object.assign(document.createElement(tag), o); e.onload = ok; e.onerror = () => fail(new Error('地图加载失败')); document.head.append(e); });
  loading = Promise.all([add('link', { rel: 'stylesheet', href: VENDOR + 'leaflet-1.9.4.css' }), add('script', { src: VENDOR + 'leaflet-1.9.4.js' })])
    .then(() => window.L).catch((e) => { loading = null; throw e; });
  return loading;
}

// 店多的时候合成一个圈、写上数量，放大或点一下再分开（同一栋楼里的店也能一家家点到）
let clustering = null;
function loadCluster() {
  if (window.L?.MarkerClusterGroup) return Promise.resolve();
  clustering ||= new Promise((ok, fail) => { const s = document.createElement('script'); s.src = VENDOR + 'markercluster-1.5.3.js'; s.onload = ok; s.onerror = () => { clustering = null; fail(new Error('地图加载失败')); }; document.head.append(s); });
  return clustering;
}
// 少数地址很偏的店不参与决定一开始看哪里，免得整个城市缩成一小点
function coreBounds(pts) {
  const cut = (l) => { const a = [...l].sort((x, y) => x - y), k = a.length > 30 ? Math.floor(a.length * 0.02) : 0; return [a[k], a[a.length - 1 - k]]; };
  const [s, n] = cut(pts.map((b) => b.lat)), [w, e] = cut(pts.map((b) => b.lon));
  return [[s, w], [n, e]];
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
const fmtKm = (k) => (k < 0.05 ? '不到 50 米' : k < 1 ? `${Math.round(k * 1000)} 米` : `${k < 10 ? k.toFixed(1) : Math.round(k)} 公里`);

function tiles(L, map) {
  let good = false; map.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>');
  const layer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
  });
  layer.on('tileload', () => { good = true; map.getContainer().classList.remove('no-tiles'); }).on('tileerror', () => { if (!good) map.getContainer().classList.add('no-tiles'); });
  layer.addTo(map);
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

async function googleBizMap(el, list, { popup, onView }) {
  const g = await loadGoogle();
  const map = new g.Map(el, { ...gOpts, center: { lat: 45, lng: -95 }, zoom: 3 });
  const info = new g.InfoWindow();
  const bounds = new g.LatLngBounds();
  const pts = list.filter(hasPos);
  for (const b of pts) {
    const pos = { lat: b.lat, lng: b.lon };
    bounds.extend(pos);
    const open = (anchorPos, m) => { info.setContent(popup(b)); if (m) info.open({ map, anchor: m }); else { info.setPosition(anchorPos); info.open({ map }); } };
    if (!b.owner_id && exact(b)) { const m = new g.Marker({ map, position: pos, title: b.name, icon: { path: g.SymbolPath.CIRCLE, scale: 6, fillColor: '#17634B', fillOpacity: 0.85, strokeColor: '#fff', strokeWeight: 1.5 } }); m.addListener('click', () => open(pos, m)); }
    else if (exact(b)) { const m = new g.Marker({ ...gPin(g, b), map, zIndex: 1000 }); m.addListener('click', () => open(pos, m)); }
    else { const c = new g.Circle({ map, center: pos, radius: 900, strokeColor: '#17634B', strokeWeight: 1.5, fillColor: '#17634B', fillOpacity: 0.12 }); c.addListener('click', () => open(pos)); }
  }
  if (pts.length > 1) map.fitBounds(bounds, 40);
  else if (pts.length === 1) { map.setCenter({ lat: pts[0].lat, lng: pts[0].lon }); map.setZoom(14); }
  onView?.(pts);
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

async function osmBizMap(el, list, { esc, popup, onView }) {
  const L = await loadLeaflet(); await loadCluster();
  const map = L.map(el, { scrollWheelZoom: false, tap: true, zoomSnap: 0.5 });
  tiles(L, map);
  const pts = list.filter(hasPos), group = L.markerClusterGroup({
    showCoverageOnHover: false, spiderfyOnMaxZoom: true, chunkedLoading: true, animate: pts.length < 1500,
    maxClusterRadius: (z) => (z >= 17 ? 28 : z >= 15 ? 44 : 60), spiderLegPolylineOptions: { color: '#17634B', weight: 1.5, opacity: 0.6 },
    iconCreateFunction: (c) => { const n = c.getChildCount(), d = n < 10 ? 38 : n < 100 ? 44 : n < 1000 ? 52 : 60; return L.divIcon({ className: 'bm-cl', html: `<b>${n.toLocaleString()}</b>`, iconSize: [d, d] }); },
  });
  // 弹出的小卡片等点开时才生成，几千家店也不卡
  const pop = (m, b) => m.bindPopup(() => popup(b));
  const dot = L.divIcon({ className: 'bm-dot', html: '<i></i>', iconSize: [34, 34], popupAnchor: [0, -6] });
  group.addLayers(pts.filter(exact).map((b) => pop(L.marker([b.lat, b.lon], { icon: b.owner_id ? pinIcon(L, b, esc) : dot, title: b.name, alt: b.name, zIndexOffset: b.owner_id ? 1000 : 0 }), b)));
  // 不公开地址的店：只画一个大概的范围
  pts.filter((b) => !exact(b)).forEach((b) => pop(L.circle([b.lat, b.lon], { radius: 900, color: '#17634B', weight: 1.5, fillOpacity: 0.12 }).addTo(map), b));
  const report = () => { const v = map.getBounds(), c = map.getCenter(); onView?.(pts.filter((b) => v.contains([b.lat, b.lon])), { lat: c.lat, lon: c.lng }); };
  if (pts.length > 1) map.fitBounds(coreBounds(pts), { padding: [18, 18], maxZoom: 16 });
  else if (pts.length === 1) map.setView([pts[0].lat, pts[0].lon], 15);
  else map.setView([45, -95], 3);
  group.on('spiderfied', (e) => map.panTo(e.cluster.getLatLng())); // 同一地址的店散开时移到中间，免得有几家在画面外
  map.addLayer(group); map.on('moveend', report); report();
  let me = null;
  return {
    map, group,
    showMe(pos) {
      const ll = [pos.lat, pos.lon];
      if (me) me.setLatLng(ll); else me = L.circleMarker(ll, { radius: 9, color: '#fff', weight: 3, fillColor: '#2f6fde', fillOpacity: 1 }).addTo(map).bindTooltip('你在这里');
      const near = pts.map((b) => [distKm(pos, b), b]).filter(([d]) => d < 30).sort((a, b) => a[0] - b[0]).slice(0, 25).map(([, b]) => [b.lat, b.lon]);
      if (near.length) map.fitBounds([ll, ...near], { padding: [30, 30], maxZoom: 17 }); else map.setView(ll, 13);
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
      else new g.Circle({ map, center: pos, radius: 900, strokeColor: '#17634B', strokeWeight: 1.5, fillColor: '#17634B', fillOpacity: 0.12 });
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
  else { L.circle([b.lat, b.lon], { radius: 900, color: '#17634B', weight: 1.5, fillOpacity: 0.12 }).addTo(map); map.setView([b.lat, b.lon], 13); }
  return map;
}

// 发活动时确认地点的小地图：标记可以拖动；大概位置只画一个圈，不能拖
async function pickMap(el, pos, onMove, mark = '活动') {
  const L = await loadLeaflet(), ll = [pos.lat, pos.lon];
  const map = L.map(el, { scrollWheelZoom: false, dragging: !L.Browser.mobile });
  tiles(L, map); map.setView(ll, pos.approx ? 13 : 16);
  if (pos.approx) L.circle(ll, { radius: 900, color: '#17634B', weight: 1.5, fillOpacity: 0.12 }).addTo(map);
  else {
    const m = L.marker(ll, { icon: pinIcon(L, { name: mark }, String), draggable: true, autoPan: true, title: '拖动标记', alt: mark === '活动' ? '活动地点' : '选中的位置' }).addTo(map);
    m.on('dragend', () => { const p = m.getLatLng(); onMove({ lat: +p.lat.toFixed(6), lon: +p.lng.toFixed(6), approx: false }); });
  }
  return map;
}

function myPosition() {
  return new Promise((ok, fail) => {
    if (!navigator.geolocation) return fail(new Error('你的浏览器不支持定位'));
    navigator.geolocation.getCurrentPosition((p) => ok({ lat: p.coords.latitude, lon: p.coords.longitude }),
      () => fail(new Error('没能获取你的位置，请在浏览器里允许定位')), { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
  });
}

export { setMapProvider, bizMap, bizMiniMap, pickMap, myPosition, navUrl, distKm, fmtKm, hasPos, exact };
