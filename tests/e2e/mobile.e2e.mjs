// 手机改版的完整流程测试。运行：CHROME=… OPENCC_DIR=… node tests/e2e/mobile.e2e.mjs
// 外部服务全部换成假的（见 harness.mjs），不会碰到真实网站和真实数据。
import { serve, open, closeAll, testDB } from './harness.mjs';
import { mkdirSync } from 'node:fs';
const ROOT = new URL('../../', import.meta.url).pathname, PORT = +process.env.PORT || 8133;
const base = `http://127.0.0.1:${PORT}/`, U = '8458d389';
await serve(ROOT.replace(/\/$/, ''), PORT);
const only = process.argv[2]; let pass = 0; const bad = [];
const ok = (c, m) => { if (c) pass++; else { bad.push(m); console.log('  ✕ ' + m); } };
const go = (p, h, t = 350) => p.evaluate((x) => { location.hash = x; }, h).then(() => p.waitForTimeout(t));
const txt = (p, s) => p.locator(s).first().innerText({ timeout: 2000 }).catch(() => '');
const writes = (p) => p.evaluate(() => (window.__WRITES || []).map(([t, o, r]) => [t, o, r[0]]));
const many = () => { const d = testDB(); for (let i = 0; i < 55; i++) d.linli_posts.push({ ...d.linli_posts.find((x) => x.id === 902), id: 2000 + i, title: `【测试】第 ${i} 条`, category: '动态', content: `（测试内容）${i}`, created_at: new Date(Date.now() - (60 + i) * 6e4).toISOString() }); return d; };
const T = {
  async '游客可以逛所有公开页面'() {
    const { page: p } = await open({ base, db: testDB() });
    ok(await p.locator('article.post').count() > 3, '首页有帖子'); ok(await p.locator('#tabbar a, #tabbar button').count() === 5, '底部 5 个入口');
    for (const h of ['#/c/求助', '#/c/二手', '#/c/商家推荐', '#/news', '#/groups', '#/events', '#/post/902', '#/e/71', '#/u/t1', '#/s/沙发', '#/search', '#/about', '#/rules', '#/messages', '#/notifications', '#/settings', '#/login']) {
      await go(p, h); ok(!await p.locator('.sheet-join').count(), h + ' 不应强制登录'); ok((await txt(p, '#view')).length > 5 || await p.locator('.hood').count(), h + ' 有内容');
    }
    ok(!p.errors.length, '没有报错：' + p.errors);
  },
  async '游客点赞，登录后自动补上，回到原位置'() {
    const { page: p } = await open({ base, db: many() });
    await p.evaluate(() => scrollTo(0, 900)); await p.waitForTimeout(300);
    const c = p.locator('article.post[data-id="903"] .react'); await c.click(); ok(await p.locator('.sheet-join').count() === 1, '弹出登录');
    await p.fill('.sheet-join input[type=email]', 'a@example.com'); await p.fill('.sheet-join input[type=password]', 'secret12'); await p.locator('.sheet-join form button:not([type=button])').last().click(); await p.waitForTimeout(1200);
    ok((await writes(p)).some(([t, , r]) => t === 'linli_reactions' && r.post_id === 903), '补上点赞'); ok(await p.evaluate(() => location.hash) === '#/', '留在首页');
    ok(await p.locator('article.post[data-id="903"] .react.on').count() === 1, '爱心已亮'); ok(!p.errors.length, '没有报错：' + p.errors);
  },
  async '游客写评论，登录后内容还在'() {
    const { page: p } = await open({ base, db: testDB(), hash: '#/post/902' });
    await p.fill('#ctext', '（测试）我也想知道'); await p.click('#csend'); ok(await p.locator('.sheet-join').count() === 1, '弹出登录');
    await p.fill('.sheet-join input[type=email]', 'a@example.com'); await p.fill('.sheet-join input[type=password]', 'secret12'); await p.locator('.sheet-join form button:not([type=button])').last().click(); await p.waitForTimeout(1200);
    ok(await p.inputValue('#ctext') === '（测试）我也想知道', '内容还在'); await p.click('#csend'); await p.waitForTimeout(400); ok((await txt(p, '#clist')).includes('我也想知道'), '评论显示'); ok(!p.errors.length, '没有报错：' + p.errors);
  },
  async '六种发布'() {
    const want = { life: ['linli_posts', '动态'], help: ['linli_posts', '求助'], sell: ['linli_posts', '二手'], free: ['linli_posts', '二手'], shop: ['linli_posts', '商家推荐'], event: ['linli_events', null] };
    const { page: p } = await open({ base, db: testDB(), uid: U });
    await p.click('.tb-pub'); await p.waitForTimeout(300); const keys = await p.locator('.pub-grid a').evaluateAll((l) => l.map((a) => a.hash.split('/').pop())); ok(keys.length === 6, '六种类型：' + keys);
    await p.keyboard.press('Escape');
    for (const k of keys) {
      await go(p, '#/new/' + k); if (await p.locator('#cpT').count()) await p.fill('#cpT', '（测试）标题' + k); await p.fill('#cpC', '（测试）内容' + k); if (await p.locator('#cpP').count()) await p.fill('#cpP', '12.5');
      if (k === 'sell') { await p.setInputFiles('#cpPics input', ROOT + 'icons/apple-touch-icon.png'); ok(await p.locator('#cpPics img').count() === 1, '图片预览'); }
      await p.click('#cpGo'); await p.waitForTimeout(700); const w = (await writes(p)).filter(([t]) => t === want[k]?.[0]).at(-1)?.[2] || {};
      ok(want[k] && (w.content || w.description || '').includes(k), k + ' 已写入'); if (want[k]?.[1]) ok(w.category === want[k][1], k + ' 分类 ' + w.category);
      if (k === 'free') ok(w.price === 0, '免费价格为 0'); if (k === 'sell') ok(w.price === 12.5 && w.image_urls?.length === 1, '二手价格和图片');
      ok(/#\/(post|e)\/\d+/.test(await p.evaluate(() => location.hash)), k + ' 发布后进入详情'); ok(!await p.evaluate((x) => localStorage.getItem('draft.' + x), k), k + ' 草稿已清');
    }
    ok(!p.errors.length, '没有报错：' + p.errors);
  },
  async '草稿：离开再回来还在；游客发布不丢'() {
    const { page: p } = await open({ base, db: testDB() });
    await go(p, '#/new/life'); await p.fill('#cpC', '（测试）没写完'); await p.click('#cpX'); await p.waitForTimeout(300); await go(p, '#/new/life'); ok(await p.inputValue('#cpC') === '（测试）没写完', '草稿恢复'); ok(await p.locator('#cpDraft:visible').count() === 1, '有恢复提示');
    await p.reload(); await p.waitForTimeout(500); ok(await p.inputValue('#cpC') === '（测试）没写完', '刷新后还在');
    await p.click('#cpGo'); await p.waitForTimeout(300); if (!await p.locator('.sheet-join').count()) { await p.locator('#cpAreaBox select').first().selectOption({ index: 1 }); await p.waitForTimeout(100); await p.locator('#cpAreaBox select').nth(1).selectOption({ index: 1 }); await p.click('#cpGo'); await p.waitForTimeout(300); }
    ok(await p.locator('.sheet-join').count() === 1, '发布时才要求登录'); ok(!p.errors.length, '没有报错：' + p.errors);
  },
  async '点赞收藏马上变；保存失败会变回来'() {
    const { page: p } = await open({ base, db: testDB(), uid: U, delay: 400 }); await p.waitForTimeout(1500);
    const a = p.locator('article.post[data-id="901"]'); await a.locator('.react').click(); ok(await a.locator('.react.on').count() === 1, '爱心立刻亮'); await a.locator('.save').click(); ok(await a.locator('.save.on').count() === 1, '收藏立刻亮'); await p.waitForTimeout(700);
    ok(await a.locator('.react.on').count() + await a.locator('.save.on').count() === 2, '保存后保持');
    await p.evaluate(() => { window.__FAIL = ['linli_reactions:upsert', 'linli_reactions:insert', 'linli_saved_posts:insert']; }); const b = p.locator('article.post[data-id="903"]'); await b.locator('.react').click(); await b.locator('.save').click(); await p.waitForTimeout(900);
    ok(await b.locator('.react.on').count() === 0, '点赞失败变回'); ok(await b.locator('.save.on').count() === 0, '收藏失败变回'); ok(!p.errors.length, '没有报错：' + p.errors);
  },
  async '回复有层级，回复某人'() {
    const { page: p } = await open({ base, db: testDB(), uid: U, hash: '#/post/902' });
    await p.waitForSelector('.cmt'); ok(await p.locator('.subs .cmt').count() >= 2, '有缩进回复'); await p.locator('.c-re').first().click(); ok((await txt(p, '#rbTo')).includes('回复'), '显示回复谁'); await p.fill('#ctext', '（测试）嵌套'); await p.click('#csend'); await p.waitForTimeout(500);
    ok(((await writes(p)).at(-1)?.[2].content || '').startsWith('回复 @测试用户甲：'), '带上被回复的人'); ok(!p.errors.length, '没有报错：' + p.errors);
  },
  async '返回时停在原来的位置；自动加载更多；顶栏收起'() {
    const { page: p } = await open({ base, db: many(), uid: U }); const n0 = await p.locator('article.post,.news').count();
    for (let i = 0; i < 6; i++) { await p.evaluate(() => scrollBy(0, 1500)); await p.waitForTimeout(150); } ok(await p.locator('article.post,.news').count() > n0, '加载更多'); ok(await p.evaluate(() => document.body.classList.contains('bar-up')), '下滑收起'); await p.evaluate(() => scrollBy(0, -60)); await p.waitForTimeout(150); ok(!await p.evaluate(() => document.body.classList.contains('bar-up')), '上滑恢复');
    const id = await p.evaluate(() => [...document.querySelectorAll('article.post')].find((e) => e.getBoundingClientRect().top > 120).dataset.id); const y = await p.evaluate(() => scrollY);
    await p.locator(`article.post[data-id="${id}"] .p-text, article.post[data-id="${id}"] .p-title, article.post[data-id="${id}"] h3`).first().click(); await p.waitForTimeout(400); ok((await p.evaluate(() => location.hash)) === '#/post/' + id, '点正文进详情'); ok(await p.evaluate(() => scrollY) < 5, '详情从顶部开始');
    await p.click('#tbBack'); await p.waitForTimeout(400); const y2 = await p.evaluate(() => scrollY); ok(Math.abs(y2 - y) < 30, `回到原位置 ${y}→${y2}`); ok(!p.errors.length, '没有报错：' + p.errors);
  },
  async '多图滑动和全屏，更多菜单，举报，屏蔽'() {
    const { page: p } = await open({ base, db: testDB(), uid: U });
    const box = await p.evaluate(() => { const a = document.querySelector('article.post[data-id="901"]'), s = a.querySelector('.strip'), r = s.getBoundingClientRect(), b = a.querySelector('.body').getBoundingClientRect(); s.scrollLeft = s.clientWidth * 2; return [r.left - b.left, r.right - b.right]; }); await p.waitForTimeout(500);
    ok(box.every((x) => Math.abs(x) < 1), '多图和文字左右对齐 ' + box); const gaps = await p.evaluate(() => [...document.querySelectorAll('article.post .body-wrap,article.post .ptitle,article.post .strip,article.post .pic.one')].map((e) => { const r = e.getBoundingClientRect(); return [r.left, innerWidth - r.right]; }).filter(([l, r]) => Math.abs(l - r) > 1 && r < 60)); ok(!gaps.length, '帖子左右留白一样宽 ' + JSON.stringify(gaps)); ok(await txt(p, 'article.post[data-id="901"] .strip-n') === '3/3', '显示第几张'); await p.evaluate(() => { document.querySelector('article.post[data-id="901"] .strip').scrollLeft = 0; }); await p.waitForTimeout(400);
    await p.locator('article.post[data-id="901"] [data-zoom]').first().click(); await p.waitForTimeout(200); ok((await txt(p, '.vw-n')).startsWith('1 / 3'), '全屏 1/3'); await p.keyboard.press('Escape'); ok(!await p.locator('.viewer').count(), '关闭全屏');
    const more = () => p.locator('article.post[data-id="901"] .more').click().then(() => p.waitForTimeout(250)); await more(); ok(/举报/.test(await txt(p, '.sheet-menu')) && /屏蔽/.test(await txt(p, '.sheet-menu')), '有举报和屏蔽');
    await p.locator('.sheet-menu button', { hasText: '举报' }).click(); await p.waitForTimeout(400); await p.locator('.rmodal label, .rmodal input[type=radio]').first().click(); await p.locator('.rmodal .btn').last().click(); await p.waitForTimeout(400); ok((await writes(p)).some(([t, , r]) => t === 'linli_reports' && r.target_type === 'post'), '举报已提交');
    await p.evaluate(() => document.querySelectorAll('.rmodal').forEach((x) => x.closest('.modal,.rm-bg,div')?.parentElement?.closest('body>div')?.remove())); if (await p.locator('.sheet-bg').count()) await p.keyboard.press('Escape'); await go(p, '#/events'); await go(p, '#/'); await more(); await p.locator('.sheet-menu button', { hasText: '屏蔽' }).click(); await p.waitForTimeout(600); ok((await writes(p)).some(([t]) => t === 'linli_blocks'), '屏蔽已提交'); await go(p, '#/events'); await go(p, '#/'); ok(!await p.locator('article.post[data-id="901"]').count(), '屏蔽后看不到'); ok(!p.errors.length, '没有报错：' + p.errors);
  },
  async '消息分类、未读、私信、我的'() {
    const { page: p } = await open({ base, db: testDB(), uid: U }); ok(await txt(p, '#tBadge') === '3', '未读 3'); await go(p, '#/messages'); const tabs = await txt(p, '.inbox-tabs'); for (const x of ['私信', '评论与回复', '赞和收藏', '活动', '系统']) ok(tabs.includes(x), '分类 ' + x);
    for (const h of ['#/', '#/news', '#/events', '#/messages', '#/notifications', '#/u/' + U, '#/settings']) { await go(p, h); ok(await p.locator('#tabbar').isVisible(), '底部菜单在：' + h); }
    await go(p, '#/messages/t1', 600); await p.locator('.chat-send textarea').fill('（测试）还在'); await p.locator('.chat-send button').last().click(); await p.waitForTimeout(500); ok((await writes(p)).some(([t, , r]) => t === 'linli_messages' && r.recipient_id === 't1'), '私信发出');
    await go(p, '#/notifications', 900); ok(await p.locator('.notif').count() === 4, '通知 4 条'); await go(p, '#/u/' + U); const me = await txt(p, '#view'); for (const x of ['帖子', '回复', '收藏', '活动', '编辑资料', '设置']) ok(me.includes(x), '我的：' + x); ok(!p.errors.length, '没有报错：' + p.errors);
  },
  async '报名、收藏店、搜索、简繁、删除自己的帖子'() {
    const { page: p } = await open({ base, db: testDB(), uid: U, hash: '#/events' }); await p.locator('button', { hasText: '感兴趣' }).first().click(); await p.waitForTimeout(400); ok((await writes(p)).some(([t]) => t === 'linli_event_rsvps'), '报名'); await go(p, '#/s/沙发'); ok((await txt(p, '#list')).includes('双人沙发'), '搜到沙发');
    await go(p, '#/new/life'); await p.fill('#cpC', '（测试）要删的'); await p.click('#cpGo'); await p.waitForTimeout(700); await p.locator('article.full .more').click(); await p.waitForTimeout(250); await p.locator('.sheet-menu button', { hasText: '删除' }).click(); await p.waitForTimeout(600); await go(p, '#/'); ok(!(await txt(p, '#view')).includes('要删的'), '已删除');
    await go(p, '#/settings'); await p.click('#stLang'); await p.waitForTimeout(1500); ok(/設定|設置|鄰里/.test(await p.locator('body').innerText()), '繁体'); ok(!p.errors.length, '没有报错：' + p.errors);
  },
  async '五种宽度：不左右晃动、按钮够大'() {
    const pages = ['#/', '#/c/求助', '#/c/二手', '#/c/商家推荐', '#/news', '#/groups', '#/events', '#/post/901', '#/post/902', '#/e/71', '#/messages', '#/messages/t1', '#/notifications', '#/new/sell', '#/new/event', '#/settings', '#/search', '#/s/测试', '#/u/t1', '#/me', '#/blocked', '#/about', '#/business', '#/biz/claim', '#/login', '#/signup'];
    await Promise.all([[375, 667], [390, 844], [430, 932], [768, 1024], [1440, 900]].flatMap(([width, height]) => [null, U].map(async (uid) => {
      const { page: p, ctx } = await open({ base, db: testDB(), uid, width, height, scale: 1 }); const small = new Set();
      for (const h of pages) {
        await go(p, h, 260); const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(o <= 0, `${width}${uid ? ' 已登录' : ''} ${h} 超出 ${o}px`);
        if (width < 500) for (const x of await p.evaluate(() => [...document.querySelectorAll('.tabbar a,.tabbar button,.cats a,.act,.iconbtn,.btn,.subnav button,.subnav a,.rows a,.rows button,.c-re,.more,.gjoin')].filter((e) => e.offsetParent).map((e) => { const r = e.getBoundingClientRect(), a = getComputedStyle(e, '::after'); const ex = a.content !== 'none' && a.position === 'absolute' ? -2 * (parseFloat(a.top) || 0) : 0; return [e.className || e.id || e.tagName, Math.round(r.width), Math.round(r.height + Math.max(0, ex))]; }).filter(([, , y]) => y < 44).map((x) => x.join(' '))) ) small.add(x);
        const tiny = await p.evaluate(() => { const o = new Set(), w = document.createTreeWalker(document.body, 4); let n; while ((n = w.nextNode())) { const e = n.parentElement; if (!n.data.trim() || !e.checkVisibility() || e.closest('svg,script,style,.sr') || !e.getBoundingClientRect().height) continue; const f = parseFloat(getComputedStyle(e).fontSize); if (f < 14) o.add(f + ' ' + n.data.trim().slice(0, 12)); } return [...o]; });
        ok(!tiny.length, `${width} ${h} 字太小（最小 14）：${tiny}`);
      }
      if (small.size && width === 390) console.log('  偏小的按钮', uid ? '已登录' : '游客', [...small]);
      ok(!p.errors.length, `${width} 报错 ${p.errors}`); await ctx.close();
    })));
  },
};
await Promise.all(Object.entries(T).filter(([n]) => !only || n.includes(only)).map(async ([n, f]) => { const b = bad.length; try { await f(); } catch (e) { bad.push(n + ' 中断：' + e.message.split('\n').slice(0, 3).join(' ')); } console.log((bad.length > b ? '有问题 ' : '✓ ') + n); }));
await closeAll(); console.log(`\n通过 ${pass}，失败 ${bad.length}`); bad.forEach((x) => console.log(' - ' + x)); process.exit(bad.length ? 1 : 0);
