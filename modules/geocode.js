// 地址查询：边打字边提示用 Photon（专门为自动补全设计的免费服务）；
// Nominatim 只在用户主动点"继续"或定位时查一次（它禁止自动补全）。
const PHOTON = 'https://photon.komoot.io';
const NOMI = 'https://nominatim.openstreetmap.org';
const NA_BBOX = '-170,15,-50,75'; // 北美范围

// 把 Photon 的结果转成和 Nominatim 一样的格式，方便沿用 hoodFrom / shortAddr / streetOf
function fromPhoton(f) {
  const p = f.properties || {}, [lon, lat] = (f.geometry && f.geometry.coordinates) || [];
  const isPlace = ['city', 'town', 'village'].includes(p.type) || p.osm_value === 'city' || p.osm_value === 'town';
  return {
    name: isPlace ? '' : p.name || '',
    lat, lon,
    address: {
      house_number: p.housenumber,
      road: p.street || (p.type === 'street' ? p.name : undefined),
      neighbourhood: p.locality,
      suburb: p.district,
      city: p.city || (isPlace ? p.name : undefined),
      county: p.county,
      state: p.state,
      postcode: p.postcode,
      country_code: (p.countrycode || '').toLowerCase(),
    },
  };
}
const inNA = (r) => ['ca', 'us'].includes(r.address.country_code);

// near：{lat, lon}，有的话附近的结果排在前面；strict：服务忙时报错，而不是当成“没找到”
async function suggest(q, limit = 5, near = null, strict = false) {
  const url = `${PHOTON}/api/?q=${encodeURIComponent(q)}&limit=${limit + 3}&lang=en&bbox=${NA_BBOX}${near ? `&lat=${near.lat}&lon=${near.lon}` : ''}`;
  const j = await fetch(url).then((x) => (x.ok ? x.json() : { features: [], busy: true }));
  if (j.busy && strict) throw new Error('地图服务忙');
  const seen = new Set();
  return (j.features || []).map(fromPhoton).filter(inNA).filter((r) => {
    const a = r.address, k = [r.name, a.house_number, a.road, a.neighbourhood, a.suburb, a.city, a.state].join('|');
    if (seen.has(k)) return false; seen.add(k); return true;
  }).slice(0, limit);
}

// 用户主动查询（点"继续"时）：先 Photon，查不到再用 Nominatim 查一次
async function lookupOnce(q, limit = 5) {
  try { const r = await suggest(q, limit); if (r.length) return r; } catch { /* 换下一个 */ }
  const r = await fetch(`${NOMI}/search?format=jsonv2&addressdetails=1&limit=${limit}&countrycodes=ca,us&accept-language=en&q=${encodeURIComponent(q)}`).then((x) => x.json()).catch(() => []);
  return r || [];
}

async function reverse(lat, lon) {
  try {
    const j = await fetch(`${PHOTON}/reverse?lat=${lat}&lon=${lon}&lang=en`).then((x) => x.json());
    if (j.features && j.features.length) return fromPhoton(j.features[0]);
  } catch { /* 换下一个 */ }
  return fetch(`${NOMI}/reverse?format=jsonv2&addressdetails=1&accept-language=en&lat=${lat}&lon=${lon}`).then((x) => x.json());
}

export { suggest, lookupOnce, reverse, fromPhoton };
