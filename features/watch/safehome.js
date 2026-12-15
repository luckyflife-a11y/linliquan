// W6 · 平安到家（纯逻辑状态机）
// 关键原则：只有“至少一位联系人已接受”且“后台定时任务正常”时才能显示“保护中”。
// 浏览器页面不能负责到点提醒；真正执行要靠服务端定时任务。平台不自动报警、不派人、不承诺救援。

import { WatchError } from './incidents.js';
const fail = (c, m) => { throw new WatchError(c, m); };

export const SH_STATUS = {
  setup: '设置中（尚未生效）', armed: '已生效', reminded: '已提醒本人确认', alerted: '已通知联系人',
  confirmed: '已确认平安', cancelled: '已取消', failed: '通知失败',
};

export function create(owner, { deadline, graceMin = 15, contacts = [], shareLocation = false }, now = new Date()) {
  if (!owner?.id) fail('login', '请先登录');
  const d = new Date(deadline);
  if (!(d > now)) fail('deadline', '截止时间要晚于现在');
  if (graceMin < 5 || graceMin > 120) fail('grace', '宽限时间在 5 到 120 分钟之间');
  if (!contacts.length) fail('contacts', '至少需要一位联系人');
  return { owner: owner.id, deadline: d.toISOString(), graceMin, shareLocation: !!shareLocation,
    contacts: contacts.map((c, i) => ({ id: c.id || 'c' + i, name: c.name, accepted: false, declined: false })),
    status: 'setup', log: [{ at: now.toISOString(), what: 'created' }] };
}

export const hasAccepted = (t) => t.contacts.some((c) => c.accepted && !c.declined);

export function contactRespond(t, contactId, accept, now = new Date()) {
  const c = t.contacts.find((x) => x.id === contactId); if (!c) fail('nf', '找不到联系人');
  c.accepted = !!accept; c.declined = !accept;
  t.log.push({ at: now.toISOString(), what: accept ? 'contact_accepted' : 'contact_declined', contact: contactId });
  if (t.status === 'setup' && hasAccepted(t)) t.status = 'armed';
  if (['armed', 'reminded'].includes(t.status) && !hasAccepted(t)) { t.status = 'setup'; }
  return t;
}

// 显示给用户的状态：后台不可用或没有联系人接受时，绝不说“保护中”
export function label(t, { backendHealthy }) {
  if (['confirmed', 'cancelled', 'failed', 'alerted'].includes(t.status)) return SH_STATUS[t.status];
  if (!backendHealthy) return '未生效：后台提醒服务不可用，不会通知任何人';
  if (!hasAccepted(t)) return '未生效：还没有联系人接受';
  return t.status === 'reminded' ? '保护中 · 已提醒你确认' : '保护中';
}

export function confirmSafe(t, owner, now = new Date()) {
  if (owner?.id !== t.owner) fail('forbidden', '只有本人可以确认');
  if (['confirmed', 'cancelled'].includes(t.status)) return t; // 重复确认无副作用
  t.status = 'confirmed'; t.log.push({ at: now.toISOString(), what: 'confirmed' }); return t;
}
export function extend(t, owner, minutes, now = new Date()) {
  if (owner?.id !== t.owner) fail('forbidden', '只有本人可以延期');
  if (!['armed', 'reminded', 'setup'].includes(t.status)) fail('state', '当前状态不能延期');
  t.deadline = new Date(Math.max(new Date(t.deadline), now) .valueOf() + minutes * 60000).toISOString();
  if (t.status === 'reminded') t.status = 'armed';
  t.log.push({ at: now.toISOString(), what: 'extended', minutes }); return t;
}
export function cancel(t, owner, now = new Date()) {
  if (owner?.id !== t.owner) fail('forbidden', '只有本人可以取消');
  if (['confirmed', 'cancelled'].includes(t.status)) return t;
  t.status = 'cancelled'; t.log.push({ at: now.toISOString(), what: 'cancelled' }); return t;
}

// 服务端定时任务每分钟调用一次。notify(to, kind) 返回 true 表示渠道确认送达。
// 幂等：同一阶段只发送一次（重复执行任务不会重复提醒）。
export function tick(t, now, notify) {
  if (!['armed', 'reminded'].includes(t.status)) return t;
  const dl = new Date(t.deadline), grace = dl.valueOf() + t.graceMin * 60000;
  if (t.status === 'armed' && now >= dl) {
    const ok = notify({ to: 'owner', kind: 'reminder' });
    t.log.push({ at: now.toISOString(), what: ok ? 'owner_reminded' : 'owner_remind_failed' });
    t.status = 'reminded';
    return t;
  }
  if (t.status === 'reminded' && now.valueOf() >= grace) {
    const results = t.contacts.filter((c) => c.accepted && !c.declined).map((c) => ({ c: c.id, ok: notify({ to: c.id, kind: 'overdue' }) === true }));
    const delivered = results.filter((r) => r.ok).map((r) => r.c);
    t.log.push({ at: now.toISOString(), what: 'contacts_notified', delivered, failed: results.filter((r) => !r.ok).map((r) => r.c) });
    t.status = delivered.length ? 'alerted' : 'failed';
    t.delivered = delivered;
  }
  return t;
}
