// 信息流、评论、发帖用到的纯计算（不碰页面和数据库，方便测试）。
import { withoutVideos } from './video.js?v=116';
export const LOCAL_TOPICS = ['本地新闻', '安全提醒', '公共服务', '全国新闻', '国际新闻'];
export const isNews = (p) => LOCAL_TOPICS.includes(p?.topic);
const DAY = 864e5;
const at = (p) => new Date(p.created_at).getTime();

// 「全国和国际新闻」账号的帖子地区是「全国」
export const isNational = (p) => p?.neighborhood === '全国';
const byTime = (a, b) => at(b) - at(a);
// 本地新闻优先：每 2 条本地新闻穿插 1 条全国/国际新闻，各自从新到旧（joel 01-02：全国国际太多时本地新闻看不到）
export function mixLocal(list) {
  const loc = list.filter((p) => !isNational(p)).sort(byTime), nat = list.filter(isNational).sort(byTime), out = [];
  while (loc.length || nat.length) { out.push(...loc.splice(0, 2)); if (nat.length) out.push(nat.shift()); }
  return out;
}

// 首页“推荐”：最上面是最新的新闻（本地 24 小时内、全国国际 6 小时内，本地优先穿插，最多 6 条）；
// 接着邻居自己发的内容，每 3 条邻居内容穿插 1 条新闻（也是本地优先）。
// 超过 30 天的旧内容不再优先，和剩下的新闻一起按时间排。
const BREAKING = 6 * 36e5, TOP = 6;
export function blendHome(posts, { now = Date.now(), topics = [], topicCat = {} } = {}) {
  const liked = (p) => topics.includes(p.topic) || topics.some((t) => topicCat[t] === p.category);
  const weight = (p) => at(p) + (liked(p) ? DAY : 0);
  const top = mixLocal(posts.filter((p) => isNews(p) && now - at(p) <= (isNational(p) ? BREAKING : DAY))).slice(0, TOP);
  posts = posts.filter((p) => !top.includes(p));
  const fresh = posts.filter((p) => !isNews(p) && now - at(p) <= 30 * DAY).sort((a, b) => weight(b) - weight(a));
  const rest = posts.filter((p) => !fresh.includes(p)).sort(byTime);
  const news = mixLocal(rest.filter((p) => isNews(p) && now - at(p) <= 7 * DAY));
  const out = [];
  fresh.forEach((p, i) => { out.push(p); if (i % 3 === 2 && news.length) out.push(news.shift()); });
  out.push(...news);
  return top.concat(out, rest.filter((p) => !out.includes(p)));
}

// 热门：回应 1 分、评论 2 分，同分看时间
export const hotScore = (p) => (p.linli_reactions?.length || 0) + 2 * (p.linli_comments?.[0]?.count || 0);
export const byHot = (a, b) => hotScore(b) - hotScore(a) || at(b) - at(a);

// 早期的回复没有记下“回复哪一条”，用文字开头的“回复 @昵称：”来表示。新的回复用 parent_id
const REPLY = /^(?:回复|回覆)\s?@([^：:\n]{1,20})[：:]\s*/;
export function parseReply(content) {
  const m = String(content || '').match(REPLY);
  return m ? { to: m[1].trim(), text: content.slice(m[0].length) } : { to: '', text: String(content || '') };
}
export const replyPrefix = (nickname) => `回复 @${String(nickname || '邻居').replace(/[：:\n]/g, ' ').slice(0, 20)}：`;
// list 按时间从早到晚。有 parent_id 的放到那一串下面；老的回复按昵称找最近一条；找不到就当普通评论显示
export function threadComments(list, nameOf = (c) => c.linli_profiles?.nickname || '邻居') {
  const roots = [], lastRoot = new Map(), byId = new Map();
  for (const c of list) {
    const old = parseReply(c.content), up = c.parent_id && byId.get(c.parent_id);
    const root = up ? up.root : old.to && lastRoot.get(old.to);
    const node = { c, to: up ? nameOf(up.node.c) : old.to, text: old.text };
    if (root) root.replies.push(node); else roots.push(Object.assign(node, { replies: [] }));
    byId.set(c.id, { node, root: root || node }); lastRoot.set(nameOf(c), root || node);
  }
  return roots;
}

// 标题没填时，从正文第一句取一个（数据库要求帖子必须有标题）
export function deriveTitle(content, max = 40) {
  const text = withoutVideos(content).trim(); if (!text && content) return '分享一个视频'; // 只贴了视频网址，没写字
  const line = text.split('\n')[0].trim();
  const m = line.match(/^.{4,}?[。！？!?；;]/), s = (m ? m[0].replace(/[。；;]$/, '') : line).trim();
  const ch = [...s];
  return ch.length > max ? ch.slice(0, max - 1).join('') + '…' : s;
}
// 标题只是正文开头的重复时，页面上不再显示一遍
export function titleRepeats(title, content) {
  const t = String(title || '').replace(/…$/, '').trim();
  return !!t && String(content || '').trim().startsWith(t);
}

// 新上传的图片把宽高写在文件名里（…_1200x900.jpg），页面能提前留好位置，不会跳动
export function imgRatio(url, fallback = 0) {
  const m = String(url || '').match(/_(\d{2,5})x(\d{2,5})(?:_s)?\.(?:jpe?g|gif|png|webp)(?:$|[?#])/i);
  return m && +m[2] ? +m[1] / +m[2] : fallback;
}
// 名字以 _s.jpg 结尾的照片，旁边另存了一张小图，列表里用小图
export const thumb = (url) => String(url || '').replace(/_s\.jpg$/, '_s.sm.jpg');
export const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

// 瀑布流：下一张卡片放进目前最矮的一列。heights 会被更新，方便继续加载时接着排
export function placeInColumns(items, heights, heightOf) {
  return items.map((it) => { const i = heights.indexOf(Math.min(...heights)); heights[i] += heightOf(it); return i; });
}

// 登录前想做的事：半小时内登录就接着做，超时作废
export const PENDING_MS = 30 * 6e4;
export function readPending(raw, now = Date.now()) {
  try {
    const p = JSON.parse(raw || 'null');
    return p && typeof p.path === 'string' && p.path.startsWith('/') && now - p.t < PENDING_MS && now >= p.t - 6e4 ? p : null;
  } catch { return null; }
}

// 发到小红书的文字：小红书不让留网址和电话，先去掉
export const noContact = (s) => String(s || '').replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '$1').replace(/https?:\/\/[^\s，。；、）)]+/g, '').replace(/((电话|手机|联系方式)(是|号码)?[:： ]*)?(\+?1[ .-]?)?\(?\b\d{3}\)?[ .-]\d{3}[ .-]?\d{4}\b/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
export const noteText = (n) => [n.title, [n.price, ...(n.facts || [])].filter(Boolean).join('\n'), n.text, [...new Set((n.tags || []).filter(Boolean).map((t) => '#' + t.replace(/（.*?）|[\s·&]/g, '')))].join(' ')].filter(Boolean).join('\n\n');
