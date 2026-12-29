// 邀请图片：上面是活动的图，下面写名称、时间、地点和二维码。发朋友圈、Instagram 用，因为这两个地方点不开网址
import { wrapText } from './poster.js?v=106';
const W = 1080, PANEL = 300, PAD = 60, QR = 212;
const SANS = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC",sans-serif';
const picH = (w, h) => Math.round(W * Math.min(1.5, Math.max(0.75, h / w))); // 图的高度：最高 2:3，加上下面正好是手机全屏的比例
function fit(g, text, font, size, min, width, max) {
  for (let s = size; ; s -= 2) {
    g.font = font(s); const lines = wrapText(text, (t) => g.measureText(t.trim()).width <= width);
    if (lines.length <= max || s <= min) { if (lines.length > max) { lines.length = max; lines[max - 1] = lines[max - 1].slice(0, -1) + '…'; } return { size: s, lines }; }
  }
}
function loadPic(src) { // 加一个参数，避免浏览器拿出以前存下的、不允许画进图里的那一份
  return new Promise((ok) => {
    const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => ok(null); setTimeout(() => ok(null), 10000);
    i.src = src + (src.includes('?') ? '&' : '?') + 'invite=1';
  });
}
function drawQR(g, url, x, y, size) {
  const q = window.qrcode(0, 'M'); q.addData(url); q.make(); const n = q.getModuleCount(), k = Math.floor(size / (n + 4)), o = Math.round((size - k * n) / 2);
  g.fillStyle = '#fff'; g.fillRect(x, y, size, size); g.fillStyle = '#111';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) g.fillRect(x + o + c * k, y + o + r * k, k, k);
}
// e: { title, type, when, where, image }，返回图片文件
export async function drawInvite(e, url, T = (s) => s) {
  const pic = e.image ? await loadPic(e.image) : null, H = pic ? picH(pic.width, pic.height) : 900;
  const c = document.createElement('canvas'); c.width = W; c.height = H + PANEL; const g = c.getContext('2d'); g.textBaseline = 'top';
  if (pic) { const k = Math.max(W / pic.width, H / pic.height), w = pic.width * k, h = pic.height * k; g.drawImage(pic, (W - w) / 2, (H - h) / 2, w, h); }
  else {
    g.fillStyle = '#FDF4E0'; g.fillRect(0, 0, W, H); g.fillStyle = '#A84A12'; g.font = `700 44px ${SANS}`; g.fillText(T(e.type || '活动'), PAD, 110);
    const t = fit(g, e.title, (s) => `800 ${s}px ${SANS}`, 120, 72, W - PAD * 2, 4); g.fillStyle = '#17442F'; g.font = `800 ${t.size}px ${SANS}`;
    t.lines.forEach((l, i) => g.fillText(l, PAD, 200 + i * t.size * 1.25));
  }
  g.fillStyle = '#17634B'; g.fillRect(0, H, W, PANEL); g.fillStyle = '#fff';
  const width = W - PAD * 2 - QR - 40; let y = H + 40;
  const put = (text, size, min, weight, max) => { const t = fit(g, text, (s) => `${weight} ${s}px ${SANS}`, size, min, width, max); g.font = `${weight} ${t.size}px ${SANS}`; t.lines.forEach((l) => { g.fillText(l, PAD, y); y += t.size * 1.3; }); y += 10; };
  put(pic ? e.title : T('邀请你参加'), 50, 38, 700, 1); put(e.when, 36, 28, 400, 1); put(e.where, 36, 28, 400, 1);
  g.fillStyle = '#D5E7DE'; g.font = `400 30px ${SANS}`; g.fillText(T('长按或扫二维码，看活动、报名'), PAD, H + PANEL - 70);
  drawQR(g, url, W - PAD - QR, H + (PANEL - QR) / 2, QR);
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9)); if (!blob) throw new Error('图片没有生成');
  return new File([blob], 'linliquan-event.jpg', { type: 'image/jpeg' });
}
