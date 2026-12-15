function wxText(c) {
  if (c === 0) return '晴'; if (c <= 2) return '大致晴朗'; if (c === 3) return '多云'; if (c <= 48) return '有雾';
  if (c <= 57) return '毛毛雨'; if (c <= 67) return '下雨'; if (c <= 77) return '下雪'; if (c <= 82) return '阵雨'; if (c <= 86) return '阵雪'; return '雷雨';
}
function wxIcon(c) { return c === 0 ? '☀️' : c <= 2 ? '🌤️' : c === 3 ? '☁️' : c <= 48 ? '🌫️' : c <= 67 ? '🌧️' : c <= 77 ? '❄️' : c <= 82 ? '🌦️' : c <= 86 ? '🌨️' : '⛈️'; }
function hoodFrom(addr = {}) {
  const local = addr.neighbourhood || addr.suburb || addr.quarter || addr.city_district || addr.village || addr.town;
  const city = addr.city || addr.town || addr.municipality || addr.county || '';
  return (local && local !== city ? local : city || local || '').slice(0, 40);
}
const PROV = { Ontario: 'ON', Quebec: 'QC', Québec: 'QC', 'British Columbia': 'BC', Alberta: 'AB', Manitoba: 'MB', Saskatchewan: 'SK', 'Nova Scotia': 'NS', 'New Brunswick': 'NB', 'Newfoundland and Labrador': 'NL', 'Prince Edward Island': 'PE', Yukon: 'YT', 'Northwest Territories': 'NT', Nunavut: 'NU' };
function streetOf(r) { const a = r.address || {}; return [a.house_number, a.road].filter(Boolean).join(' ') || r.name || ''; }
function shortAddr(r) {
  const a = r.address || {};
  const road = (a.road || '').replace(/ Street$/, ' St').replace(/ Avenue$/, ' Ave').replace(/ Road$/, ' Rd').replace(/ Drive$/, ' Dr').replace(/ Boulevard$/, ' Blvd').replace(/ Crescent$/, ' Cres').replace(/ Court$/, ' Crt');
  const line = [a.house_number, road].filter(Boolean).join(' ');
  return [line || r.name, a.city || a.town || a.village || a.municipality, PROV[a.state] || a.state].filter(Boolean).join(', ');
}

export { wxText, wxIcon, hoodFrom, streetOf, shortAddr };
