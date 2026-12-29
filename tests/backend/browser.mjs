// 测试用的浏览器：手机尺寸、触摸，外部网站一律挡掉（只连本机测试后台）。
import { chromium, webkit } from 'playwright-core';
import { readFileSync } from 'node:fs';
const NM = process.env.NODE_MODULES || new URL('../../node_modules', import.meta.url).pathname;
let br;
export async function phone({ width = 390, height = 844, base = `http://127.0.0.1:${process.env.PORT || 8150}/`, hash = '#/', init, go = true, desktop = width > 800, state, geo, maps } = {}) {
  br ||= process.env.ENGINE === 'webkit' ? await webkit.launch() : await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const ctx = await br.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: !desktop, isMobile: !desktop, locale: 'zh-CN', timezoneId: 'America/Toronto', storageState: state, ...(geo && { geolocation: geo, permissions: ['geolocation', ...(process.env.ENGINE === 'webkit' ? [] : ['microphone'])] }) });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => (maps && /tile\.openstreetmap|photon/.test(r.request().url()) ? r.continue() : r.abort()));
  if (maps) await ctx.route(/photon\.komoot\.io\/reverse/, (r) => r.fulfill({ json: { features: [{ geometry: { coordinates: [-80.2482, 43.5448] }, properties: { name: 'Guelph Central Station', street: 'Carden Street', housenumber: '79', city: 'Guelph', state: 'Ontario', countrycode: 'CA' } }] } }));
  // 旧版本从外部网站加载程序库，测试时换成同版本的本地文件
  const lib = (f, extra = '') => (r) => r.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: readFileSync(`${NM}/${f}`, 'utf8') + extra });
  await ctx.route('https://cdn.jsdelivr.net/npm/@supabase/**', lib('@supabase/supabase-js/dist/umd/supabase.js', ';export const createClient = supabase.createClient;'));
  await ctx.route('https://cdn.jsdelivr.net/npm/opencc-js@**', (r) => lib('opencc-js/dist/umd/' + r.request().url().split('/').pop())(r));
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage(); page.setDefaultTimeout(8000); page.errors = []; page.asked = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('dialog', (d) => { page.asked.push(d.message()); d.accept(page.answer); });
  if (go) { await page.goto(base + hash); await page.waitForTimeout(700); }
  return page;
}
export const close = () => br?.close();
export const at = (p) => p.evaluate(() => decodeURIComponent(location.hash));
export const y = (p) => p.evaluate(() => Math.round(scrollY));
export const go = (p, h, t = 500) => p.evaluate((x) => { location.hash = x; }, h).then(() => p.waitForTimeout(t));
export const text = (p, s) => p.locator(s).first().innerText({ timeout: 1500 }).catch(() => '');
// 用真的登录表单登录（新旧界面都能用）
export async function login(p, name, pass = 'test-pass-123') {
  await go(p, '#/login', 400);
  await p.fill('#view input[type=email]', name + '@example.com'); await p.fill('#view input[type=password]', pass);
  await p.click('#jgo'); await p.waitForTimeout(900);
}
