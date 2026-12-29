// 活动海报：AI 只画底图，活动名称、时间、地点由这里写上去，所以不会有错别字
const W = 1080, H = 1620, PANEL = 290, PIC = H - PANEL, PAD = 78;
const SANS = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC",sans-serif', SERIF = `"Noto Serif SC","Songti SC","STSong",${SANS}`;
const WHY = { login: '登录已过期，请重新登录', title: '请先填写活动名称', user: '你今天的 5 张已经用完，明天再来画', site: '今天的免费名额用完了，明天再来，或先上传自己的图片', full: '今天的免费名额用完了，明天再来，或先上传自己的图片', ban: '你的账号暂时不能使用这个功能', busy: '这次没画成，请再试一次', setup: '画图功能还没准备好，请先上传自己的图片' };
export const posterWhy = (k) => WHY[k] || WHY.busy;

// 一行放不下就换行。英文单词尽量不拆开
export function wrapText(text, fits) {
  const parts = String(text).match(/[A-Za-z0-9'’&.,:;!?%$#@/+-]+|\s+|./gu) || [], lines = []; let cur = '';
  const push = () => { if (cur.trim()) lines.push(cur.trim()); cur = ''; };
  for (const p of parts) {
    if (fits(cur + p)) { cur += p; continue; }
    if (/^[，。！？、；：）》」』…,.!?;:)]$/.test(p)) { cur += p; continue; } // 标点不放在行首
    push(); if (fits(p)) { cur = p; continue; }
    for (const ch of p) { if (!fits(cur + ch)) push(); cur += ch; }
  }
  push(); return lines;
}
function lay(g, text, font, size, min, width, max) { // 先试一行，字缩得太小才换成两行、三行，避免最后一行只剩一个字
  const at = (s) => { g.font = font(s); return wrapText(text, (t) => g.measureText(t.trim()).width <= width); };
  for (let n = 1; n <= max; n++) for (let s = size, low = n === max ? min : Math.max(min, size * (n === 1 ? 0.8 : 0.68)); s >= low; s -= 2) { const lines = at(s); if (lines.length <= n) return { size: s, lines }; }
  const lines = at(min).slice(0, max); lines[max - 1] = lines[max - 1].slice(0, -1) + '…'; return { size: min, lines };
}
export const posterTime = (local) => { // local：2027-05-16T16:00
  const d = new Date(local); if (isNaN(d)) return ''; const h = d.getHours(), m = d.getMinutes();
  const part = h < 6 ? '凌晨' : h < 12 ? '上午' : h < 13 ? '中午' : h < 18 ? '下午' : '晚上';
  return `${d.getMonth() + 1}月${d.getDate()}日 周${'日一二三四五六'[d.getDay()]} ${part}${h % 12 || 12}:${String(m).padStart(2, '0')}`;
};
const toBytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
export const posterArt = (b64) => createImageBitmap(new Blob([toBytes(b64)], { type: b64.startsWith('iVBOR') ? 'image/png' : b64.startsWith('UklG') ? 'image/webp' : 'image/jpeg' }));

// 画出成品。art 是 AI 底图，T 把文字转成用户选的简体或繁体
export async function drawPoster(art, { title, type, at, loc, zone }, T = (s) => s) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  title = title || T('邻居活动');
  await Promise.race([document.fonts?.load(`900 100px "Noto Serif SC"`, title).catch(() => {}), new Promise((r) => setTimeout(r, 4000))]); // 字体下载不到就用手机自带的
  const k = Math.max(W / art.width, PIC / art.height), w = art.width * k, h = art.height * k;
  g.drawImage(art, (W - w) / 2, PIC - h, w, h);
  const t = lay(g, title, (s) => `900 ${s}px ${SERIF}`, 138, 76, W - PAD * 2, 3), lh = t.size * 1.2, y0 = 158;
  const end = y0 + lh * t.lines.length + 40, fade = g.createLinearGradient(0, 0, 0, end + 230); // 上方垫一层浅色，保证名称看得清
  fade.addColorStop(0, 'rgba(253,244,224,.96)'); fade.addColorStop(end / (end + 230), 'rgba(253,244,224,.84)'); fade.addColorStop(1, 'rgba(253,244,224,0)');
  g.fillStyle = fade; g.fillRect(0, 0, W, end + 230);
  g.textBaseline = 'top'; g.fillStyle = '#A84A12'; g.font = `700 40px ${SANS}`; g.fillText(T(type || '活动'), PAD, 86);
  g.fillStyle = '#17442F'; g.font = `900 ${t.size}px ${SERIF}`; t.lines.forEach((l, i) => g.fillText(l, PAD, y0 + lh * i));
  g.fillStyle = '#17634B'; g.fillRect(0, PIC, W, PANEL); g.fillStyle = '#fff';
  g.font = `700 54px ${SANS}`; const when = T(posterTime(at)); g.fillText(when, PAD, PIC + 40);
  if (zone) { const x = PAD + g.measureText(when).width + 20; g.font = `400 34px ${SANS}`; g.fillText(T(zone), x, PIC + 56); }
  if (loc) { const p = lay(g, loc, (s) => `400 ${s}px ${SANS}`, 40, 34, W - PAD * 2, 2); g.font = `400 ${p.size}px ${SANS}`; p.lines.forEach((l, i) => g.fillText(l, PAD, PIC + 116 + i * p.size * 1.3)); }
  g.font = `400 28px ${SANS}`; g.fillStyle = '#D5E7DE'; g.fillText(T('邻里圈 fongbee.com'), PAD, H - 54);
  g.textAlign = 'right'; g.fillText(T('插图由 AI 绘制'), W - PAD, H - 54);
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9)); if (!blob) throw new Error('海报没有生成');
  const f = new File([blob], 'poster.jpg', { type: 'image/jpeg' }); f.art = art; return f;
}
