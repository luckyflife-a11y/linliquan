// W5 · 个人档案（纯逻辑）。只属于本人；不进入社区、广告、搜索或推荐；不自动复制到公开专题。
// 当前只允许虚构材料的本机测试：不上传真实文件，不连接 AI。
import { WatchError } from './incidents.js';
const fail = (c, m) => { throw new WatchError(c, m); };

export function newDossier(owner, now = new Date().toISOString()) {
  if (!owner?.id) fail('login', '请先登录');
  return { owner: owner.id, created_at: now, timeline: [], evidence: [], case_numbers: [], witness_consent: false, ai_consent: false };
}
export function assertOwner(d, actor) { if (!actor?.id || actor.id !== d.owner) fail('forbidden', '档案只有本人可以查看'); }
export function addEntry(d, actor, { date, zh, en = '' }) {
  assertOwner(d, actor);
  if (!zh?.trim()) fail('text', '请写下发生了什么');
  d.timeline.push({ id: 't' + (d.timeline.length + 1), date: date || '', zh: zh.slice(0, 2000), en: en.slice(0, 2000), confirmed: false });
  d.timeline.sort((a, b) => String(a.date).localeCompare(String(b.date)));
  return d;
}
// 证据清单只记录描述，不上传文件（真实上传需私有存储、类型校验、去定位信息，未完成前禁用）
export function addEvidence(d, actor, { name, kind, note = '' }) {
  assertOwner(d, actor);
  if (!name?.trim()) fail('name', '请写证据名称');
  d.evidence.push({ id: 'e' + (d.evidence.length + 1), name: name.slice(0, 200), kind: kind || '其他', note: note.slice(0, 500), file: null });
  return d;
}
export function confirmEntry(d, actor, id, ok = true) { assertOwner(d, actor); const t = d.timeline.find((x) => x.id === id); if (t) t.confirmed = ok; return d; }

// 中英对照摘要：英文只用本人填写的内容，缺失处明确标“待翻译”，不自动补全事实。
export const NEED_EN = '[translation needed / 待翻译]';
export function bilingualSummary(d, actor) {
  assertOwner(d, actor);
  const rows = d.timeline.map((t) => ({ date: t.date, zh: t.zh, en: t.en || NEED_EN, confirmed: t.confirmed }));
  const ready = rows.length > 0 && rows.every((r) => r.confirmed && r.en !== NEED_EN);
  return { rows, evidence: d.evidence.map((e) => ({ name: e.name, kind: e.kind })), ready,
    disclaimer: '本摘要由本人整理，邻里圈不核实内容，也不保证被任何机构或法院采纳。This summary was prepared by the user; Linliquan does not verify it.' };
}
