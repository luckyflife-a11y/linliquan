// 本地好店地图：免费的 OpenStreetMap 地图 + Leaflet（不需要 API key，不收费）
// 导航按钮直接打开 Google 地图路线（手机会打开 Google Maps App，电脑打开网页版）
const LEAFLET = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/';
let loading = null;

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
async function bizMap(el, list, { esc, popup }) {
  const L = await loadLeaflet();
  const map = L.map(el, { scrollWheelZoom: false, tap: true });
  tiles(L, map);
  const pts = [];
  for (const b of list.filter(hasPos)) {
    const ll = [b.lat, b.lon];
    pts.push(ll);
    if (exact(b)) L.marker(ll, { icon: pinIcon(L, b, esc), title: b.name }).addTo(map).bindPopup(popup(b));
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

export { bizMap, bizMiniMap, myPosition, navUrl, distKm, fmtKm, hasPos, exact };
