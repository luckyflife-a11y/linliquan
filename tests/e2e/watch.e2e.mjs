// 浏览器端验收脚本（Playwright）。不在生产运行；Supabase 接口被拦截为空数据或超时。
// 用法：BASE=http://127.0.0.1:8080/linliquan/ SUPA_ESM=/path/supabase.esm.js OPENCC_DIR=/path/opencc-js/dist/umd SHOTS=/out node tests/e2e/watch.e2e.mjs
import { chromium } from 'playwright';
import { readFileSync, mkdirSync } from 'node:fs';

const BASE = process.env.BASE, SHOTS = process.env.SHOTS || '/tmp/shots';
mkdirSync(SHOTS, { recursive: true });
const SUPA = readFileSync(process.env.SUPA_ESM, 'utf8');
const OCC = (f) => readFileSync(`${process.env.OPENCC_DIR}/${f}`, 'utf8');
const results = []; const errors = [];
const ok = (name, cond, extra = '') => { results.push([cond ? 'PASS' : 'FAIL', name, extra]); };

const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });

async function newPage({ width = 1440, height = 900, js = true, supa = 'empty', lang, watchOff = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, javaScriptEnabled: js, deviceScaleFactor: 1 });
  await ctx.route('https://cdn.jsdelivr.net/npm/@supabase/**', (r) => r.fulfill({ body: SUPA, contentType: 'text/javascript' }));
  await ctx.route('https://cdn.jsdelivr.net/npm/opencc-js@*/dist/umd/full.js', (r) => r.fulfill({ body: OCC('full.js'), contentType: 'text/javascript' }));
  await ctx.route('https://cdn.jsdelivr.net/npm/opencc-js@*/dist/umd/t2cn.js', (r) => r.fulfill({ body: OCC('t2cn.js'), contentType: 'text/javascript' }));
  await ctx.route(/supabase\.co/, (r) => {
    if (supa === 'hang') return; // 永不返回，模拟超时
    const u = r.request().url();
    if (u.includes('/auth/')) return r.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
    if (u.includes('linli_settings')) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(watchOff ? [] : [{ key: 'watch_enabled', value: true }]) });
    return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'content-range': '0-0/0' }, body: '[]' });
  });
  await ctx.route(/images\.unsplash\.com|fonts\.(googleapis|gstatic)\.com|nominatim|open-meteo/, (r) => r.abort());
  if (watchOff) await ctx.addInitScript(() => localStorage.setItem('watch.demo', '0')); // 模拟正式网站（非演示）
  if (lang) await ctx.addInitScript((l) => localStorage.setItem('lang', l), lang);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${page.url()} :: ${e.message}`));
  page.on('dialog', (d) => d.accept('演示原因：主办方公告取消'));
  return { ctx, page };
}
const go = async (page, hash) => { await page.goto(BASE + hash); await page.waitForTimeout(700); };
const text = (page) => page.locator('#view').innerText();
const noOverflow = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

// 1. 访客进入守望首页
{
  const { ctx, page } = await newPage();
  await go(page, '#/watch');
  const t = await text(page);
  ok('访客可进入 #/watch', t.includes('紧急危险，请立即拨打 911'));
  const order = await page.evaluate(() => [...document.querySelectorAll('.watch .w-sos h2, .watch .w-entry .w-card b')].map((e) => e.textContent.trim()));
  ok('首屏顺序：紧急提示 → 我需要帮助 → 查看已核实事件 → 我想提供帮助', order.join('|') === '紧急危险，请立即拨打 911|我需要帮助|查看已核实事件|我想提供帮助', order.join('|'));
  ok('911 是 tel: 链接且号码可见', await page.locator('.watch a[href="tel:911"]').count() > 0);
  ok('守望页面无广告卡片', await page.locator('.feed-ad, .promo').filter({ visible: true }).count() === 0);
  ok('左侧导航有“邻里守望”', await page.locator('#leftnav a[href="#/watch"]').count() === 1);
  ok('顶栏“紧急帮助”入口可见', await page.locator('#sosLink').isVisible());
  await page.screenshot({ path: `${SHOTS}/守望首页-电脑1440.jpg`, type: 'jpeg', quality: 70, fullPage: false });
  await page.screenshot({ path: `${SHOTS}/守望首页-电脑1440-整页.jpg`, type: 'jpeg', quality: 60, fullPage: true });
  // 已核实事件 & 草稿直链
  await go(page, '#/watch/events/demo-nyc-1');
  const e = await text(page);
  ok('事件专题显示发生地、核实状态、来源', e.includes('发生地') && e.includes('核实状态') && e.includes('原始来源'));
  ok('时间线按来源分栏', ['官方信息', '媒体报道', '家属授权声明', '政府回应'].every((x) => e.includes(x)));
  ok('未核实指控不公开', !e.includes('知道嫌疑人身份'));
  ok('政府回应追踪表显示“尚无公开回应”', e.includes('尚无公开回应'));
  ok('跨时区活动同时显示举办地时间', e.includes('东部时间') || e.includes('美东时间'));
  const ext = await page.locator('.watch a[target=_blank]').first().getAttribute('rel');
  ok('外链 noopener noreferrer', ext === 'noopener noreferrer');
  await page.screenshot({ path: `${SHOTS}/事件专题-电脑1440.jpg`, type: 'jpeg', quality: 70, fullPage: true });
  await go(page, '#/watch/events/demo-draft-1');
  ok('待审事件直链不泄露', (await text(page)).includes('找不到这个事件') && !(await text(page)).includes('校园欺凌'));
  await ctx.close();
}

// 2. 求助目录：选国家州省、分类、回退
{
  const { ctx, page } = await newPage();
  await go(page, '#/watch/help');
  await page.check('input[name=country][value=CA]'); await page.waitForTimeout(300);
  await page.selectOption('select[name=region]', 'ON'); await page.waitForTimeout(300);
  let t = await text(page);
  ok('选安省后优先显示安省服务', t.indexOf('安大略省的服务') > -1 && t.indexOf('安大略法律援助') < t.indexOf('加拿大全国目录'));
  ok('URL 不含地区或求助关键词', !page.url().includes('ON') && page.url().endsWith('#/watch/help'));
  await page.check('input[name=country][value=US]'); await page.waitForTimeout(300);
  await page.selectOption('select[name=region]', 'AK'); await page.waitForTimeout(300);
  t = await text(page);
  ok('无本地条目时回退全国目录并说明', t.includes('暂时还没有收录') && t.includes('美国全国目录'));
  await page.click('[data-c=elder]'); await page.waitForTimeout(300);
  t = await text(page);
  ok('按“长者”分类筛选', t.includes('全国长者诈骗热线') && !t.includes('988 自杀与危机生命线'));
  ok('未知信息显示“请向机构确认”', t.includes('请向机构确认'));
  await page.screenshot({ path: `${SHOTS}/求助目录-电脑1440.jpg`, type: 'jpeg', quality: 70, fullPage: true });
  await ctx.close();
}

// 3. afterLogin 存在时仍可直达帮助页；私有页未登录去登录页
{
  const { ctx, page } = await newPage();
  await go(page, '#/');
  await page.evaluate(() => sessionStorage.setItem('afterLogin', '/biz/claim'));
  await go(page, '#/watch/help');
  ok('存在 afterLogin 时访问帮助页不被拦截', page.url().endsWith('#/watch/help') && (await text(page)).includes('找法律与受害者援助'));
  ok('afterLogin 没被消费', (await page.evaluate(() => sessionStorage.getItem('afterLogin'))) === '/biz/claim');
  await page.evaluate(() => { sessionStorage.removeItem('afterLogin'); sessionStorage.setItem('watch.demoActor', 'visitor'); });
  await go(page, '#/watch/following');
  ok('未登录访问“我的关注”被引导去登录', page.url().endsWith('#/login'));
  ok('登录后会回到“我的关注”', (await page.evaluate(() => sessionStorage.getItem('afterLogin'))) === '/watch/following');
  await ctx.close();
}

// 4. 跨境订阅：只关注多伦多 → 收到活动取消，不自动订阅纽约事件
{
  const { ctx, page } = await newPage();
  await go(page, '#/watch');
  await page.evaluate(() => { localStorage.removeItem('watch.demo.v1'); sessionStorage.setItem('watch.demoActor', 'resA'); });
  await page.reload(); await page.waitForTimeout(600);
  await go(page, '#/watch/following');
  await page.selectOption('#wFollowRegion select[name=c]', 'CA'); await page.waitForTimeout(250);
  await page.selectOption('#wFollowRegion select[name=r]', 'ON'); await page.waitForTimeout(250);
  await page.selectOption('#wFollowRegion select[name=city]', 'CA-ON-toronto');
  await page.click('#wAddRegion'); await page.waitForTimeout(300);
  ok('居民 A 关注了多伦多', (await text(page)).includes('地区：多伦多'));
  // 切换为编辑，取消多伦多活动
  await page.evaluate(() => sessionStorage.setItem('watch.demoActor', 'editor'));
  await go(page, '#/admin/watch');
  ok('编辑可进入审核后台', (await text(page)).includes('守望审核后台') && (await text(page)).includes('待审'));
  await page.screenshot({ path: `${SHOTS}/审核后台-电脑1440.jpg`, type: 'jpeg', quality: 70, fullPage: false });
  await page.locator('[data-act=a1] [data-cancel]').click(); await page.waitForTimeout(400);
  // 编辑不能批准自己提交的待审事件
  await page.locator('.w-adm-ev[data-id=demo-draft-1] [data-do=approve]').click(); await page.waitForTimeout(300);
  ok('提交人不能复核自己（提示出现）', (await page.locator('#toast').innerText()).includes('复核'));
  // 复核人 1 批准 → 仍待审（涉及未成年人）
  await page.evaluate(() => sessionStorage.setItem('watch.demoActor', 'rev1'));
  await go(page, '#/admin/watch');
  await page.locator('.w-adm-ev[data-id=demo-draft-1] [data-do=approve]').click(); await page.waitForTimeout(300);
  ok('涉及未成年人：一位复核人批准后仍待审', (await page.locator('.w-adm-ev[data-id=demo-draft-1]').innerText()).includes('待审'));
  // 回到居民 A
  await page.evaluate(() => sessionStorage.setItem('watch.demoActor', 'resA'));
  await go(page, '#/watch/following');
  const t = await text(page);
  ok('居民 A 收到多伦多活动取消通知', t.includes('声援活动已取消'));
  ok('居民 A 没有被自动关注纽约事件', !t.includes('纽约市一名长者'));
  await page.screenshot({ path: `${SHOTS}/我的关注-电脑1440.jpg`, type: 'jpeg', quality: 70, fullPage: true });
  await go(page, '#/watch/actions');
  ok('活动页显示“已取消”', (await text(page)).includes('已取消'));
  await page.screenshot({ path: `${SHOTS}/提供帮助-电脑1440.jpg`, type: 'jpeg', quality: 70, fullPage: true });
  // 来回切换 3 次，无重复渲染/广告/残留
  for (let i = 0; i < 3; i++) { await go(page, '#/watch'); await go(page, '#/c/二手'); await go(page, '#/watch/help'); }
  ok('来回切换 3 次后守望页只有一个紧急提示', await page.locator('.w-sos').count() === 1);
  ok('来回切换后无广告残留', await page.locator('#view .feed-ad').count() === 0);
  await ctx.close();
}

// 5. 手机 390 / 320
for (const w of [390, 320]) {
  const { ctx, page } = await newPage({ width: w, height: 844 });
  await go(page, '#/');
  ok(`${w}px 首页可见守望入口（无需滚动）`, await page.locator('.hood-sos').isVisible() && (await page.locator('.hood-sos').boundingBox()).y < 844);
  if (w === 390) await page.screenshot({ path: `${SHOTS}/首页-手机390.jpg`, type: 'jpeg', quality: 70 });
  ok(`${w}px 首页无横向溢出`, await noOverflow(page));
  for (const [h, n] of [['#/watch', '守望首页'], ['#/watch/help', '求助目录'], ['#/watch/events/demo-nyc-1', '事件专题'], ['#/watch/actions', '提供帮助']]) {
    await go(page, h);
    ok(`${w}px ${n}无横向溢出`, await noOverflow(page));
    if (w === 390) await page.screenshot({ path: `${SHOTS}/${n}-手机390.jpg`, type: 'jpeg', quality: 70, fullPage: n !== '守望首页' });
  }
  await go(page, '#/watch');
  const box = await page.locator('.w-call').boundingBox();
  ok(`${w}px 拨号按钮至少 44×44`, box.width >= 44 && box.height >= 44);
  ok(`${w}px 拨号按钮在首屏内`, box.y + box.height <= 844);
  await ctx.close();
}

// 6. 繁体
{
  const { ctx, page } = await newPage({ lang: 'zh-TW' });
  await go(page, '#/watch/help'); await page.waitForTimeout(800);
  const t = await text(page);
  ok('繁体：守望页面正确转换', t.includes('找法律與受害者援助') || t.includes('法律與受害者'), t.slice(0, 40));
  await page.screenshot({ path: `${SHOTS}/求助目录-繁体-电脑1440.jpg`, type: 'jpeg', quality: 70 });
  await ctx.close();
}

// 7. Supabase 超时仍能打开守望页
{
  const { ctx, page } = await newPage({ supa: 'hang', watchOff: true });
  await page.goto(BASE + '#/'); await page.waitForTimeout(6500);
  ok('数据服务超时时首页仍能打开（守望按“关闭”处理）', (await page.locator('body').innerText()).length > 50 && await page.locator('.hood-sos').count() === 0);
  await ctx.close();
}

// 8. 禁用 JS：静态帮助页
{
  const { ctx, page } = await newPage({ js: false });
  await page.goto(BASE + 'help.html');
  const t = await page.locator('body').innerText();
  ok('禁用 JS：静态求助页可读且含 911', t.includes('911') && t.includes('Legal Aid Ontario'));
  await page.goto(BASE);
  ok('禁用 JS：读不到开关时不显示守望入口', !(await page.locator('#sosLink').isVisible()));
  await page.goto(BASE + 'help-tw.html');
  ok('静态繁体求助页', (await page.locator('body').innerText()).includes('緊急'));
  await ctx.close();
}

// 9. 回归：原有页面（数据接口返回空）不报错
{
  const { ctx, page } = await newPage();
  for (const h of ['#/', '#/login', '#/forgot', '#/c/二手', '#/c/商家推荐', '#/events', '#/business', '#/rules', '#/t/安全提醒']) {
    const before = errors.length; await go(page, h);
    ok(`回归 ${h} 无脚本错误`, errors.length === before, errors.slice(before).join(' / '));
  }
  await go(page, '#/');
  ok('回归：首页注册弹窗可打开', await (async () => { await page.click('.hood .join'); await page.waitForTimeout(200); return page.locator('#joinModal').evaluate((d) => d.open); })());
  await page.screenshot({ path: `${SHOTS}/首页-电脑1440.jpg`, type: 'jpeg', quality: 70 });
  await ctx.close();
}

// 0. 后台开关关闭时：所有入口隐藏，链接回首页
{
  const { ctx, page } = await newPage({ watchOff: true });
  await go(page, '#/');
  ok('开关关闭：首页没有守望入口', await page.locator('.hood-sos, .hood-watch').count() === 0);
  await go(page, '#/watch/help');
  ok('开关关闭：守望链接回到首页', !page.url().includes('/watch'));
  await go(page, '#/c/二手');
  ok('开关关闭：顶栏紧急帮助和左侧导航隐藏', !(await page.locator('#sosLink').isVisible()) && await page.locator('#leftnav a[href="#/watch"]').count() === 0);
  await ctx.close();
}

// 10. W4–W7 测试中功能（仅预览环境）
{
  const { ctx, page } = await newPage();
  // 同一地址再次打开不会触发页面刷新，所以先回守望首页再进目标页
  const as = async (who, h) => { await page.evaluate((k) => sessionStorage.setItem('watch.demoActor', k), who); await go(page, '#/watch'); await go(page, h); };
  await go(page, '#/watch');
  await page.evaluate(() => { localStorage.removeItem('watch.demo.v1'); sessionStorage.clear(); sessionStorage.setItem('watch.demoActor', 'resA'); });
  await page.reload(); await page.waitForTimeout(600);
  ok('守望首页显示“更多帮助（测试中）”', (await text(page)).includes('更多帮助'));
  // W4 转介
  await go(page, '#/watch/referral');
  ok('转介页标明只连接测试机构', (await text(page)).includes('测试机构'));
  await page.check('input[name=org][value=test-org-legal-on]'); await page.waitForTimeout(400);
  let t = await text(page);
  ok('提交前可预览发送内容和“不会发送”清单', t.includes('发送前预览') && t.includes('不会发送'));
  await page.click('#wRefGo'); await page.waitForTimeout(300);
  ok('未勾选同意不能提交', !(await text(page)).includes('等待机构确认') && (await page.locator('[data-mine]').count()) === 0);
  await page.check('#wConsent'); await page.click('#wRefGo'); await page.waitForTimeout(400);
  ok('勾选同意后提交成功', (await page.locator('[data-mine]').count()) === 1);
  await page.screenshot({ path: `${SHOTS}/转介-电脑1440.jpg`, type: 'jpeg', quality: 70, fullPage: true });
  await as('org', '#/watch/referral');
  ok('测试机构能看到这条转介', (await page.locator('[data-r]').count()) === 1);
  await page.locator('[data-r] [data-o=accept]').click(); await page.waitForTimeout(300);
  await as('resB', '#/watch/referral');
  ok('其他居民看不到别人的转介', (await page.locator('[data-mine]').count()) === 0);
  await as('resA', '#/watch/referral');
  ok('居民看到“机构已受理”状态', (await page.locator('[data-mine]').innerText()).includes('受理'));
  await page.locator('[data-mine] [data-wd]').click(); await page.waitForTimeout(300);
  await as('org', '#/watch/referral');
  ok('撤回后机构不能再查看', (await page.locator('[data-r]').count()) === 0);
  // W5 私人记录
  await as('resA', '#/watch/dossier');
  await page.click('#wDNew'); await page.waitForTimeout(300);
  await page.fill('#wDEntry textarea[name=zh]', '虚构测试记录XQ7：在超市门口被人推倒'); await page.click('#wDEntry button'); await page.waitForTimeout(300);
  ok('没填英文时显示“待翻译”且不能导出', (await text(page)).includes('translation needed') && await page.locator('#wDPrint').isDisabled());
  await page.locator('[data-cf]').check(); await page.waitForTimeout(300);
  ok('只确认、没有英文仍不能导出', await page.locator('#wDPrint').isDisabled());
  await page.screenshot({ path: `${SHOTS}/私人记录-电脑1440.jpg`, type: 'jpeg', quality: 70, fullPage: true });
  await as('resB', '#/watch/dossier');
  ok('别人看不到这份私人记录', !(await text(page)).includes('XQ7'));
  await go(page, '#/watch/events/demo-nyc-1');
  ok('私人记录不出现在公开专题', !(await text(page)).includes('XQ7'));
  // W6 平安到家
  await as('resA', '#/watch/safe-home');
  await page.fill('#wSH input[name=c1]', '姐姐'); await page.click('#wSH button'); await page.waitForTimeout(300);
  ok('设置后不显示“保护中”（联系人未接受）', !(await text(page)).includes('保护中'));
  await page.locator('[data-acc]').click(); await page.waitForTimeout(300);
  ok('联系人接受后也不显示“保护中”（后台未接通）', !(await text(page)).includes('保护中'));
  await page.click('.w-add summary'); await page.uncheck('#wSHdeliver'); await page.click('#wSHt2'); await page.waitForTimeout(300);
  ok('送达失败时显示失败而不是“已通知”', (await page.locator('.w-sh-label, .w-note').first().innerText()).match(/失败|未能/) !== null, (await text(page)).slice(0, 200));
  await page.screenshot({ path: `${SHOTS}/平安到家-电脑1440.jpg`, type: 'jpeg', quality: 70, fullPage: true });
  // W7 募捐链接
  await go(page, '#/watch/events/demo-nyc-1');
  t = await text(page);
  ok('只显示经授权的募捐链接', t.includes('伤者家属授权的医疗费用募捐') && !t.includes('未经授权的募捐'));
  ok('募捐区注明平台不经手资金', t.includes('不经手任何资金'));
  // W7 统计（编辑后台）
  await as('editor', '#/admin/watch');
  ok('审核后台有分来源统计', (await text(page)).includes('统计'));
  for (const h of ['#/watch/referral', '#/watch/dossier', '#/watch/safe-home']) {
    await page.setViewportSize({ width: 320, height: 800 }); await go(page, h);
    ok(`320px ${h} 无横向溢出`, await noOverflow(page));
  }
  await ctx.close();
}

await browser.close();
for (const r of results) console.log(r.join('  '));
console.log(`\n${results.filter((r) => r[0] === 'PASS').length} 通过 / ${results.filter((r) => r[0] === 'FAIL').length} 失败`);
if (errors.length) { console.log('页面脚本错误：'); errors.forEach((e) => console.log(' - ' + e)); }
process.exitCode = results.some((r) => r[0] === 'FAIL') ? 1 : 0;
