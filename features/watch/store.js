// 邻里守望 · 演示数据仓库（内存 + 本机 localStorage）
// 只在演示模式使用。正式环境应由 Supabase 公开视图 / 后端函数提供同样的接口（见迁移草案）。
// 所有写操作都先做角色检查，模拟服务端规则；但前端检查不能替代真正的服务端权限。

import { seed } from './fixtures.js';
import {
  transition, reviewUpdate, applyCorrection, projectEvent, projectUpdates, newEventDraft,
  isEditor, isReviewer, WatchError, PUBLIC_STATUSES, UPDATE_TYPES,
} from './incidents.js';
import { enqueue, deliverAll, follow, unfollow, LOCK_SCREEN_TEXT } from './subscriptions.js';
import { validateDemand } from './responses.js';

const KEY = 'watch.demo.v1';
const fail = (code, msg) => { throw new WatchError(code, msg); };

export class WatchStore {
  constructor(data, { persist = false, storage = globalThis.localStorage } = {}) {
    this.d = data || seed();
    this.persist = persist; this.storage = storage;
    this.listeners = new Set();
  }
  static load(opts = {}) {
    let data = null;
    if (opts.persist) { try { data = JSON.parse(opts.storage?.getItem(KEY) || globalThis.localStorage?.getItem(KEY) || 'null'); } catch { data = null; } }
    const base = seed();
    if (data) for (const k of Object.keys(base)) if (data[k] === undefined) data[k] = base[k]; // 旧版本存档补齐新字段
    return new WatchStore(data, opts);
  }
  save() {
    if (this.persist) { try { (this.storage || globalThis.localStorage).setItem(KEY, JSON.stringify(this.d)); } catch { /* 存储满或被禁用：只在内存中 */ } }
  }
  reset() { this.d = seed(); this.save(); }
  nextId(p) { this.d.seq += 1; return `${p}-${this.d.seq}`; }
  ev(id) { return this.d.events.find((e) => e.id === id); }

  // ---------- 公开读取（访客可用） ----------
  publicEvents() {
    return this.d.events.filter((e) => PUBLIC_STATUSES.includes(e.status)).map(projectEvent)
      .sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)));
  }
  publicEvent(id) { return projectEvent(this.ev(id)); }
  publicUpdates(id) { const e = this.ev(id); return projectUpdates(this.d.updates, e); }
  publicDemands(id) {
    const e = this.ev(id); if (!e || !PUBLIC_STATUSES.includes(e.status)) return [];
    return this.d.demands.filter((d) => d.event_id === id).map((d) => ({ ...d }));
  }
  publicActions({ scope = '' } = {}) {
    return this.d.actions.filter((a) => {
      const e = this.ev(a.event_id);
      if (e && !PUBLIC_STATUSES.includes(e.status)) return false;
      return !scope || a.region_key === scope || a.region_key.startsWith(scope + '-');
    }).map((a) => ({ ...a })).sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  }

  // ---------- 居民：关注 / 通知（需登录） ----------
  needUser(actor) { if (!actor?.id) fail('login', '请先登录'); }
  follow(actor, kind, target) { this.needUser(actor); const f = follow(this.d.follows, actor.id, kind, target); this.save(); this.emit(); return f; }
  unfollow(actor, kind, target) { this.needUser(actor); const f = unfollow(this.d.follows, actor.id, kind, target); this.save(); this.emit(); return f; }
  setFollowPref(actor, kind, target, prefs) {
    this.needUser(actor);
    const f = this.d.follows.find((x) => x.user_id === actor.id && x.kind === kind && x.target === target && !x.unsubscribed_at);
    if (f) Object.assign(f, { muted: !!prefs.muted, digest: !!prefs.digest });
    this.save(); this.emit(); return f;
  }
  isFollowing(actor, kind, target) {
    return !!actor?.id && this.d.follows.some((x) => x.user_id === actor.id && x.kind === kind && x.target === target && !x.unsubscribed_at);
  }
  myFollows(actor) { this.needUser(actor); return this.d.follows.filter((f) => f.user_id === actor.id && !f.unsubscribed_at); }
  inbox(actor) { this.needUser(actor); return this.d.inbox.filter((n) => n.user_id === actor.id).sort((a, b) => b.at.localeCompare(a.at)); }
  markRead(actor) { this.needUser(actor); this.d.inbox.forEach((n) => { if (n.user_id === actor.id) n.read = true; }); this.save(); this.emit(); }

  // 更正 / 撤回申请：谁都可以提交，只进入审核端，不公开。
  requestCorrection(actor, eventId, text) {
    if (!text || text.trim().length < 5) fail('text', '请简单说明需要更正的内容和依据');
    this.d.correctionRequests.push({ id: this.nextId('cr'), event_id: eventId, by: actor?.id || null, text: text.slice(0, 2000), at: new Date().toISOString(), status: 'open' });
    this.save(); return true;
  }
  reportLink(resourceId, note = '') { this.d.linkReports.push({ resource_id: resourceId, note: note.slice(0, 300), at: new Date().toISOString() }); this.save(); return true; }

  // ---------- 编辑 / 复核 ----------
  needEditor(actor) { if (!isEditor(actor)) fail('forbidden', '只有守望编辑可以进入'); }
  allEvents(actor) { this.needEditor(actor); return this.d.events.map((e) => structuredClone(e)); }
  allUpdates(actor, eventId) { this.needEditor(actor); return this.d.updates.filter((u) => u.event_id === eventId).map((u) => ({ ...u })); }
  review(actor) {
    this.needEditor(actor);
    return { correctionRequests: this.d.correctionRequests.slice(), linkReports: this.d.linkReports.slice(), outbox: this.d.outbox.slice(-60) };
  }
  createDraft(actor, fields) {
    const e = newEventDraft(actor, { ...fields, id: this.nextId('ev'), demo: true });
    this.d.events.push(e); this.save(); this.emit(); return e;
  }
  editDraft(actor, id, fields) {
    this.needEditor(actor);
    const e = this.ev(id); if (!e) fail('nf', '找不到事件');
    if (e.status !== 'draft') fail('state', '只有草稿可以直接修改；已发布内容请用“更正”');
    for (const k of ['title', 'summary', 'place_label', 'verify', 'stage', 'sources', 'sensitive', 'region_key', 'tz', 'occurred_at']) if (fields[k] !== undefined) e[k] = fields[k];
    e.updated_at = new Date().toISOString(); this.save(); this.emit(); return e;
  }
  act(actor, id, decision, reason = '') {
    const before = this.ev(id); if (!before) fail('nf', '找不到事件');
    const after = transition(before, actor, decision, { reason });
    Object.assign(before, after);
    if (decision === 'approve' && after.status === 'published') {
      this.notify({ event_id: id, version: after.version, type: 'new_event', place_key: after.region_key });
    }
    if (decision === 'retract' || decision === 'takedown') {
      // 撤回 / 下架：原站内通知同步改为说明，不再显示旧内容；关注者收到一次撤回通知（下架不另发）。
      this.d.inbox.forEach((n) => { if (n.event_id === id) { n.body = '该事件专题已撤回或下架，原内容不再显示。'; n.link = '#/watch/events/' + id; n.retracted = true; } });
      if (decision === 'retract') this.notify({ event_id: id, version: after.version, type: 'retraction', place_key: after.region_key });
    }
    this.save(); this.emit(); return before;
  }
  addUpdate(actor, eventId, fields) {
    this.needEditor(actor);
    const e = this.ev(eventId); if (!e) fail('nf', '找不到事件');
    if (!UPDATE_TYPES[fields.type]) fail('type', '请选择更新类型');
    if (!fields.text?.trim()) fail('text', '请填写公开文字');
    const u = { id: this.nextId('u'), event_id: eventId, status: 'draft', created_by: actor.id, demo: true, type: fields.type,
      text: fields.text.slice(0, 1000), source_name: fields.source_name || '', source_url: fields.source_url || '', occurred_at: fields.occurred_at || new Date().toISOString(),
      new_summary: fields.new_summary || '', new_title: fields.new_title || '', new_stage: fields.new_stage || '', unverified_allegation: !!fields.unverified_allegation };
    this.d.updates.push(u); this.save(); this.emit(); return u;
  }
  actUpdate(actor, updateId, decision, reason = '') {
    const u = this.d.updates.find((x) => x.id === updateId); if (!u) fail('nf', '找不到条目');
    const after = reviewUpdate(u, actor, decision, { reason });
    Object.assign(u, after);
    if (decision === 'approve') {
      const e = this.ev(u.event_id);
      if (u.type === 'correction') Object.assign(e, applyCorrection(e, u));
      else { e.version += 1; e.updated_at = u.published_at; }
      if (PUBLIC_STATUSES.includes(e.status)) {
        this.notify({ event_id: e.id, version: e.version, type: u.type === 'correction' ? 'correction' : 'update', place_key: e.region_key, ref: u.id });
      }
    }
    this.save(); this.emit(); return u;
  }
  cancelAction(actor, actionId, reason) {
    this.needEditor(actor);
    if (!reason?.trim()) fail('reason', '请填写取消原因（来自主办方的公开说明）');
    const a = this.d.actions.find((x) => x.id === actionId); if (!a) fail('nf', '找不到活动');
    a.status = 'cancelled'; a.version += 1; a.change_note = reason.slice(0, 300);
    this.notify({ event_id: a.event_id, version: `a:${a.id}:${a.version}`, type: 'action_cancelled', place_key: a.region_key, ref: a.id });
    this.save(); this.emit(); return a;
  }
  setDemand(actor, id, fields) {
    this.needEditor(actor);
    const d = this.d.demands.find((x) => x.id === id); if (!d) fail('nf', '找不到诉求');
    const next = { ...d, ...fields };
    const errs = validateDemand(next); if (errs.length) fail('demand', errs.join('；'));
    Object.assign(d, next); this.save(); this.emit(); return d;
  }

  // ---------- 通知：写 outbox → 投递到站内信 ----------
  notify(msg) {
    enqueue(this.d.outbox, this.d.follows, msg);
    this.deliver();
  }
  deliver(send) {
    const ctx = (o) => { const e = this.ev(o.event_id); return { follows: this.d.follows, eventStatus: e?.status, currentVersion: e?.version }; };
    return deliverAll(this.d.outbox, ctx, send || ((o) => this.toInbox(o)));
  }
  toInbox(o) {
    const e = this.ev(o.event_id); const a = o.type === 'action_cancelled' ? this.d.actions.find((x) => x.id === o.ref) : null;
    const body = {
      new_event: `你关注的地区有新的已核实事件：${e?.title || ''}`,
      update: `“${e?.title || ''}”有新的进展`,
      correction: `“${e?.title || ''}”发布了更正`,
      retraction: '你关注的一个事件专题已撤回，原内容不再显示。',
      action_cancelled: `声援活动已取消：${a?.title || ''}${a?.change_note ? '（' + a.change_note + '）' : ''}`,
    }[o.type] || LOCK_SCREEN_TEXT;
    this.d.inbox.push({ id: this.nextId('n'), user_id: o.user_id, event_id: o.event_id, type: o.type, lock: LOCK_SCREEN_TEXT, body,
      link: o.type === 'action_cancelled' ? '#/watch/actions' : '#/watch/events/' + o.event_id, at: new Date().toISOString(), read: false, key: o.key });
    return true;
  }

  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit() { for (const fn of this.listeners) { try { fn(); } catch { /* 忽略监听错误 */ } } }
}

export { isEditor, isReviewer };
