// 把背景、人像、文字画成一张 1080 × 1440 的贺卡
import { wrapText } from '../poster.js?v=106';
export const W = 1080, H = 1440;
const PAD = 84, BACK = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif';
export const fontOf = (f, size) => `${f.w} ${size}px "${f.f}",${BACK}`;
const inked = { w: 'rgba(0,0,0,.55)', g: 'rgba(40,10,0,.6)', r: 'rgba(255,250,244,.85)', d: 'rgba(255,255,255,.8)' };
// 人像的大小和位置：x、y 是中心点，k 是相对合适大小的倍数
export function personBox(p, look) { const fit = Math.min((look.framed ? 640 : 860) / p.height, (look.framed ? 780 : 900) / p.width), s = fit * look.k; return { w: p.width * s, h: p.height * s, s }; }
export function homeOf(p, look) { const b = personBox(p, { ...look, k: 1 }); return { k: 1, x: look.upright ? W * 0.4 : W / 2, y: H - b.h / 2 - (look.framed ? 90 : look.foot ? -(look.rim || 0) * b.s - 2 : 50) }; }
const cover = (g, im) => { const k = Math.max(W / im.width, H / im.height), w = im.width * k, h = im.height * k; g.drawImage(im, (W - w) / 2, (H - h) / 2, w, h); };
function glow(g, tone, on, size) { g.shadowColor = on ? inked[tone] : 'transparent'; g.shadowBlur = on ? size : 0; g.shadowOffsetY = on && (tone === 'w' || tone === 'g') ? 3 : 0; }

// c：{ bg, person, look:{x,y,k,foot,framed,upright}, title, en, words, from, zh, enf, ink:[名,色], upright, brand }
export function drawCard(cv, c) {
  const g = cv.getContext('2d'); g.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); g.clearRect(0, 0, W, H);
  const [tone, color] = c.ink, light = tone === 'w' || tone === 'g';
  if (c.bg) cover(g, c.bg); else { g.fillStyle = '#17634B'; g.fillRect(0, 0, W, H); }
  const veil = g.createLinearGradient(0, 0, 0, 720), rgb = light ? '12,8,10' : '255,252,246'; // 文字后面垫一层，背景再花也看得清
  veil.addColorStop(0, `rgba(${rgb},${c.veil || (light ? 0.5 : 0.55)})`); veil.addColorStop(0.6, `rgba(${rgb},${(c.veil || (light ? 0.5 : 0.58)) * 0.72})`); veil.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = veil; g.fillRect(0, 0, W, 720);
  if (c.person) {
    const b = personBox(c.person, c.look), x = c.look.x - b.w / 2, y = c.look.y - b.h / 2; g.save();
    g.shadowColor = 'rgba(0,0,0,.38)'; g.shadowBlur = 34; g.shadowOffsetY = 10;
    if (c.look.framed) { const m = 20; g.fillStyle = '#fff'; g.fillRect(x - m, y - m, b.w + m * 2, b.h + m * 2); g.shadowColor = 'transparent'; }
    g.drawImage(c.person, x, y, b.w, b.h); g.restore();
  }
  g.fillStyle = color; g.textBaseline = 'alphabetic'; g.save();
  (c.upright ? vertical : across)(g, c, tone); g.restore();
  if (c.brand) { // 右下角的网站名：绿底白字，深浅背景上都看得清，微信里看小图也认得出
    g.font = `700 42px ${BACK}`; g.textAlign = 'left'; g.shadowColor = 'transparent'; g.shadowBlur = 0; const w = g.measureText(c.brand).width + 52, h = 72, x = W - w - 26, y = H - h - 26;
    g.fillStyle = 'rgba(23,99,75,.92)'; g.beginPath(); g.moveTo(x + h / 2, y); g.arcTo(x + w, y, x + w, y + h, h / 2); g.arcTo(x + w, y + h, x, y + h, h / 2); g.arcTo(x, y + h, x, y, h / 2); g.arcTo(x, y, x + w, y, h / 2); g.fill();
    g.fillStyle = '#fff'; g.fillText(c.brand, x + 26, y + 51);
  }
}
const shrink = (g, text, f, size, min, wide) => { for (let s = size; s > min; s -= 4) { g.font = fontOf(f, s); if (g.measureText(text).width <= wide) return s; } return min; };
// 一行放不下时，先在标点的地方换行，免得最后一行只剩两个字
function breakUp(text, fits) {
  const parts = text.match(/[^，。！？；]+[，。！？；]*/g) || [text]; if (fits(text) || parts.some((p) => !fits(p))) return wrapText(text, fits);
  let best = null; for (let m = 1; m < 1 << (parts.length - 1); m++) { const l = ['']; parts.forEach((p, i) => { l[l.length - 1] += p; if (m >> i & 1) l.push(''); }); if (!l.every(fits)) continue; const n = l.map((x) => x.length), score = l.length * 100 + Math.max(...n) - Math.min(...n); if (!best || score < best.score) best = { l, score }; }
  return best ? best.l : wrapText(text, fits);
}
/* c.veil：个别背景上半截太亮，要垫得更深 */
const write = (g, t, x, y) => { g.fillText(t, x, y); g.fillText(t, x, y); }; // 写两遍，阴影更实，花的背景上也看得清
function across(g, c, tone) { // 横排：都在上面居中
  const wide = W - PAD * 2; let y = 70; g.textAlign = 'center';
  if (c.title) { const s = shrink(g, c.title, c.zh, 190, 72, wide); g.font = fontOf(c.zh, s); glow(g, tone, true, 18); y += s * 0.95; g.fillText(c.title, W / 2, y); y += s * 0.16; }
  if (c.en) { const s = shrink(g, c.en, c.enf, 84 * c.enf.s, 34, wide); g.font = fontOf(c.enf, s); glow(g, tone, true, 12); y += s * 1.02; g.fillText(c.en, W / 2, y); y += s * 0.42; }
  const f = c.small;
  glow(g, tone, true, 10);
  if (c.words) { let s = 54, lines; for (; s >= 38; s -= 4) { g.font = fontOf(f, s); lines = c.words.split('\n').flatMap((t) => breakUp(t, (q) => g.measureText(q.trim()).width <= wide)); if (lines.length <= 3) break; } s = Math.max(s, 38); g.font = fontOf(f, s); y += 14; for (const l of lines.slice(0, 5)) { y += s * 1.34; write(g, l, W / 2, y); } }
  if (c.from) { const s = shrink(g, '—— ' + c.from, f, 46, 30, wide); g.font = fontOf(f, s); y += s * 1.6; g.textAlign = 'right'; write(g, '—— ' + c.from, W - PAD - 20, y); }
}
// 竖排：从右到左，标点放在格子右上角，英文和数字转过来写
const MARK = /[，。、；：！？,.!?;:]/, TURN = /[—…（）《》「」『』“”()~-]/;
function column(g, text, x, top, s, gap) {
  let y = top; g.textAlign = 'center';
  for (const t of text.match(/[A-Za-z0-9&'’]+|./gu) || []) {
    if (/^[A-Za-z0-9&'’]{2,}$/.test(t) || TURN.test(t)) { const w = g.measureText(t).width; g.save(); g.translate(x, y + w / 2 + s * 0.06); g.rotate(Math.PI / 2); g.fillText(t, 0, s * 0.35); g.restore(); y += w + s * 0.12; continue; }
    if (t === ' ') { y += s * 0.4; continue; }
    const dot = MARK.test(t); write(g, t, dot && !/[！？!?]/.test(t) ? x + s * 0.55 : x, y + s * (dot && !/[！？!?]/.test(t) ? 0.45 : 0.88)); y += s * (dot ? 0.62 : gap);
  }
  return y;
}
function vertical(g, c, tone) {
  const n = [...(c.title || '')].length, s = Math.min(176, 860 / Math.max(1, n)); let x = W - PAD - 88;
  if (c.title) { g.font = fontOf(c.zh, s); glow(g, tone, true, 18); column(g, c.title, x, 84, s, 1.1); x -= s / 2 + 66; }
  const f = c.small, z = 50; glow(g, tone, true, 10); g.font = fontOf(f, z);
  const cols = []; for (const line of (c.words || '').split('\n')) { let cur = ''; for (const p of line.match(/[^，。！？；,.!?;]+[，。！？；,.!?;]*/g) || []) { if (cur && (cur + p).length > 11) { cols.push(cur); cur = ''; } cur += p; while (cur.length > 13) { cols.push(cur.slice(0, 12)); cur = cur.slice(12); } } if (cur) cols.push(cur); }
  for (const l of cols.slice(0, 5)) { column(g, l, x, 96, z, 1.12); x -= z * 1.55; }
  if (c.from) column(g, c.from, x, 260, z, 1.12);
  if (c.en) { const room = x - z - PAD + 10; g.textAlign = 'left'; const words = c.en.split(' '); let e = 92 * c.enf.s, lines; for (; e > 36; e -= 4) { g.font = fontOf(c.enf, e); lines = wrapText(c.en, (q) => g.measureText(q.trim()).width <= room); if (lines.length <= 4 && words.every((q) => g.measureText(q).width <= room)) break; } let y = 84; glow(g, tone, true, 12); for (const l of lines || []) { y += e * 1.08; g.fillText(l, PAD - 20, y); } }
}
