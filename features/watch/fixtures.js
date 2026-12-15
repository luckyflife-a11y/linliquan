// 演示夹具：全部为虚构内容，只在预览 / 本地环境加载（见 flags.js）。
// 不包含任何真实受害人姓名或真实案件资料。

export const DEMO_ACTORS = {
  visitor: { id: null, role: 'visitor', name: '访客（未登录）' },
  resA: { id: 'demo-res-a', role: 'resident', name: '演示居民 A（多伦多）' },
  resB: { id: 'demo-res-b', role: 'resident', name: '演示居民 B（纽约）' },
  editor: { id: 'demo-editor', role: 'editor', name: '演示编辑' },
  rev1: { id: 'demo-rev-1', role: 'reviewer', name: '演示复核人 1' },
  rev2: { id: 'demo-rev-2', role: 'reviewer', name: '演示复核人 2' },
  org: { id: 'demo-org-staff', role: 'referral_partner', org_id: 'test-org-legal-on', name: '演示机构人员（测试法律援助中心）' },
};

const D = (s) => new Date(s).toISOString();

export function seed() {
  const events = [
    {
      id: 'demo-nyc-1', demo: true, status: 'published', version: 4, created_by: 'demo-editor', approvals: ['demo-rev-1', 'demo-rev-2'],
      created_at: D('2026-11-02T14:00:00Z'), published_at: D('2026-11-03T15:00:00Z'), updated_at: D('2026-12-10T16:00:00Z'),
      title: '（虚构演示）纽约市一名长者在公交站候车时遭陌生人推倒受伤',
      summary: '示例市警方通报：一名 70 多岁的长者在公交站候车时被一名陌生人推倒，送医后情况稳定。警方已立案调查，暂未公布动机。本专题只汇总经核实的公开信息。',
      region_key: 'US-NY-nyc', place_label: '纽约市（示例街区）', occurred_at: D('2026-11-01T23:30:00Z'), tz: 'America/New_York',
      verify: 'partial', stage: 'investigating',
      sources: [{ name: '示例市警察局通报（虚构）', url: 'https://example.org/demo/police-notice' }, { name: '示例新闻网报道（虚构）', url: 'https://example.org/demo/news-1' }],
      sensitive: { casualty: true }, reviews: [], private_notes: '（内部）提交人联系方式等不会出现在公开页面。', corrections: [
        { version: 3, note: '更正：事发时间由“11 月 2 日”更正为“11 月 1 日晚”，依据警方补充通报。', at: D('2026-11-05T15:00:00Z') },
      ],
    },
    {
      id: 'demo-van-1', demo: true, status: 'published', version: 2, created_by: 'demo-editor', approvals: ['demo-rev-1'],
      created_at: D('2026-12-01T18:00:00Z'), published_at: D('2026-12-02T18:00:00Z'), updated_at: D('2026-12-02T18:00:00Z'),
      title: '（虚构演示）温哥华一处购物中心外墙出现针对亚裔的涂鸦',
      summary: '物业已清除涂鸦并报警。市议员发表公开声明。暂无人员受伤。',
      region_key: 'CA-BC-vancouver', place_label: '温哥华（示例购物中心）', occurred_at: D('2026-11-30T20:00:00Z'), tz: 'America/Vancouver',
      verify: 'verified', stage: 'reported', sources: [{ name: '示例市议员声明（虚构）', url: 'https://example.org/demo/council-statement' }],
      sensitive: {}, reviews: [], private_notes: '', corrections: [],
    },
    {
      id: 'demo-draft-1', demo: true, status: 'pending', version: 2, created_by: 'demo-editor', approvals: [],
      created_at: D('2026-12-14T18:00:00Z'), updated_at: D('2026-12-14T18:00:00Z'),
      title: '（虚构演示 · 待审）多伦多某中学学生遭校园欺凌',
      summary: '学校已通知家长并启动调查。涉及未成年人，公开前需两位复核人批准，并隐去学生身份信息。',
      region_key: 'CA-ON-toronto', place_label: '多伦多（示例中学）', occurred_at: D('2026-12-12T16:00:00Z'), tz: 'America/Toronto',
      verify: 'developing', stage: 'none', sources: [{ name: '示例学校致家长信（虚构）', url: 'https://example.org/demo/school-letter' }],
      sensitive: { minors: true }, reviews: [], private_notes: '（内部）家长来信原文仅审核端可见。', corrections: [],
    },
  ];
  const updates = [
    { id: 'u1', event_id: 'demo-nyc-1', status: 'published', type: 'official', created_by: 'demo-editor', reviewed_by: 'demo-rev-1', demo: true,
      text: '警方通报：已立案调查，呼吁目击者通过官方渠道提供线索。', source_name: '示例市警察局（虚构）', source_url: 'https://example.org/demo/police-notice',
      occurred_at: D('2026-11-02T13:00:00Z'), published_at: D('2026-11-03T15:00:00Z') },
    { id: 'u2', event_id: 'demo-nyc-1', status: 'published', type: 'media', created_by: 'demo-editor', reviewed_by: 'demo-rev-1', demo: true,
      text: '媒体报道：附近商户表示该公交站夜间照明不足。', source_name: '示例新闻网（虚构）', source_url: 'https://example.org/demo/news-1',
      occurred_at: D('2026-11-03T10:00:00Z'), published_at: D('2026-11-03T16:00:00Z') },
    { id: 'u3', event_id: 'demo-nyc-1', status: 'published', type: 'family', created_by: 'demo-editor', reviewed_by: 'demo-rev-2', demo: true,
      text: '家属授权声明：感谢邻居关心，希望大家不要转发伤者照片，不要上门打扰。', source_name: '家属授权（经编辑核实授权）', source_url: 'https://example.org/demo/family-statement',
      occurred_at: D('2026-11-04T20:00:00Z'), published_at: D('2026-11-05T15:00:00Z') },
    { id: 'u4', event_id: 'demo-nyc-1', status: 'published', type: 'government', created_by: 'demo-editor', reviewed_by: 'demo-rev-1', demo: true,
      text: '示例市交通局回应：将在 30 天内评估该站点照明，并于下次市议会听证会报告。', source_name: '示例市交通局（虚构）', source_url: 'https://example.org/demo/dot-response',
      occurred_at: D('2026-12-10T15:00:00Z'), published_at: D('2026-12-10T16:00:00Z') },
    // 未核实的个人指控：仅审核端可见，永不进入公开投影
    { id: 'u5', event_id: 'demo-nyc-1', status: 'pending', type: 'media', created_by: 'demo-editor', unverified_allegation: true, demo: true,
      text: '（未核实）社交媒体有人声称知道嫌疑人身份。', source_name: '社交媒体（未核实）', source_url: 'https://example.org/demo/rumor',
      occurred_at: D('2026-11-04T10:00:00Z') },
    { id: 'u6', event_id: 'demo-van-1', status: 'published', type: 'government', created_by: 'demo-editor', reviewed_by: 'demo-rev-1', demo: true,
      text: '示例市议员声明：谴责仇恨行为，已要求警方跟进。', source_name: '示例市议员（虚构）', source_url: 'https://example.org/demo/council-statement',
      occurred_at: D('2026-12-01T20:00:00Z'), published_at: D('2026-12-02T18:00:00Z') },
  ];
  const demands = [
    { id: 'd1', event_id: 'demo-nyc-1', item: '改善事发公交站夜间照明并增加巡逻', agency: '示例市交通局（虚构）', submitted_on: '2026-11-06',
      basis_url: 'https://example.org/demo/petition-letter', status: 'acknowledged', response_quote: '已收到，将在 30 天内评估。', response_url: 'https://example.org/demo/dot-response',
      promised_date: '2027-01-09', next_review: '2027-01-10', outcome: '', maintainer: '演示编辑' },
    { id: 'd2', event_id: 'demo-nyc-1', item: '受害者援助热线提供中文服务', agency: '示例市长办公室（虚构）', submitted_on: '2026-11-08',
      basis_url: 'https://example.org/demo/open-letter', status: 'no_response', response_quote: '', response_url: '', promised_date: '', next_review: '2026-12-08', outcome: '', maintainer: '演示编辑' },
  ];
  const actions = [
    { id: 'a1', event_id: 'demo-nyc-1', demo: true, type: 'vigil', title: '（虚构演示）多伦多烛光悼念与反暴力集会', organizer: '示例华人社区协会（虚构）',
      purpose: '为纽约事件中的伤者祈福，倡导社区安全。和平集会，自愿参加。', url: 'https://example.org/demo/toronto-vigil',
      starts_at: D('2026-12-20T23:00:00Z'), tz: 'America/Toronto', region_key: 'CA-ON-toronto', place: '多伦多市政厅广场（示例）',
      accessibility: '场地有无障碍通道；现场有中英文志愿者', status: 'scheduled', version: 1, valid_until: '2026-12-21' },
    { id: 'a2', event_id: 'demo-nyc-1', demo: true, type: 'hearing', title: '（虚构演示）示例市议会公共安全听证会', organizer: '示例市议会（虚构）',
      purpose: '公众可旁听或报名发言，议题包括公交站安全。', url: 'https://example.org/demo/hearing',
      starts_at: D('2027-01-12T23:00:00Z'), tz: 'America/New_York', region_key: 'US-NY-nyc', place: '示例市政厅',
      accessibility: '提供手语和口译需提前向主办方申请', status: 'scheduled', version: 1, valid_until: '2027-01-13' },
    { id: 'a3', event_id: 'demo-van-1', demo: true, type: 'volunteer', title: '（虚构演示）温哥华社区清洁与互助志愿活动', organizer: '示例邻里互助会（虚构）',
      purpose: '协助商户清理、为长者提供陪同出行信息。', url: 'https://example.org/demo/volunteer',
      starts_at: D('2026-12-27T18:00:00Z'), tz: 'America/Vancouver', region_key: 'CA-BC-vancouver', place: '示例社区中心',
      accessibility: '室内场地，有无障碍洗手间', status: 'scheduled', version: 1, valid_until: '2026-12-28' },
  ];
  const charity = [
    { id: 'c1', event_id: 'demo-nyc-1', title: '（虚构演示）伤者家属授权的医疗费用募捐', url: 'https://example.org/demo/fundraiser', platform: '第三方募捐平台（示例）',
      family_authorized: true, payee_verified: true, reviewed_by: 'demo-rev-1', expires_on: '2027-03-01', withdrawn_at: null },
    { id: 'c2', event_id: 'demo-nyc-1', title: '（虚构演示）未经授权的募捐（不会显示）', url: 'https://example.org/demo/unauthorized',
      family_authorized: false, payee_verified: false, reviewed_by: null, expires_on: '2027-03-01', withdrawn_at: null },
  ];
  // 汇总统计样例：全部虚构
  const statRecords = [];
  const add = (n, source, region, pfx) => { for (let i = 0; i < n; i++) statRecords.push({ source, region, dedupe_key: pfx ? pfx + i : null }); };
  add(12, 'official', 'US-NY', 'ny'); add(7, 'media', 'US-NY', 'ny'); add(4, 'media', 'CA-ON', null); add(9, 'self_report', 'CA-ON', null); add(3, 'self_report', 'CA-BC', null); add(6, 'official', 'CA-BC', null);
  return { events, updates, demands, actions, charity, statRecords, referrals: [], dossiers: {}, trips: {}, follows: [], outbox: [], inbox: [], correctionRequests: [], linkReports: [], seq: 100 };
}

export const ACTION_TYPES = { vigil: '公开悼念', rally: '和平集会', hearing: '听证会', volunteer: '志愿服务', petition: '公开请愿', official_channel: '官方反馈渠道' };
