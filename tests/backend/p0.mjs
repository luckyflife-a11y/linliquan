// 第一阶段回归测试：登录注册、帖子页返回、登录按钮不被遮挡。
// 运行：tests/backend/up.sh && node tests/backend/p0.mjs      （ROOT=旧版本目录 可以对比修改前）
import { gateway, mailbox, mails, net, PASS } from './gateway.mjs';
import { seed } from './seed.mjs';
import { ok, run } from './runner.mjs';
import { phone, close, at, go, text, login } from './browser.mjs';
const ROOT = process.env.ROOT || new URL('../../', import.meta.url).pathname.replace(/\/$/, '');
await mailbox(); await gateway(ROOT); if (!process.env.NOSEED) await seed();
const tag = Date.now().toString(36);
const topOf = (p, id) => p.evaluate((x) => Math.round(document.querySelector(`article.post[data-id="${x}"]`)?.getBoundingClientRect().top ?? 9999), id);
// 滑到第三屏左右，点开一条帖子，返回后应该还在原来的位置
const openFrom = async (p, sy = 2600) => {
  for (let i = 0; i < 6; i++) { await p.evaluate((v) => scrollTo(0, v), sy); await p.waitForTimeout(200); }
  const id = await p.evaluate(() => [...document.querySelectorAll('article.post')].find((e) => e.getBoundingClientRect().top > 150).dataset.id), from = { id, top: await topOf(p, id) };
  await p.locator(`article.post[data-id="${id}"] h3 a`).first().click(); await p.waitForTimeout(500);
  return { from, id };
};
const backTo = async (p, hash, from, name, t = 900) => { await p.click('#tbBack', { timeout: 3000 }).catch((e) => ok(false, name + '：返回按钮点不动')); await p.waitForTimeout(t); const h = await at(p), v = from && await topOf(p, from.id); ok(h === hash, `${name}：回到 ${hash}（实际 ${h}）`); if (from) ok(Math.abs(v - from.top) < 40, `${name}：刚才那条还在原来的位置 ${from.top}（实际 ${v}）`); };
const free = async (p, name) => { // 页面没有被看不见的东西挡住
  const r = await p.evaluate(() => { const b = document.querySelector('#tbBack')?.getBoundingClientRect(); const e = b && document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return { lock: document.documentElement.classList.contains('sheet-open'), mask: document.querySelectorAll('.sheet-bg,.modal-bg,.viewer').length, top: !b?.width || !!e?.closest('#tbBack') }; });
  ok(!r.lock && !r.mask && r.top, `${name}：没有残留遮罩 ${JSON.stringify(r)}`);
};
const T = {
  async '路径1 首页→帖子→返回'() { const p = await phone(); const { from } = await openFrom(p); await free(p, '路径1'); await backTo(p, '#/', from, '路径1'); ok(!p.errors.length, '路径1 报错 ' + p.errors); },
  async '路径2 新闻列表→帖子→返回'() { const p = await phone({ hash: '#/news' }); const { from } = await openFrom(p, 700); await backTo(p, '#/news', from, '路径2'); },
  async '路径3 直接打开分享链接→返回首页'() {
    const p = await phone({ hash: '#/post/5' }); await free(p, '路径3'); await backTo(p, '#/', null, '路径3'); ok(await p.locator('article.post').count() > 5, '路径3：首页有内容');
    const q = await phone({ go: false }); await q.goto('data:text/html,<h1>别的网站</h1>'); await q.goto('http://127.0.0.1:8150/#/post/5'); await q.waitForTimeout(700); await backTo(q, '#/', null, '路径3 从别的网站来');
  },
  async '路径4 刷新帖子页再返回'() {
    const p = await phone(); const { from } = await openFrom(p); await p.reload(); await p.waitForTimeout(800); await backTo(p, '#/', from, '路径4', 1600);
    const q = await phone({ hash: '#/news' }); const b = await openFrom(q, 700); await q.reload(); await q.waitForTimeout(800); await backTo(q, '#/news', b.from, '路径4 新闻', 1600);
    const r = await phone({ hash: '#/post/5' }); await r.reload(); await r.waitForTimeout(700); await backTo(r, '#/', null, '路径4 分享链接刷新');
  },
  async '路径5 写评论→收键盘→返回'() {
    const p = await phone(); const { from, id } = await openFrom(p); await p.tap('#ctext'); await p.fill('#ctext', '（测试）写了一半');
    await p.evaluate(() => document.activeElement.blur()); await p.waitForTimeout(300); await backTo(p, '#/', from, '路径5'); await go(p, '#/post/' + id); ok(await p.inputValue('#ctext') === '（测试）写了一半', '路径5：没发的评论还在');
  },
  async '开着弹窗、看着大图时返回'() {
    const p = await phone(); await login(p, 'lin'); await go(p, '#/'); const { from } = await openFrom(p);
    await p.click('article.full .more'); await p.waitForTimeout(300); await p.locator('.sheet-menu button', { hasText: '举报' }).click(); await p.waitForTimeout(300); ok(await p.locator('.rmodal').count() === 1, '举报窗口打开');
    await p.goBack(); await p.waitForTimeout(500); await free(p, '开着举报窗口返回'); ok(/^#\/post\//.test(await at(p)) && await p.locator('.rmodal').count() === 0, '按手机返回键：先关掉举报窗口'); await p.goBack(); await p.waitForTimeout(900); ok(await at(p) === '#/' && Math.abs(await topOf(p, from.id) - from.top) < 40, '开着举报窗口返回：回到列表');
  },
  async '连续看多条、前进后退'() {
    const p = await phone(); const a = await openFrom(p); await go(p, '#/u/x', 300); await p.goBack(); await p.waitForTimeout(500); ok(await at(p) === '#/post/' + a.id, '后退一步到帖子'); await backTo(p, '#/', a.from, '后退两步'); await p.goForward(); await p.waitForTimeout(500); ok(await at(p) === '#/post/' + a.id, '前进'); await backTo(p, '#/', a.from, '前进后再返回');
    for (let i = 0; i < 6; i++) { const r = await openFrom(p, 1200 + i * 300); await backTo(p, '#/', r.from, `反复进出第 ${i + 1} 次`, 500); }
  },
  async '直接打开发布页，发完再返回'() {
    const p = await phone(); await login(p, 'lin'); const q = await p.context().newPage(); await q.goto('http://127.0.0.1:8150/#/new/life'); await q.waitForTimeout(700); await q.fill('#cpC', '（测试）直接发布 ' + tag); await q.click('#cpGo'); await q.waitForTimeout(900); ok(/#\/post\/\d+/.test(await at(q)), '发布后看到帖子'); await backTo(q, '#/', null, '发完返回');
  },
  async '网络断了：能重试，不卡死'() {
    const p = await phone(); net.fail = /linli_posts\?.*id=eq\.7&/; await go(p, '#/post/7', 200); const known = await p.locator('article.full').count(); if (!known) await p.waitForTimeout(12000); net.fail = null;
    const q = await phone(); net.fail = /linli_posts/; await go(q, '#/post/88', 900); await q.waitForTimeout(8000); net.fail = null; ok(await q.locator('#view button', { hasText: /再试/ }).count() > 0, '帖子加载失败时有“再试一次”'); if (await q.locator('#view button', { hasText: /再试/ }).count()) { await q.locator('#view button', { hasText: /再试/ }).first().click(); await q.waitForTimeout(700); ok(await q.locator('article.full').count() === 1, '重试后显示帖子'); } await backTo(q, '#/', null, '失败后返回');
  },

  async '登录和注册分开'() {
    const p = await phone({ hash: '#/login' }); ok(await p.locator('[data-mode=login]').count() === 1 && await p.locator('[data-mode=signup]').count() === 1, '有“登录”和“注册”两个选项'); ok((await text(p, '#jgo')) === '登录', '登录按钮只写“登录”');
    const calls = []; p.on('request', (x) => /\/auth\//.test(x.url()) && calls.push(x.url())); await p.fill('#jemail', 'lin@example.com'); await p.fill('#jpass', 'wrong-password'); await p.click('#jgo'); await p.waitForTimeout(900);
    ok(!calls.some((x) => /signup/.test(x)), '密码错时不会自动注册'); ok(!/查收邮件/.test(await text(p, '#view')), '密码错时不会叫人去查邮件'); ok(/密码/.test(await text(p, '#jerr')), '密码错的提示：' + await text(p, '#jerr')); ok(!mails.some((x) => x.to === 'lin@example.com'), '没有发邮件');
    await p.fill('#jpass', PASS); await p.click('#jgo'); await p.waitForTimeout(900); ok(await p.evaluate(() => !!Object.keys(localStorage).find((k) => /auth-token$/.test(k))) && !/login/.test(await at(p)), '改对密码后登录成功'); await p.reload(); await p.waitForTimeout(800); ok(/退出登录/.test((await go(p, '#/settings'), await text(p, '#view'))), '刷新后还是登录状态');
  },
  async '注册：新邮箱要验证；换浏览器点邮件也能完成；已注册的说清楚'() {
    const mail = `new${tag}@example.com`, p = await phone({ hash: '#/post/5' }); await p.click('#csend', { force: true }).catch(() => {}); await go(p, '#/login'); await p.click('[data-mode=signup]'); await p.fill('#jemail', mail); await p.fill('#jpass', 'abc'); await p.click('#jgo'); ok(/6 位/.test(await text(p, '#jerr')), '密码太短有提示');
    await p.fill('#jpass', PASS); await p.click('#jgo'); await p.waitForTimeout(1200); ok(/查收邮件/.test(await text(p, '#view')), '新邮箱：请查收邮件'); const link = mails.filter((m) => m.to === mail).at(-1)?.link; ok(!!link, '收到确认邮件');
    const l = await phone({ hash: '#/login' }); await l.fill('#jemail', mail); await l.fill('#jpass', PASS); await l.click('#jgo'); await l.waitForSelector('#jresend').catch(() => {}); ok(/验证/.test(await text(l, '#jerr')), '没验证就登录：提示先验证 ' + await text(l, '#jerr')); ok(await l.locator('#jresend').count() === 1, '可以重新发送确认邮件'); await l.click('#jresend'); await l.waitForTimeout(1500); const link2 = mails.filter((m) => m.to === mail).at(-1).link; ok(mails.filter((m) => m.to === mail).length === 2, '重新发送成功 ' + await text(l, '#jerr'));
    const o = await phone({ go: false }); await o.goto(link2); await o.waitForTimeout(1500); ok(await o.evaluate(() => !!Object.keys(localStorage).find((k) => /auth-token$/.test(k))), '在另一个浏览器点邮件链接：验证成功并登录'); ok(!/access_token/.test(o.url()), '地址里不留登录信息'); ok(/城市|邻居怎么称呼|住在哪/.test(await text(o, 'body')), '新用户进入填写资料');
    const x = await phone({ go: false }); await x.goto(link2); await x.waitForTimeout(1200); ok(/用过|过期/.test(await text(x, 'body')) && /登录/.test(await text(x, 'body')) && !/设置新密码/.test(await text(x, '#view')), '再点一次旧链接：说明用过了，可以直接登录');
    await p.locator('#jback').click(); await p.waitForTimeout(200); await p.fill('#jpass', PASS); await p.click('#jgo'); await p.waitForTimeout(900); ok(await p.evaluate(() => !!Object.keys(localStorage).find((k) => /auth-token$/.test(k))), '原来的浏览器：验证后可以直接登录');
    const e = await phone({ hash: '#/login' }); await e.click('[data-mode=signup]'); await e.fill('#jemail', 'lin@example.com'); await e.fill('#jpass', 'whatever99'); await e.click('#jgo'); await e.waitForTimeout(1000); ok(/已经注册/.test(await text(e, '#jerr')) && !/查收邮件/.test(await text(e, '#view')), '已注册的邮箱：告诉用户直接登录');
  },
  async '从帖子网页点加入：注册、点邮件，最后回到那条帖子'() {
    const mail = `join${tag}@example.com`, p = await phone({ hash: '#/signup/5' }); await p.waitForSelector('#joinForm'); ok(await p.locator('[data-mode=signup].on').count() === 1, '直接是注册'); await p.fill('#jemail', mail); await p.fill('#jpass', PASS); await p.click('#jgo'); await p.waitForTimeout(1200);
    const link = mails.filter((m) => m.to === mail).at(-1)?.link; ok(!!link, '收到确认邮件'); const o = await phone({ go: false }); await o.goto(link); await o.waitForSelector('#qsGo', { timeout: 5000 }).catch(() => {}); ok(await o.locator('#qsGo').count() === 1, '只问城市和昵称 ' + await at(o)); ok(/post\/5/.test(await o.evaluate(() => localStorage.getItem('pending') || '')), '记得要回到那条帖子');
    const q = await phone({ hash: '#/signup/5' }); await q.click('[data-mode=login]'); await q.fill('#jemail', 'lin@example.com'); await q.fill('#jpass', PASS); await q.click('#jgo'); await q.waitForTimeout(1300); ok(await at(q) === '#/post/5', '老用户改点登录后，也回到那条帖子 ' + await at(q));
  },
  async '登录后回到原来的页面'() {
    const p = await phone(); const { from } = await openFrom(p); const h = await at(p); await p.fill('#ctext', '（测试）登录后接着发'); await p.click('#csend'); await p.waitForTimeout(400); await p.fill('.sheet-join #jemail', 'lin@example.com'); await p.fill('.sheet-join #jpass', PASS); await p.click('.sheet-join #jgo'); await p.waitForTimeout(1300);
    ok(await at(p) === h, '登录后还在这条帖子'); ok(await p.inputValue('#ctext') === '（测试）登录后接着发', '评论内容还在'); ok(!await p.locator('.sheet-bg').count(), '登录窗口已关'); await free(p, '登录后'); await backTo(p, '#/', from, '登录后返回', 1500);
    const q = await phone({ hash: '#/events' }); await go(q, '#/login'); await q.fill('#jemail', 'lin@example.com'); await q.fill('#jpass', PASS); await q.click('#jgo'); await q.waitForTimeout(1200); ok(await at(q) === '#/events', '从活动页去登录，登录后回到活动页（实际 ' + await at(q) + '）');
  },
  async '退出一台，不影响另一台'() {
    const a = await phone(), b = await phone(); await login(a, 'lin'); await login(b, 'lin'); await go(a, '#/settings'); await a.click('#stOut'); await a.waitForTimeout(900); ok(await a.evaluate(() => !Object.keys(localStorage).find((k) => /auth-token$/.test(k))), '第一台已退出');
    const r = await b.evaluate(async () => { const k = Object.keys(localStorage).find((x) => /auth-token$/.test(x)), s = JSON.parse(localStorage[k]); s.expires_at = 1; localStorage[k] = JSON.stringify(s); return !!k; }); await b.reload(); await b.waitForTimeout(1500); await go(b, '#/settings'); ok(r && /退出登录/.test(await text(b, '#view')), '第二台过期后自动续上，还是登录状态');
    await go(b, '#/settings'); if (await b.locator('#stOutAll').count()) { const c = await phone(); await login(c, 'lin'); await b.click('#stOutAll'); await b.waitForTimeout(900); await c.evaluate(() => { const k = Object.keys(localStorage).find((x) => /auth-token$/.test(x)), s = JSON.parse(localStorage[k]); s.expires_at = 1; localStorage[k] = JSON.stringify(s); }); await c.reload(); await c.waitForTimeout(1500); await go(c, '#/settings'); ok(!/退出登录/.test(await text(c, '#view')), '“退出所有设备”对其他设备生效'); } else ok(false, '有“退出所有设备”');
  },
  async '网络慢：不空白、不误报未登录'() {
    const p = await phone(); await login(p, 'lin'); await p.evaluate(() => { const k = Object.keys(localStorage).find((x) => /auth-token$/.test(x)), s = JSON.parse(localStorage[k]); s.expires_at = 1; localStorage[k] = JSON.stringify(s); });
    net.delay = 2500; const t = Date.now(); await p.goto('http://127.0.0.1:8150/?a=1#/post/5'); await p.waitForTimeout(600); ok(await p.locator('#view > *').count() > 0, '等待时不是空白页'); ok(!await p.locator('#tbLogin').isVisible().catch(() => false), '恢复登录时不显示“登录”按钮'); await p.waitForSelector('article.full', { timeout: 20000 }).catch(() => {}); console.log('    慢网络下帖子出现用了', Date.now() - t, 'ms'); net.delay = 0; await p.waitForTimeout(4000); await free(p, '慢网络'); await backTo(p, '#/', null, '慢网络返回', 1200); ok(/退出登录/.test((await go(p, '#/settings'), await text(p, '#view'))), '最后是登录状态');
  },
  async '忘记密码：发邮件、设置新密码'() {
    const p = await phone({ hash: '#/login' }); const mine = () => mails.filter((x) => x.to === 'wang@example.com'); await p.locator('a', { hasText: '忘记密码' }).first().click(); await p.waitForTimeout(300); await p.fill('#femail', 'wang@example.com'); await p.click('#fgo'); await p.waitForTimeout(1200); ok(mine().length === 1, '收到重置邮件'); const o = await phone({ go: false }); await o.goto(mine()[0].link); await o.waitForTimeout(1300); ok(await o.locator('#np1').count() === 1, '打开邮件链接：进入设置新密码（' + await at(o) + '）'); await o.fill('#np1', PASS + 'x'); await o.fill('#np2', PASS + 'x'); await o.click('#npGo'); await o.waitForTimeout(900); const q = await phone(); await login(q, 'wang', PASS + 'x'); ok(!/login/.test(await at(q)), '新密码可以登录');
  },
  async '登录页：按钮在第一屏、不被挡'() {
    for (const [width, height] of [[375, 812], [390, 844], [430, 932], [375, 667], [375, 640]]) for (const mode of ['login', 'signup']) {
      const p = await phone({ width, height, hash: '#/login' }); if (await p.locator(`[data-mode=${mode}]`).count()) await p.click(`[data-mode=${mode}]`);
      const r = await p.evaluate(() => { const b = document.querySelector('#jgo').getBoundingClientRect(), n = document.querySelector('#tabbar').getBoundingClientRect(), bottom = n.height ? n.top : innerHeight, e = document.elementFromPoint(b.x + b.width / 2, b.bottom - 3); return { top: Math.round(b.top), bottom: Math.round(b.bottom), gap: Math.round(bottom - b.bottom), hit: !!e?.closest('#jgo'), art: Math.round(document.querySelector('.lp-art')?.getBoundingClientRect().height || 0) }; });
      ok(r.gap >= 12 && r.hit, `${width}×${height} ${mode} 登录按钮离遮挡物 ≥12px ${JSON.stringify(r)}`); ok(r.art <= 96, `${width}×${height} 插画不超过 96px（${r.art}）`);
      const last = await p.evaluate(() => { scrollTo(0, 1e5); const l = [...document.querySelectorAll('#view a, #view button')].filter((e) => e.offsetParent), n = document.querySelector('#tabbar').getBoundingClientRect(), lim = n.height ? n.top : innerHeight; return l.every((e) => e.getBoundingClientRect().bottom <= lim + 1); }); ok(last, `${width}×${height} ${mode} 最下面的条款和链接都能滑到`);
      await p.context().close();
    }
  },
};
const code = await run(T, { alone: /网络|发布页/, first: /注册|登录页|退出|连续/ }); // 会改网络状态、会改首页内容的，单独跑
await close(); process.exit(code);
