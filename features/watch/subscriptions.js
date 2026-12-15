// 邻里守望 · 关注、站内通知与投递（W3）
// 规则：事件发生范围与订阅范围分开存储；默认不跨区域推送；不按语言、族裔或求助经历定向。
// 发布更新与写入 outbox 在服务端同一事务完成（见迁移草案 watch_publish_update）。

import { covers } from './regions.js';

export const LOCK_SCREEN_TEXT = '你关注的社区事件有更新';
export const MAX_ATTEMPTS = 3;

// follow: { user_id, kind: 'event' | 'region', target, muted, digest, unsubscribed_at }
export function activeFollows(follows) {
  return follows.filter((f) => !f.unsubscribed_at);
}

// 某条更新应该通知哪些人：
// - 关注该事件的人；
// - 关注范围覆盖“这条更新所在地”的人（事件更新 → 事发地；活动变更 → 活动举办地）。
export function recipientsFor(follows, { event_id, place_key }) {
  const users = new Set();
  for (const f of activeFollows(follows)) {
    if (f.kind === 'event' && f.target === event_id) users.add(f.user_id);
    if (f.kind === 'region' && covers(f.target, place_key)) users.add(f.user_id);
  }
  return [...users];
}

export function outboxKey({ user_id, event_id, version, type, channel }) {
  return [user_id, event_id, version, type, channel].join('|');
}

// 写入 outbox（去重）。返回新增的条目。
export function enqueue(outbox, follows, msg, now = new Date().toISOString()) {
  const added = [];
  const seen = new Set(outbox.map((o) => o.key));
  for (const user_id of recipientsFor(follows, msg)) {
    const row = { user_id, event_id: msg.event_id, version: msg.version, type: msg.type, channel: 'inapp', ref: msg.ref || null, place_key: msg.place_key };
    const key = outboxKey(row);
    if (seen.has(key)) continue;
    seen.add(key);
    const o = { ...row, key, status: 'queued', attempts: 0, next_try: now, created_at: now };
    outbox.push(o); added.push(o);
  }
  return added;
}

// 投递前再次检查：订阅仍有效、未静音、事件仍可见、版本仍是最新（更正 / 撤回 / 活动取消除外，它们必须送达）。
export function shouldDeliver(o, { follows, eventStatus, currentVersion, placeKeyOf = (x) => x.place_key }) {
  const mustSend = ['correction', 'retraction', 'action_cancelled'].includes(o.type);
  const still = activeFollows(follows).some((f) => f.user_id === o.user_id &&
    ((f.kind === 'event' && f.target === o.event_id) || (f.kind === 'region' && covers(f.target, placeKeyOf(o)))));
  if (!still) return { ok: false, why: 'unsubscribed' };
  const muted = follows.some((f) => f.user_id === o.user_id && !f.unsubscribed_at && f.muted &&
    ((f.kind === 'event' && f.target === o.event_id) || (f.kind === 'region' && covers(f.target, placeKeyOf(o)))));
  if (muted && !mustSend) return { ok: false, why: 'muted' };
  if (!['published', 'archived', 'retracted'].includes(eventStatus)) return { ok: false, why: 'not_public' };
  if (eventStatus === 'retracted' && o.type !== 'retraction') return { ok: false, why: 'retracted' };
  if (!mustSend && o.version < currentVersion && o.type === 'update') return { ok: false, why: 'stale' };
  return { ok: true };
}

// 一次投递循环。send(o) 返回 true/false（模拟渠道）。失败有限重试，最终转人工检查。
export function deliverAll(outbox, ctx, send, now = new Date()) {
  const results = [];
  for (const o of outbox) {
    if (o.status !== 'queued' || new Date(o.next_try) > now) continue;
    const chk = shouldDeliver(o, typeof ctx === 'function' ? ctx(o) : ctx);
    if (!chk.ok) { o.status = 'skipped'; o.skip_reason = chk.why; results.push(o); continue; }
    o.attempts += 1;
    let ok = false;
    try { ok = send(o) !== false; } catch { ok = false; }
    if (ok) { o.status = 'sent'; o.sent_at = now.toISOString(); }
    else if (o.attempts >= MAX_ATTEMPTS) o.status = 'needs_review';
    else o.next_try = new Date(now.getTime() + 60000 * 2 ** o.attempts).toISOString();
    results.push(o);
  }
  return results;
}

export function follow(follows, user_id, kind, target, now = new Date().toISOString()) {
  const f = follows.find((x) => x.user_id === user_id && x.kind === kind && x.target === target);
  if (f) { f.unsubscribed_at = null; return f; }
  const n = { user_id, kind, target, muted: false, digest: false, created_at: now, unsubscribed_at: null };
  follows.push(n); return n;
}
export function unfollow(follows, user_id, kind, target, now = new Date().toISOString()) {
  const f = follows.find((x) => x.user_id === user_id && x.kind === kind && x.target === target && !x.unsubscribed_at);
  if (f) f.unsubscribed_at = now;
  return f || null;
}
