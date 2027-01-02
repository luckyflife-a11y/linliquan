// 轻度美颜：皮肤磨平一点、提亮、添一点气色。只改颜色，不改脸型和五官；全部在用户自己的设备里算。
import { blur } from './cutout.js?v=120';
const LEVEL = { 1: [0.62, 0.05, 0.010], 2: [0.95, 0.075, 0.018] }; // [磨皮, 提亮, 气色]
// 像不像皮肤，0 到 1；深浅肤色的色相差不多，所以看色相、不看亮度
export function skinOf(r, g, b) { const cb = 128 - 0.169 * r - 0.331 * g + 0.5 * b, cr = 128 + 0.5 * r - 0.419 * g - 0.081 * b, d = Math.hypot((cb - 106) / 24, (cr - 151) / 19); return Math.max(0, Math.min(1, (1.25 - d) * 2.5)); }
export function retouch(pic, level) {
  const [soft, light, rosy] = LEVEL[level], w = pic.width, h = pic.height, n = w * h, c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.drawImage(pic, 0, 0); const im = g.getImageData(0, 0, w, h), p = im.data, r = Math.max(3, Math.round(Math.max(w, h) / 110));
  const a = new Float32Array(n); let skin = new Float32Array(n); for (let i = 0; i < n; i++) { a[i] = p[i * 4 + 3] / 255; skin[i] = a[i] * skinOf(p[i * 4], p[i * 4 + 1], p[i * 4 + 2]); }
  skin = blur(skin, w, h, Math.max(1, r >> 2)); const wa = blur(a, w, h, r);
  for (let k = 0; k < 3; k++) { // 每个颜色各做一次：小的坑洼磨平，眉眼和轮廓这种大的明暗留住
    const v = new Float32Array(n), vv = new Float32Array(n); for (let i = 0; i < n; i++) { const t = p[i * 4 + k] / 255; v[i] = t * a[i]; vv[i] = t * t * a[i]; }
    const m = blur(v, w, h, r), s = blur(vv, w, h, r);
    for (let i = 0; i < n; i++) { const q = wa[i] || 1, mu = m[i] / q, va = Math.max(0, s[i] / q - mu * mu), e = va / (va + 0.0035); m[i] = e * a[i]; s[i] = mu * (1 - e) * a[i]; }
    const A = blur(m, w, h, r), B = blur(s, w, h, r);
    for (let i = 0; i < n; i++) { if (!a[i]) continue; const t = p[i * 4 + k] / 255, q = wa[i] || 1, z = skin[i]; let o = t + ((A[i] * t + B[i]) / q - t) * soft * z; o += light * (0.3 + 0.7 * z) * 4 * o * (1 - o) * 0.8 + (k === 0 ? rosy * z : 0); p[i * 4 + k] = Math.max(0, Math.min(255, o * 255 + 0.5)); }
  }
  g.putImageData(im, 0, 0); return c;
}
