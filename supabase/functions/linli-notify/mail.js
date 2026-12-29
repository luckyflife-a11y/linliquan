// 提醒邮件长什么样、汇总里放什么。只做文字和排版，不碰网络和数据库，方便测试。
import { areaName, provOf, metroOf } from './areas.js';
const SITE = 'https://fongbee.com/';
const NEWS = ['本地新闻', '安全提醒', '公共服务'];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cut = (s, n) => { const c = [...String(s ?? '').replace(/\s+/g, ' ').trim()]; return c.length > n ? c.slice(0, n - 1).join('') + '…' : c.join(''); };
const who = (s) => cut(s, 20) || '有邻居';
const titleOf = (p) => cut(p.title || String(p.content || '').trim().split('\n')[0], 40) || '新帖子';
const city = (v) => areaName(v).replace(/（.*）/, '');
const link = (h) => SITE + '#/' + h;

// ---------- 时间：按用户所在城市的当地时间 ----------
const TZ = { BC: 'America/Vancouver', WA: 'America/Vancouver', CA: 'America/Vancouver', OR: 'America/Vancouver', NV: 'America/Vancouver', AB: 'America/Edmonton', AZ: 'America/Phoenix', MB: 'America/Winnipeg', SK: 'America/Regina', IL: 'America/Winnipeg', TX: 'America/Winnipeg', NS: 'America/Halifax', HI: 'Pacific/Honolulu' };
export const zoneOf = (area) => TZ[provOf(area)] || 'America/Toronto';
function local(t, zone) {
  const o = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short', hour: '2-digit', hourCycle: 'h23' }).formatToParts(t).map((x) => [x.type, x.value]));
  return { day: `${o.year}-${o.month}-${o.day}`, week: o.weekday, hour: +o.hour };
}
// App：每天中午 12 点以后一次；邮件：每周六上午 10 点以后一封。晚上 8 点以后不发。
export function digestDue(via, area, lastAt, now = new Date()) {
  const zone = zoneOf(area), l = local(now, zone), last = lastAt ? new Date(lastAt) : null;
  if (l.hour >= 20) return false;
  if (via === 'push') return l.hour >= 12 && (!last || local(last, zone).day !== l.day);
  return l.week === 'Sat' && l.hour >= 10 && (!last || now - last > 6 * 864e5);
}
export const digestSince = (via, lastAt, now = new Date()) => new Date(Math.max(+now - (via === 'push' ? 26 * 36e5 : 7 * 864e5 + 36e5), lastAt ? +new Date(lastAt) : 0));

// 和首页一样：邻居的帖子看自己的城市，新闻看整个大城市圈。邻居的帖子排前面。
export function pickPosts(posts, area, me, blocked = new Set()) {
  const metro = metroOf(area), ok = posts.filter((p) => p.user_id !== me && !blocked.has(p.user_id) && !p.sold && !p.group_id);
  const isNews = (p) => NEWS.includes(p.topic), byNew = (a, b) => (a.created_at < b.created_at ? 1 : -1);
  return { talk: ok.filter((p) => !isNews(p) && p.neighborhood === area).sort(byNew), news: ok.filter((p) => isNews(p) && metro.includes(p.neighborhood)).sort((a, b) => (b.neighborhood === area) - (a.neighborhood === area) || byNew(a, b)) };
}
export function digestPush(area, { talk, news }) {
  const all = [...talk, ...news]; if (!all.length) return null;
  return { title: `${city(area)}今天有 ${all.length} 条新内容`, body: all.slice(0, 2).map((p) => cut(titleOf(p), 28)).join('；'), url: all.length === 1 ? `#/post/${all[0].id}` : '#/' };
}

// ---------- 邮件 ----------
const UNSUB = { dm: '私信邮件', act: '评论和互动邮件', new: '每周汇总邮件' };
export const unsubPage = (token, kind) => `${SITE}unsub.html?t=${token}&k=${kind}`;
function wrap({ hello, lead, body, button, url, token, kind, why }) {
  const btn = button ? `<p style="margin:24px 0 8px"><a href="${esc(url)}" style="display:inline-block;background:#106348;color:#ffffff;text-decoration:none;font-weight:600;font-size:17px;padding:12px 26px;border-radius:10px">${esc(button)}</a></p>` : '';
  return `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>邻里圈</title></head>
<body style="margin:0;background:#f7f6ef;color:#1d2a25;font-family:'PingFang SC','Microsoft YaHei',system-ui,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f6ef"><tr><td align="center" style="padding:20px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px"><tr><td style="padding:4px 4px 14px;font-size:20px;font-weight:700;color:#106348"><img src="${SITE}icons/icon-192.png" width="32" height="32" alt="" style="vertical-align:middle;border-radius:8px;margin-right:8px">邻里圈</td></tr>
<tr><td style="background:#ffffff;border:1px solid #e3e0d5;border-radius:14px;padding:24px 22px;font-size:17px;line-height:1.7">
<p style="margin:0 0 6px">${esc(hello)}</p><p style="margin:0 0 14px">${esc(lead)}</p>${body}${btn}</td></tr>
<tr><td style="padding:16px 6px;font-size:13.5px;line-height:1.7;color:#55605b">${esc(why)}<br><a href="${esc(unsubPage(token, kind))}" style="color:#55605b">不想再收到这类邮件，点这里退订</a> · <a href="${SITE}#/settings/notify" style="color:#55605b">提醒设置</a><br>邻里圈 · <a href="${SITE}" style="color:#55605b">fongbee.com</a> · hello@fongbee.ca</td></tr></table></td></tr></table></body></html>`;
}
const row = (href, a, b) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="padding:12px 0;border-top:1px solid #eceade"><a href="${esc(href)}" style="color:#1d2a25;text-decoration:none"><b>${esc(a)}</b>${b ? `<br><span style="color:#55605b;font-size:15.5px">${esc(b)}</span>` : ''}</a></td></tr></table>`;
const textFoot = (token, kind) => `\n\n退订这类邮件：${unsubPage(token, kind)}\n邻里圈 fongbee.com · hello@fongbee.ca`;

function actLine(x) {
  const t = x.title ? `「${cut(x.title, 24)}」` : '', n = who(x.who), said = cut(String(x.text || '').replace(/^回复 @[^：:\n]{1,20}：/, ''), 80);
  return { comment: [`${n} 评论了你的帖子${t}`, said, `post/${x.post}`], reply: [`${n} 回复了你的评论`, said, `post/${x.post}`], rsvp: [`${n} 报名了你的活动${t}`, '', `e/${x.event}`],
    group_request: [`${n} 申请加入你的小组${t}`, '', `g/${x.group}/manage`], group_approved: [`你已加入小组${t}`, '', `g/${x.group}`],
    claim_ok: [`你认领的商家${t}已通过审核`, '', `b/${x.biz}/edit`], claim_no: [`你对${t}的认领申请没有通过`, '如有疑问可以再提交一次', `b/${x.biz}`] }[x.type] || ['你有新的通知', '', 'notifications'];
}
export function unreadMail({ nickname, unsub_token: token, items }) {
  const dms = new Map(), lines = [];
  for (const x of items) if (x.type === 'dm') { const d = dms.get(x.actor) || { n: 0, who: x.who }; d.n++; dms.set(x.actor, d); }
  for (const [id, d] of dms) lines.push([`${who(d.who)} 给你发了${d.n > 1 ? ` ${d.n} 条` : ''}私信`, '为了保护隐私，私信内容请回到邻里圈查看', `messages/${id}`]);
  lines.push(...items.filter((x) => x.type !== 'dm').map(actLine));
  const n = items.length, one = lines.length === 1, kind = dms.size ? (dms.size === lines.length ? 'dm' : 'all') : 'act', shown = lines.slice(0, 10);
  const subject = one ? lines[0][0] : `你有 ${n} 条新消息`, url = one ? link(lines[0][2]) : link(kind === 'dm' ? 'messages' : 'notifications');
  const hello = `${cut(nickname, 20) || '邻居'}，你好：`, lead = one ? '你在邻里圈有一条还没看的消息。' : `你在邻里圈有 ${n} 条还没看的消息。`;
  if (one && dms.size && n > 1) shown[0][1] = '为了保护隐私，私信内容请回到邻里圈查看';
  return { subject, kind, html: wrap({ hello, lead: one && n > 1 ? `你在邻里圈有 ${n} 条还没看的私信。` : lead, body: shown.map(([a, b, h]) => row(link(h), a, b)).join('') + (lines.length > 10 ? `<p style="color:#55605b">还有 ${lines.length - 10} 条，回到邻里圈查看。</p>` : ''), button: one && dms.size ? '查看私信' : '去看看', url, token, kind, why: '你收到这封邮件，是因为邻里圈有人联系你，而你还没有看到。' }),
    text: `${hello}\n${lead}\n\n` + shown.map(([a, b, h]) => `${a}${b ? `\n${b}` : ''}\n${link(h)}`).join('\n\n') + textFoot(token, kind) };
}
export function digestMail({ nickname, neighborhood, unsub_token: token }, { talk, news }, events = []) {
  if (!talk.length && !news.length && !events.length) return null;
  const c = city(neighborhood), zone = zoneOf(neighborhood), when = (t) => new Intl.DateTimeFormat('zh-CN', { timeZone: zone, month: 'long', day: 'numeric', weekday: 'short', hour: 'numeric', minute: '2-digit', hourCycle: 'h23' }).format(new Date(t));
  const secs = [['邻居在聊', talk.slice(0, 5).map((p) => [`post/${p.id}`, titleOf(p), p.title && cut(p.content, 60) !== cut(p.title, 60) ? cut(p.content, 60) : ''])], ['近期活动', events.slice(0, 3).map((e) => [`e/${e.id}`, cut(e.title, 40), when(e.starts_at)])], ['本地新闻', news.slice(0, 5).map((p) => [`post/${p.id}`, titleOf(p), ''])]].filter((s) => s[1].length);
  const hello = `${cut(nickname, 20) || '邻居'}，你好：`, lead = `这是${c}这一周的新鲜事。`;
  return { subject: `${c}这一周：${cut(secs[0][1][0][1], 30)}`, kind: 'new', html: wrap({ hello, lead, body: secs.map(([h, l]) => `<h2 style="font-size:18px;color:#123f32;margin:20px 0 6px">${h}</h2>` + l.map(([u, a, b]) => row(link(u), a, b)).join('')).join(''), button: '打开邻里圈看更多', url: SITE, token, kind: 'new', why: '每周最多一封，只有你所在城市的内容。' }),
    text: `${hello}\n${lead}\n\n` + secs.map(([h, l]) => `【${h}】\n` + l.map(([u, a]) => `${a}\n${link(u)}`).join('\n')).join('\n\n') + textFoot(token, 'new') };
}
