// W4 · 法律与家庭帮助转介（纯逻辑）
// 只有真实合作机构、明确服务范围和承接人员时才对正式用户开放；目前只用测试机构演示。
// 默认只传：需求类别、粗略地区（州省）、本人选择的联系方式。档案和证据不随转介发送。

import { WatchError } from './incidents.js';
const fail = (c, m) => { throw new WatchError(c, m); };

export const NEEDS = {
  legal: '法律咨询', victim: '受害者援助', family: '家庭支持（心理、照护、交通）', translate: '翻译与陪同', mental: '心理支持',
};
export const REF_STATUS = { submitted: '已提交，等待机构确认', accepted: '机构已受理', completed: '服务已完成', withdrawn: '已撤回', declined: '机构无法承接' };

export const TEST_ORGS = [
  { id: 'test-org-legal-on', test: true, name: '（测试机构）示例法律援助中心 · 安省', country: 'CA', regions: ['ON'], needs: ['legal', 'victim'], languages: '普通话、粤语、英语（测试数据）', cost: '测试数据：按收入审核', sla_days: 5 },
  { id: 'test-org-family-ny', test: true, name: '（测试机构）示例家庭服务社 · 纽约', country: 'US', regions: ['NY'], needs: ['family', 'translate', 'mental'], languages: '普通话、英语（测试数据）', cost: '测试数据：免费', sla_days: 3 },
];

export function matchOrgs({ need, country, region }, orgs = TEST_ORGS) {
  return orgs.filter((o) => o.needs.includes(need) && o.country === country && (!region || o.regions.includes(region)));
}

// 预览：用户在同意前看到将发送的全部字段和收件人
export function preview({ need, country, region, contact }, org) {
  if (!NEEDS[need]) fail('need', '请选择需要的帮助');
  if (!org) fail('org', '请选择机构');
  const fields = { 需求类别: NEEDS[need], 粗略地区: `${region || ''} ${country}`.trim() };
  if (contact?.method) fields['联系方式'] = `${contact.method === 'phone' ? '电话' : contact.method === 'email' ? '邮箱' : '站内信'}${contact.value ? '：' + contact.value : ''}`;
  return { recipient: org.name, test: !!org.test, fields, excluded: ['个人档案', '证据文件', '精确住址', '事件专题中的任何信息'] };
}

export function submit(list, actor, input, org, { consent, now = new Date().toISOString() } = {}) {
  if (!actor?.id) fail('login', '请先登录');
  if (consent !== true) fail('consent', '提交前需要你明确同意');
  const p = preview(input, org);
  const r = { id: 'ref-' + Math.random().toString(36).slice(2, 8), user_id: actor.id, org_id: org.id, need: input.need, sent: p.fields,
    status: 'submitted', submitted_at: now, history: [{ status: 'submitted', at: now }], test: !!org.test };
  list.push(r); return r;
}

const orgOf = (actor) => actor?.role === 'referral_partner' ? actor.org_id : null;
export function orgCanView(r, actor) { return !!orgOf(actor) && orgOf(actor) === r.org_id && r.status !== 'withdrawn'; }

export function orgAct(r, actor, decision, now = new Date().toISOString()) {
  if (!orgCanView(r, actor)) fail('forbidden', '没有这条转介的访问权限');
  const next = { accept: ['submitted', 'accepted'], complete: ['accepted', 'completed'], decline: ['submitted', 'declined'] }[decision];
  if (!next || r.status !== next[0]) fail('state', '当前状态不能执行这个操作');
  r.status = next[1]; r.history.push({ status: r.status, at: now, by: 'org' }); return r;
}

export function withdraw(r, actor, now = new Date().toISOString()) {
  if (actor?.id !== r.user_id) fail('forbidden', '只能撤回自己的申请');
  if (['completed', 'withdrawn'].includes(r.status)) fail('state', '这条申请已经结束');
  r.status = 'withdrawn'; r.history.push({ status: 'withdrawn', at: now, by: 'user' }); return r;
}

export function isOverdue(r, orgs = TEST_ORGS, now = new Date()) {
  const o = orgs.find((x) => x.id === r.org_id);
  return r.status === 'submitted' && !!o && (now - new Date(r.submitted_at)) > o.sla_days * 86400e3;
}
