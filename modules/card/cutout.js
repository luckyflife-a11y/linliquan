// 自动抠人像。全部在用户自己的手机或电脑里算，照片不会上传。
// 用的是 Google MediaPipe（Apache-2.0）0.10.14 版；新版会向 Google 发送使用统计，所以不要升级。
const DIR = new URL('../../vendor/vision/', import.meta.url).href, MAX = 1280;
let tool = null;
export function warmUp() { // 第一次用要下载约 3MB，选了照片页就先准备
  return tool ||= (async () => {
    const [{ ImageSegmenter }, model] = await Promise.all([import(DIR + 'vision_bundle.mjs'), import(DIR + 'selfie_segmenter.js')]);
    return ImageSegmenter.createFromOptions({ wasmLoaderPath: DIR + 'vision_wasm_internal.js', wasmBinaryPath: DIR + 'vision_wasm_internal.wasm' },
      { baseOptions: { modelAssetBuffer: Uint8Array.from(atob(model.default), (c) => c.charCodeAt(0)), delegate: 'CPU' }, runningMode: 'IMAGE', outputConfidenceMasks: true, outputCategoryMask: false });
  })().catch((e) => { tool = null; throw e; });
}
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
export async function readPhoto(file) { // 缩到 1280 以内；手机照片的方向由浏览器摆正
  const url = URL.createObjectURL(file), im = new Image();
  try { im.src = url; await im.decode(); const k = Math.min(1, MAX / Math.max(im.naturalWidth, im.naturalHeight)), c = canvas(im.naturalWidth * k, im.naturalHeight * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c; } finally { URL.revokeObjectURL(url); }
}
// 方框平均，横竖各走一遍
export function blur(a, w, h, r) {
  const t = new Float32Array(a.length), o = new Float32Array(a.length);
  for (let y = 0; y < h; y++) { const q = y * w; let s = 0, n = 0; for (let x = 0; x < Math.min(r, w); x++) { s += a[q + x]; n++; } for (let x = 0; x < w; x++) { if (x + r < w) { s += a[q + x + r]; n++; } if (x - r - 1 >= 0) { s -= a[q + x - r - 1]; n--; } t[q + x] = s / n; } }
  for (let x = 0; x < w; x++) { let s = 0, n = 0; for (let y = 0; y < Math.min(r, h); y++) { s += t[y * w + x]; n++; } for (let y = 0; y < h; y++) { if (y + r < h) { s += t[(y + r) * w + x]; n++; } if (y - r - 1 >= 0) { s -= t[(y - r - 1) * w + x]; n--; } o[y * w + x] = s / n; } }
  return o;
}
// 让边缘贴着照片里真正的轮廓走（导向滤波）
function refine(mask, px, w, h) {
  const n = w * h, g = new Float32Array(n), gm = new Float32Array(n), gg = new Float32Array(n), r = Math.max(3, Math.round(Math.max(w, h) / 160));
  for (let i = 0; i < n; i++) { const v = (px[i * 4] * 0.3 + px[i * 4 + 1] * 0.59 + px[i * 4 + 2] * 0.11) / 255; g[i] = v; gm[i] = v * mask[i]; gg[i] = v * v; }
  const mg = blur(g, w, h, r), mm = blur(mask, w, h, r), a = blur(gm, w, h, r), b = blur(gg, w, h, r);
  for (let i = 0; i < n; i++) { const k = (a[i] - mg[i] * mm[i]) / (b[i] - mg[i] * mg[i] + 1e-3); a[i] = k; b[i] = mm[i] - k * mg[i]; }
  const ma = blur(a, w, h, r), mb = blur(b, w, h, r);
  for (let i = 0; i < n; i++) ma[i] = ma[i] * g[i] + mb[i];
  return ma;
}
// 去掉零碎的小块，只留人（合影里有几个人就留几个）
function keepBig(m, w, h) {
  const S = 6, W = Math.ceil(w / S), H = Math.ceil(h / S), id = new Int32Array(W * H), size = [0]; let top = 0;
  const on = (i) => m[Math.min(h - 1, ((i / W) | 0) * S) * w + Math.min(w - 1, (i % W) * S)] > 0.4;
  for (let i = 0; i < W * H; i++) { if (id[i] || !on(i)) continue; const k = size.length, st = [i]; let n = 0; id[i] = k;
    while (st.length) { const p = st.pop(), x = p % W; n++; for (const q of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W]) if (q >= 0 && q < W * H && !id[q] && on(q)) { id[q] = k; st.push(q); } }
    size.push(n); top = Math.max(top, n); }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (m[i] <= 0) continue; const X = (x / S) | 0, Y = (y / S) | 0; let ok = false;
    for (let b = -1; b < 2 && !ok; b++) for (let a = -1; a < 2; a++) { const p = (Y + b) * W + X + a; if (X + a >= 0 && X + a < W && p >= 0 && p < W * H && size[id[p]] > top * 0.08) { ok = true; break; } }
    if (!ok) m[i] = 0; }
}
// 返回 { pic: 抠好的人, edge: 带白边的人, foot: 人是不是连到照片底边 }；照片里没有人就返回 null
export async function cutOut(src) {
  const seg = await warmUp(), w = src.width, h = src.height, res = seg.segment(src), k = res.confidenceMasks[0], raw = new Float32Array(k.getAsFloat32Array()), mw = k.width, mh = k.height; res.close?.();
  let some = 0, sure = 0; for (const v of raw) if (v > 0.4) { some++; if (v > 0.9) sure++; }
  if (sure < some * 0.5) return null; // 风景、食物也会被认出一点点，但都很犹豫；真的有人时大部分都很肯定
  let mask = raw;
  if (mw !== w || mh !== h) { mask = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) mask[y * w + x] = raw[Math.min(mh - 1, (y * mh / h) | 0) * mw + Math.min(mw - 1, (x * mw / w) | 0)]; }
  const c = canvas(w, h), g = c.getContext('2d'); g.drawImage(src, 0, 0); const im = g.getImageData(0, 0, w, h), m = refine(mask, im.data, w, h);
  for (let i = 0; i < m.length; i++) { const v = Math.max(0, Math.min(1, (m[i] - 0.38) / 0.42)); m[i] = v * v * (3 - 2 * v); }
  keepBig(m, w, h);
  let x0 = w, y0 = h, x1 = -1, y1 = -1, sum = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, v = m[i]; im.data[i * 4 + 3] = Math.round(v * 255); if (v > 0.1) { sum++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  if (sum < w * h * 0.015) return null;
  g.putImageData(im, 0, 0);
  const pic = canvas(x1 - x0 + 1, y1 - y0 + 1); pic.getContext('2d').drawImage(c, -x0, -y0);
  return { pic, foot: y1 >= h - 4, left: x0 <= 3, right: x1 >= w - 4 };
}
export function whiteEdge(pic, t) { // 像贴纸一样的白边，宽 t
  const c = canvas(pic.width + t * 2, pic.height + t * 2), s = canvas(pic.width, pic.height), q = s.getContext('2d'), g = c.getContext('2d');
  q.drawImage(pic, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#fff'; q.fillRect(0, 0, s.width, s.height);
  for (let i = 0; i < 32; i++) { const a = i / 32 * Math.PI * 2; g.drawImage(s, t + Math.cos(a) * t, t + Math.sin(a) * t); }
  g.drawImage(pic, t, t); return c;
}
