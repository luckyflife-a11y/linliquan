// 邻里守望 · 需要登录的私人功能（转介 / 个人档案 / 平安到家）
// 独立模块，按需动态加载；公开页面不会加载这里的代码。
// 目前只在预览环境用测试机构、虚构材料和模拟接收器演示，正式站点开关关闭。

import { esc, fmtTime } from './ui-kit.js';
import { COUNTRIES, REGIONS, regionName } from './regions.js';
import { NEEDS, REF_STATUS, TEST_ORGS, matchOrgs, preview, submit, orgCanView, orgAct, withdraw, isOverdue } from './referrals.js';
import { newDossier, addEntry, addEvidence, confirmEntry, bilingualSummary, NEED_EN } from './dossier.js';
import { create as shCreate, contactRespond, label as shLabel, confirmSafe, extend, cancel as shCancel, tick, SH_STATUS } from './safehome.js';

const SS = { get: (k) => { try { return JSON.parse(sessionStorage.getItem(k) || 'null'); } catch { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch { /* 无 */ } } };

function wrap(ctx, title, banner, inner) {
  return `<div class="watch">${ctx.demoBarHtml()}
    <div class="w-top"><a class="w-back" href="#/watch">‹ 邻里守望</a><button type="button" class="w-exit" id="wExit">快速离开</button></div>
    <h1 class="w-h1">${title}</h1>${banner ? `<p class="w-test-banner" role="note">${banner}</p>` : ''}${inner}
    <p class="w-exit-note w-muted">紧急危险请直接拨打 <a href="tel:911">911</a>。“快速离开”不会清除浏览记录。</p></div>`;
}
function finish(ctx) {
  ctx.bindDemoBar();
  ctx.view.querySelector('#wExit')?.addEventListener('click', () => location.replace('https://weather.gc.ca/'));
}
const run = (ctx, fn, ok) => { try { fn(); ctx.store.save(); if (ok) ctx.toast(ok); ctx.rerender({ keepScroll: true }); } catch (e) { ctx.toast(e.message); } };

// ---------------- W4 转介 ----------------
function renderReferral(ctx) {
  const a = ctx.actor(), s = ctx.store.d;
  if (a.role === 'referral_partner') {
    const mine = s.referrals.filter((r) => orgCanView(r, a));
    ctx.view.innerHTML = wrap(ctx, '机构端：收到的转介', '这是测试机构视图。机构只能看到申请人同意发送的字段；申请人撤回后立即看不到。', `
      ${mine.length ? `<ul class="w-list">${mine.map((r) => `<li class="w-res" data-r="${esc(r.id)}"><b>${esc(NEEDS[r.need])}</b> · <span class="w-st2">${esc(REF_STATUS[r.status])}</span>
        <dl>${Object.entries(r.sent).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
        <div class="w-acts">${r.status === 'submitted' ? '<button class="w-btn primary" data-o="accept">确认受理</button><button class="w-btn" data-o="decline">无法承接</button>' : ''}${r.status === 'accepted' ? '<button class="w-btn primary" data-o="complete">标记服务已完成</button>' : ''}</div></li>`).join('')}</ul>` : '<p class="w-empty">暂无转介。</p>'}`);
    finish(ctx);
    ctx.view.querySelectorAll('[data-r]').forEach((li) => li.querySelectorAll('[data-o]').forEach((b) => b.addEventListener('click', () => {
      const r = s.referrals.find((x) => x.id === li.dataset.r); run(ctx, () => orgAct(r, a, b.dataset.o), '已更新');
    })));
    return;
  }
  const f = SS.get('watch.ref') || { need: 'legal', country: 'CA', region: 'ON', org: '', contact: 'inapp', value: '' };
  const orgs = matchOrgs(f);
  const org = orgs.find((o) => o.id === f.org) || null;
  let pv = null; try { pv = org ? preview({ ...f, contact: { method: f.contact, value: f.value } }, org) : null; } catch { pv = null; }
  const mine = s.referrals.filter((r) => r.user_id === a.id);
  ctx.view.innerHTML = wrap(ctx, '请专业机构联系我', '测试中：这里只连接<b>测试机构</b>，不会把信息发给真实机构。正式开放前需要有真实合作机构和承接人员。现在请先使用 <a href="#/watch/help">官方援助目录</a>。', `
    <form class="w-filter" id="wRef" onsubmit="return false">
      <label class="w-sel">1. 需要什么帮助 <select name="need">${Object.entries(NEEDS).map(([k, l]) => `<option value="${k}" ${k === f.need ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="w-sel">国家 <select name="country">${Object.entries(COUNTRIES).map(([k, c]) => `<option value="${k}" ${k === f.country ? 'selected' : ''}>${c.zh}</option>`).join('')}</select></label>
      <label class="w-sel">州 / 省 <select name="region">${(REGIONS[f.country] || []).map(([c, n]) => `<option value="${c}" ${c === f.region ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
      <fieldset><legend>2. 选择机构</legend>${orgs.length ? orgs.map((o) => `<label class="w-radio"><input type="radio" name="org" value="${o.id}" ${o.id === f.org ? 'checked' : ''}> ${esc(o.name)}<span class="w-muted">　语言：${esc(o.languages)} · ${esc(o.cost)} · 通常 ${o.sla_days} 天内回复</span></label>`).join('<br>') : '<p class="w-muted">这个地区暂时没有可转介的机构，请使用 <a href="#/watch/help">官方援助目录</a>。</p>'}</fieldset>
      <label class="w-sel">3. 希望怎么联系你 <select name="contact"><option value="inapp" ${f.contact === 'inapp' ? 'selected' : ''}>邻里圈站内信</option><option value="phone" ${f.contact === 'phone' ? 'selected' : ''}>电话</option><option value="email" ${f.contact === 'email' ? 'selected' : ''}>邮箱</option></select>
        ${f.contact !== 'inapp' ? `<input name="value" value="${esc(f.value)}" placeholder="${f.contact === 'phone' ? '电话号码' : '邮箱地址'}（只发给你选择的机构）">` : ''}</label>
    </form>
    ${pv ? `<section class="w-sec w-preview"><h2>4. 发送前预览</h2><p>收件机构：<b>${esc(pv.recipient)}</b>${pv.test ? '（测试机构）' : ''}</p>
      <dl>${Object.entries(pv.fields).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
      <p class="w-muted">不会发送：${pv.excluded.map(esc).join('、')}</p>
      <label class="w-radio"><input type="checkbox" id="wConsent"> 我已看过上面的内容，同意只把这些信息发给这家机构</label>
      <button class="w-btn primary" id="wRefGo">提交</button></section>` : ''}
    <section class="w-sec"><h2>我的申请</h2>${mine.length ? `<ul class="w-list">${mine.map((r) => { const o = TEST_ORGS.find((x) => x.id === r.org_id);
      return `<li class="w-res" data-mine="${esc(r.id)}"><b>${esc(o?.name || '')}</b> · ${esc(NEEDS[r.need])}<br><span class="w-st2">${esc(REF_STATUS[r.status])}</span>
        <ol class="w-muted">${r.history.map((h) => `<li>${esc(REF_STATUS[h.status])} · ${esc(fmtTime(h.at))}</li>`).join('')}</ol>
        ${isOverdue(r) ? '<p class="w-warn">机构超过约定时间没有回复。邻里圈不能保证机构接案，你可以同时联系 <a href="#/watch/help">其他官方渠道</a>。</p>' : ''}
        ${!['completed', 'withdrawn'].includes(r.status) ? '<button class="w-linkbtn" data-wd>撤回申请</button><span class="w-muted">撤回后机构不能再查看；机构已下载或记录的内容无法自动收回。</span>' : ''}</li>`; }).join('')}</ul>` : '<p class="w-empty">还没有申请。</p>'}</section>`);
  finish(ctx);
  const fm = ctx.view.querySelector('#wRef');
  const save = (patch) => { SS.set('watch.ref', { ...f, ...patch }); ctx.rerender({ keepScroll: true }); };
  fm.need.addEventListener('change', (e) => save({ need: e.target.value, org: '' }));
  fm.country.addEventListener('change', (e) => save({ country: e.target.value, region: (REGIONS[e.target.value] || [['']])[0][0], org: '' }));
  fm.region.addEventListener('change', (e) => save({ region: e.target.value, org: '' }));
  fm.contact.addEventListener('change', (e) => save({ contact: e.target.value, value: '' }));
  fm.value?.addEventListener('change', (e) => save({ value: e.target.value }));
  fm.querySelectorAll('input[name=org]').forEach((el) => el.addEventListener('change', () => save({ org: el.value })));
  ctx.view.querySelector('#wRefGo')?.addEventListener('click', () => run(ctx, () => {
    submit(s.referrals, a, { ...f, contact: { method: f.contact, value: f.value } }, org, { consent: ctx.view.querySelector('#wConsent').checked });
    SS.set('watch.ref', { ...f, org: '' });
  }, '已提交给测试机构。状态会显示在下面。'));
  ctx.view.querySelectorAll('[data-mine] [data-wd]').forEach((b) => b.addEventListener('click', () => {
    const r = s.referrals.find((x) => x.id === b.closest('[data-mine]').dataset.mine); run(ctx, () => withdraw(r, a), '已撤回，机构不能再查看');
  }));
}

// ---------------- W5 个人档案 ----------------
function renderDossier(ctx) {
  const a = ctx.actor(), s = ctx.store.d;
  const d = s.dossiers[a.id];
  const sum = d ? bilingualSummary(d, a) : null;
  ctx.view.innerHTML = wrap(ctx, '我的私人记录', '测试中：只能填写<b>虚构内容</b>。记录只保存在这台设备的浏览器里，不上传、不公开、不会出现在社区或专题里。暂不支持上传文件；AI 整理与翻译未接入。', !d ? `
    <p>你可以按时间整理经历、列出证据清单，再生成中英对照摘要，自己决定是否打印或交给律师。</p><button class="w-btn primary" id="wDNew">开始一份测试记录</button>` : `
    <section class="w-sec"><h2>时间线</h2>
      ${d.timeline.length ? `<ol class="w-tl">${d.timeline.map((t) => `<li><b>${esc(t.date || '日期未填')}</b><p>${esc(t.zh)}</p><p lang="en" data-noconv class="w-muted">${esc(t.en || NEED_EN)}</p>
        <label class="w-radio"><input type="checkbox" data-cf="${t.id}" ${t.confirmed ? 'checked' : ''}> 我确认这段内容准确</label></li>`).join('')}</ol>` : '<p class="w-empty">还没有记录。</p>'}
      <form class="w-form" id="wDEntry"><label>日期<input type="date" name="date"></label><label>发生了什么（中文）<textarea name="zh" rows="3" maxlength="2000" required></textarea></label>
        <label>英文（可选，自己填写或请人翻译）<textarea name="en" rows="2" maxlength="2000"></textarea></label><button class="w-btn">添加</button></form></section>
    <section class="w-sec"><h2>证据清单</h2><p class="w-muted">只记录名称和说明，不上传文件。原件请自己妥善保存。</p>
      ${d.evidence.length ? `<ul>${d.evidence.map((e) => `<li>${esc(e.kind)}：${esc(e.name)}${e.note ? ' — ' + esc(e.note) : ''}</li>`).join('')}</ul>` : ''}
      <form class="w-form row" id="wDEv"><select name="kind"><option>照片</option><option>录音</option><option>聊天记录</option><option>医疗记录</option><option>报警回执</option><option>其他</option></select><input name="name" placeholder="名称，如：报警回执编号" required><input name="note" placeholder="说明（可选）"><button class="w-btn">添加</button></form></section>
    <section class="w-sec w-print"><h2>中英对照摘要</h2>
      <div class="w-tablewrap"><table class="w-table"><thead><tr><th>日期</th><th>中文</th><th>English</th></tr></thead><tbody>${sum.rows.map((r) => `<tr><td>${esc(r.date)}</td><td>${esc(r.zh)}</td><td lang="en" data-noconv>${esc(r.en)}</td></tr>`).join('')}</tbody></table></div>
      <p class="w-muted">${esc(sum.disclaimer)}</p>
      <button class="w-btn primary" id="wDPrint" ${sum.ready ? '' : 'disabled'}>打印 / 存为 PDF</button>${sum.ready ? '' : '<span class="w-muted">　每段都确认、并补上英文后才能导出</span>'}</section>
    <section class="w-sec"><button class="w-linkbtn" id="wDDel">删除这份记录</button><span class="w-muted">删除后无法恢复。</span></section>`);
  finish(ctx);
  const v = ctx.view;
  v.querySelector('#wDNew')?.addEventListener('click', () => run(ctx, () => { s.dossiers[a.id] = newDossier(a); }));
  v.querySelector('#wDEntry')?.addEventListener('submit', (e) => { e.preventDefault(); const f = e.target; run(ctx, () => addEntry(d, a, { date: f.date.value, zh: f.zh.value, en: f.en.value }), '已添加'); });
  v.querySelector('#wDEv')?.addEventListener('submit', (e) => { e.preventDefault(); const f = e.target; run(ctx, () => addEvidence(d, a, { kind: f.kind.value, name: f.name.value, note: f.note.value }), '已添加'); });
  v.querySelectorAll('[data-cf]').forEach((c) => c.addEventListener('change', () => run(ctx, () => confirmEntry(d, a, c.dataset.cf, c.checked))));
  v.querySelector('#wDPrint')?.addEventListener('click', () => window.print());
  v.querySelector('#wDDel')?.addEventListener('click', () => { if (window.confirm(ctx.T('确定删除这份记录吗？删除后无法恢复。'))) run(ctx, () => { delete s.dossiers[a.id]; }, '已删除'); });
}

// ---------------- W6 平安到家 ----------------
function renderSafeHome(ctx) {
  const a = ctx.actor(), s = ctx.store.d;
  const t = s.trips[a.id];
  const backendHealthy = false; // 后台定时任务尚未接通：页面绝不显示“保护中”
  const sim = SS.get('watch.shSim') || { deliver: true };
  const local = new Date(Date.now() + 3600e3 - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  ctx.view.innerHTML = wrap(ctx, '平安到家', '演示：后台提醒服务还没有接通，<b>不会通知任何人</b>。下面的“模拟”按钮只用来演示流程。平台不会自动报警，也不会派人到场。', !t || ['confirmed', 'cancelled', 'failed', 'alerted'].includes(t.status) ? `
    ${t ? `<p class="w-note">上一次：${esc(SH_STATUS[t.status])}${t.delivered?.length ? `（已确认送达 ${t.delivered.length} 位联系人）` : ''}</p>` : ''}
    <form class="w-form" id="wSH"><label>预计到家时间<input type="datetime-local" name="deadline" value="${local}" required></label>
      <label>宽限时间（分钟）<input type="number" name="grace" value="15" min="5" max="120"></label>
      <label>联系人称呼（对方需要先接受）<input name="c1" placeholder="例如：姐姐" required></label>
      <label class="w-radio"><input type="checkbox" disabled> 共享位置（暂未开放，默认关闭）</label>
      <button class="w-btn primary">设置</button></form>` : `
    <section class="w-sec"><p>状态：<b class="w-sh-label">${esc(shLabel(t, { backendHealthy }))}</b></p>
      <p>预计到家：${esc(fmtTime(t.deadline))} · 宽限 ${t.graceMin} 分钟</p>
      <ul>${t.contacts.map((c) => `<li>${esc(c.name)}：${c.accepted ? '已接受' : c.declined ? '已拒绝' : '等待对方接受'}
        ${!c.accepted ? `<button class="w-linkbtn" data-acc="${c.id}">模拟：对方接受</button>` : `<button class="w-linkbtn" data-dec="${c.id}">模拟：对方取消</button>`}</li>`).join('')}</ul>
      <div class="w-acts"><button class="w-btn primary" id="wSHok">我已平安</button><button class="w-btn" id="wSHext">延期 30 分钟</button><button class="w-btn" id="wSHcancel">取消</button></div>
      <details class="w-add"><summary>模拟后台任务（演示用）</summary>
        <label class="w-radio"><input type="checkbox" id="wSHdeliver" ${sim.deliver ? 'checked' : ''}> 模拟通知能成功送达</label>
        <button class="w-btn" id="wSHt1">模拟：到了预计时间</button><button class="w-btn" id="wSHt2">模拟：宽限期也过了</button></details>
      <h3>记录</h3><ol class="w-muted">${t.log.map((l) => `<li>${esc(fmtTime(l.at))} · ${esc(l.what)}${l.delivered ? ` 送达：${l.delivered.length}，失败：${l.failed.length}` : ''}</li>`).join('')}</ol></section>`);
  finish(ctx);
  const v = ctx.view;
  v.querySelector('#wSH')?.addEventListener('submit', (e) => { e.preventDefault(); const f = e.target;
    run(ctx, () => { s.trips[a.id] = shCreate(a, { deadline: new Date(f.deadline.value).toISOString(), graceMin: +f.grace.value, contacts: [{ name: f.c1.value }] }); }, '已设置。联系人接受后才会生效。'); });
  v.querySelectorAll('[data-acc]').forEach((b) => b.addEventListener('click', () => run(ctx, () => contactRespond(t, b.dataset.acc, true))));
  v.querySelectorAll('[data-dec]').forEach((b) => b.addEventListener('click', () => run(ctx, () => contactRespond(t, b.dataset.dec, false))));
  v.querySelector('#wSHok')?.addEventListener('click', () => run(ctx, () => confirmSafe(t, a), '已确认平安'));
  v.querySelector('#wSHext')?.addEventListener('click', () => run(ctx, () => extend(t, a, 30), '已延期 30 分钟'));
  v.querySelector('#wSHcancel')?.addEventListener('click', () => run(ctx, () => shCancel(t, a), '已取消'));
  v.querySelector('#wSHdeliver')?.addEventListener('change', (e) => SS.set('watch.shSim', { deliver: e.target.checked }));
  const send = () => (SS.get('watch.shSim') || { deliver: true }).deliver;
  v.querySelector('#wSHt1')?.addEventListener('click', () => run(ctx, () => tick(t, new Date(new Date(t.deadline).valueOf() + 1000), send)));
  v.querySelector('#wSHt2')?.addEventListener('click', () => run(ctx, () => { tick(t, new Date(new Date(t.deadline).valueOf() + 1000), send); tick(t, new Date(new Date(t.deadline).valueOf() + t.graceMin * 60000 + 1000), send); }));
}

export function renderPrivate(path, ctx) {
  const a = ctx.actor();
  if (!a?.id) { ctx.view.innerHTML = wrap(ctx, '需要登录', '', `<p>请先 <a href="#/login">登录</a>${ctx.flags.demo ? '，或在上方切换演示身份' : ''}。</p>`); finish(ctx); return; }
  const map = { '/watch/referral': ['referrals', renderReferral], '/watch/dossier': ['dossier', renderDossier], '/watch/safe-home': ['safeHome', renderSafeHome] };
  const [flag, fn] = map[path] || [];
  if (!fn || !ctx.flags[flag]) { ctx.view.innerHTML = wrap(ctx, '暂未开放', '', '<p class="w-empty">这项功能还在测试中，暂未开放。紧急情况请拨打 911，或查看 <a href="#/watch/help">官方援助目录</a>。</p>'); finish(ctx); return; }
  fn(ctx);
}
