// 城市 / 地区列表：华人少的小城市整个城市算一个地区；大城市按区分开。
// 数据库里存英文名（value），页面上显示中文名。不在列表里的城市可以"其他城市"自己填。
// 每个分组带省 / 州（p），个别城市在 items 第三项单独指定。
const AREA_GROUPS = [
  { g: '大多伦多', p: 'ON', items: [
    ['Toronto', '多伦多市区'], ['North York', '北约克'], ['Scarborough', '士嘉堡'], ['Etobicoke', '怡陶碧谷'],
    ['Markham', '万锦'], ['Richmond Hill', '列治文山'], ['Vaughan', '旺市'], ['Aurora', '奥罗拉'], ['Newmarket', '纽马克特'],
    ['Mississauga', '密西沙加'], ['Brampton', '宾顿'], ['Oakville', '奥克维尔'], ['Burlington', '伯灵顿'], ['Milton', '米尔顿'],
    ['Pickering', '皮克林'], ['Ajax', '阿贾克斯'], ['Whitby', '惠特比'], ['Oshawa', '奥沙瓦'],
  ] },
  { g: '滑铁卢地区', p: 'ON', items: [['Waterloo', '滑铁卢'], ['Kitchener', '基奇纳'], ['Cambridge', '剑桥']] },
  { g: '安省其他城市', p: 'ON', items: [
    ['Guelph', '贵湖'], ['Hamilton', '汉密尔顿'], ['London', '伦敦（安省）'], ['Ottawa', '渥太华'], ['Kingston', '金斯顿'],
    ['Windsor', '温莎'], ['Barrie', '巴里'], ['St. Catharines', '圣凯瑟琳斯'], ['Niagara Falls', '尼亚加拉瀑布'], ['Peterborough', '彼得伯勒'],
  ] },
  { g: '大温哥华', p: 'BC', items: [
    ['Vancouver', '温哥华'], ['Richmond BC', '列治文（BC）'], ['Burnaby', '本拿比'], ['Coquitlam', '高贵林'], ['Surrey', '素里'], ['North Vancouver', '北温'],
  ] },
  { g: 'BC 其他城市', p: 'BC', items: [['Victoria', '维多利亚']] },
  { g: '阿尔伯塔', p: 'AB', items: [['Calgary', '卡尔加里'], ['Edmonton', '埃德蒙顿']] },
  { g: '萨斯喀彻温', p: 'SK', items: [['Saskatoon', '萨斯卡通'], ['Regina', '里贾纳']] },
  { g: '曼尼托巴', p: 'MB', items: [['Winnipeg', '温尼伯']] },
  { g: '魁北克', p: 'QC', items: [['Montreal', '蒙特利尔'], ['Quebec City', '魁北克城']] },
  { g: '新斯科舍', p: 'NS', items: [['Halifax', '哈利法克斯']] },
  { g: '纽约市', p: 'NY', items: [
    ['Flushing', '法拉盛'], ['Queens', '皇后区（法拉盛以外）'], ['Brooklyn', '布鲁克林'], ['Manhattan', '曼哈顿'], ['Staten Island', '史泰登岛'], ['Long Island', '长岛'],
  ] },
  { g: '新泽西', p: 'NJ', items: [['Jersey City', '泽西市'], ['Fort Lee', '李堡'], ['Edison', '爱迪生']] },
  { g: '旧金山湾区', p: 'CA', items: [
    ['San Francisco', '旧金山'], ['Oakland', '奥克兰'], ['Fremont', '弗里蒙特'], ['San Jose', '圣何塞'], ['Cupertino', '库比蒂诺'],
    ['Sunnyvale', '森尼韦尔'], ['Palo Alto', '帕洛阿尔托'], ['San Mateo', '圣马特奥'], ['Milpitas', '米尔皮塔斯'], ['Pleasanton', '普莱森顿'],
  ] },
  { g: '洛杉矶地区', p: 'CA', items: [
    ['Los Angeles', '洛杉矶市区'], ['San Gabriel', '圣盖博'], ['Arcadia', '阿凯迪亚'], ['Alhambra', '阿罕布拉'], ['Monterey Park', '蒙特利公园'],
    ['Rowland Heights', '罗兰岗'], ['Diamond Bar', '钻石吧'], ['Walnut', '核桃市'], ['Irvine', '尔湾'], ['Torrance', '托伦斯'],
  ] },
  { g: '加州其他城市', p: 'CA', items: [['San Diego', '圣地亚哥']] },
  { g: '西雅图地区', p: 'WA', items: [['Seattle', '西雅图'], ['Bellevue', '贝尔维尤'], ['Redmond', '雷德蒙德']] },
  { g: '美国其他城市', p: '', items: [
    ['Boston', '波士顿', 'MA'], ['Cambridge MA', '剑桥（麻州）', 'MA'], ['Chicago', '芝加哥', 'IL'], ['Houston', '休斯顿', 'TX'], ['Dallas', '达拉斯', 'TX'], ['Plano', '普莱诺', 'TX'],
    ['Austin', '奥斯汀', 'TX'], ['Atlanta', '亚特兰大', 'GA'], ['Washington DC', '华盛顿特区', 'DC'], ['Philadelphia', '费城', 'PA'], ['Pittsburgh', '匹兹堡', 'PA'],
    ['Las Vegas', '拉斯维加斯', 'NV'], ['Phoenix', '凤凰城', 'AZ'], ['Portland', '波特兰', 'OR'], ['Ann Arbor', '安娜堡', 'MI'], ['Honolulu', '檀香山', 'HI'],
  ] },
];
const PROVS = {
  ca: [['ON', '安大略省'], ['BC', '不列颠哥伦比亚省（BC）'], ['AB', '阿尔伯塔省'], ['QC', '魁北克省'], ['MB', '曼尼托巴省'], ['SK', '萨斯喀彻温省'], ['NS', '新斯科舍省']],
  us: [['NY', '纽约州'], ['NJ', '新泽西州'], ['CA', '加利福尼亚州'], ['WA', '华盛顿州'], ['MA', '马萨诸塞州'], ['IL', '伊利诺伊州'], ['TX', '得克萨斯州'], ['GA', '佐治亚州'],
    ['DC', '华盛顿特区'], ['PA', '宾夕法尼亚州'], ['NV', '内华达州'], ['AZ', '亚利桑那州'], ['OR', '俄勒冈州'], ['MI', '密歇根州'], ['HI', '夏威夷州']],
};
const PROV_NAME = Object.fromEntries([...PROVS.ca, ...PROVS.us]);
const PROV_C = Object.fromEntries([...PROVS.ca.map(([k]) => [k, 'ca']), ...PROVS.us.map(([k]) => [k, 'us'])]);
const AREA_ZH = {}, AREA_P = {};
AREA_GROUPS.forEach((x) => x.items.forEach(([v, z, p]) => { AREA_ZH[v] = z; AREA_P[v] = p || x.p; }));
const AREA_C = Object.fromEntries(Object.entries(AREA_P).map(([v, p]) => [v, PROV_C[p]]));
const provOf = (v) => AREA_P[v] || '';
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

// 选择框（两步）：先选省 / 州，再选这个省里的城市 / 地区。其他省自然收起来。
// lock: 只能在 lock 这个省 / 州里选（发帖、活动、商家用，不能跨省、跨国）
const q = (t) => String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
function cityOptions(p, value, noOther = false) {
  const groups = AREA_GROUPS.map((x) => ({ g: x.g, items: x.items.filter(([v]) => AREA_P[v] === p) })).filter((x) => x.items.length);
  const known = isArea(value);
  return `<option value="">请选择城市 / 地区</option>` + groups.map((x) => `<optgroup label="${x.g}">${x.items.map(([v, z]) => `<option value="${v}" ${v === value ? 'selected' : ''}>${z} ${v.replace(/ (BC|MA|DC)$/, '')}</option>`).join('')}</optgroup>`).join('')
    + (noOther ? '' : `<option value="${OTHER}" ${value && !known && value !== '未填写' ? 'selected' : ''}>其他城市（自己填写）</option>`);
}
function areaPicker(id, value = '', opts = {}) {
  if (value === '未填写') value = '';
  const lock = opts.lock || '';
  const other = value && !isArea(value);
  if (opts.lock === null) { // 自己填的城市（不在列表里）：只能发到自己的城市
    return `<div class="area-pick locked" data-for="${id}"><select id="${id}" class="area-sel" disabled><option value="${OTHER}" selected>${q(value || '我的城市')}</option></select>
      <input type="hidden" class="area-other" value="${q(value)}"><input type="hidden" class="area-prov" value=""></div>`;
  }
  const p0 = lock || provOf(value) || '';
  const provSel = lock ? `<div class="area-lock small muted">只能发到 <b>${PROV_NAME[lock] || lock}</b> 里的城市 / 地区</div><input type="hidden" class="area-prov" value="${lock}">`
    : `<select class="area-prov">
      <option value="">先选择省 / 州</option>
      <optgroup label="加拿大">${PROVS.ca.map(([k, n]) => `<option value="${k}" ${k === p0 ? 'selected' : ''}>${n}</option>`).join('')}</optgroup>
      <optgroup label="美国">${PROVS.us.map(([k, n]) => `<option value="${k}" ${k === p0 ? 'selected' : ''}>${n}</option>`).join('')}</optgroup>
      <option value="__none" ${other && !p0 ? 'selected' : ''}>都不是（自己填写城市）</option></select>`;
  return `<div class="area-pick" data-for="${id}">${provSel}
    <select id="${id}" class="area-sel" ${p0 ? '' : 'hidden'}>${p0 ? cityOptions(p0, value, !!lock) : ''}</select>
    <input type="text" class="area-other" maxlength="40" placeholder="填写城市名，例如 Fredericton、Sacramento" value="${other ? q(value) : ''}" ${other ? '' : 'hidden'}></div>`;
}
function bindAreaPicker(root = document) {
  root.querySelectorAll('.area-pick').forEach((w) => {
    const s = w.querySelector('.area-sel'), t = w.querySelector('.area-other'), pv = w.querySelector('select.area-prov');
    if (s) s.addEventListener('change', () => { t.hidden = s.value !== OTHER; if (!t.hidden) t.focus(); });
    if (pv) pv.addEventListener('change', () => {
      const p = pv.value;
      if (p === '__none') { s.hidden = true; s.innerHTML = `<option value="${OTHER}" selected></option>`; t.hidden = false; t.focus(); return; }
      s.innerHTML = p ? cityOptions(p, '') : ''; s.hidden = !p; t.hidden = true;
    });
  });
}
function areaValue(id) {
  const s = document.getElementById(id); if (!s) return '';
  if (s.value === OTHER) return (s.parentElement.querySelector('.area-other').value || '').trim().slice(0, 40);
  return s.value;
}
// 发帖等用：根据我的地区决定能选的范围。已知地区 → 锁在本省；自己填的城市 → 只能是自己的城市；没填 → 不限
// 同一个大城市圈（大多伦多、滑铁卢地区等）里的所有地区；小城市就是它自己
const METRO = ['大多伦多', '滑铁卢地区', '大温哥华', '纽约市', '旧金山湾区', '洛杉矶地区', '西雅图地区'];
function metroOf(v) {
  const g = AREA_GROUPS.find((x) => METRO.includes(x.g) && x.items.some(([a]) => a === v));
  return g ? g.items.map(([a]) => a) : (v ? [v] : []);
}
const metroName = (v) => (AREA_GROUPS.find((x) => METRO.includes(x.g) && x.items.some(([a]) => a === v)) || {}).g || '';
const lockFor = (home) => (!home || home === '未填写') ? '' : (isArea(home) ? provOf(home) : null);

export { AREA_GROUPS, areaName, isArea, areaFrom, areaPicker, bindAreaPicker, areaValue, provOf, lockFor, metroOf, metroName };
