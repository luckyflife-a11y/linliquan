// 图片插在文字中间：正文里单独一行写 [图1]，第 1 张图就显示在那里。没写到的图片还是放在最后。
// 网站（app.js）和转发网页（tools/build_pages.mjs）共用，不碰页面和数据库。
const LINE = /^[ \t\u3000]*\[图[ \t]?([1-9])\][ \t\u3000]*$/gm;
export const picMark = (i) => `[图${i + 1}]`;
// 切成一段段：{ text } 是文字，{ pic } 是第几张图（从 0 数）。seen 记住已经放过的图，同一张只放一次
export function splitPics(content, count, seen = new Set()) {
  const s = String(content || ''), out = []; let last = 0;
  for (const m of s.matchAll(LINE)) {
    const i = +m[1] - 1; if (i >= count) continue;
    out.push({ text: s.slice(last, m.index) }); if (!seen.has(i)) out.push({ pic: i }); seen.add(i); last = m.index + m[0].length;
  }
  if (!last) return s ? [{ text: s }] : [];
  out.push({ text: s.slice(last) });
  return out.map((x) => ('pic' in x ? x : { text: x.text.replace(/^\s*\n|\s+$/g, '') })).filter((x) => 'pic' in x || x.text.trim());
}
// 列表、摘要、转发文字里不显示 [图1]
export const withoutPics = (content) => { const s = String(content || ''); return s.search(LINE) < 0 ? s : s.replace(LINE, '').replace(/\n{3,}/g, '\n\n').trim(); };
// 删掉第 i 张图：它的标记去掉，后面的编号往前移
export const dropPic = (content, i) => String(content || '').replace(LINE, (m, n) => (+n - 1 === i ? '' : +n - 1 > i ? picMark(+n - 2) : m)).replace(/\n{3,}/g, '\n\n');
// 把第 i 张图放到光标所在那一段的后面；原来放在别处的先拿掉
export function putPic(content, at, i) {
  let s = String(content || ''), p = Math.min(at ?? s.length, s.length);
  const old = [...s.matchAll(LINE)].find((m) => +m[1] - 1 === i);
  if (old) { const end = old.index + old[0].length; if (p > old.index) p = Math.max(old.index, p - old[0].length); s = s.slice(0, old.index) + s.slice(end); }
  const nl = s.indexOf('\n', p), cut = p === 0 ? 0 : nl < 0 ? s.length : nl, a = s.slice(0, cut).trimEnd(), b = s.slice(cut).trimStart(), mark = picMark(i);
  const text = [a, mark, b].filter(Boolean).join('\n\n').replace(/\n{3,}/g, '\n\n');
  return { text, at: (a ? a.length + 2 : 0) + mark.length };
}
