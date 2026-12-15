// 邻里守望 · 重大事件专题的状态机、审核规则与公开投影（W2）
// 纯函数：不碰 DOM、不碰网络，便于测试。服务端（迁移草案中的 watch_transition 函数）实现同一套规则；
// 前端规则只用于演示与提示，真正的权限以服务端为准。

export const STATUS = {
  draft: '草稿', pending: '待审', published: '已发布', archived: '已归档',
  rejected: '已拒绝', retracted: '已撤回', takedown: '紧急下架',
};
export const PUBLIC_STATUSES = ['published', 'archived'];

// 核实状态：公开显示
export const VERIFY = { verified: '已核实', partial: '部分核实', developing: '持续核实中' };
// 法律阶段：严格区分，被指控 ≠ 定罪
export const STAGE = {
  reported: '已报警 / 已报告', investigating: '调查中', charged: '已起诉（被指控，未定罪）',
  convicted: '已判决', closed: '已结案', none: '未进入司法程序',
};
// 更新类型：公开时间线分栏
export const UPDATE_TYPES = {
  official: '官方信息', media: '媒体报道', family: '家属授权声明', government: '政府回应',
  correction: '更正', action: '声援活动变更',
};
// 需要第二人复核的敏感标记
export const SENSITIVE = { minors: '涉及未成年人', allegation: '涉及身份指控', casualty: '涉及伤亡' };

export class WatchError extends Error {
  constructor(code, msg) { super(msg); this.code = code; }
}
const fail = (code, msg) => { throw new WatchError(code, msg); };

export const ROLES = { visitor: 0, resident: 1, editor: 2, reviewer: 3, admin: 4 };
export const isEditor = (a) => !!a && ['editor', 'reviewer', 'admin'].includes(a.role);
export const isReviewer = (a) => !!a && ['reviewer', 'admin'].includes(a.role);

export function needsSecondReview(ev) {
  return Object.keys(SENSITIVE).some((k) => ev.sensitive?.[k]);
}

function logReview(ev, actor, decision, reason, now) {
  ev.reviews = ev.reviews || [];
  ev.reviews.push({ decision, actor: actor.id, at: now, reason: reason || '', version: ev.version });
}

// 状态迁移。返回新的事件对象（不修改入参）。
export function transition(input, actor, decision, { reason = '', now = new Date().toISOString() } = {}) {
  const ev = structuredClone(input);
  if (!isEditor(actor)) fail('forbidden', '只有守望编辑可以操作事件');
  const needReason = ['return', 'reject', 'takedown', 'retract'];
  if (needReason.includes(decision) && !reason.trim()) fail('reason', '这个操作需要填写原因');

  switch (decision) {
    case 'submit':
      if (ev.status !== 'draft') fail('state', '只有草稿可以提交审核');
      if (!ev.sources?.length) fail('sources', '至少需要一个公开来源才能提交');
      ev.status = 'pending'; ev.approvals = [];
      break;
    case 'return':
      if (ev.status !== 'pending') fail('state', '只有待审事件可以退回');
      if (!isReviewer(actor)) fail('forbidden', '只有复核人可以退回');
      ev.status = 'draft'; ev.approvals = [];
      break;
    case 'reject':
      if (ev.status !== 'pending') fail('state', '只有待审事件可以拒绝');
      if (!isReviewer(actor)) fail('forbidden', '只有复核人可以拒绝');
      ev.status = 'rejected';
      break;
    case 'approve': {
      if (ev.status !== 'pending') fail('state', '只有待审事件可以批准');
      if (!isReviewer(actor)) fail('forbidden', '只有复核人可以批准发布');
      if (actor.id === ev.created_by) fail('self_review', '提交人不能复核自己的事件');
      ev.approvals = ev.approvals || [];
      if (ev.approvals.includes(actor.id)) fail('dup_review', '你已经批准过，需要另一位复核人');
      ev.approvals.push(actor.id);
      const need = needsSecondReview(ev) ? 2 : 1;
      if (ev.approvals.length >= need) {
        ev.status = 'published'; ev.published_at = ev.published_at || now;
      }
      break;
    }
    case 'archive':
      if (ev.status !== 'published') fail('state', '只有已发布事件可以归档');
      ev.status = 'archived';
      break;
    case 'takedown':
      if (!PUBLIC_STATUSES.includes(ev.status)) fail('state', '只有公开事件需要紧急下架');
      ev.status = 'takedown';
      break;
    case 'retract':
      if (!PUBLIC_STATUSES.includes(ev.status)) fail('state', '只有公开事件可以撤回');
      if (!isReviewer(actor)) fail('forbidden', '只有复核人可以撤回');
      ev.status = 'retracted';
      break;
    default: fail('decision', '未知操作');
  }
  ev.version = (ev.version || 1) + 1;
  ev.updated_at = now;
  logReview(ev, actor, decision, reason, now);
  return ev;
}

// 更新（时间线条目）也走审核：草稿 → 待审 → 已发布；复核人 ≠ 作者。
export function reviewUpdate(input, actor, decision, { reason = '', now = new Date().toISOString() } = {}) {
  const u = structuredClone(input);
  if (!isEditor(actor)) fail('forbidden', '只有守望编辑可以操作');
  if (decision === 'submit') {
    if (u.status !== 'draft') fail('state', '只有草稿可以提交');
    if (!u.source_url && u.type !== 'correction') fail('sources', '时间线条目需要来源链接');
    u.status = 'pending';
  } else if (decision === 'approve') {
    if (u.status !== 'pending') fail('state', '只有待审条目可以批准');
    if (!isReviewer(actor)) fail('forbidden', '只有复核人可以批准');
    if (actor.id === u.created_by) fail('self_review', '提交人不能复核自己的条目');
    if (u.unverified_allegation) fail('allegation', '未核实的个人指控不能公开');
    u.status = 'published'; u.published_at = now; u.reviewed_by = actor.id;
  } else if (decision === 'reject') {
    if (!reason.trim()) fail('reason', '需要填写原因');
    u.status = 'rejected';
  } else fail('decision', '未知操作');
  return u;
}

// 更正：生成新版本，公开页只显示“更正说明”，旧文本不在公开页复现。
export function applyCorrection(input, correction, now = new Date().toISOString()) {
  const ev = structuredClone(input);
  if (correction.status !== 'published' || correction.type !== 'correction') fail('state', '更正需先经复核');
  ev.history = ev.history || [];
  ev.history.push({ version: ev.version, summary: ev.summary, title: ev.title, at: now }); // 仅内部
  if (correction.new_title) ev.title = correction.new_title;
  if (correction.new_summary) ev.summary = correction.new_summary;
  if (correction.new_stage) ev.stage = correction.new_stage;
  ev.version = (ev.version || 1) + 1;
  ev.updated_at = now;
  ev.corrections = ev.corrections || [];
  ev.corrections.push({ version: ev.version, note: correction.text, at: now });
  return ev;
}

// ---------- 公开投影：白名单字段 ----------
const EVENT_PUBLIC = ['id', 'title', 'summary', 'region_key', 'place_label', 'occurred_at', 'tz', 'verify', 'stage', 'sources', 'published_at', 'updated_at', 'version', 'status', 'corrections', 'demo'];
const UPDATE_PUBLIC = ['id', 'event_id', 'type', 'text', 'source_url', 'source_name', 'occurred_at', 'published_at', 'demo'];

function pick(o, keys) { const r = {}; for (const k of keys) if (o[k] !== undefined) r[k] = structuredClone(o[k]); return r; }

export function projectEvent(ev) {
  if (!ev) return null;
  if (ev.status === 'retracted') {
    return { id: ev.id, status: 'retracted', notice: '该事件专题已撤回。原内容不再公开。', updated_at: ev.updated_at, demo: ev.demo };
  }
  if (!PUBLIC_STATUSES.includes(ev.status)) return null; // 草稿、待审、拒绝、下架：直链也不泄露
  const p = pick(ev, EVENT_PUBLIC);
  p.corrections = (ev.corrections || []).map((c) => ({ version: c.version, note: c.note, at: c.at }));
  return p;
}

export function projectUpdates(updates, ev) {
  if (!ev || !PUBLIC_STATUSES.includes(ev.status)) return [];
  return updates
    .filter((u) => u.event_id === ev.id && u.status === 'published' && !u.unverified_allegation && !u.superseded_by)
    .map((u) => pick(u, UPDATE_PUBLIC))
    .sort((a, b) => String(a.occurred_at).localeCompare(String(b.occurred_at)));
}

export function newEventDraft(actor, fields, now = new Date().toISOString()) {
  if (!isEditor(actor)) fail('forbidden', '只有守望编辑可以创建专题');
  const t = (fields.title || '').trim();
  if (!t) fail('title', '请填写标题');
  if (!fields.region_key) fail('region', '请选择发生地');
  return {
    id: fields.id || 'ev-' + Math.random().toString(36).slice(2, 9),
    status: 'draft', version: 1, created_by: actor.id, created_at: now, updated_at: now,
    title: t.slice(0, 120), summary: (fields.summary || '').slice(0, 2000),
    region_key: fields.region_key, place_label: fields.place_label || '', occurred_at: fields.occurred_at || now,
    tz: fields.tz || 'UTC', verify: fields.verify || 'developing', stage: fields.stage || 'none',
    sources: fields.sources || [], sensitive: fields.sensitive || {}, approvals: [], reviews: [],
    private_notes: fields.private_notes || '', demo: !!fields.demo,
  };
}
