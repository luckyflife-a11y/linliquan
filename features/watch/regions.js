// 北美地区目录：国家 → 州省 → 城市。键是稳定 ID，不用中文展示名做唯一键。
// 例：CA-BC-richmond 与 US-VA-richmond 是两个不同地区。
// 扩展新国家只需在 COUNTRIES 中加一项。

export const COUNTRIES = {
  CA: { zh: '加拿大', en: 'Canada', emergency: '911', currency: 'CAD', units: 'metric' },
  US: { zh: '美国', en: 'United States', emergency: '911', currency: 'USD', units: 'imperial' },
};

export const REGIONS = {
  CA: [
    ['ON', '安大略省', 'America/Toronto'], ['BC', '不列颠哥伦比亚省', 'America/Vancouver'], ['QC', '魁北克省', 'America/Toronto'],
    ['AB', '阿尔伯塔省', 'America/Edmonton'], ['MB', '曼尼托巴省', 'America/Winnipeg'], ['SK', '萨斯喀彻温省', 'America/Regina'],
    ['NS', '新斯科舍省', 'America/Halifax'], ['NB', '新不伦瑞克省', 'America/Halifax'], ['NL', '纽芬兰与拉布拉多省', 'America/St_Johns'],
    ['PE', '爱德华王子岛省', 'America/Halifax'], ['YT', '育空地区', 'America/Whitehorse'], ['NT', '西北地区', 'America/Yellowknife'], ['NU', '努纳武特地区', 'America/Iqaluit'],
  ],
  US: [
    ['AL', '阿拉巴马州', 'America/Chicago'], ['AK', '阿拉斯加州', 'America/Anchorage'], ['AZ', '亚利桑那州', 'America/Phoenix'], ['AR', '阿肯色州', 'America/Chicago'],
    ['CA', '加利福尼亚州', 'America/Los_Angeles'], ['CO', '科罗拉多州', 'America/Denver'], ['CT', '康涅狄格州', 'America/New_York'], ['DE', '特拉华州', 'America/New_York'],
    ['DC', '华盛顿特区', 'America/New_York'], ['FL', '佛罗里达州', 'America/New_York'], ['GA', '佐治亚州', 'America/New_York'], ['HI', '夏威夷州', 'Pacific/Honolulu'],
    ['ID', '爱达荷州', 'America/Boise'], ['IL', '伊利诺伊州', 'America/Chicago'], ['IN', '印第安纳州', 'America/Indiana/Indianapolis'], ['IA', '艾奥瓦州', 'America/Chicago'],
    ['KS', '堪萨斯州', 'America/Chicago'], ['KY', '肯塔基州', 'America/New_York'], ['LA', '路易斯安那州', 'America/Chicago'], ['ME', '缅因州', 'America/New_York'],
    ['MD', '马里兰州', 'America/New_York'], ['MA', '马萨诸塞州', 'America/New_York'], ['MI', '密歇根州', 'America/Detroit'], ['MN', '明尼苏达州', 'America/Chicago'],
    ['MS', '密西西比州', 'America/Chicago'], ['MO', '密苏里州', 'America/Chicago'], ['MT', '蒙大拿州', 'America/Denver'], ['NE', '内布拉斯加州', 'America/Chicago'],
    ['NV', '内华达州', 'America/Los_Angeles'], ['NH', '新罕布什尔州', 'America/New_York'], ['NJ', '新泽西州', 'America/New_York'], ['NM', '新墨西哥州', 'America/Denver'],
    ['NY', '纽约州', 'America/New_York'], ['NC', '北卡罗来纳州', 'America/New_York'], ['ND', '北达科他州', 'America/Chicago'], ['OH', '俄亥俄州', 'America/New_York'],
    ['OK', '俄克拉何马州', 'America/Chicago'], ['OR', '俄勒冈州', 'America/Los_Angeles'], ['PA', '宾夕法尼亚州', 'America/New_York'], ['RI', '罗得岛州', 'America/New_York'],
    ['SC', '南卡罗来纳州', 'America/New_York'], ['SD', '南达科他州', 'America/Chicago'], ['TN', '田纳西州', 'America/Chicago'], ['TX', '得克萨斯州', 'America/Chicago'],
    ['UT', '犹他州', 'America/Denver'], ['VT', '佛蒙特州', 'America/New_York'], ['VA', '弗吉尼亚州', 'America/New_York'], ['WA', '华盛顿州', 'America/Los_Angeles'],
    ['WV', '西弗吉尼亚州', 'America/New_York'], ['WI', '威斯康星州', 'America/Chicago'], ['WY', '怀俄明州', 'America/Denver'],
  ],
};

// 常用城市（可继续扩充）。时区为 IANA 名称，活动时间按举办地时区显示。
export const CITIES = [
  ['CA-ON-toronto', '多伦多', 'Toronto', 'America/Toronto'], ['CA-ON-markham', '万锦', 'Markham', 'America/Toronto'],
  ['CA-ON-ottawa', '渥太华', 'Ottawa', 'America/Toronto'], ['CA-ON-guelph', '圭尔夫', 'Guelph', 'America/Toronto'],
  ['CA-BC-vancouver', '温哥华', 'Vancouver', 'America/Vancouver'], ['CA-BC-richmond', '列治文（BC）', 'Richmond, BC', 'America/Vancouver'],
  ['CA-BC-burnaby', '本拿比', 'Burnaby', 'America/Vancouver'], ['CA-QC-montreal', '蒙特利尔', 'Montréal', 'America/Toronto'],
  ['CA-AB-calgary', '卡尔加里', 'Calgary', 'America/Edmonton'], ['CA-AB-edmonton', '埃德蒙顿', 'Edmonton', 'America/Edmonton'],
  ['US-NY-nyc', '纽约市', 'New York City', 'America/New_York'], ['US-CA-sf', '旧金山', 'San Francisco', 'America/Los_Angeles'],
  ['US-CA-la', '洛杉矶', 'Los Angeles', 'America/Los_Angeles'], ['US-CA-sgv', '圣盖博谷', 'San Gabriel Valley', 'America/Los_Angeles'],
  ['US-WA-seattle', '西雅图', 'Seattle', 'America/Los_Angeles'], ['US-MA-boston', '波士顿', 'Boston', 'America/New_York'],
  ['US-IL-chicago', '芝加哥', 'Chicago', 'America/Chicago'], ['US-TX-houston', '休斯敦', 'Houston', 'America/Chicago'],
  ['US-VA-richmond', '里士满（VA）', 'Richmond, VA', 'America/New_York'], ['US-NJ-edison', '爱迪生', 'Edison', 'America/New_York'],
].map(([key, zh, en, tz]) => ({ key, zh, en, tz, country: key.slice(0, 2), region: key.split('-')[1] }));

export function regionName(country, code) {
  const r = (REGIONS[country] || []).find((x) => x[0] === code);
  return r ? r[1] : '';
}

// 地区键：'CA' / 'CA-ON' / 'CA-ON-toronto'
export function parseKey(key = '') {
  const [country = '', region = '', city = ''] = String(key).split('-');
  return { country, region, city };
}

export function keyLabel(key) {
  if (!key) return '';
  const c = CITIES.find((x) => x.key === key);
  const { country, region } = parseKey(key);
  const cn = COUNTRIES[country]?.zh || country;
  if (c) return `${c.zh} · ${regionName(country, region)} · ${cn}`;
  if (region) return `${regionName(country, region)} · ${cn}`;
  return cn;
}

// 关注范围 a 是否覆盖地区 b：CA-ON 覆盖 CA-ON-toronto；CA 覆盖 CA-ON-…；不跨国。
export function covers(scopeKey, placeKey) {
  if (!scopeKey || !placeKey) return false;
  return placeKey === scopeKey || placeKey.startsWith(scopeKey + '-');
}

export function cityTz(key) {
  const c = CITIES.find((x) => x.key === key);
  if (c) return c.tz;
  const { country, region } = parseKey(key);
  const r = (REGIONS[country] || []).find((x) => x[0] === region);
  return r ? r[2] : 'UTC';
}
