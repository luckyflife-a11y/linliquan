// 帖子里的 YouTube 视频：直接贴网址就能在帖子里播放。
// [文字](网址) 写法仍然只是链接：每天的新闻用这种写法放媒体视频，只跳转、不嵌入。
// 网站（app.js）和转发网页（tools/build_pages.mjs）共用，不碰页面和数据库。
const URL_RE = /https?:\/\/[\w\-./?=&%#~+:;@!,$]+|(?<![\w/.@-])(?:(?:www|m|music)\.)?(?:youtube\.com|youtu\.be)\/[\w\-./?=&%#~+:;@!,]+/gi;
export const MAX_VIDEOS = 3; // 一条帖子最多放几个播放器，多出来的还是链接

const seconds = (t) => { const m = String(t || '').match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/i); return m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0; };
// 认出视频编号；频道、播放列表、搜索页这些不是单个视频，返回 null
export function parseYouTube(raw) {
  let u; try { u = new URL(/^https?:/i.test(raw) ? raw : 'https://' + raw); } catch { return null; }
  const host = u.hostname.toLowerCase().replace(/^(www|m|music)\./, ''), seg = u.pathname.split('/').filter(Boolean);
  let id = null;
  if (host === 'youtu.be') id = seg[0];
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') id = seg[0] === 'watch' ? u.searchParams.get('v') : ['shorts', 'live', 'embed', 'v'].includes(seg[0]) ? seg[1] : null;
  if (!/^[\w-]{11}$/.test(id || '')) return null;
  return { id, start: seconds(u.searchParams.get('t') || u.searchParams.get('start')), tall: seg[0] === 'shorts' };
}
// 把正文切成一段段：{ text } 是文字，{ video } 是要放播放器的地方
export function splitVideos(content) {
  const s = String(content || ''), out = [], seen = new Set(); let last = 0;
  const labels = [...s.matchAll(/\[[^\]\n]{1,80}\]\(https?:\/\/[^)\s]+\)/g)].map((m) => [m.index, m.index + m[0].length]);
  for (const m of s.matchAll(URL_RE)) {
    if (labels.some(([a, b]) => m.index >= a && m.index < b)) continue;
    const url = m[0].replace(/[.,;:!?]+$/, ''), v = parseYouTube(url);
    if (!v || seen.size >= MAX_VIDEOS || seen.has(v.id)) continue;
    seen.add(v.id); out.push({ text: s.slice(last, m.index) }, { video: v }); last = m.index + url.length;
  }
  out.push({ text: s.slice(last) });
  if (!seen.size) return s ? [{ text: s }] : [];
  return out.map((x, i) => (x.video ? x : { text: (i ? x.text.replace(/^[。，、；,.;]+/, '') : x.text).trim() })).filter((x) => x.video || x.text);
}
export const videosIn = (content) => splitVideos(content).filter((x) => x.video).map((x) => x.video);
export const withoutVideos = (content) => { const p = splitVideos(content); return p.some((x) => x.video) ? p.filter((x) => x.text).map((x) => x.text).join('\n') : String(content || ''); };

// 编号只含字母、数字、- 和 _，可以直接放进网页
export const videoThumb = (v) => `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`;
export const videoPage = (v) => `https://www.youtube.com/${v.tall ? `shorts/${v.id}` : `watch?v=${v.id}${v.start ? `&amp;t=${v.start}s` : ''}`}`;
// referrerpolicy 不能去掉：YouTube 看不到是哪个网站在播放，就会报“错误 153”
export const playerHTML = (v, { autoplay = false } = {}) => `<iframe src="https://www.youtube-nocookie.com/embed/${v.id}?playsinline=1&amp;rel=0${v.start ? `&amp;start=${v.start}` : ''}${autoplay ? '&amp;autoplay=1' : ''}" title="YouTube 视频" ${autoplay ? '' : 'loading="lazy" '}referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>`;
// 详情页和转发网页：直接放播放器，点一下就播放
export const videoHTML = (v) => `<div class="yt-w"><div class="yt${v.tall ? ' tall' : ''}">${playerHTML(v)}</div><a class="yt-out" href="${videoPage(v)}" target="_blank" rel="noopener nofollow ugc">在 YouTube 打开 ›</a></div>`;
// 列表里：先只放封面，点了才加载播放器，翻列表不会变慢
export const coverHTML = (v) => `<div class="yt${v.tall ? ' tall' : ''}" data-yt="${v.id}" data-start="${v.start}"><button type="button" class="yt-b" aria-label="播放视频"><img src="${videoThumb(v)}" alt="" loading="lazy" decoding="async"><i class="yt-p" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.2v13.6L19 12z"/></svg></i></button></div>`;
export const VIDEO_CSS = `.yt{position:relative;aspect-ratio:16/9;width:100%;margin-top:10px;border-radius:12px;overflow:hidden;background:#17221d}
.yt.tall{aspect-ratio:9/16;width:min(100%,300px)}
.yt iframe{position:absolute;inset:0;width:100%;height:100%;border:0;display:block}
.yt-w{margin:0 0 14px}.yt-out{display:inline-block;padding:8px 0;font-size:16px}`;
