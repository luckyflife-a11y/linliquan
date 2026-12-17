// 城市 / 地区列表：华人少的小城市整个城市算一个地区；大城市按区分开。
// 数据库里存英文名（value），页面上显示中文名。不在列表里的城市可以"其他城市"自己填。
const CA = [
  { g: '大多伦多', items: [
    ['Toronto', '多伦多市区'], ['North York', '北约克'], ['Scarborough', '士嘉堡'], ['Etobicoke', '怡陶碧谷'],
    ['Markham', '万锦'], ['Richmond Hill', '列治文山'], ['Vaughan', '旺市'], ['Aurora', '奥罗拉'], ['Newmarket', '纽马克特'],
    ['Mississauga', '密西沙加'], ['Brampton', '宾顿'], ['Oakville', '奥克维尔'], ['Burlington', '伯灵顿'], ['Milton', '米尔顿'],
    ['Pickering', '皮克林'], ['Ajax', '阿贾克斯'], ['Whitby', '惠特比'], ['Oshawa', '奥沙瓦'],
  ] },
  { g: '滑铁卢地区', items: [['Waterloo', '滑铁卢'], ['Kitchener', '基奇纳'], ['Cambridge', '剑桥']] },
  { g: '安省其他城市', items: [
    ['Guelph', '贵湖'], ['Hamilton', '汉密尔顿'], ['London', '伦敦（安省）'], ['Ottawa', '渥太华'], ['Kingston', '金斯顿'],
    ['Windsor', '温莎'], ['Barrie', '巴里'], ['St. Catharines', '圣凯瑟琳斯'], ['Niagara Falls', '尼亚加拉瀑布'], ['Peterborough', '彼得伯勒'],
  ] },
  { g: '大温哥华', items: [
    ['Vancouver', '温哥华'], ['Richmond BC', '列治文（BC）'], ['Burnaby', '本拿比'], ['Coquitlam', '高贵林'], ['Surrey', '素里'], ['North Vancouver', '北温'],
  ] },
  { g: '加拿大其他城市', items: [
    ['Victoria', '维多利亚'], ['Calgary', '卡尔加里'], ['Edmonton', '埃德蒙顿'], ['Winnipeg', '温尼伯'], ['Saskatoon', '萨斯卡通'], ['Regina', '里贾纳'],
    ['Montreal', '蒙特利尔'], ['Quebec City', '魁北克城'], ['Halifax', '哈利法克斯'],
  ] },
].map((x) => ({ ...x, c: 'ca' }));
const US = [
  { g: '美国 · 纽约地区', items: [
    ['Flushing', '法拉盛'], ['Queens', '皇后区（法拉盛以外）'], ['Brooklyn', '布鲁克林'], ['Manhattan', '曼哈顿'], ['Staten Island', '史泰登岛'],
    ['Long Island', '长岛'], ['Jersey City', '泽西市'], ['Fort Lee', '李堡'], ['Edison', '爱迪生'],
  ] },
  { g: '美国 · 旧金山湾区', items: [
    ['San Francisco', '旧金山'], ['Oakland', '奥克兰'], ['Fremont', '弗里蒙特'], ['San Jose', '圣何塞'], ['Cupertino', '库比蒂诺'],
    ['Sunnyvale', '森尼韦尔'], ['Palo Alto', '帕洛阿尔托'], ['San Mateo', '圣马特奥'], ['Milpitas', '米尔皮塔斯'], ['Pleasanton', '普莱森顿'],
  ] },
  { g: '美国 · 洛杉矶地区', items: [
    ['Los Angeles', '洛杉矶市区'], ['San Gabriel', '圣盖博'], ['Arcadia', '阿凯迪亚'], ['Alhambra', '阿罕布拉'], ['Monterey Park', '蒙特利公园'],
    ['Rowland Heights', '罗兰岗'], ['Diamond Bar', '钻石吧'], ['Walnut', '核桃市'], ['Irvine', '尔湾'], ['Torrance', '托伦斯'],
  ] },
  { g: '美国 · 西雅图地区', items: [['Seattle', '西雅图'], ['Bellevue', '贝尔维尤'], ['Redmond', '雷德蒙德']] },
  { g: '美国 · 其他城市', items: [
    ['Boston', '波士顿'], ['Cambridge MA', '剑桥（麻州）'], ['Chicago', '芝加哥'], ['Houston', '休斯顿'], ['Dallas', '达拉斯'], ['Plano', '普莱诺'],
    ['Austin', '奥斯汀'], ['Atlanta', '亚特兰大'], ['Washington DC', '华盛顿特区'], ['Philadelphia', '费城'], ['Pittsburgh', '匹兹堡'],
    ['San Diego', '圣地亚哥'], ['Las Vegas', '拉斯维加斯'], ['Phoenix', '凤凰城'], ['Portland', '波特兰'], ['Ann Arbor', '安娜堡'], ['Honolulu', '檀香山'],
  ] },
].map((x) => ({ ...x, c: 'us' }));
const AREA_GROUPS = [...CA, ...US];
const AREA_ZH = Object.fromEntries(AREA_GROUPS.flatMap((x) => x.items));
const AREA_C = Object.fromEntries(AREA_GROUPS.flatMap((x) => x.items.map(([v]) => [v, x.c])));
const OTHER = '__other';

// 页面上显示：已知地区显示中文名，其他城市原样显示
const areaName = (v) => (v && AREA_ZH[v]) || v || '';
const isArea = (v) => !!AREA_ZH[v];

// 地址里的城市/区名 → 地区。多伦多按邮编和区名分开，其他城市按城市名。
const ALIAS = {
  'old toronto': 'Toronto', 'east york': 'Toronto', york: 'Toronto', 'city of toronto': 'Toronto', downtown: 'Toronto',
  'north york': 'North York', scarborough: 'Scarborough', etobicoke: 'Etobicoke',
  'richmond hill': 'Richmond Hill', markham: 'Markham', vaughan: 'Vaughan', 'city of vaughan': 'Vaughan', woodbridge: 'Vaughan', maple: 'Vaughan', thornhill: 'Markham',
  'east gwillimbury': 'Newmarket', 'whitchurch-stouffville': 'Markham', unionville: 'Markham',
  montréal: 'Montreal', flushing: 'Flushing', queens: 'Queens', 'queens county': 'Queens', brooklyn: 'Brooklyn', 'kings county': 'Brooklyn',
  manhattan: 'Manhattan', 'new york county': 'Manhattan', 'staten island': 'Staten Island', 'richmond county': 'Staten Island',
  'nassau county': 'Long Island', 'suffolk county': 'Long Island', 'district of columbia': 'Washington DC', washington: 'Washington DC', 'city of seattle': 'Seattle', 'québec': 'Quebec City', 'city of waterloo': 'Waterloo', 'city of guelph': 'Guelph',
};
function torontoByPostcode(pc = '') {
  const p = pc.toUpperCase().replace(/\s/g, '');
  if (!/^M\d/.test(p)) return null;
  if (p[1] === '1') return 'Scarborough';
  if (p[1] === '2' || p[1] === '3') return 'North York';
  if (p[1] === '8' || /^M9[ABCPRVW]/.test(p)) return 'Etobicoke';
  if (/^M9[LM]/.test(p)) return 'North York';
  return 'Toronto';
}
function areaFrom(addr = {}) {
  const fields = [addr.neighbourhood, addr.quarter, addr.suburb, addr.city_district, addr.town, addr.city, addr.municipality, addr.village, addr.county].filter(Boolean);
  const cc = (addr.country_code || '').toLowerCase(), st = addr.state || '';
  const okC = (v) => !cc || AREA_C[v] === cc;
  for (const f of fields) {
    const k = f.toLowerCase().trim();
    if (k === 'richmond' && /british columbia|^bc$/i.test(st)) return 'Richmond BC';
    if (k === 'cambridge' && /massachusetts|^ma$/i.test(st)) return 'Cambridge MA';
    if (k === 'washington' && !/district of columbia|^dc$/i.test(st)) continue;
    if (ALIAS[k] && k !== 'york' && okC(ALIAS[k])) return ALIAS[k];
  }
  const city = addr.city || addr.town || addr.municipality || addr.village || '';
  if (/^toronto$/i.test(city)) {
    const sub = fields.map((f) => ALIAS[f.toLowerCase()]).find(Boolean);
    return torontoByPostcode(addr.postcode) || sub || 'Toronto';
  }
  if (/^new york$/i.test(city)) return 'Manhattan';
  for (const f of fields) {
    const hit = Object.keys(AREA_ZH).find((v) => v.toLowerCase() === f.toLowerCase());
    if (hit && okC(hit)) return hit;
  }
  return (city || fields[0] || '').slice(0, 40);
}

// 下拉选择框：已知地区 + "其他城市（自己填写）"
function areaPicker(id, value = '', opts = {}) {
  const known = isArea(value), other = value && !known && value !== '未填写';
  return `<div class="area-pick" data-for="${id}"><select id="${id}" class="area-sel">
    <option value="">${opts.placeholder || '请选择城市 / 地区'}</option>
    ${AREA_GROUPS.map((x) => `<optgroup label="${x.g}">${x.items.map(([v, z]) => `<option value="${v}" ${v === value ? 'selected' : ''}>${z} ${v.replace(/ (BC|MA)$/, '')}</option>`).join('')}</optgroup>`).join('')}
    <option value="${OTHER}" ${other ? 'selected' : ''}>其他城市（自己填写）</option></select>
    <input type="text" class="area-other" maxlength="40" placeholder="填写城市名，例如 Fredericton、Sacramento" value="${other ? String(value).replace(/"/g, '&quot;') : ''}" ${other ? '' : 'hidden'}></div>`;
}
function bindAreaPicker(root = document) {
  root.querySelectorAll('.area-pick').forEach((w) => {
    const s = w.querySelector('select'), t = w.querySelector('.area-other');
    s.addEventListener('change', () => { t.hidden = s.value !== OTHER; if (!t.hidden) t.focus(); });
  });
}
function areaValue(id) {
  const s = document.getElementById(id); if (!s) return '';
  if (s.value === OTHER) return (s.parentElement.querySelector('.area-other').value || '').trim().slice(0, 40);
  return s.value;
}

export { AREA_GROUPS, areaName, isArea, areaFrom, areaPicker, bindAreaPicker, areaValue };
