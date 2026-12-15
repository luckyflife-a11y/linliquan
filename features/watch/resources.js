// 邻里守望 · 法律与受害者援助资源目录（W1）
// 规则：只收官方或公认公益机构的公开渠道；不收个人手机、微信或收款信息。
// checked = 平台核对链接存在的日期（网络检索）；reviewed = 维护人人工复核日期（null = 待复核）。
// 语言、费用、资格未经机构确认时一律显示“请向机构确认”。

export const CATEGORIES = [
  ['all', '全部'], ['violence', '暴力伤害'], ['hate', '歧视与仇恨'], ['family', '家庭暴力'], ['fraud', '诈骗'],
  ['elder', '长者'], ['campus', '校园欺凌'], ['online', '网络骚扰'], ['workplace', '职场'], ['housing', '租房'],
  ['legal', '法律援助'], ['mental', '心理支持'], ['witness', '目击者'],
];

const UNKNOWN = '请向机构确认';
const MAINT = '邻里圈守望编辑（待指定）';
const SRC_GUIDE = '需求文件提供的官方链接';

// phone：只放全国统一、长期稳定的短号；其他号码以官网为准，不在本站转抄。
export const RESOURCES = [
  // ---------- 加拿大 · 全国 ----------
  { id: 'ca-911', country: 'CA', region: null, name: '紧急求助 911', en: 'Emergency 911', phone: '911', cats: ['violence', 'hate', 'family', 'elder', 'witness'], scope: '正在发生危险、需要警察、消防或救护车', lang: '可请求口译（视当地调度中心而定）', cost: '免费', url: null, official: true, checked: null, reviewed: null, emergency: true },
  { id: 'ca-988', country: 'CA', region: null, name: '9-8-8 自杀危机求助热线', en: '9-8-8 Suicide Crisis Helpline', phone: '988', sms: '988', cats: ['mental'], scope: '自杀念头或情绪危机，电话或短信', lang: '英语、法语；其他语言' + UNKNOWN, cost: '免费', url: 'https://988.ca', official: true, checked: '2026-12-15', reviewed: null },
  { id: 'ca-vsd', country: 'CA', region: null, name: '加拿大司法部 · 受害者服务目录', en: 'Victim Services Directory (Justice Canada)', cats: ['violence', 'hate', 'family', 'elder', 'witness'], scope: '按省份和地区查找受害者服务机构', lang: '英语、法语', cost: '目录免费；各机构' + UNKNOWN, url: 'https://www.justice.gc.ca/eng/cj-jp/victims-victimes/vsd-rsv/index.html', official: true, checked: null, source: SRC_GUIDE, reviewed: null },
  { id: 'ca-legalaid', country: 'CA', region: null, name: '加拿大司法部 · 各省法律援助联系方式', en: 'Legal Aid (Justice Canada)', cats: ['legal', 'housing', 'workplace', 'family'], scope: '各省法律援助机构入口；资格由各省决定', lang: '英语、法语', cost: '按收入等条件，' + UNKNOWN, url: 'https://www.justice.gc.ca/eng/contact/Comm4.html', official: true, checked: null, source: SRC_GUIDE, reviewed: null },
  { id: 'ca-cafc', country: 'CA', region: null, name: '加拿大反欺诈中心 · 报告诈骗', en: 'Canadian Anti-Fraud Centre', cats: ['fraud', 'elder', 'online'], scope: '报告诈骗、身份盗用和网络犯罪', lang: '英语、法语', cost: '免费', url: 'https://antifraudcentre-centreantifraude.ca/report-signalez-eng.htm', official: true, checked: '2026-12-15', reviewed: null },
  { id: 'ca-211', country: 'CA', region: null, name: '211 社区服务查询', en: '211 Canada', phone: '211', cats: ['housing', 'family', 'elder', 'mental', 'legal'], scope: '查询本地社会、住房、家庭与长者服务', lang: '多语种口译，' + UNKNOWN, cost: '免费', url: 'https://211.ca', official: false, checked: '2026-12-15', reviewed: null },
  { id: 'ca-khp', country: 'CA', region: null, name: 'Kids Help Phone 青少年求助', en: 'Kids Help Phone', cats: ['campus', 'mental', 'online', 'family'], scope: '儿童和青少年 24 小时倾诉与支持', lang: '英语、法语；其他语言' + UNKNOWN, cost: '免费', url: 'https://kidshelpphone.ca', official: false, checked: '2026-12-15', reviewed: null },
  // ---------- 加拿大 · 安大略 ----------
  { id: 'on-vs', country: 'CA', region: 'ON', name: '安大略省受害者服务', en: 'Victim Services Ontario', cats: ['violence', 'hate', 'family', 'elder', 'witness'], scope: '安省受害者支援热线、证人协助等', lang: UNKNOWN, cost: '免费', url: 'https://www.ontario.ca/page/victim-services-ontario', official: true, checked: '2026-12-15', reviewed: null },
  { id: 'on-lao', country: 'CA', region: 'ON', name: '安大略法律援助（Legal Aid Ontario）', en: 'Legal Aid Ontario', cats: ['legal', 'family', 'housing', 'workplace'], scope: '低收入居民的刑事、家庭、移民等法律援助', lang: '提供口译，' + UNKNOWN, cost: '按收入审核', url: 'https://www.legalaid.on.ca/', official: true, checked: '2026-12-15', reviewed: null },
  // ---------- 加拿大 · BC ----------
  { id: 'bc-vlink', country: 'CA', region: 'BC', name: 'VictimLinkBC 受害者求助', en: 'VictimLinkBC', cats: ['violence', 'family', 'hate', 'witness'], scope: '家庭暴力、性暴力及其他犯罪受害者信息与转介，电话或短信', lang: '多语种，' + UNKNOWN, cost: '免费', url: 'https://www2.gov.bc.ca/gov/content/justice/criminal-justice/victims-of-crime/victimlinkbc', official: true, checked: '2026-12-15', reviewed: null },
  { id: 'bc-labc', country: 'CA', region: 'BC', name: 'BC 法律援助（Legal Aid BC）', en: 'Legal Aid BC', cats: ['legal', 'family', 'housing'], scope: '刑事、家庭、儿童保护等法律援助', lang: '可安排口译，' + UNKNOWN, cost: '按收入审核', url: 'https://legalaid.bc.ca/contact', official: true, checked: '2026-12-15', reviewed: null },
  // ---------- 加拿大 · 魁北克 ----------
  { id: 'qc-vic', country: 'CA', region: 'QC', name: '魁北克省 · 犯罪受害者援助与信息', en: 'Québec – Support for victims of crime', cats: ['violence', 'family', 'hate', 'witness'], scope: 'CAVAC 等受害者援助中心入口', lang: '法语、英语', cost: '免费', url: 'https://www.quebec.ca/en/justice-and-civil-status/support-victims-crime/assistance-and-information', official: true, checked: '2026-12-15', reviewed: null },

  // ---------- 美国 · 全国 ----------
  { id: 'us-911', country: 'US', region: null, name: '紧急求助 911', en: 'Emergency 911', phone: '911', cats: ['violence', 'hate', 'family', 'elder', 'witness'], scope: '正在发生危险、需要警察、消防或救护车', lang: '可请求口译（视当地调度中心而定）', cost: '免费', url: null, official: true, checked: null, reviewed: null, emergency: true },
  { id: 'us-988', country: 'US', region: null, name: '988 自杀与危机生命线', en: '988 Suicide & Crisis Lifeline', phone: '988', sms: '988', cats: ['mental'], scope: '情绪危机、自杀念头，电话、短信或在线聊天', lang: '英语、西班牙语；其他语言' + UNKNOWN, cost: '免费', url: 'https://988lifeline.org', official: true, checked: null, reviewed: null },
  { id: 'us-ovc', country: 'US', region: null, name: '美国司法部 OVC · 各州受害者服务与补偿', en: 'OVC – Help in Your State', cats: ['violence', 'hate', 'family', 'elder', 'witness'], scope: '按州查找受害者援助与犯罪补偿项目', lang: '英语；其他语言' + UNKNOWN, cost: '目录免费', url: 'https://ovc.ojp.gov/help-for-victims/help-in-your-state', official: true, checked: null, source: SRC_GUIDE, reviewed: null },
  { id: 'us-lsc', country: 'US', region: null, name: 'Legal Services Corporation · 民事法律援助', en: 'Legal Services Corporation', cats: ['legal', 'housing', 'workplace', 'family'], scope: '查找附近受资助的民事法律援助机构', lang: '英语、西班牙语；其他语言' + UNKNOWN, cost: '按收入审核', url: 'https://www.lsc.gov/about-lsc/what-legal-aid/i-need-legal-help', official: true, checked: null, source: SRC_GUIDE, reviewed: null },
  { id: 'us-hate', country: 'US', region: null, name: '美国司法部 · 报告仇恨犯罪', en: 'DOJ – Report a Hate Crime', cats: ['hate', 'violence'], scope: '疑似仇恨犯罪的报告渠道；紧急情况先打 911', lang: '提供多语种页面，' + UNKNOWN, cost: '免费', url: 'https://www.justice.gov/hatecrimes/report-a-hate-crime', official: true, checked: null, source: SRC_GUIDE, reviewed: null },
  { id: 'us-elder', country: 'US', region: null, name: '全国长者诈骗热线', en: 'National Elder Fraud Hotline (OVC)', cats: ['elder', 'fraud'], scope: '60 岁以上长者遭遇诈骗的报告与转介', lang: '英语、西班牙语等；其他语言' + UNKNOWN, cost: '免费', url: 'https://ovc.ojp.gov/program/elder-fraud-abuse/national-elder-fraud-hotline', official: true, checked: '2026-12-15', reviewed: null },
  { id: 'us-ic3', country: 'US', region: null, name: 'FBI 互联网犯罪投诉中心（IC3）', en: 'FBI Internet Crime Complaint Center', cats: ['fraud', 'online'], scope: '网络诈骗、勒索和网络犯罪的报告', lang: '英语', cost: '免费', url: 'https://www.ic3.gov/', official: true, checked: '2026-12-15', reviewed: null },
  { id: 'us-ndvh', country: 'US', region: null, name: '全国家庭暴力热线', en: 'National Domestic Violence Hotline', cats: ['family'], scope: '家暴求助、安全计划与转介，电话、短信或聊天', lang: '英语、西班牙语，可安排口译', cost: '免费', url: 'https://www.thehotline.org/', official: false, checked: '2026-12-15', reviewed: null },
  { id: 'us-bully', country: 'US', region: null, name: 'StopBullying.gov 校园欺凌求助', en: 'StopBullying.gov – Get Help Now', cats: ['campus', 'online'], scope: '遭遇或目睹欺凌时如何求助、向学校反映', lang: '英语、西班牙语', cost: '免费', url: 'https://www.stopbullying.gov/resources/get-help-now', official: true, checked: '2026-12-15', reviewed: null },
  { id: 'us-211', country: 'US', region: null, name: '211 社区服务查询', en: '211', phone: '211', cats: ['housing', 'family', 'elder', 'mental', 'legal'], scope: '查询本地住房、食物、家庭与长者服务', lang: UNKNOWN, cost: '免费', url: 'https://www.211.org/', official: false, checked: null, reviewed: null },
  // ---------- 美国 · 纽约 ----------
  { id: 'ny-ovs', country: 'US', region: 'NY', name: '纽约州受害者服务办公室（OVS）', en: 'NYS Office of Victim Services', cats: ['violence', 'hate', 'family', 'elder', 'witness'], scope: '受害者援助项目与犯罪补偿申请', lang: '提供多语种材料，' + UNKNOWN, cost: '免费', url: 'https://ovs.ny.gov/help-crime-victims', official: true, checked: '2026-12-15', reviewed: null },
  { id: 'nyc-hate', country: 'US', region: 'NY', city: 'US-NY-nyc', name: '纽约市预防仇恨犯罪办公室 · 受害者支持', en: 'NYC Office for the Prevention of Hate Crimes', cats: ['hate'], scope: '纽约市仇恨事件受害者支持资源', lang: UNKNOWN, cost: '免费', url: 'https://www.nyc.gov/site/stophate/resources/victim-support.page', official: true, checked: '2026-12-15', reviewed: null },
  // ---------- 美国 · 加州 ----------
  { id: 'ca-calvcb', country: 'US', region: 'CA', name: '加州受害者补偿委员会（CalVCB）', en: 'California Victim Compensation Board', cats: ['violence', 'hate', 'family', 'elder'], scope: '犯罪相关医疗、心理、搬迁等费用补偿', lang: '提供多语种材料，' + UNKNOWN, cost: '免费申请', url: 'https://victims.ca.gov/for-victims', official: true, checked: '2026-12-15', reviewed: null },
];

// 检索：先所在地（城市 → 州省），再国家目录；不确定国家时两国都给。
// 没有本地条目时回退到国家目录并说明，不承诺免费律师或 24 小时响应。
export function findResources({ country = '', region = '', city = '', cat = 'all' } = {}, list = RESOURCES) {
  const active = list.filter((r) => r.status !== 'inactive');
  const byCat = (r) => cat === 'all' || r.cats.includes(cat) || r.emergency;
  const countries = country && country !== 'unsure' ? [country] : ['CA', 'US'];
  const out = { local: [], national: [], fallback: false };
  for (const c of countries) {
    const pool = active.filter((r) => r.country === c && byCat(r));
    if (region && c === country) {
      out.local.push(...pool.filter((r) => r.region === region && (!r.city || !city || r.city === city))
        .sort((a, b) => (b.city === city) - (a.city === city)));
    }
    out.national.push(...pool.filter((r) => !r.region));
  }
  out.fallback = !!region && out.local.length === 0;
  // 紧急条目永远在最前
  out.national.sort((a, b) => (b.emergency ? 1 : 0) - (a.emergency ? 1 : 0));
  return out;
}

export function resourceStatus(r) {
  if (r.reviewed) return { level: 'ok', text: `已人工复核 ${r.reviewed}` };
  if (r.checked) return { level: 'pending', text: `链接已核对 ${r.checked} · 人工复核待完成` };
  return { level: 'pending', text: r.source ? `${r.source} · 人工复核待完成` : '人工复核待完成' };
}

export const MAINTAINER = MAINT;
export const UNKNOWN_TEXT = UNKNOWN;
