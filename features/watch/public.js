// 邻里守望 · 公开页面（访客可用）+ 我的关注（需登录）
// 路由：#/watch  #/watch/help  #/watch/events/:id  #/watch/actions  #/watch/following
// 本模块不加载私人档案相关代码；守望页面不放广告、不做商业追踪。

import { esc, fmtTime, fmtDate, tzLabel, venueTime, extLink } from './ui-kit.js';
import { COUNTRIES, REGIONS, CITIES, keyLabel, regionName } from './regions.js';
import { CATEGORIES, findResources, resourceStatus, UNKNOWN_TEXT } from './resources.js';
import { VERIFY, STAGE, UPDATE_TYPES } from './incidents.js';
import { DEMAND_STATUS, isOverdue } from './responses.js';
import { ACTION_TYPES, DEMO_ACTORS } from './fixtures.js';
import { visibleCharity } from './charity.js';

const SS = { get: (k) => { try { return sessionStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, v); } catch { /* 隐私模式 */ } } };

let gen = 0; // 防止过期渲染覆盖当前页面

export const EMERGENCY_HTML = `<section class="w-sos" role="region" aria-labelledby="wSosT">
  <div class="w-sos-txt"><h2 id="wSosT">紧急危险，请立即拨打 911</h2>
  <p>在美国或加拿大遇到紧急危险，请拨打 911。邻里圈无法代替报警，也不会自动派人到场。</p>
  <p lang="en" data-noconv>In immediate danger in the U.S. or Canada? Call 911. This site cannot dispatch emergency services.</p></div>
  <div class="w-sos-act"><a class="w-call" href="tel:911">拨打 911</a><span class="w-muted">电脑无法拨号时，请用手机手动拨打 <b>911</b></span></div>
</section>`;

function demoBar(ctx) {
  if (!ctx.flags.demo) return '';
  const cur = ctx.demoKey();
  const opts = Object.entries(DEMO_ACTORS).map(([k, a]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${esc(a.name)}</option>`).join('');
  const real = ctx.session ? `<option value="real" ${cur === 'real' ? 'selected' : ''}>我的真实账号</option>` : '';
  const who = (cur === 'real' ? '我的真实账号' : DEMO_ACTORS[cur]?.name) || '';
  return `<details class="w-demo" role="note"><summary>演示模式 · 虚构数据 · 当前身份：${esc(who)}</summary>
    <div class="w-demo-in"><span>事件、活动和诉求均为虚构，只用于验收，不会出现在正式网站。</span>
    <label>切换身份 <select id="wDemoAs">${real}${opts}</select></label>
    <button type="button" class="w-linkbtn" id="wDemoReset">重置演示数据</button></div></details>`;
}

function shell(ctx, inner, { back = true } = {}) {
  return `<div class="watch">${demoBar(ctx)}
    <div class="w-top">${back ? '<a class="w-back" href="#/watch">‹ 邻里守望</a>' : '<span class="w-kicker">邻里守望 · Community Watch</span>'}
      <button type="button" class="w-exit" id="wExit" title="立刻离开本页，跳转到天气网站">快速离开</button></div>
    ${inner}
    <p class="w-exit-note w-muted">“快速离开”会把当前页面换成天气网站，但<b>不会清除浏览记录</b>。如担心他人查看，请使用无痕窗口或事后清除历史。</p>
  </div>`;
}

export const demoBarHtml = (ctx) => demoBar(ctx);
export function bindDemoBar(ctx) {
  const v = ctx.view;
  v.querySelector('#wDemoAs')?.addEventListener('change', (e) => { ctx.setDemoKey(e.target.value); ctx.rerender(); });
  v.querySelector('#wDemoReset')?.addEventListener('click', () => { ctx.store.reset(); ctx.toast('演示数据已重置'); ctx.rerender(); });
}
function bindShell(ctx) {
  ctx.view.querySelector('#wExit')?.addEventListener('click', () => { location.replace('https://weather.gc.ca/'); });
  bindDemoBar(ctx);
}

// ---------------- #/watch ----------------
function renderHome(ctx) {
  const evs = ctx.flags.incidents ? ctx.store.publicEvents().slice(0, 6) : [];
  const topics = [['campus', '校园反欺凌', '孩子在学校被欺负，怎么向学校和机构求助'], ['elder', '长者防骗', '电话、网络诈骗的报告渠道'], ['witness', '目击者帮助', '看到事件发生，可以怎样安全地提供线索'], ['hate', '歧视与仇恨事件', '报告渠道和受害者援助']];
  return shell(ctx, `
    ${EMERGENCY_HTML}
    <header class="w-hero"><h1>邻里守望</h1><p>遭遇暴力、歧视、欺凌、诈骗或骚扰时，帮你找到美国和加拿大的官方援助渠道，并持续跟进经核实的公共事件。不用注册，不留名也能查。</p></header>
    <nav class="w-entry" aria-label="邻里守望主要入口">
      <a href="#/watch/help" class="w-card big"><b>我需要帮助</b><span>找法律援助、受害者服务、心理支持</span></a>
      <a href="#wEvents" class="w-card big" id="wGoEvents"><b>查看已核实事件</b><span>来源可查、持续更正的事件专题</span></a>
      <a href="#/watch/actions" class="w-card big"><b>我想提供帮助</b><span>公开悼念、听证会、志愿服务</span></a>
    </nav>
    <section class="w-sec" id="wEvents" tabindex="-1"><h2>已核实事件</h2>
      ${!ctx.flags.incidents ? `<p class="w-empty">事件专题正在准备中：需要完成编辑审核流程和数据权限测试后才会开放。现在可以先使用上方的求助资源。</p>`
        : evs.length ? `<ul class="w-list">${evs.map((e) => eventRow(e)).join('')}</ul>` : '<p class="w-empty">暂无已核实事件。</p>'}
      <p class="w-note">想和邻居讨论社区安全？请到 <a href="#/t/安全提醒">安全提醒</a>。那里是<b>居民发布，未经平台核实</b>的讨论区，和这里的核实专题分开。</p>
    </section>
    <section class="w-sec"><h2>专题资源</h2><div class="w-topics">${topics.map(([k, t, d]) => `<a href="#/watch/help" data-cat="${k}" class="w-card"><b>${t}</b><span>${d}</span></a>`).join('')}</div></section>
    ${ctx.flags.referrals || ctx.flags.dossier || ctx.flags.safeHome ? `<section class="w-sec"><h2>更多帮助 <span class="w-badge demo">测试中</span></h2><p class="w-muted">以下功能仅在测试环境演示，正式网站暂未开放。</p><div class="w-topics">
      ${ctx.flags.referrals ? '<a href="#/watch/referral" class="w-card"><b>请专业机构联系我</b><span>选择机构，预览并同意后再发送（测试机构）</span></a>' : ''}
      ${ctx.flags.dossier ? '<a href="#/watch/dossier" class="w-card"><b>我的私人记录</b><span>整理时间线和证据清单，生成中英对照摘要</span></a>' : ''}
      ${ctx.flags.safeHome ? '<a href="#/watch/safe-home" class="w-card"><b>平安到家</b><span>到时没确认，提醒你指定的联系人（演示）</span></a>' : ''}
    </div></section>` : ''}
    <section class="w-sec w-promise"><h2>我们的承诺</h2><ul>
      <li>紧急入口、援助目录、公共通报永久免费。</li><li>邻里守望页面不放广告，不出售或共享求助信息。</li>
      <li>不公开受害者身份、未成年人信息或未经核实的指控。</li><li>平台不能代替报警，也不会派人到场。</li></ul></section>`, { back: false });
}

function eventRow(e) {
  return `<li><a href="#/watch/events/${esc(e.id)}" class="w-ev">
    <span class="w-tags"><span class="w-badge v-${esc(e.verify)}">${esc(VERIFY[e.verify] || '')}</span>${e.demo ? '<span class="w-badge demo">演示</span>' : ''}</span>
    <b>${esc(e.title)}</b><span class="w-muted">${esc(keyLabel(e.region_key))} · 最近更新 ${esc(fmtDate(e.updated_at, e.tz))}</span></a></li>`;
}

// ---------------- #/watch/help ----------------
function helpState() {
  let s = {}; try { s = JSON.parse(SS.get('watch.help') || '{}'); } catch { s = {}; }
  return { country: s.country || '', region: s.region || '', cat: s.cat || 'all' };
}
function renderHelp(ctx) {
  const s = helpState();
  const regions = s.country && REGIONS[s.country] ? REGIONS[s.country] : [];
  const res = findResources(s);
  const card = (r) => {
    const st = resourceStatus(r);
    return `<li class="w-res ${r.emergency ? 'em' : ''}"><div class="w-res-h"><b>${esc(r.name)}</b><span class="w-muted" lang="en" data-noconv>${esc(r.en)}</span></div>
      <p>${esc(r.scope)}</p>
      <dl><dt>语言</dt><dd>${esc(r.lang || UNKNOWN_TEXT)}</dd><dt>费用与资格</dt><dd>${esc(r.cost || UNKNOWN_TEXT)}</dd>
      <dt>范围</dt><dd>${esc(r.region ? regionName(r.country, r.region) : (COUNTRIES[r.country]?.zh || '') + '全国')}${r.official ? ' · 官方机构' : ' · 公益机构'}</dd></dl>
      <div class="w-res-a">${r.phone ? `<a class="w-btn" href="tel:${esc(r.phone)}">拨打 ${esc(r.phone)}</a>` : ''}${r.sms ? `<span class="w-muted">也可发短信到 ${esc(r.sms)}</span>` : ''}
        ${r.url ? extLink(r.url, '打开官方网站') : ''}</div>
      <p class="w-meta"><span class="w-st ${st.level}">${st.level === 'ok' ? '✔' : '◔'} ${esc(st.text)}</span>
        ${r.url ? `<button type="button" class="w-linkbtn" data-broken="${esc(r.id)}">链接打不开？告诉我们</button>` : ''}</p></li>`;
  };
  return shell(ctx, `<h1 class="w-h1">找法律与受害者援助</h1>
    <p class="w-lead">先选国家和州省，我们优先显示当地官方服务；没有本地条目时显示全国目录。不需要登录，不需要开启定位。</p>
    ${EMERGENCY_HTML}
    <form class="w-filter" id="wHelpForm" onsubmit="return false">
      <fieldset><legend>你在哪个国家？</legend>
        ${[['CA', '加拿大'], ['US', '美国'], ['unsure', '暂不确定']].map(([k, l]) => `<label class="w-radio"><input type="radio" name="country" value="${k}" ${s.country === k ? 'checked' : ''}> ${l}</label>`).join('')}</fieldset>
      <label class="w-sel">州 / 省 <select name="region" ${regions.length ? '' : 'disabled'}><option value="">${regions.length ? '暂不选择' : '先选国家'}</option>${regions.map(([c, n]) => `<option value="${c}" ${s.region === c ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
      <fieldset class="w-chips"><legend>遇到了什么情况？</legend>${CATEGORIES.map(([k, l]) => `<button type="button" class="w-chip" data-c="${k}" aria-pressed="${s.cat === k}">${l}</button>`).join('')}</fieldset>
    </form>
    <div id="wHelpRes" aria-live="polite">
      ${res.local.length ? `<h2 class="w-h2">${esc(regionName(s.country, s.region))}的服务</h2><ul class="w-reslist">${res.local.map(card).join('')}</ul>` : ''}
      ${res.fallback ? `<p class="w-note">暂时还没有收录 ${esc(regionName(s.country, s.region))} 的专属条目，下面是全国目录，可以从中按州省继续查找。</p>` : ''}
      <h2 class="w-h2">${s.country === 'CA' ? '加拿大全国' : s.country === 'US' ? '美国全国' : '美国和加拿大'}目录</h2>
      <ul class="w-reslist">${res.national.map(card).join('')}</ul>
    </div>
    <section class="w-sec w-note"><h2>关于这份目录</h2><ul>
      <li>信息来自机构官网，由守望编辑定期复核；显示“人工复核待完成”的条目，请以机构官网为准。</li>
      <li>是否免费、是否有中文服务、是否符合资格，请<b>直接向机构确认</b>。邻里圈不承诺免费律师或 24 小时回复。</li>
      <li>“不留名查资源”：本页无需注册、不放广告、不加载第三方统计。但我们无法保证网络层面完全匿名。</li>
      <li>没有网络或页面打不开时，可以使用 <a href="help.html">简易版求助页</a>（不需要 JavaScript）。</li></ul></section>`);
}
function bindHelp(ctx) {
  const v = ctx.view, f = v.querySelector('#wHelpForm');
  const save = (patch) => { const s = { ...helpState(), ...patch }; SS.set('watch.help', JSON.stringify(s)); ctx.rerender({ keepScroll: true }); };
  f.querySelectorAll('input[name=country]').forEach((el) => el.addEventListener('change', () => save({ country: el.value, region: '' })));
  f.querySelector('select[name=region]').addEventListener('change', (e) => save({ region: e.target.value }));
  f.querySelectorAll('[data-c]').forEach((b) => b.addEventListener('click', () => save({ cat: b.dataset.c })));
  v.querySelectorAll('[data-broken]').forEach((b) => b.addEventListener('click', () => { ctx.store.reportLink(b.dataset.broken); b.replaceWith(Object.assign(document.createElement('span'), { className: 'w-muted', textContent: ctx.T('已记录，维护人会复核，谢谢！') })); }));
}

// ---------------- #/watch/events/:id ----------------
function renderEvent(ctx, id) {
  if (!ctx.flags.incidents) return shell(ctx, '<p class="w-empty">事件专题暂未开放。</p>');
  const e = ctx.store.publicEvent(id);
  if (!e) return shell(ctx, `<h1 class="w-h1">找不到这个事件</h1><p class="w-empty">它可能还没有发布、已被下架，或链接有误。</p><p><a href="#/watch">返回邻里守望</a></p>`);
  if (e.status === 'retracted') return shell(ctx, `<h1 class="w-h1">事件专题已撤回</h1><p class="w-empty">${esc(e.notice)}</p><p class="w-muted">撤回时间：${esc(fmtDate(e.updated_at))}</p><p><a href="#/watch">返回邻里守望</a></p>`);
  const ups = ctx.store.publicUpdates(id);
  const cols = ['official', 'media', 'family', 'government'];
  const actor = ctx.actor();
  const following = ctx.flags.follows && ctx.store.isFollowing(actor, 'event', id);
  const acts = ctx.flags.actions ? ctx.store.publicActions().filter((a) => a.event_id === id) : [];
  const demands = ctx.flags.responses ? ctx.store.publicDemands(id) : [];
  return shell(ctx, `<article class="w-event">
    <header class="w-ev-h">${e.demo ? '<p class="w-demo-tag">虚构演示数据</p>' : ''}<h1 class="w-h1">${esc(e.title)}</h1>
      <dl class="w-facts">
        <div><dt>发生地</dt><dd>${esc(e.place_label)}<br><span class="w-muted">${esc(keyLabel(e.region_key))}</span></dd></div>
        <div><dt>发生时间</dt><dd>${esc(fmtTime(e.occurred_at, e.tz))}（${esc(tzLabel(e.tz))}）</dd></div>
        <div><dt>核实状态</dt><dd><span class="w-badge v-${esc(e.verify)}">${esc(VERIFY[e.verify])}</span></dd></div>
        <div><dt>司法阶段</dt><dd>${esc(STAGE[e.stage] || '')}</dd></div>
        <div><dt>最近更新</dt><dd>${esc(fmtTime(e.updated_at, e.tz))} · 第 ${esc(e.version)} 版</dd></div>
      </dl>
      <p class="w-summary">${esc(e.summary)}</p>
      <div class="w-acts">
        ${ctx.flags.follows ? `<button type="button" class="w-btn ${following ? 'on' : 'primary'}" id="wFollow" aria-pressed="${following}">${following ? '✓ 已关注（点击取消）' : '关注进展与更正'}</button>` : ''}
        <button type="button" class="w-btn" id="wShare">复制分享链接</button>
        <a class="w-btn" href="#wSources">查看原始来源</a>
        <button type="button" class="w-btn" id="wCorr">申请更正或撤回</button>
        <a class="w-btn" href="#/watch/actions">提供帮助</a>
      </div>
      <form id="wCorrForm" class="w-form" hidden><label for="wCorrTxt">哪里需要更正？请写明依据（链接或说明）。<b>请不要在这里写你自己或他人的私人信息。</b></label>
        <textarea id="wCorrTxt" rows="4" maxlength="2000"></textarea><div><button class="w-btn primary">私下提交给编辑</button> <span class="w-muted">申请内容不会公开</span></div></form>
    </header>
    <section class="w-sec"><h2>事件时间线</h2><p class="w-muted">不同来源分开显示。没有依据时不推断动机；“被指控”不等于“定罪”。</p>
      <div class="w-cols">${cols.map((t) => { const list = ups.filter((u) => u.type === t); return `<section class="w-col"><h3>${UPDATE_TYPES[t]}</h3>${list.length ? `<ol>${list.map((u) => `<li><time>${esc(fmtTime(u.occurred_at, e.tz))}</time><p>${esc(u.text)}</p><p class="w-muted">来源：${extLink(u.source_url, u.source_name || '原始链接')}</p></li>`).join('')}</ol>` : '<p class="w-muted">暂无</p>'}</section>`; }).join('')}</div>
    </section>
    ${e.corrections?.length ? `<section class="w-sec"><h2>更正记录</h2><ul class="w-corr">${e.corrections.map((c) => `<li><b>第 ${esc(c.version)} 版</b> · ${esc(fmtDate(c.at, e.tz))}<br>${esc(c.note)}</li>`).join('')}</ul></section>` : ''}
    ${demands.length ? `<section class="w-sec"><h2>公众诉求与政府回应</h2><div class="w-tablewrap"><table class="w-table"><thead><tr><th>诉求</th><th>主管机构</th><th>状态</th><th>回应 / 承诺</th><th>下次复核</th></tr></thead><tbody>
      ${demands.map((d) => `<tr><td>${esc(d.item)}<br><span class="w-muted">提交于 ${esc(d.submitted_on)} · ${extLink(d.basis_url, '公开依据')}</span></td><td>${esc(d.agency)}</td>
        <td><span class="w-st2 s-${esc(d.status)}">${esc(DEMAND_STATUS[d.status])}</span></td>
        <td>${d.response_quote ? `“${esc(d.response_quote)}” ${extLink(d.response_url, '原文')}` : '<span class="w-muted">尚无公开回应</span>'}${d.promised_date ? `<br>承诺日期：${esc(d.promised_date)}` : ''}${d.outcome ? `<br>结果：${esc(d.outcome)}` : ''}</td>
        <td>${esc(d.next_review)}${isOverdue(d) ? '<br><span class="w-warn">已过复核日，待维护人更新</span>' : ''}</td></tr>`).join('')}</tbody></table></div></section>` : ''}
    ${acts.length ? `<section class="w-sec"><h2>相关声援与公共活动</h2><ul class="w-list">${acts.map(actionCard).join('')}</ul></section>` : ''}
    ${(() => { const ch = ctx.flags.charityLinks ? visibleCharity(ctx.store.d?.charity || [], id) : []; return ch.length ? `<section class="w-sec"><h2>经家属授权的募捐链接</h2><p class="w-note">以下链接经家属授权、收款主体核验和编辑复核。捐款在第三方平台完成，<b>邻里圈不经手任何资金</b>。</p><ul>${ch.map((l) => `<li>${extLink(l.url, l.title)}　<span class="w-muted">${esc(l.platform || '')} · 有效期至 ${esc(l.expires_on || '')}</span></li>`).join('')}</ul></section>` : ''; })()}
    <section class="w-sec" id="wSources" tabindex="-1"><h2>原始来源</h2><ul>${(e.sources || []).map((s) => `<li>${extLink(s.url, s.name)}</li>`).join('')}</ul></section>
    <p class="w-note">本专题只汇总经核实的公开信息，不公开受害者身份、精确住址、未成年人信息或血腥图片。专题不开放自由评论；如有新的可靠来源，请用“申请更正”提交给编辑。</p>
  </article>`);
}
function bindEvent(ctx, id) {
  const v = ctx.view;
  v.querySelector('#wFollow')?.addEventListener('click', () => {
    const a = ctx.actor();
    if (!a?.id) { ctx.toast(ctx.flags.demo ? '请先登录，或在上方切换演示身份' : '请先登录'); return; }
    if (ctx.store.isFollowing(a, 'event', id)) { ctx.store.unfollow(a, 'event', id); ctx.toast('已取消关注，之后不会再收到这个事件的通知'); }
    else { ctx.store.follow(a, 'event', id); ctx.toast('已关注，有进展、更正或撤回时会在站内通知你'); }
    ctx.rerender({ keepScroll: true });
  });
  v.querySelector('#wShare')?.addEventListener('click', async () => {
    const url = location.origin + location.pathname + '#/watch/events/' + id;
    try { await navigator.clipboard.writeText(url); ctx.toast('链接已复制'); } catch { window.prompt(ctx.T('复制这个链接：'), url); }
  });
  const form = v.querySelector('#wCorrForm');
  v.querySelector('#wCorr')?.addEventListener('click', () => { form.hidden = !form.hidden; if (!form.hidden) v.querySelector('#wCorrTxt').focus(); });
  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    try { ctx.store.requestCorrection(ctx.actor(), id, v.querySelector('#wCorrTxt').value); form.innerHTML = `<p>${ctx.T('已收到，编辑会私下核实处理。申请内容不会公开。')}</p>`; }
    catch (err) { ctx.toast(err.message); }
  });
}

// ---------------- #/watch/actions ----------------
const ACT_ST = { scheduled: '按计划进行', changed: '有变更', cancelled: '已取消' };
function actionCard(a) {
  return `<li class="w-action ${a.status === 'cancelled' ? 'cancelled' : ''}">
    <div class="w-res-h"><span class="w-badge">${esc(ACTION_TYPES[a.type] || '')}</span>${a.demo ? '<span class="w-badge demo">演示</span>' : ''}<span class="w-st2 s-${esc(a.status)}">${a.status === 'cancelled' ? '✕ ' : ''}${esc(ACT_ST[a.status])}</span></div>
    <b class="w-action-t">${esc(a.title)}</b>
    ${a.change_note ? `<p class="w-warn">变更说明：${esc(a.change_note)}</p>` : ''}
    <dl><dt>时间</dt><dd>${venueTime(a.starts_at, a.tz)}</dd><dt>地点</dt><dd>${esc(a.place)} · ${esc(keyLabel(a.region_key))}</dd>
    <dt>主办方</dt><dd>${esc(a.organizer)}</dd><dt>目的</dt><dd>${esc(a.purpose)}</dd><dt>无障碍</dt><dd>${esc(a.accessibility || UNKNOWN_TEXT)}</dd></dl>
    <p>${extLink(a.url, '主办方原始链接')}${a.event_id ? ` · <a href="#/watch/events/${esc(a.event_id)}">相关事件专题</a>` : ''}</p></li>`;
}
function renderActions(ctx) {
  if (!ctx.flags.actions) return shell(ctx, '<h1 class="w-h1">我想提供帮助</h1><p class="w-empty">社区声援活动列表正在准备中。现在可以先通过 <a href="#/watch/help">援助目录</a> 了解当地机构的志愿机会。</p>');
  const scope = SS.get('watch.actScope') || '';
  const list = ctx.store.publicActions({ scope });
  const opts = [['', '全部地区'], ['CA', '加拿大'], ['US', '美国'], ...CITIES.map((c) => [c.key, `${c.zh}（${c.country === 'CA' ? '加' : '美'}）`])];
  return shell(ctx, `<h1 class="w-h1">我想提供帮助</h1>
    <p class="w-lead">经核实的公开悼念、和平集会、听证会、志愿服务和官方反馈渠道。时间按举办地时区显示。</p>
    <p class="w-note">参加与否完全由你决定。邻里圈<b>不收集报名名单</b>，不会代你联署、发信或公开你的身份；报名和联系请通过主办方的原始链接。</p>
    <label class="w-sel">地区 <select id="wActScope">${opts.map(([k, l]) => `<option value="${k}" ${k === scope ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
    ${list.length ? `<ul class="w-list">${list.map(actionCard).join('')}</ul>` : '<p class="w-empty">这个地区暂时没有经核实的公共活动。</p>'}`);
}
function bindActions(ctx) {
  ctx.view.querySelector('#wActScope')?.addEventListener('change', (e) => { SS.set('watch.actScope', e.target.value); ctx.rerender(); });
}

// ---------------- #/watch/following（需登录） ----------------
function renderFollowing(ctx) {
  const a = ctx.actor();
  if (!a?.id) return shell(ctx, `<h1 class="w-h1">我的关注</h1><p class="w-empty">请先 <a href="#/login">登录</a>${ctx.flags.demo ? '，或在上方切换演示身份' : ''}。</p>`);
  if (!ctx.flags.follows) return shell(ctx, '<h1 class="w-h1">我的关注</h1><p class="w-empty">关注功能暂未开放。</p>');
  const fs = ctx.store.myFollows(a), box = ctx.store.inbox(a);
  const sel = SS.get('watch.followPick') || 'CA';
  const [pc, pr] = sel.split('-');
  return shell(ctx, `<h1 class="w-h1">我的关注</h1>
    <p class="w-lead">关注名单只有你自己能看到。地区关注只推送该地区的事件和活动，不会自动关注其他城市或国家的事件。</p>
    <section class="w-sec"><h2>站内通知</h2>
      <p class="w-muted">手机锁屏等外部提醒只会显示“你关注的社区事件有更新”，不显示事件细节。邮件与推送暂未开放。</p>
      ${box.length ? `<ul class="w-inbox">${box.map((n) => `<li class="${n.read ? '' : 'unread'}"><a href="${esc(n.link)}">${esc(n.body)}</a><span class="w-muted">${esc(fmtTime(n.at))}</span></li>`).join('')}</ul><button type="button" class="w-linkbtn" id="wRead">全部标为已读</button>` : '<p class="w-empty">还没有通知。</p>'}
    </section>
    <section class="w-sec"><h2>正在关注</h2>
      ${fs.length ? `<ul class="w-follows">${fs.map((f) => { const ev = f.kind === 'event' ? ctx.store.publicEvent(f.target) : null;
        const name = f.kind === 'event' ? (ev?.title || '（已撤回或下架的事件）') : '地区：' + keyLabel(f.target);
        return `<li data-k="${esc(f.kind)}" data-t="${esc(f.target)}"><b>${esc(name)}</b>
          <label><input type="checkbox" data-pref="muted" ${f.muted ? 'checked' : ''}> 静音（更正和撤回仍会通知）</label>
          <button type="button" class="w-linkbtn" data-unf>取消关注</button></li>`; }).join('')}</ul>` : '<p class="w-empty">还没有关注。</p>'}
    </section>
    <section class="w-sec"><h2>关注一个地区</h2>
      <form class="w-filter" id="wFollowRegion" onsubmit="return false">
        <label class="w-sel">国家 <select name="c">${Object.entries(COUNTRIES).map(([k, c]) => `<option value="${k}" ${k === pc ? 'selected' : ''}>${c.zh}</option>`).join('')}</select></label>
        <label class="w-sel">州 / 省 <select name="r"><option value="">整个国家</option>${(REGIONS[pc] || []).map(([c, n]) => `<option value="${c}" ${c === pr ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
        <label class="w-sel">城市 <select name="city"><option value="">整个州 / 省</option>${CITIES.filter((c) => c.country === pc && (!pr || c.region === pr)).map((c) => `<option value="${c.key}">${esc(c.zh)}</option>`).join('')}</select></label>
        <button class="w-btn primary" id="wAddRegion">关注这个地区</button>
      </form></section>`);
}
function bindFollowing(ctx) {
  const v = ctx.view, a = ctx.actor();
  v.querySelector('#wRead')?.addEventListener('click', () => { ctx.store.markRead(a); ctx.rerender(); });
  v.querySelectorAll('.w-follows li').forEach((li) => {
    li.querySelector('[data-unf]').addEventListener('click', () => { ctx.store.unfollow(a, li.dataset.k, li.dataset.t); ctx.toast('已取消关注'); ctx.rerender(); });
    li.querySelector('[data-pref=muted]').addEventListener('change', (e) => { ctx.store.setFollowPref(a, li.dataset.k, li.dataset.t, { muted: e.target.checked }); ctx.toast(e.target.checked ? '已静音' : '已取消静音'); });
  });
  const f = v.querySelector('#wFollowRegion');
  if (!f) return;
  f.c.addEventListener('change', () => { SS.set('watch.followPick', f.c.value); ctx.rerender({ keepScroll: true }); });
  f.r.addEventListener('change', () => { SS.set('watch.followPick', f.c.value + (f.r.value ? '-' + f.r.value : '')); ctx.rerender({ keepScroll: true }); });
  v.querySelector('#wAddRegion').addEventListener('click', () => {
    const key = f.city.value || (f.r.value ? `${f.c.value}-${f.r.value}` : f.c.value);
    ctx.store.follow(a, 'region', key); ctx.toast('已关注：' + keyLabel(key)); ctx.rerender();
  });
}

// ---------------- 入口 ----------------
export function renderWatchRightbar(ctx) {
  return `<div class="card side-card watch-side"><b>紧急情况请拨打 911</b><p class="w-muted">邻里圈无法代替报警。</p>
    <a class="side-link" href="#/watch/help">找法律与受害者援助 ›</a>${ctx.flags.follows ? '<a class="side-link" href="#/watch/following">我的关注与通知 ›</a>' : ''}
    <p class="w-muted small">邻里守望页面不放广告。</p></div>`;
}

export function renderWatch(path, ctx) {
  const my = ++gen;
  const v = ctx.view;
  let html, bind;
  const m = path.match(/^\/watch\/events\/([A-Za-z0-9_-]{1,40})$/);
  if (path === '/watch') { html = renderHome(ctx); bind = () => {
    v.querySelector('#wGoEvents')?.addEventListener('click', (e) => { e.preventDefault(); const s = v.querySelector('#wEvents'); s.scrollIntoView({ block: 'start' }); s.focus({ preventScroll: true }); });
    v.querySelectorAll('[data-cat]').forEach((el) => el.addEventListener('click', () => SS.set('watch.help', JSON.stringify({ ...helpState(), cat: el.dataset.cat }))));
  }; }
  else if (path === '/watch/help') { html = renderHelp(ctx); bind = () => bindHelp(ctx); }
  else if (path === '/watch/actions') { html = renderActions(ctx); bind = () => bindActions(ctx); }
  else if (path === '/watch/following') { html = renderFollowing(ctx); bind = () => bindFollowing(ctx); }
  else if (m) { html = renderEvent(ctx, m[1]); bind = () => bindEvent(ctx, m[1]); }
  else { html = shell(ctx, '<h1 class="w-h1">页面不存在</h1><p><a href="#/watch">返回邻里守望</a></p>'); bind = () => {}; }
  if (my !== gen) return; // 已有更新的渲染
  v.innerHTML = html;
  bindShell(ctx); bind();
}
