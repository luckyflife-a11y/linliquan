// 邻里守望 · 编辑与复核后台（#/admin/watch）
// 只在需要时动态加载。编辑权限 ≠ 私人档案访问权（本模块不含任何档案代码）。

import { esc, fmtTime } from './ui-kit.js';
import { STATUS, VERIFY, STAGE, UPDATE_TYPES, SENSITIVE, needsSecondReview, isEditor, isReviewer } from './incidents.js';
import { DEMAND_STATUS } from './responses.js';
import { CITIES, keyLabel, cityTz } from './regions.js';
import { aggregate, SOURCES, MIN_CELL } from './stats.js';

export function renderReview(ctx) {
  const v = ctx.view, a = ctx.actor();
  const bar = ctx.flags.demo ? '' : '';
  if (!ctx.flags.demo) {
    v.innerHTML = `<div class="watch"><h1 class="w-h1">守望审核后台</h1><p class="w-empty">正式环境的审核后台需要先在测试数据库完成迁移和权限验证，目前没有接通。请在预览环境验收流程。</p></div>`;
    return;
  }
  if (!isEditor(a)) {
    v.innerHTML = `<div class="watch">${ctx.demoBarHtml()}<h1 class="w-h1">守望审核后台</h1><p class="w-empty">只有守望编辑和复核人可以进入。请在上方把演示身份切换为“演示编辑”或“演示复核人”。</p></div>`;
    ctx.bindDemoBar(); return;
  }
  const s = ctx.store, evs = s.allEvents(a), rv = s.review(a);
  const by = (st) => evs.filter((e) => st.includes(e.status));
  const evCard = (e) => {
    const ups = s.allUpdates(a, e.id);
    const pendU = ups.filter((u) => ['draft', 'pending'].includes(u.status));
    const sens = Object.keys(SENSITIVE).filter((k) => e.sensitive?.[k]).map((k) => SENSITIVE[k]);
    return `<li class="w-adm-ev" data-id="${esc(e.id)}"><div class="w-res-h"><span class="w-st2 s-${esc(e.status)}">${esc(STATUS[e.status])}</span><b>${esc(e.title)}</b></div>
      <p class="w-muted">${esc(keyLabel(e.region_key))} · 第 ${e.version} 版 · 提交人 ${esc(e.created_by)}${sens.length ? ` · <span class="w-warn">敏感：${esc(sens.join('、'))}（需两位复核人）</span>` : ''}
        ${e.approvals?.length ? ` · 已批准：${esc(e.approvals.join('、'))}` : ''}</p>
      ${e.private_notes ? `<p class="w-private">内部备注（不公开）：${esc(e.private_notes)}</p>` : ''}
      <div class="w-acts">
        ${e.status === 'draft' ? '<button class="w-btn" data-do="submit">提交审核</button>' : ''}
        ${e.status === 'pending' ? `<button class="w-btn primary" data-do="approve">批准${needsSecondReview(e) ? `（${(e.approvals || []).length}/2）` : ''}</button><button class="w-btn" data-do="return" data-reason>退回补充</button><button class="w-btn" data-do="reject" data-reason>拒绝</button>` : ''}
        ${['published', 'archived'].includes(e.status) ? '<button class="w-btn" data-do="retract" data-reason>撤回</button><button class="w-btn" data-do="takedown" data-reason>紧急下架</button>' : ''}
        ${e.status === 'published' ? '<button class="w-btn" data-do="archive">归档</button>' : ''}
        ${['published', 'archived', 'retracted'].includes(e.status) ? `<a class="w-btn" href="#/watch/events/${esc(e.id)}">查看公开页</a>` : ''}
      </div>
      ${['published', 'archived'].includes(e.status) ? `<details class="w-add"><summary>添加时间线条目 / 更正</summary>
        <form class="w-form" data-addu>
          <label>类型 <select name="type">${Object.entries(UPDATE_TYPES).filter(([k]) => k !== 'action').map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label>
          <label>公开文字<textarea name="text" rows="2" maxlength="1000" required></textarea></label>
          <label>来源名称 <input name="source_name"></label><label>来源链接（https） <input name="source_url" type="url"></label>
          <label>（仅更正）新的摘要<textarea name="new_summary" rows="2"></textarea></label>
          <label>（仅更正）新的司法阶段 <select name="new_stage"><option value="">不变</option>${Object.entries(STAGE).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label>
          <label class="w-radio"><input type="checkbox" name="unverified_allegation"> 这是未经核实的个人指控（只留在审核端，不能公开）</label>
          <button class="w-btn primary">保存为草稿</button></form></details>` : ''}
      ${pendU.length ? `<div class="w-adm-u"><b>待处理条目</b><ul>${pendU.map((u) => `<li data-u="${esc(u.id)}"><span class="w-st2 s-${u.status}">${u.status === 'draft' ? '草稿' : '待审'}</span> ${esc(UPDATE_TYPES[u.type])}：${esc(u.text)}${u.unverified_allegation ? ' <span class="w-warn">未核实指控</span>' : ''}
        ${u.status === 'draft' ? '<button class="w-linkbtn" data-ud="submit">提交</button>' : '<button class="w-linkbtn" data-ud="approve">批准发布</button><button class="w-linkbtn" data-ud="reject">拒绝</button>'}</li>`).join('')}</ul></div>` : ''}
    </li>`;
  };
  v.innerHTML = `<div class="watch">${ctx.demoBarHtml()}
    <h1 class="w-h1">守望审核后台</h1>
    <p class="w-note">当前身份：<b>${esc(a.name || a.id)}</b>（${isReviewer(a) ? '复核人' : '编辑'}）。规则：提交人不能复核自己；涉及未成年人、身份指控或伤亡需两位不同复核人；退回、拒绝、撤回、下架必须写原因。审核记录只在内部保存。</p>
    <section class="w-sec"><h2>待审（${by(['pending']).length}）</h2><ul class="w-list">${by(['pending']).map(evCard).join('') || '<p class="w-empty">无</p>'}</ul></section>
    <section class="w-sec"><h2>草稿（${by(['draft']).length}）</h2><ul class="w-list">${by(['draft']).map(evCard).join('') || '<p class="w-empty">无</p>'}</ul>
      <details class="w-add"><summary>新建事件专题草稿（仅用虚构内容）</summary>
      <form class="w-form" id="wNewEv">
        <label>标题<input name="title" maxlength="120" required></label><label>公开摘要<textarea name="summary" rows="3"></textarea></label>
        <label>发生地 <select name="region_key">${CITIES.map((c) => `<option value="${c.key}">${esc(c.zh)} · ${c.country}</option>`).join('')}</select></label>
        <label>地点说明（不写精确住址）<input name="place_label"></label>
        <label>核实状态 <select name="verify">${Object.entries(VERIFY).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label>
        <label>来源名称 <input name="sname" required></label><label>来源链接（https）<input name="surl" type="url" required></label>
        <fieldset><legend>敏感标记</legend>${Object.entries(SENSITIVE).map(([k, l]) => `<label class="w-radio"><input type="checkbox" name="s_${k}"> ${l}</label>`).join('')}</fieldset>
        <button class="w-btn primary">保存草稿</button></form></details></section>
    <section class="w-sec"><h2>已公开（${by(['published', 'archived']).length}）</h2><ul class="w-list">${by(['published', 'archived']).map(evCard).join('')}</ul></section>
    <section class="w-sec"><h2>已撤回 / 下架 / 拒绝</h2><ul class="w-list">${by(['retracted', 'takedown', 'rejected']).map(evCard).join('') || '<p class="w-empty">无</p>'}</ul></section>
    <section class="w-sec"><h2>声援活动</h2><ul class="w-list">${s.publicActions().map((x) => `<li data-act="${esc(x.id)}"><b>${esc(x.title)}</b> · ${esc(x.status === 'cancelled' ? '已取消' : '按计划')}
      ${x.status !== 'cancelled' ? '<button class="w-linkbtn" data-cancel>标记为已取消（需主办方公开说明）</button>' : ''}</li>`).join('')}</ul></section>
    <section class="w-sec"><h2>公众诉求维护</h2><ul class="w-list">${s.d.demands.map((d) => `<li data-dm="${esc(d.id)}"><b>${esc(d.item)}</b>（${esc(d.agency)}）
      <form class="w-form row"><select name="status">${Object.entries(DEMAND_STATUS).map(([k, l]) => `<option value="${k}" ${k === d.status ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <input name="response_url" placeholder="回应原文链接" value="${esc(d.response_url)}"><input name="outcome" placeholder="实际结果与证据" value="${esc(d.outcome)}">
      <input name="next_review" type="date" value="${esc(d.next_review)}"><button class="w-btn">更新</button></form></li>`).join('')}</ul></section>
    <section class="w-sec"><h2>更正申请（不公开）</h2>${rv.correctionRequests.length ? `<ul>${rv.correctionRequests.map((c) => `<li>${esc(c.event_id)} · ${esc(fmtTime(c.at))}：${esc(c.text)}</li>`).join('')}</ul>` : '<p class="w-empty">无</p>'}</section>
    <section class="w-sec"><h2>资源链接失效报告</h2>${rv.linkReports.length ? `<ul>${rv.linkReports.map((c) => `<li>${esc(c.resource_id)} · ${esc(fmtTime(c.at))}</li>`).join('')}</ul>` : '<p class="w-empty">无</p>'}</section>
    <section class="w-sec"><h2>汇总统计（内部样稿 · 虚构数据）</h2><p class="w-muted">按来源分开统计，跨来源去重；少于 ${MIN_CELL} 条的格子不显示；自报数量不代表犯罪率。不导出个人轨迹。</p>
      <div class="w-tablewrap"><table class="w-table"><thead><tr><th>来源</th><th>地区</th><th>数量</th><th>说明</th></tr></thead><tbody>${aggregate(s.d.statRecords || []).map((c) => `<tr><td>${esc(SOURCES[c.source])}</td><td>${esc(keyLabel(c.key))}</td><td>${esc(c.label)}</td><td>${esc(c.note)}</td></tr>`).join('')}</tbody></table></div></section>
    <section class="w-sec"><h2>通知投递记录（outbox）</h2>${rv.outbox.length ? `<div class="w-tablewrap"><table class="w-table"><thead><tr><th>收件人</th><th>事件</th><th>版本</th><th>类型</th><th>状态</th></tr></thead><tbody>${rv.outbox.map((o) => `<tr><td>${esc(o.user_id)}</td><td>${esc(o.event_id)}</td><td>${esc(o.version)}</td><td>${esc(o.type)}</td><td>${esc(o.status)}${o.skip_reason ? '（' + esc(o.skip_reason) + '）' : ''}</td></tr>`).join('')}</tbody></table></div>` : '<p class="w-empty">暂无</p>'}</section>
  </div>`;
  ctx.bindDemoBar();
  const run = (fn, ok) => { try { fn(); if (ok) ctx.toast(ok); renderReview(ctx); } catch (err) { ctx.toast(err.message); } };
  v.querySelectorAll('.w-adm-ev').forEach((li) => {
    const id = li.dataset.id;
    li.querySelectorAll('[data-do]').forEach((b) => b.addEventListener('click', () => {
      let reason = '';
      if (b.hasAttribute('data-reason')) { reason = window.prompt(ctx.T('请填写原因（内部记录）')) || ''; if (!reason.trim()) return ctx.toast('需要填写原因'); }
      run(() => s.act(a, id, b.dataset.do, reason), '已更新');
    }));
    li.querySelector('[data-addu]')?.addEventListener('submit', (e) => {
      e.preventDefault(); const f = e.target;
      run(() => s.addUpdate(a, id, { type: f.type.value, text: f.text.value, source_name: f.source_name.value, source_url: f.source_url.value, new_summary: f.new_summary.value, new_stage: f.new_stage.value, unverified_allegation: f.unverified_allegation.checked }), '已保存为草稿，需提交并由另一位复核人批准');
    });
    li.querySelectorAll('[data-u]').forEach((u) => u.querySelectorAll('[data-ud]').forEach((b) => b.addEventListener('click', () => {
      const d = b.dataset.ud; let reason = '';
      if (d === 'reject') { reason = window.prompt(ctx.T('拒绝原因')) || ''; if (!reason.trim()) return; }
      run(() => s.actUpdate(a, u.dataset.u, d, reason), '已更新');
    })));
  });
  v.querySelector('#wNewEv')?.addEventListener('submit', (e) => {
    e.preventDefault(); const f = e.target; const sensitive = {}; for (const k of Object.keys(SENSITIVE)) sensitive[k] = f['s_' + k].checked;
    run(() => s.createDraft(a, { title: f.title.value, summary: f.summary.value, region_key: f.region_key.value, tz: cityTz(f.region_key.value), place_label: f.place_label.value, verify: f.verify.value, sources: [{ name: f.sname.value, url: f.surl.value }], sensitive }), '草稿已保存');
  });
  v.querySelectorAll('[data-act]').forEach((li) => li.querySelector('[data-cancel]')?.addEventListener('click', () => {
    const r = window.prompt(ctx.T('取消原因（来自主办方的公开说明）')) || ''; if (!r.trim()) return;
    run(() => s.cancelAction(a, li.dataset.act, r), '已标记取消，关注该地区的人会收到站内通知');
  }));
  v.querySelectorAll('[data-dm]').forEach((li) => li.querySelector('form').addEventListener('submit', (e) => {
    e.preventDefault(); const f = e.target;
    run(() => s.setDemand(a, li.dataset.dm, { status: f.status.value, response_url: f.response_url.value, outcome: f.outcome.value, next_review: f.next_review.value }), '诉求状态已更新');
  }));
}
