// 城市 / 地区：网站 modules/areas.js 的精简版，tests/notify.test.mjs 会检查两边一致
export const AREA_GROUPS = [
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
const ZH = {}, PROV = {};
AREA_GROUPS.forEach((x) => x.items.forEach(([v, z, p]) => { ZH[v] = z; PROV[v] = p || x.p; }));
export const areaName = (v) => (v && ZH[v]) || v || '';
export const provOf = (v) => PROV[v] || '';
const METRO = ['大多伦多', '滑铁卢地区', '大温哥华', '纽约市', '旧金山湾区', '洛杉矶地区', '西雅图地区'];
export function metroOf(v) {
  const g = AREA_GROUPS.find((x) => METRO.includes(x.g) && x.items.some(([a]) => a === v));
  return g ? g.items.map(([a]) => a) : (v ? [v] : []);
}
