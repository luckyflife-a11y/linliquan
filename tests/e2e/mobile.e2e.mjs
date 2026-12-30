// 手机改版的完整流程测试。运行：CHROME=… OPENCC_DIR=… node tests/e2e/mobile.e2e.mjs
// 外部服务全部换成假的（见 harness.mjs），不会碰到真实网站和真实数据。
import { readdirSync } from 'node:fs';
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
  async '下架和重新发布，修改标题'() {
    const d = testDB(); d.linli_posts.push({ ...d.linli_posts.find((x) => x.id === 902), id: 960, user_id: U, category: '动态', topic: '装修维修', title: '【测试】我的装修故事', content: '（测试内容）正文第一段', created_at: new Date().toISOString() });
    const { page: p } = await open({ base, db: d, uid: U }), c = '#view article.post[data-id="960"]', S = process.env.SHOTS;
    const menu = async (t) => { await p.locator(c + ' .more').click(); await p.waitForTimeout(300); if (S && t === '下架帖子') await p.screenshot({ path: S + '/1-菜单.png' }); await p.locator('.sheet-menu button', { hasText: t }).click(); await p.waitForTimeout(700); };
    ok(await p.locator(c).count() === 1, '首页看得到'); await go(p, '#/post/960'); await menu('下架帖子');
    ok(/已下架/.test(await txt(p, '.hid-bar')), '详情页写明已下架'); if (S) await p.screenshot({ path: S + '/2-已下架.png' });
    await go(p, '#/', 700); ok(await p.locator(c).count() === 0, '首页不再显示'); await go(p, '#/s/装修故事', 700); ok(await p.locator(c).count() === 0, '搜不到');
    await go(p, '#/u/' + U, 700); ok(/已下架/.test(await txt(p, c + ' .p-hid')), '自己主页里还在，有标记'); if (S) await p.screenshot({ path: S + '/3-我的主页.png' });
    await go(p, '#/post/960/edit', 600); ok(await p.inputValue('#cpT') === '【测试】我的装修故事', '修改时有标题'); if (S) await p.screenshot({ path: S + '/4-修改.png' });
    await p.fill('#cpT', '【测试】新标题'); await p.click('#cpGo'); await p.waitForTimeout(900); ok(/新标题/.test(await txt(p, '.ptitle')), '标题改好了');
    await p.click('#unhideBtn'); await p.waitForTimeout(700); ok(!await p.locator('.hid-bar').count(), '重新发布后没有提示条');
    await go(p, '#/', 700); ok(await p.locator(c).count() === 1, '首页又看得到'); await go(p, '#/post/901'); await p.locator('.more').first().click(); await p.waitForTimeout(300); ok(!/下架/.test(await txt(p, '.sheet-menu')), '别人的帖子没有下架');
    ok(!p.errors.length, '没有报错：' + p.errors);
  },
  async '图片插在文字中间'() {
    const d = testDB(), im = (n) => `https://img.test/${n}_1200x800_s.jpg`, imgs = [1, 2, 3].map(im), content = '第一段\n\n[图2]\n\n第二段\n\n[图9]';
    d.linli_posts.push({ ...d.linli_posts.find((x) => x.id === 902), id: 961, user_id: U, category: '动态', topic: '装修维修', title: '【测试】插图', content, image_urls: imgs, created_at: new Date().toISOString() });
    d.linli_post_drafts = [{ id: 8, title: '（测试）草稿', content: '甲\n\n乙', status: 'draft', source: 'ai', neighborhood: 'Guelph', topic: '装修维修', image_urls: imgs.slice(0, 2), created_at: new Date().toISOString() }]; d.linli_bot_profiles = [];
    const { page: p } = await open({ base, db: d, uid: U, init: () => { window.__ADMIN = true; } }), c = '#view article.post[data-id="961"]';
    ok(!/图2/.test(await txt(p, c)), '列表里不显示标记'); ok(await p.locator(c + ' .strip .pic').count() === 3, '列表里三张图都在');
    await go(p, '#/post/961', 700); const order = await p.$$eval('.body-wrap > *', (a) => a.map((x) => x.dataset.zoom ?? x.innerText.trim())); ok(order.join('|') === '第一段|1|第二段\n\n[图9]', '顺序对：' + order.join('|'));
    ok((await p.$$eval('.strip .pic', (a) => a.map((x) => x.dataset.zoom))).join() === '0,2', '没插的图在最后'); ok(await txt(p, '.strip-n') === '1/2', '张数对');
    await p.click('.pic.inl'); await p.waitForTimeout(400); ok(await p.locator('.viewer, .pv, [role=dialog]').count() > 0, '点插图看大图'); await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    await go(p, '#/admin/drafts', 900); const ta = p.locator('[data-f=content]'); await ta.click(); await ta.evaluate((e) => { e.setSelectionRange(1, 1); e.dispatchEvent(new Event('select')); });
    await p.click('[data-ins="1"]'); ok(await ta.inputValue() === '甲\n\n[图2]\n\n乙', '插到光标那一段后面：' + await ta.inputValue());
    await p.click('[data-pics] [data-i="0"]'); ok(await ta.inputValue() === '甲\n\n[图1]\n\n乙', '删图后编号跟着变'); await p.click('[data-a=save]'); await p.waitForTimeout(600); ok(/\[图1\]/.test(await p.evaluate(() => window.__DB.linli_post_drafts[0].content)), '存好了');
    await go(p, '#/post/961/edit', 700); ok(await p.locator('.cp-ins').count() === 3, '修改帖子时也能插图'); ok(!p.errors.length, '没有报错：' + p.errors);
  },
  async '后台：草稿加图片，帖子管理下架'() {
    const d = testDB(), S = process.env.SHOTS; d.linli_post_drafts = [{ id: 7, title: '（测试）草稿', content: '（测试）正文', status: 'draft', source: 'ai', neighborhood: 'Guelph', topic: '装修维修', image_urls: [], created_at: new Date().toISOString() }]; d.linli_bot_profiles = [];
    const { page: p } = await open({ base, db: d, uid: U, width: 1100, init: () => { window.__ADMIN = true; } }); await go(p, '#/admin/drafts', 900);
    await p.setInputFiles('[data-pics] input', [ROOT + 'icons/apple-touch-icon.png', ROOT + 'icons/icon-512.png']); ok(await p.locator('[data-pics] img').count() === 2, '选好两张图'); if (S) { await p.setViewportSize({ width: 1100, height: 1500 }); await p.evaluate(() => scrollTo(0, 0)); await p.locator('.dr-card').screenshot({ path: S + '/5-草稿加图片.png' }); };
    await p.click('[data-a=save]'); await p.waitForTimeout(900); ok((await p.evaluate(() => window.__DB.linli_post_drafts[0].image_urls)).length === 2, '图片存进草稿');
    await p.locator('[data-pics] [data-i]').first().click(); await p.click('[data-a=save]'); await p.waitForTimeout(500); ok((await p.evaluate(() => window.__DB.linli_post_drafts[0].image_urls)).length === 1, '可以去掉一张');
    await go(p, '#/admin/posts', 900); const r = p.locator('.adm-row[data-id="901"]'); await r.locator('[data-hide]').click(); await p.waitForTimeout(700); ok(/已下架/.test(await r.innerText()) && /重新发布/.test(await r.innerText()), '管理员下架'); if (S) await p.screenshot({ path: S + '/6-帖子管理.png' });
    ok(!p.errors.length, '没有报错：' + p.errors);
  },
  async 'YouTube 视频：贴网址就能播放，新闻仍然只有链接'() {
    const d = testDB(), Y = 'aqz-KE-bpKQ', b = d.linli_posts.find((x) => x.id === 902);
    d.linli_posts.push({ ...b, id: 950, title: '【测试】带视频', category: '动态', content: `前面的字\nhttps://youtu.be/${Y}?t=30\n后面的字`, created_at: new Date().toISOString() },
      { ...b, id: 951, title: '【测试】新闻', topic: '本地新闻', category: '动态', content: `新闻正文。\n[CTV 新闻视频 ▶](https://www.youtube.com/watch?v=${Y})`, created_at: new Date().toISOString() });
    const { page: p } = await open({ base, db: d, uid: U });
    const c = p.locator('article.post[data-id="950"]'); ok(await c.locator('.yt-b').count() === 1 && !await c.locator('iframe').count(), '列表先放封面'); ok(!(await c.innerText()).includes('youtu'), '网址不显示');
    await c.locator('.yt-b').click(); ok((await c.locator('iframe').getAttribute('src')).includes(`${Y}?playsinline=1&rel=0&start=30&autoplay=1`), '点封面就播放'); ok(await p.evaluate(() => location.hash) === '#/', '没有跳走');
    await go(p, '#/post/950'); ok(await p.locator('.full .body').count() === 2 && await p.locator('.full .yt iframe').count() === 1, '详情页：文字、播放器、文字');
    await go(p, '#/post/951'); ok(!await p.locator('.full iframe').count() && await p.locator('.full a.plink').count() === 1, '新闻还是链接');
    await go(p, '#/new/post'); await p.fill('#cpC', `https://www.youtube.com/watch?v=${Y}`); ok(await p.locator('.cp-yt-i').count() === 1, '发帖时马上显示视频');
    ok(!p.errors.length, '没有报错：' + p.errors);
  },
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
      await go(p, '#/new/' + k); if (await p.locator('#cpT').count()) await p.fill('#cpT', '（测试）标题' + k); await p.fill('#cpC', '（测试）内容' + k); if (await p.locator('#cpP').isVisible()) await p.fill('#cpP', '12.5');
      if (k === 'sell') { await p.setInputFiles('#cpPics input', ROOT + 'icons/apple-touch-icon.png'); ok(await p.locator('#cpPics img').count() === 1, '图片预览'); }
      await p.click('#cpGo'); await p.waitForTimeout(700); const w = (await writes(p)).filter(([t]) => t === want[k]?.[0]).at(-1)?.[2] || {};
      ok(want[k] && (w.content || w.description || '').includes(k), k + ' 已写入'); if (want[k]?.[1]) ok(w.category === want[k][1], k + ' 分类 ' + w.category);
      if (k === 'free') ok(w.price === 0, '免费价格为 0'); if (k === 'sell') ok(w.price === 12.5 && w.image_urls?.length === 1, '二手价格和图片');
      ok(/#\/(post|e)\/\d+/.test(await p.evaluate(() => location.hash)), k + ' 发布后进入详情'); ok(!await p.evaluate((x) => localStorage.getItem('draft.' + x), k), k + ' 草稿已清');
    }
    ok(!p.errors.length, '没有报错：' + p.errors);
  },
  async '活动地点：选地址、小地图、拖标记、藏门牌号、只写文字'() {
    const F = (p, c) => ({ type: 'Feature', properties: { countrycode: 'CA', state: 'Ontario', city: 'Guelph', ...p }, geometry: { type: 'Point', coordinates: c } });
    const DATA = { guelph: [F({ type: 'city', name: 'Guelph', city: undefined }, [-80.2493, 43.546])], exhibition: [F({ type: 'other', name: 'Exhibition Park', housenumber: '81', street: 'London Road West' }, [-80.2623949, 43.5494547]), F({ type: 'street', name: 'Exhibition Street' }, [-80.2596, 43.5487])], '123 woolwich': [F({ type: 'house', housenumber: '123', street: 'Woolwich Street' }, [-80.2541, 43.5512])] };
    const px = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'), asked = [];
    const start = async (hash, db = testDB(), width = 390) => {
      const { page: p, ctx } = await open({ base, db, uid: U, width }); let busy = 0;
      await ctx.route('https://photon.komoot.io/**', (r) => { const u = new URL(r.request().url()), q = u.searchParams.get('q').toLowerCase(); asked.push([q, u.searchParams.get('lat')]); if (q.includes('busy') || (q.includes('once') && !busy++)) return r.fulfill({ status: 429, body: '', headers: { 'access-control-allow-origin': '*' } }); r.fulfill({ json: { features: DATA[Object.keys(DATA).find((k) => q.startsWith(k) || (q.includes('once') && k === 'exhibition'))] || [] }, headers: { 'access-control-allow-origin': '*' } }); });
      await ctx.route('https://tile.openstreetmap.org/**', (r) => r.fulfill({ body: px, contentType: 'image/png' })); await go(p, hash, 500); return p;
    };
    const say = async (p, t, ms = 900) => { await p.fill('#cpLoc', ''); await p.locator('#cpLoc').pressSequentially(t); await p.waitForTimeout(ms); }, last = async (p) => (await writes(p)).filter(([t]) => t === 'linli_events').at(-1)?.[2] || {};
    let p = await start('#/new/event'); await p.fill('#cpT', '（测试）野餐'); ok((await txt(p, '.pl-tip')).includes('门牌号请用私信说'), '有门牌号提醒');
    await say(p, 'Exhibition Park 野餐区'); ok(asked.at(-1)[0] === 'exhibition park' && asked.at(-1)[1] === '43.546', '只用英文部分查，附近优先：' + asked.at(-1)); ok(await p.locator('.pl-list [data-i]').count() === 2, '跳出匹配地址');
    await p.locator('.pl-list [data-i]').first().click(); await p.waitForSelector('.pl-map .bm-pin'); ok(await p.inputValue('#cpLoc') === 'Exhibition Park 野餐区, 81 London Road West', '填好地点：' + await p.inputValue('#cpLoc')); ok(!await p.locator('.pl-warn').count(), '公园不提醒门牌');
    await p.locator('.pl-map').scrollIntoViewIfNeeded(); await p.waitForTimeout(300); const b = await p.locator('.pl-map .bm-pin').boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2; await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 30, y + 10, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(300); ok((await txt(p, '.pl-foot')).includes('你放的位置'), '拖动标记有回应');
    await p.focus('#cpLoc'); await p.keyboard.press('End'); await p.keyboard.type(' 2楼'); await p.waitForTimeout(700); ok(await p.locator('.pl-map').count() === 1, '补几个字不会丢掉位置');
    await go(p, '#/', 300); await go(p, '#/new/event', 600); ok(await p.locator('.pl-map .bm-pin').count() === 1, '草稿里的位置还在');
    await p.focus('#cpLoc'); await p.keyboard.press('Enter'); await p.waitForTimeout(300); ok(!(await writes(p)).some(([t]) => t === 'linli_events'), '键盘回车不会直接发布');
    await p.click('#cpGo'); await p.waitForTimeout(900); let w = await last(p); ok(Math.abs(w.lat - 43.5494) < 0.003 && w.lat !== 43.5494547 && w.lon > -80.2623 && w.loc_approx === false, '存下拖动后的位置：' + JSON.stringify([w.lat, w.lon, w.loc_approx]));
    await p.waitForSelector('#evMap .bm-pin', { timeout: 3000 }).catch(() => {}); ok(await p.locator('#evMap .bm-pin').count() === 1, '活动页有小地图'); ok((await p.locator('.ev-where .btn').getAttribute('href').catch(() => '')).includes(`destination=${w.lat},${w.lon}`), '导航到同一个位置'); ok(!p.errors.length, '没有报错：' + p.errors);
    p = await start('#/new/event'); await p.fill('#cpT', '（测试）家里包饺子'); await say(p, '123 Woolwich St'); await p.locator('.pl-list [data-i]').first().click(); await p.waitForTimeout(400); ok(await p.locator('.pl-warn').isVisible(), '门牌地址有明显提醒'); await p.click('[data-blur]'); await p.waitForTimeout(400); ok(await p.inputValue('#cpLoc') === 'Woolwich St 附近', '文字没有门牌号'); ok(!await p.locator('.pl-map .bm-pin').count(), '大概位置没有标记');
    await p.click('#cpGo'); await p.waitForTimeout(900); w = await last(p); ok(w.lat === 43.55 && w.lon === -80.25 && w.loc_approx === true && !JSON.stringify(w).includes('123'), '只存大概位置'); ok(!await p.locator('.ev-where .btn').count() && /大概位置/.test(await txt(p, '.ev-where')), '大概位置不给导航'); ok(!p.errors.length, '没有报错：' + p.errors);
    p = await start('#/new/event'); await p.fill('#cpT', '（测试）烧烤'); await say(p, '我家后院'); ok(/直接写文字/.test(await txt(p, '.pl-list')), '找不到时有说明'); await p.click('#cpGo'); await p.waitForTimeout(900); w = await last(p); ok(w.location === '我家后院' && !('lat' in w), '只写文字可以发布'); ok(!await p.locator('.ev-where').count(), '没有位置就不放地图');
    p = await start('#/new/event'); await say(p, 'busy place', 2400); ok(/现在查不到/.test(await txt(p, '.pl-list')), '服务忙时有说明'); await say(p, 'once', 2400); ok(await p.locator('.pl-list [data-i]').count() === 2, '忙一次会自动再试'); await p.click('[data-text]'); ok(await p.locator('.pl-list').isHidden() && !await p.locator('.pl-map').count(), '可以选只写文字'); await say(p, 'Exhibition'); await p.locator('.pl-list [data-i]').first().click(); await p.waitForTimeout(300); await p.click('[data-off]'); ok(!await p.locator('.pl-map').count(), '可以不要地图'); ok(!p.errors.length, '没有报错：' + p.errors);
    const db = testDB(); Object.assign(db.linli_events.find((e) => e.id === 71), { created_by: U, location: 'Exhibition Park, 81 London Road West', lat: 43.5494547, lon: -80.2623949, loc_approx: false });
    p = await start('#/e/71/edit', db); ok(await p.locator('.pl-map .bm-pin').count() === 1, '修改活动时带出地图'); await p.click('[data-off]'); await p.click('#cpGo'); await p.waitForTimeout(700); ok(!await p.locator('.ev-where').count() && /Exhibition Park/.test(await txt(p, '.facts')), '去掉地图会存下来'); ok(!p.errors.length, '没有报错：' + p.errors);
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
  async '二级页面标题在正中间；打字时评论框下面垫底色'() {
    for (const width of [360, 390, 430]) {
      const { page: p } = await open({ base, db: testDB(), uid: U, width, hash: '#/post/902' }); await p.waitForSelector('.cmt');
      for (const h of ['#/post/902', '#/settings', '#/blocked', '#/e/71', '#/u/t1']) { await go(p, h, 500); const d = await p.evaluate(() => { const r = document.createRange(); r.selectNodeContents(document.querySelector('#tbTitle')); const b = r.getBoundingClientRect(); return b.width ? (b.left + b.right) / 2 - innerWidth / 2 : 999; }); ok(Math.abs(d) <= 1, `${width} ${h} 标题偏了 ${d}`); }
      await go(p, '#/post/902', 500); await p.click('#tbBack', { trial: true });
      const pad = () => p.evaluate(() => { const s = getComputedStyle(document.querySelector('#cform'), '::after'); return s.content !== 'none' && parseFloat(s.height) > 200 && parseFloat(s.width) >= innerWidth && s.backgroundColor === 'rgb(255, 255, 255)'; });
      ok(!await pad(), '没打字时不垫'); await p.click('#ctext'); ok(await pad(), '打字时垫了底色'); ok(!p.errors.length, '没有报错：' + p.errors);
    }
  },
  async '分享出去的帖子网页：点“加入邻里圈”直接是注册'() {
    const id = readdirSync(ROOT + '/p')[0], WX = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.50';
    const { page: p } = await open({ base, db: testDB(), hash: `p/${id}/index.html`, ua: WX }); await p.tap('.top .j'); await p.waitForSelector('#joinForm'); await p.waitForTimeout(500);
    const g = await p.evaluate(() => ({ on: document.querySelector('[data-mode].on').dataset.mode, go: document.querySelector('#jgo').textContent, h: location.hash, google: document.querySelectorAll('[data-sso=google]').length, tip: document.querySelector('.social-box').textContent, over: document.documentElement.scrollWidth - innerWidth, y: document.querySelector('#jgo').getBoundingClientRect().bottom - innerHeight }));
    ok(g.on === 'signup' && g.go === '注册' && g.h === '#/signup', '直接是注册表单 ' + JSON.stringify(g)); ok(!g.google && /在浏览器打开/.test(g.tip), '微信里不放谷歌按钮，说明怎么用'); ok(g.over <= 0 && g.y <= 0, '不用往下滑就能看到注册按钮'); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + 'j.png' });
    await p.goBack(); await p.waitForTimeout(500); ok(await p.locator('.top .j').count() === 1, '返回还是刚才的帖子网页'); ok(!p.errors.length, '没有报错：' + p.errors);
    const { page: s } = await open({ base, db: testDB(), hash: '#/signup/902' }); await s.waitForSelector('#joinForm'); await s.waitForTimeout(400); ok(await s.locator('[data-sso=google]').count() === 1, '普通浏览器还有谷歌登录');
    const { page: u } = await open({ base, db: testDB(), uid: U, hash: '#/signup/902' }); await u.waitForTimeout(500); ok(await u.evaluate(() => location.hash) === '#/post/902', '已经登录的人直接看那条帖子');
  },
  async 'App 里底部不留太多空白，也不碰到手机底部的横线'() {
    const { page: p } = await open({ base, db: testDB(), uid: U }); await p.waitForSelector('.tabbar');
    const m = (sel, sub) => p.evaluate(([a, b]) => { const r = document.querySelector(a).getBoundingClientRect(), k = [...document.querySelectorAll(b)].map((e) => e.getBoundingClientRect().bottom); return { h: Math.round(r.height), end: Math.round(r.bottom), gap: Math.round(innerHeight - Math.max(...k)) }; }, [sel, sub]);
    const shot = async (n) => { if (!process.env.SHOT) return; await p.evaluate(() => { const d = document.createElement('div'); d.id = 'hi'; d.style.cssText = 'position:fixed;bottom:8px;left:50%;width:139px;height:5px;margin-left:-70px;border-radius:5px;background:#000;z-index:99'; document.body.append(d); }); await p.screenshot({ path: process.env.SHOT + n + '.png' }); await p.evaluate(() => document.querySelector('#hi').remove()); };
    await p.evaluate(() => document.documentElement.style.setProperty('--safe-b', '34px')); const web = await m('.tabbar', '.tabbar a>*'); await shot('b1'); ok(web.h === 96 || web.h === 97, '浏览器里和原来一样 ' + JSON.stringify(web));
    await p.evaluate(() => document.body.classList.add('is-app')); const app = await m('.tabbar', '.tabbar a>*'); await shot('b2'); ok(web.h - app.h === 20 && app.end === 844, 'App 里矮了 20 ' + JSON.stringify(app)); ok(app.gap >= 18, '离底部横线还有距离 ' + app.gap);
    await go(p, '#/post/902', 500); const r = await m('#cform', '#ctext'); await shot('b3'); ok(r.gap >= 18 && r.gap <= 30, '评论框下面也不空 ' + JSON.stringify(r));
    await p.evaluate(() => document.documentElement.style.setProperty('--safe-b', '0px')); ok((await m('#cform', '#ctext')).gap >= 8, '没有横线的手机也正常');
  },
  async '新帖子的网页还没生成时，分享能打开的地址'() {
    const { page: p, ctx } = await open({ base, db: testDB(), uid: U, init: () => { window.__sys = []; Object.defineProperty(navigator, 'share', { value: async (d) => { window.__sys.push(d.url); } }); }, ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 Version/18.5 Mobile/15E148 Safari/604.1' });
    let live = false; const asked = []; // 把 fongbee.com 指到本地文件，不碰真实网站
    await ctx.route('https://fongbee.com/**', async (r) => { const u = new URL(r.request().url()); if (/vendor\/supabase/.test(u.pathname)) return r.fallback(); if (/^\/p\//.test(u.pathname)) { asked.push(u.pathname); return r.fulfill({ status: live ? 200 : 404, body: '' }); } r.fulfill({ response: await ctx.request.get(base + u.pathname.slice(1) + u.search) }); });
    const url = async (h) => { if (p.url().includes('fongbee')) await p.reload(); else await p.goto('https://fongbee.com/' + h); await p.waitForSelector('.share'); await p.waitForTimeout(500); await p.locator('.share').first().tap(); await p.waitForTimeout(300); return p.evaluate(() => window.__sys.at(-1)); };
    ok(await url('#/post/902') === 'https://fongbee.com/#/post/902', '网页还没有：分享网站里的地址'); ok(asked.includes('/p/902/'), '查过网页在不在'); live = true; ok(await url('#/post/902') === 'https://fongbee.com/p/902/', '网页有了：分享正式网页'); ok(!p.errors.length, '没有报错：' + p.errors);
  },
  async '分享：手机开系统面板；没有系统面板时用我们的；电脑直接复制'() {
    const init = () => { window.__clip = []; window.__sys = []; Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { if (window.__noclip) throw new Error('no'); window.__clip.push(t); } } }); Object.defineProperty(navigator, 'share', { value: sessionStorage.__noshare ? undefined : async (d) => { window.__sys.push(d); }, configurable: true }); window.prompt = (a, b) => { window.__ask = b; }; };
    const noShare = new Function(`sessionStorage.__noshare = 1; (${init})()`);
    const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
    const hit = async (x, btn) => { await x.locator(btn).first().tap(); if (btn === '#evShare') { await x.waitForSelector('[data-s=more]'); await x.waitForTimeout(350); await x.tap('[data-s=more]'); await x.waitForTimeout(350); } }; // 活动先选发到哪里，点“更多”才是手机的面板
    for (const [hash, btn] of [['#/post/902', '.share'], ['#/e/71', '#evShare'], ['#/b/88', '#bpShare']]) {
      const db = testDB(); db.linli_businesses.push({ id: 88, name: '【测试】小店', description: '（测试）', categories: ['餐馆'], owner_id: 't1', created_at: '2026-12-16T03:30:28Z', neighborhood: 'Guelph' });
      const { page: p } = await open({ base, db, uid: U, hash, init: noShare, ua: IOS }); await p.waitForSelector(btn);
      for (const ua of [IOS, IOS.replace('Version/18.5', 'CriOS/150.0.7871.46')]) { const { page: s } = await open({ base, db, uid: U, hash, init, ua }); await s.waitForSelector(btn); await hit(s, btn); await s.waitForTimeout(400); ok(await s.evaluate(() => window.__sys.length === 1 && !!window.__sys[0].title && /^https?:/.test(window.__sys[0].url) && !document.querySelector('.sheet-bg')), hash + ' 直接打开手机自己的面板'); }
      await hit(p, btn); await p.waitForSelector('[data-s=wx]'); { const g = await p.evaluate(() => ({ t: document.querySelector('.sh-card b').textContent, wa: document.querySelector('[data-s=wa]').href, sms: document.querySelector('[data-s=sms]').href, n: document.querySelectorAll('.sh-to>*').length, small: [...document.querySelectorAll('.sheet [data-s]')].filter((e) => e.getBoundingClientRect().height < 44).length, over: [...document.querySelectorAll('.sh-to>*')].some((e) => e.scrollWidth > e.clientWidth + 1) })); ok(g.t.includes('测试') && g.n === 4 && !g.small && !g.over, hash + ' 面板有标题和四个入口 ' + JSON.stringify(g)); ok([g.wa, g.sms].every((x) => { const d = decodeURIComponent(x); return d.includes(g.t + '\n') && /\nhttps?:/.test(d); }), 'WhatsApp 和短信带着标题和链接'); } ok(await p.evaluate(() => !window.__sys.length), hash + ' 先问发到哪里'); if (process.env.SHOT && btn === '.share') { await p.waitForTimeout(400); await p.screenshot({ path: process.env.SHOT + '1.png' }); }
      await p.tap('[data-s=wx]'); await p.waitForSelector('.wx-go'); await p.waitForTimeout(400); const c = await p.evaluate(() => window.__clip[0]); ok(/^.+\nhttps?:\/\/\S+$/.test(c), hash + ' 标题和链接一起复制：' + c); ok(await p.getAttribute('.wx-go', 'href') === 'weixin://' && await p.locator('.sheet-bg').count() === 1, '告诉怎么粘贴，可以打开微信');
      ok(await p.evaluate(() => { const a = document.querySelector('.wx-go').getBoundingClientRect(); return a.height >= 48 && a.bottom <= innerHeight && document.documentElement.scrollWidth <= innerWidth; }), '按钮够大、看得全'); if (process.env.SHOT && btn === '.share') await p.screenshot({ path: process.env.SHOT + '2.png' });
      await p.tap('.sheet-x'); await p.waitForTimeout(350);
      await hit(p, btn); await p.tap('[data-s=link]'); await p.waitForTimeout(300); ok(await p.evaluate(() => /^https?:\S+$/.test(window.__clip.at(-1))), '只复制链接'); await p.evaluate(() => { window.__noclip = 1; }); await hit(p, btn); await p.tap('[data-s=wx]'); await p.waitForTimeout(300); ok(await p.evaluate(() => /\nhttp/.test(window.__ask || '')), '不能自动复制时让人自己复制'); ok(!p.errors.length, '没有报错：' + p.errors);
    }
    const { page: w } = await open({ base, db: testDB(), uid: U, hash: '#/post/902', init, ua: IOS + ' MicroMessenger/8.0.50' }); await w.waitForSelector('.share'); await w.locator('.share').first().tap(); await w.waitForSelector('.sh-steps'); ok(await w.evaluate(() => window.__clip.length === 1), '在微信里直接复制好'); ok(await w.locator('.wx-go').count() === 0, '已经在微信里就不用再打开');
    const { page: d } = await open({ base, db: testDB(), uid: U, hash: '#/post/902', init, ua: 'Mozilla/5.0 (Macintosh) Chrome/140 Safari/537.36' }); await d.waitForSelector('.share'); await d.locator('.share').first().click(); await d.waitForTimeout(300); ok(await d.evaluate(() => window.__clip.length === 1 && !document.querySelector('.sheet-bg')), '电脑上直接复制');
  },
  async '点评论框时页面不动；回复的那条不会被键盘挡住'() {
    // 假键盘：打字时可见高度少 380
    const init = () => { const v = new EventTarget(); let k = 0; Object.assign(v, { offsetTop: 0, offsetLeft: 0, scale: 1 }); Object.defineProperty(v, 'height', { get: () => innerHeight - k }); Object.defineProperty(v, 'width', { get: () => innerWidth }); Object.defineProperty(window, 'visualViewport', { value: v }); window.__kb = (h) => { k = h; v.dispatchEvent(new Event('resize')); };
      const f = HTMLElement.prototype.focus; window.__focus = []; HTMLElement.prototype.focus = function (o) { window.__focus.push([this.id, !!o?.preventScroll]); return f.call(this, o); }; };
    const { page: p } = await open({ base, db: testDB(), uid: U, hash: '#/post/902', init }); await p.waitForSelector('.cmt');
    await p.evaluate(() => scrollTo(0, 120)); await p.waitForTimeout(200); const y = await p.evaluate(() => scrollY);
    await p.tap('#ctext'); ok(await p.evaluate(() => document.activeElement.id === 'ctext' && window.__focus.some(([i, q]) => i === 'ctext' && q)), '点一下就能打字，并且不让页面滚动');
    await p.evaluate(() => window.__kb(380)); await p.waitForTimeout(400); ok(await p.evaluate(() => scrollY) === y, '页面停在原处'); ok(await p.evaluate(() => Math.round(document.querySelector('#cform').getBoundingClientRect().bottom)) === 844 - 380, '输入栏在键盘上面');
    await p.keyboard.type('（测试）好的'); ok(await p.inputValue('#ctext') === '（测试）好的', '能打字'); await p.evaluate(() => { document.activeElement.blur(); window.__kb(0); }); await p.waitForTimeout(200); ok(await p.evaluate(() => Math.round(document.querySelector('#cform').getBoundingClientRect().bottom)) === 844, '收起键盘后回到底部');
    await p.evaluate(() => scrollTo(0, 1e6)); await p.waitForTimeout(300); const c = p.locator('.cmt').last(); await c.locator('.c-re').tap(); await p.evaluate(() => window.__kb(380)); await p.waitForTimeout(1200);
    ok(await p.evaluate(() => { const e = [...document.querySelectorAll('.cmt')].at(-1).getBoundingClientRect(), b = document.querySelector('#cform').getBoundingClientRect(); return e.bottom <= b.top && e.top >= 0; }), '回复的那条看得见'); ok(!p.errors.length, '没有报错：' + p.errors);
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
    const box = await p.evaluate(() => { const a = document.querySelector('article.post[data-id="901"]'), k = [...a.querySelectorAll('.strip .pic')].map((e) => e.getBoundingClientRect()), b = a.querySelector('.body').getBoundingClientRect(); return [k[0].left - b.left, innerWidth - k[1].left, k[0].height]; });
    ok(Math.abs(box[0]) < 1 && box[1] > 40 && box[2] <= 240, '多图：第一张对齐文字，露出下一张 ' + box); const gaps = await p.evaluate(() => [...document.querySelectorAll('article.post .body-wrap,article.post .ptitle')].map((e) => { const r = e.getBoundingClientRect(); return [r.left, innerWidth - r.right]; }).filter(([l, r]) => Math.abs(l - r) > 1 && r < 60)); ok(!gaps.length, '帖子左右留白一样宽 ' + JSON.stringify(gaps));
    await p.locator('article.post[data-id="901"] [data-zoom]').first().click(); await p.waitForTimeout(200); ok((await txt(p, '.vw-n')).startsWith('1 / 3'), '全屏 1/3'); await p.keyboard.press('Escape'); ok(!await p.locator('.viewer').count(), '关闭全屏');
    const more = () => p.locator('article.post[data-id="901"] .more').click().then(() => p.waitForTimeout(250)); await more(); ok(/举报/.test(await txt(p, '.sheet-menu')) && /屏蔽/.test(await txt(p, '.sheet-menu')), '有举报和屏蔽');
    await p.locator('.sheet-menu button', { hasText: '举报' }).click(); await p.waitForTimeout(400); await p.locator('.rmodal label, .rmodal input[type=radio]').first().click(); await p.locator('.rmodal .btn').last().click(); await p.waitForTimeout(400); ok((await writes(p)).some(([t, , r]) => t === 'linli_reports' && r.target_type === 'post'), '举报已提交');
    await p.evaluate(() => document.querySelectorAll('.rmodal').forEach((x) => x.closest('.modal,.rm-bg,div')?.parentElement?.closest('body>div')?.remove())); if (await p.locator('.sheet-bg').count()) await p.keyboard.press('Escape'); await go(p, '#/events'); await go(p, '#/'); await more(); await p.locator('.sheet-menu button', { hasText: '屏蔽' }).click(); await p.waitForTimeout(600); ok((await writes(p)).some(([t]) => t === 'linli_blocks'), '屏蔽已提交'); await go(p, '#/events'); await go(p, '#/'); ok(!await p.locator('article.post[data-id="901"]').count(), '屏蔽后看不到'); ok(!p.errors.length, '没有报错：' + p.errors);
  },
  async '开着旧网页的手机会自动换成新版'() {
    const { page: p } = await open({ base, db: testDB(), uid: U, hash: '#/messages/t1' }); let v = 999, n = 0; await p.waitForTimeout(500); p.on('load', () => n++);
    await p.route(base, async (r) => { const x = await r.fetch(); r.fulfill({ response: x, body: (await x.text()).replace(/app\.js\?v=\d+/, r.request().resourceType() === 'document' ? '$&' : 'app.js?v=' + v) }); });
    const back = (skip = 7e4) => p.evaluate((s) => { const d = Date.now; Date.now = () => d() + s; document.dispatchEvent(new Event('visibilitychange')); Date.now = d; }, skip).then(() => p.waitForTimeout(900));
    await back(0); ok(n === 0, '刚打开不查'); await p.fill('#chatText', '写了一半'); await back(); ok(n === 0 && await p.inputValue('#chatText') === '写了一半', '正在打字不刷新');
    await p.fill('#chatText', ''); await back(); for (let i = 0; i < 40 && !n; i++) await p.waitForTimeout(200); await p.locator('.chat-send').waitFor({ timeout: 8000 }).catch(() => {}); ok(n === 1, '空下来以后刷新一次 ' + n); ok(await p.evaluate(() => location.hash) === '#/messages/t1' && await p.locator('.chat-send').isVisible(), '还在同一个对话');
    await back(); await back(14e4); ok(n === 1, '同一个新版不会反复刷新 ' + n); ok(!p.errors.length, '没有报错：' + p.errors);
  },
  async '消息分类、未读、私信、我的'() {
    const { page: p } = await open({ base, db: testDB(), uid: U }); ok(await txt(p, '#tBadge') === '3', '未读 3'); await go(p, '#/messages'); const tabs = await txt(p, '.inbox-tabs'); for (const x of ['私信', '评论与回复', '赞和关注', '活动', '系统']) ok(tabs.includes(x), '分类 ' + x);
    for (const h of ['#/', '#/news', '#/events', '#/messages', '#/notifications', '#/u/' + U, '#/settings']) { await go(p, h); ok(await p.locator('#tabbar').isVisible(), '底部菜单在：' + h); }
    await go(p, '#/messages/t1', 600); await p.locator('.chat-send textarea').fill('（测试）还在'); await p.locator('.chat-send button').last().click(); await p.waitForTimeout(500); ok((await writes(p)).some(([t, , r]) => t === 'linli_messages' && r.recipient_id === 't1'), '私信发出');
    await go(p, '#/notifications', 900); ok(await p.locator('.notif').count() === 4, '通知 4 条'); await go(p, '#/u/' + U); const me = await txt(p, '#view'); for (const x of ['帖子', '回复', '收藏', '活动', '编辑资料', '设置']) ok(me.includes(x), '我的：' + x); ok(!p.errors.length, '没有报错：' + p.errors);
  },
  async '报名、收藏店、搜索、简繁、删除自己的帖子'() {
    const { page: p } = await open({ base, db: testDB(), uid: U, hash: '#/events' }); await p.locator('button', { hasText: '感兴趣' }).first().click(); await p.waitForTimeout(400); ok((await writes(p)).some(([t]) => t === 'linli_event_rsvps'), '报名'); await go(p, '#/s/沙发'); ok((await txt(p, '#list')).includes('双人沙发'), '搜到沙发');
    await go(p, '#/new/life'); await p.fill('#cpC', '（测试）要删的'); await p.click('#cpGo'); await p.waitForTimeout(700); await p.locator('article.full .more').click(); await p.waitForTimeout(250); await p.locator('.sheet-menu button', { hasText: '删除' }).click(); await p.waitForTimeout(600); await go(p, '#/'); ok(!(await txt(p, '#view')).includes('要删的'), '已删除');
    await go(p, '#/settings'); await p.click('#stLang'); await p.waitForTimeout(1500); ok(/設定|設置|鄰里/.test(await p.locator('body').innerText()), '繁体'); ok(!p.errors.length, '没有报错：' + p.errors);
  },
  async '换城市：用位置、先问再换、回家提醒、30 天后再问'() {
    // 假的定位：LOC 是人所在的城市；PERM 是浏览器有没有记住允许
    const D = 864e5, start = async (loc, { perm = 'granted', uid = U, store = {} } = {}) => {
      const { page: p } = await open({ base, db: testDB(), uid, store, init: `Object.defineProperty(navigator,'permissions',{value:{query:async()=>({state:'${perm}'})}});Object.defineProperty(navigator,'geolocation',{value:{getCurrentPosition(ok,no){window.__ASKED=(window.__ASKED||0)+1;${loc ? "setTimeout(()=>ok({coords:{latitude:43,longitude:-80}}),30)" : "no({code:1})"}}}});` });
      return p;
    };
    const at = (p, city) => p.route('**/photon.komoot.io/reverse**', (r) => r.fulfill({ json: { features: [{ geometry: { coordinates: [-80, 43] }, properties: { name: city, type: 'city', city, state: 'Ontario', countrycode: 'CA' } }] }, headers: { 'access-control-allow-origin': '*' } }));
    const reload = async (p) => { await p.reload(); await p.waitForTimeout(700); }, ls = (p, k) => p.evaluate((x) => localStorage.getItem(x), k), btn = (p, t) => p.locator('#locAsk button', { hasText: t }), asked = (p) => p.evaluate(() => window.__ASKED || 0);
    const fresh = (p) => p.evaluate(() => { sessionStorage.removeItem('locArea'); localStorage.removeItem('locChk'); });
    // 登录、到了外地 → 问 → 看看 → 回家 → 问换回来
    let p = await start(true); await at(p, 'Waterloo'); await fresh(p); await reload(p);
    ok(/你现在好像在/.test(await txt(p, '#locAsk')) && !await ls(p, 'viewArea'), '到外地先问，不自动换'); await btn(p, '看看').click(); await p.waitForTimeout(400); ok(await ls(p, 'viewArea') === 'Waterloo' && !await p.locator('.locask').count(), '点了才换');
    await p.unroute('**/photon.komoot.io/reverse**'); await at(p, 'Guelph'); await fresh(p); await reload(p); ok(/换回来吗/.test(await txt(p, '#locAsk')), '回家问换回来'); await btn(p, '换回').click(); await p.waitForTimeout(400); ok(!await ls(p, 'viewArea') && !await p.locator('.locask').count(), '换回自己的城市');
    // 自己挑的城市，在家看也不追问
    await p.evaluate(() => localStorage.setItem('viewArea', 'Waterloo')); await fresh(p); await reload(p); ok(!await p.locator('.locask').count(), '自己选的城市不追问'); ok(!p.errors.length, '没有报错：' + p.errors);
    // 不用了：30 天内不问，过了再问；旧格式也能读
    p = await start(true, { store: { locSkip: 'Waterloo' } }); await at(p, 'Waterloo'); await fresh(p); await reload(p); ok(!await p.locator('.locask').count(), '旧版的“不用了”仍然有效');
    await p.evaluate((t) => localStorage.setItem('locSkip', JSON.stringify({ Waterloo: t })), Date.now() - 31 * D); await reload(p); ok(await btn(p, '不用了').count() === 1, '30 天后再问'); await btn(p, '不用了').click(); await reload(p); ok(!await p.locator('.locask').count(), '刚点过不用了，不再问'); ok(!p.errors.length, '没有报错：' + p.errors);
    // 浏览器没记住允许：不弹权限，过一天问还在不在
    p = await start(true, { perm: 'prompt', store: { viewArea: 'Waterloo', viewLoc: String(Date.now() - 2 * D) } }); await p.waitForTimeout(300); ok(/还在/.test(await txt(p, '#locAsk')) && !await asked(p), '查不到位置时一天后问，不弹权限'); await btn(p, '继续看').click(); await reload(p); ok(!await p.locator('.locask').count(), '继续看以后不马上再问');
    // 没登录：按钮可以用；不允许时说清楚
    p = await start(true, { perm: 'prompt', uid: null }); await at(p, 'Waterloo'); ok(!await asked(p), '打开网站不会自己要位置'); await p.click('#tbCity'); await p.waitForTimeout(300); await p.click('#vwLoc'); await p.waitForTimeout(700); ok(await ls(p, 'viewArea') === 'Waterloo' && !await p.locator('.sheet-bg').count(), '游客用位置换城市'); ok(!p.errors.length, '没有报错：' + p.errors);
    p = await start(false, { perm: 'prompt', uid: null }); await p.click('#tbCity'); await p.waitForTimeout(300); await p.click('#vwLoc'); await p.waitForTimeout(200); ok(/自己选/.test(await txt(p, '#vwLocMsg')) && !await p.locator('#vwLoc').isDisabled(), '不允许位置时有说明'); ok(await p.locator('#vwOk').isVisible(), '定位不成时自动展开自己选'); await p.keyboard.press('Escape'); await p.waitForTimeout(400); await p.click('#tbCity'); await p.waitForTimeout(300); ok(!await p.locator('#vwOk').isVisible(), '选其他城市默认收起'); await p.click('#vwMore summary'); await p.waitForTimeout(200); await p.selectOption('.sheet .area-prov', { label: '安大略省' }); await p.selectOption('#vwArea', 'Waterloo'); await p.click('#vwOk'); await p.waitForTimeout(300); ok(await ls(p, 'viewArea') === 'Waterloo' && !await ls(p, 'viewLoc'), '展开后能选城市'); await p.click('#tbCity'); await p.waitForTimeout(400); ok(!/已经有内容/.test(await txt(p, '.sheet')) && !await p.locator('[data-c="*"]').isVisible(), '打开时只有简单几项'); await p.click('#vwMore summary'); await p.waitForTimeout(200); await p.click('[data-c="*"]'); await p.waitForTimeout(300); ok(await ls(p, 'viewArea') === '*', '还能看所有地区'); ok(!p.errors.length, '没有报错：' + p.errors);
  },
  async '活动海报：AI 画图、换字、发布、出错提示'() {
    const { page: p } = await open({ base, db: testDB(), uid: U, hash: '#/new/event' });
    const art = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 896; c.height = 1104; const g = c.getContext('2d'); g.fillStyle = '#7fae94'; g.fillRect(0, 0, 896, 1104); return c.toDataURL('image/jpeg').split(',')[1]; });
    const img = process.env.ART ? (await import('node:fs')).readFileSync(process.env.ART).toString('base64') : art, shot = (n) => process.env.SHOTS && p.screenshot({ path: `${process.env.SHOTS}/${n}.png` });
    await p.click('#cpAi'); ok(!(await p.evaluate(() => window.__CALLS)), '没填名称不会去画');
    await p.fill('#cpT', '（测试）周末河边散步'); await p.fill('#cpLoc', '测试公园正门'); await p.fill('#cpC', '（测试）带水'); await p.evaluate(() => { window.__POSTER = { err: 'user' }; });
    await p.locator('#cpAi').scrollIntoViewIfNeeded(); await shot('1-按钮'); await p.click('#cpAi'); ok(await p.locator('.po-wait').count() === 1, '显示正在画'); await shot('2-正在画'); await p.waitForTimeout(600); ok(/5 张已经用完/.test(await p.locator('body').innerText()), '次数用完有说明'); ok(await p.locator('#cpAi').count() === 1, '出错后还能再点');
    await p.evaluate((image) => { window.__POSTER = { image, left: 4 }; }, img); await p.click('#cpAi'); await p.click('#cpGo'); await p.waitForTimeout(300); ok((await p.evaluate(() => location.hash)) === '#/new/event', '画的时候不会发布'); await p.waitForSelector('.po-pic img', { timeout: 8000 });
    ok(/还能画 4 张/.test(await txt(p, '.po-acts')), '显示剩余次数'); ok(!await p.locator('#cpPics').isVisible(), '不重复显示上传格子'); const call = await p.evaluate(() => window.__CALLS.at(-1)); ok(call[0] === 'linli-poster' && call[1].title.includes('河边') && call[1].type, '发出名称和类型');
    await p.locator('.cp-poster').scrollIntoViewIfNeeded(); await shot('3-画好了'); const a = await p.locator('.po-pic img').getAttribute('src'); await p.fill('#cpT', '（测试）社区中秋赏月晚会暨亲子灯笼手工活动'); await p.waitForTimeout(1500); ok(await p.locator('.po-pic img').getAttribute('src') !== a, '改名称后海报更新');
    if (process.env.SHOTS) { await p.click('#cpAiSee'); await p.waitForTimeout(500); await shot('4-长名称大图'); await p.keyboard.press('Escape'); await p.waitForTimeout(300); await p.fill('#cpT', '周末河边散步'); await p.waitForTimeout(900); await p.click('#cpAiSee'); await p.waitForTimeout(500); await shot('5-大图'); await p.keyboard.press('Escape'); await p.waitForTimeout(300); }
    await p.click('#cpAiX'); await p.waitForTimeout(100); ok(await p.locator('#cpPics').isVisible() && await p.locator('#cpAi').count() === 1, '不用这张，回到原样'); await p.click('#cpAi'); await p.waitForSelector('.po-pic img');
    await p.click('#cpGo'); await p.waitForTimeout(2500); const w = (await writes(p)).filter(([t]) => t === 'linli_events').at(-1)?.[2] || {}; ok(/_\d+x\d+/.test(w.image_url), '海报已上传 ' + w.image_url); ok(!p.errors.length, '没有报错：' + p.errors);
    await go(p, '#/new/life'); ok(!await p.locator('#cpPoster').count(), '普通帖子没有这个按钮');
    const { page: g } = await open({ base, db: testDB(), hash: '#/new/event' }); await g.fill('#cpT', '（测试）散步'); await g.click('#cpAi'); ok(await g.locator('.sheet-join').count() === 1, '没登录先请登录'); ok(!await g.evaluate(() => window.__CALLS), '没登录不会去画');
  },
  async '线上活动：填链接、发布、登录后才看到、修改'() {
    const shot = (p, n) => process.env.SHOTS && p.screenshot({ path: `${process.env.SHOTS}/${n}.png` });
    const { page: p } = await open({ base, db: testDB(), uid: U, hash: '#/new/event' });
    ok(await p.locator('#cpLoc').isVisible() && !await p.locator('#cpLink').isVisible(), '一开始是线下'); await p.locator('.seg label').nth(1).click();
    ok(!await p.locator('#cpLoc').isVisible() && await p.locator('#cpLink').isVisible(), '选线上后换成链接栏');
    await p.fill('#cpT', '（测试）线上读书会'); await p.fill('#cpC', '（测试）一起聊书'); await p.fill('#cpLink', '晚点发'); await p.click('#cpGo'); await p.waitForTimeout(200); ok(/链接好像不对/.test(await p.locator('body').innerText()), '链接不对有提示');
    await p.fill('#cpLink', '邀请您参加会议 https://us02web.zoom.us/j/123?pwd=abc 会议号 123'); await p.waitForTimeout(3500); await shot(p, 'on-1');
    await p.click('#cpGo'); await p.waitForTimeout(900); const w = await writes(p), ev = w.filter(([t]) => t === 'linli_events').at(-1)?.[2] || {}, lk = w.filter(([t]) => t === 'linli_event_links').at(-1)?.[2] || {};
    ok(ev.location === '线上' && !ev.lat && !JSON.stringify(ev).includes('zoom'), '活动里只写线上，不带链接'); ok(lk.url === 'https://us02web.zoom.us/j/123?pwd=abc' && lk.event_id, '链接另外存：' + lk.url);
    await p.waitForTimeout(3500); ok(await p.locator('#evNet a.btn').getAttribute('href') === lk.url, '有加入按钮'); ok(/线上活动/.test(await txt(p, '.facts')) && !/贵湖/.test(await txt(p, '.facts')), '地点写线上活动'); await shot(p, 'on-2');
    await go(p, (await p.evaluate(() => location.hash)) + '/edit', 600); ok(await p.inputValue('#cpLink') === lk.url && await p.locator('#cpLink').isVisible(), '修改时链接还在');
    await p.locator('.seg label').nth(0).click(); ok(await p.inputValue('#cpLoc') === '', '换回线下，地点是空的'); await p.fill('#cpLoc', '测试公园'); await p.click('#cpGo'); await p.waitForTimeout(700); ok(!await p.locator('#evNet').count() && /测试公园/.test(await txt(p, '.facts')), '改成线下后没有链接'); ok(!p.errors.length, '没有报错：' + p.errors);
    const d = testDB(); d.linli_events[0].location = '线上'; d.linli_event_links = [{ event_id: 71, url: 'https://zoom.us/j/1' }];
    const { page: g } = await open({ base, db: d, hash: '#/e/71' }); ok(/登录后查看链接/.test(await txt(g, '#evNet')) && !(await g.content()).includes('zoom.us'), '没登录看不到链接'); await g.click('#evIn'); ok(await g.locator('.sheet-join').count() === 1, '请先登录'); await go(g, '#/events'); await shot(g, 'on-3');
    d.linli_event_links = []; const { page: h } = await open({ base, db: d, uid: U, hash: '#/e/71' }); ok(/还没有放链接/.test(await txt(h, '#evNet')), '没有链接时说清楚');
    await go(h, '#/new/event'); await h.evaluate(() => { window.__FAIL = ['linli_event_links:upsert']; }); await h.locator('.seg label').nth(1).click(); await h.fill('#cpT', '（测试）失败'); await h.fill('#cpLink', 'zoom.us/j/2'); await h.click('#cpGo'); await h.waitForTimeout(700); ok(await h.evaluate(() => location.hash) === '#/new/event' && !await h.evaluate(() => window.__DB.linli_events.some((e) => e.title.includes('失败'))), '链接没存上就不发布');
  },
  async '邀请朋友：微信、Instagram、Threads 等按钮'() {
    const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1', MAC = 'Mozilla/5.0 (Macintosh) Chrome/140 Safari/537.36';
    const init = () => { window.__clip = []; window.__sys = []; const def = (k, value) => Object.defineProperty(navigator, k, { value, configurable: true }); def('clipboard', { writeText: async (t) => { window.__clip.push(t); } }); def('share', async (d) => { window.__sys.push(d.files ? { file: d.files[0].type, size: d.files[0].size } : d); }); def('canShare', () => true); };
    const old = new Function(`(${init})(); window.Capacitor = { isNativePlatform: () => true, Plugins: { App: { getInfo: async () => ({ build: '4' }), addListener() {} } } };`);
    const list = (p) => p.$$eval('.sh-to [data-s]', (l) => l.map((e) => e.dataset.s).join());
    const at = new Date(Date.now() + 5 * 864e5).toISOString(), db = testDB(); db.linli_events.push({ id: 73, created_by: 't1', title: '【测试】线上读书会 A&B "好"', description: '', type: '文化艺术', starts_at: at, location: '线上', neighborhood: 'Vancouver', image_url: null }); db.linli_event_links = [];
    const go1 = async (ua, i = init) => { const { page: p } = await open({ base, db, uid: U, hash: '#/e/73', init: i, ua }); await p.waitForSelector('#evShare'); await p.click('#evShare'); await p.waitForSelector('.sh-to'); await p.waitForTimeout(400); return p; };
    const again = async (p, k) => { if (await p.locator('.sheet-x').count()) await p.click('.sheet-x'); await p.waitForTimeout(400); await p.click('#evShare'); await p.waitForTimeout(400); await p.click(`[data-s=${k}]`); };
    const p = await go1(IOS); ok(await list(p) === 'wx,xhs,ig,th,wa,x,sms,more', '手机：八个入口，微信第一'); const text = await txt(p, '.iv-text');
    const g = await p.evaluate(() => ({ over: [...document.querySelectorAll('.sh-to>*')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.dataset.s), wide: document.documentElement.scrollWidth > innerWidth, th: document.querySelector('[data-s=th]').href, x: document.querySelector('[data-s=x]').href, wa: document.querySelector('[data-s=wa]').href, sms: document.querySelector('[data-s=sms]').href })); ok(!g.over.length && !g.wide, '按钮放得下 ' + g.over);
    ok(g.th.startsWith('https://www.threads.com/intent/post?') && g.x.startsWith('https://x.com/intent/post?') && [g.th, g.x, g.wa].every((u) => new URL(u).searchParams.get('text') === text) && decodeURIComponent(g.sms).endsWith(text), '每个入口都带着完整的邀请文字'); if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/sh-1.png' });
    await p.click('[data-s=wx]'); await p.waitForTimeout(300); ok(await p.evaluate(() => { const x = window.__sys.at(-1); return !!x?.title && /#\/e\/73$/.test(x.url); }), '微信：打开手机面板，发出去是带图片的卡片'); await p.waitForTimeout(400); if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/sh-2.png' });
    await again(p, 'ig'); await p.waitForTimeout(400); ok(await p.evaluate(() => { const f = window.__sys.at(-1); return f.file === 'image/jpeg' && f.size > 20000 && !document.querySelector('.sheet-bg'); }), 'Instagram：点一下就把图片交给手机面板');
    const slow = await go1(IOS, new Function(`(${init})(); const f = HTMLCanvasElement.prototype.toBlob; HTMLCanvasElement.prototype.toBlob = function (...a) { setTimeout(() => f.apply(this, a), 1500); };`)); await slow.click('[data-s=ig]'); await slow.waitForSelector('#ivPic'); await slow.waitForTimeout(400);
    const r = await slow.evaluate(() => { const i = document.querySelector('.iv-pic img'), b = document.querySelector('#ivPic').getBoundingClientRect(); return { w: i.naturalWidth, h: i.naturalHeight, seen: b.bottom <= innerHeight }; }); ok(r.w === 1080 && r.h === 1200 && r.seen, '图片还没做好时先看到图片页 ' + JSON.stringify(r)); await slow.click('#ivPic'); await slow.waitForTimeout(200); ok(await slow.evaluate(() => window.__sys.at(-1).file === 'image/jpeg'), '再点发送图片');
    ok(!p.errors.length, '没有报错：' + p.errors);
    const m = await go1(MAC); ok(await list(m) === 'wx,xhs,ig,th,wa,x,mail', '电脑：没有短信和更多'); await m.click('[data-s=wx]'); await m.waitForSelector('.sh-steps'); ok(!await m.locator('.wx-go').count(), '电脑不放“打开微信”'); await again(m, 'ig'); await m.waitForSelector('#ivPic'); ok(await m.getAttribute('#ivPic', 'download') === 'linliquan-event.jpg', '电脑可以保存图片'); ok(!m.errors.length, '没有报错：' + m.errors);
    const w = await go1(IOS + ' MicroMessenger/8.0.50'); ok(await list(w) === 'wx,xhs', '在微信里只留微信和小红书'); await w.click('[data-s=wx]'); await w.waitForSelector('.sh-steps'); ok((await txt(w, '.sh-steps')).includes('粘贴'), '在微信里复制好再粘贴');
    const a = await go1(IOS, old); await a.click('[data-s=ig]'); await a.waitForSelector('.iv-foot li'); ok(!await a.locator('#ivPic').count() && (await txt(a, '.iv-foot')).includes('截屏'), '旧版 App 改用截屏，不会闪退');
  },
  async '线上活动不限城市；邀请朋友；时区'() {
    const shot = (p, n) => process.env.SHOTS && p.screenshot({ path: `${process.env.SHOTS}/${n}.png` }), init = () => { window.__clip = []; Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { window.__clip.push(t); } } }); };
    const d = testDB(), at = new Date(Date.now() + 5 * 864e5).toISOString(); d.linli_events[0].neighborhood = d.linli_events[1].neighborhood = 'Vancouver'; d.linli_events.push({ id: 73, created_by: 't1', title: '【测试】线上读书会', description: '（测试）', type: '文化艺术', starts_at: at, location: '线上', neighborhood: 'Vancouver', image_url: null }); d.linli_event_links = [{ event_id: 73, url: 'https://meet.google.com/abc' }];
    const { page: p } = await open({ base, db: d, uid: U, hash: '#/events', init }); await p.waitForTimeout(300); const l = await txt(p, '#list'); ok(l.includes('线上读书会') && !l.includes('河边散步'), '别的城市：只看到线上活动'); ok(/（北美东部时间）/.test(l), '线上活动写明时区');
    await go(p, '#/e/73'); await p.click('#evShare'); await p.waitForTimeout(400); const iv = await txt(p, '.iv-text'); ok(/邀请你参加：【测试】线上读书会\n时间：.+（北美东部时间）\n地点：线上活动\n.+\nhttp\S+#\/e\/73$/.test(iv) && !iv.includes('meet.google'), '邀请文字：' + iv); await shot(p, 'iv-2');
    await p.click('#ivCopy'); await p.waitForTimeout(200); ok(await p.evaluate(() => window.__clip[0]) === iv, '复制的和看到的一样');
    await go(p, '#/new/event'); await p.locator('.seg label').nth(1).click(); ok(await p.locator('#cpNet a[href="https://meet.google.com/new"]').isVisible(), '可以去新建会议'); await p.fill('#cpT', '（测试）线上合唱'); await p.fill('#cpLink', 'https://meet.google.com/xyz'); await p.waitForTimeout(3000); await shot(p, 'iv-1'); await p.click('#cpGo'); await p.waitForTimeout(3800); ok(/活动已发布/.test(await txt(p, '.sheet-share')), '发布后请人邀请朋友'); await shot(p, 'iv-3');
    const h = await p.evaluate(() => location.hash); await p.click('.sheet-x'); await p.waitForTimeout(400); await go(p, '#/events'); await go(p, h); ok(!await p.locator('.sheet-share').count(), '只弹出一次'); ok(!p.errors.length, '没有报错：' + p.errors);
  },
  async '活动、店铺、小组分享正式网页；刚发布的先等图片准备好'() {
    const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 Version/18.5 Mobile/15E148 Safari/604.1';
    const db = testDB(), old = '2026-12-16T03:30:28Z', now = new Date().toISOString(); db.linli_settings.push({ key: 'fast_share', value: true });
    db.linli_businesses.push({ id: 88, name: '【测试】小店', description: '（测试）电话 519-555-0188 https://a.test', categories: ['餐馆'], owner_id: 't1', created_at: old, neighborhood: 'Guelph' });
    db.linli_groups.push({ id: 5, name: '【测试】羽毛球', description: '（测试）每周打球', topic: '运动', icon: '🏸', color: '#106348', join_mode: 'open', created_by: 't1', created_at: old });
    db.linli_events.push({ id: 75, created_by: U, title: '【测试】新活动', type: '聚会交友', starts_at: new Date(Date.now() + 864e5).toISOString(), location: '公园', neighborhood: 'Guelph', created_at: now });
    db.linli_posts.push({ ...db.linli_posts.find((x) => x.id === 902), id: 990, title: '【测试】刚发的', created_at: now });
    const { page: p, ctx } = await open({ base, db, uid: U, ua: IOS, init: () => { window.__sys = []; window.__clip = []; navigator.serviceWorker && (navigator.serviceWorker.register = async () => {}); /* 离线功能会绕过测试用的假网站 */ Object.defineProperty(navigator, 'share', { value: async (d) => { window.__sys.push(d.url); } }); Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { window.__clip.push(t); } } }); } });
    const live = new Set(['/e/71/', '/b/88/', '/g/5/']);
    await ctx.route('https://fongbee.com/**', async (r) => { const u = new URL(r.request().url()); if (/vendor\/supabase/.test(u.pathname)) return r.fallback(); if (/^\/[pebg]\//.test(u.pathname)) return r.fulfill({ status: live.has(u.pathname) ? 200 : 404, body: '' }); r.fulfill({ response: await ctx.request.get(base + u.pathname.slice(1) + u.search) }); });
    const last = () => p.evaluate(() => window.__sys.at(-1)); await p.goto('https://fongbee.com/#/b/88'); await p.waitForSelector('#bpShare'); await p.waitForTimeout(500); await p.tap('#bpShare'); await p.waitForTimeout(300); ok(await last() === 'https://fongbee.com/b/88/', '店铺：' + await last());
    await go(p, '#/g/5', 700); await p.tap('#gShare'); await p.waitForTimeout(400); await p.locator('.sheet-menu [data-i="0"]').tap(); await p.waitForTimeout(400); ok(await last() === 'https://fongbee.com/g/5/', '小组：' + await last());
    await go(p, '#/e/75', 700); await p.tap('#evShare'); await p.waitForTimeout(400); ok((await txt(p, '.iv-text')).endsWith('/#/e/75'), '网页还没有：先写网站里的地址'); live.add('/e/75/'); await p.waitForTimeout(5600); ok((await txt(p, '.iv-text')).endsWith('https://fongbee.com/e/75/') && decodeURIComponent(await p.getAttribute('[data-s=wa]', 'href')).endsWith('/e/75/'), '网页好了：文字和按钮里的地址自动换掉'); await p.tap('.sheet-x'); await p.waitForTimeout(400);
    const n = await p.evaluate(() => window.__sys.length); await go(p, '#/post/990', 700); await p.locator('.share').first().tap(); await p.waitForSelector('.sh-wait'); await p.waitForTimeout(400); ok(await p.locator('#shNow').isDisabled() && await p.evaluate(() => window.__sys.length) === n, '刚发布：先等图片'); if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/wait-1.png' });
    live.add('/p/990/'); await p.waitForSelector('#shNow:enabled', { timeout: 9000 }); if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/wait-2.png' }); await p.tap('#shNow'); await p.waitForTimeout(300); ok(await last() === 'https://fongbee.com/p/990/', '好了再发：' + await last()); ok(!p.errors.length, '没有报错：' + p.errors);
  },
  async '小红书：图片加文字，不带网址和电话'() {
    const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 Version/18.5 Mobile/15E148 Safari/604.1', db = testDB();
    db.linli_posts.push({ ...db.linli_posts.find((x) => x.id === 902), id: 991, user_id: 't1', category: '二手', price: 400, negotiable: true, title: '【测试】车载冰箱', content: '（测试）九成新，电话 519-555-0188，见 https://a.test/x', image_urls: [base + 'street-s.webp'], neighborhood: 'Guelph' });
    const init = () => { window.__clip = []; window.__sys = []; const def = (k, value) => Object.defineProperty(navigator, k, { value, configurable: true }); def('clipboard', { writeText: async (t) => { window.__clip.push(t); } }); def('share', async (d) => { window.__sys.push(d.files ? d.files[0].size : d); }); def('canShare', () => true); };
    const { page: p } = await open({ base, db, uid: U, hash: '#/post/991', init, ua: IOS }); await p.waitForSelector('article.post .more, article.post [aria-label*=更多]'); await p.locator('article.post [aria-label*=更多]').first().tap(); await p.waitForTimeout(400); await p.locator('.sheet-menu button', { hasText: '小红书' }).tap(); await p.waitForSelector('#ivPic'); await p.waitForTimeout(400);
    const t = await txt(p, '.iv-text'); ok(t.includes('车载冰箱') && t.includes('$400（可议价）') && t.includes('#华人邻居') && !/http|555/.test(t), '文字：' + t); const g = await p.evaluate(() => { const i = document.querySelector('.iv-pic img'); return [i.naturalWidth, i.naturalHeight, document.documentElement.scrollWidth <= innerWidth]; }); ok(g.join() === '1080,1440,true', '图片 3:4 ' + g);
    if (process.env.SHOTS) { await p.screenshot({ path: process.env.SHOTS + '/xhs-1.png' }); const { writeFileSync } = await import('node:fs'); writeFileSync(process.env.SHOTS + '/note-1.jpg', Buffer.from((await p.getAttribute('.iv-pic img', 'src')).split(',')[1], 'base64')); }
    await p.locator('#ivPic').tap(); await p.waitForTimeout(300); ok(await p.evaluate((x) => window.__sys.at(-1) > 20000 && window.__clip.at(-1) === x, t), '发送图片，同时复制文字'); ok(!p.errors.length, '没有报错：' + p.errors);
    if (process.env.SHOTS) { const { page: q } = await open({ base, db, uid: U, hash: '#/e/71', init, ua: IOS }); await q.waitForSelector('#evShare'); await q.tap('#evShare'); await q.waitForTimeout(400); await q.screenshot({ path: process.env.SHOTS + '/iv-all.png' }); await q.tap('[data-s=xhs]'); await q.waitForSelector('#ivPic'); const { writeFileSync } = await import('node:fs'); writeFileSync(process.env.SHOTS + '/note-2.jpg', Buffer.from((await q.getAttribute('.iv-pic img', 'src')).split(',')[1], 'base64')); }
  },
  async '二手：价格看得见、免费要自己选、可议价、出价'() {
    const shot = (x, n) => process.env.SHOTS && x.screenshot({ path: `${process.env.SHOTS}/${n}.png` });
    const db = testDB(), tpl = db.linli_posts.find((x) => x.id === 902); db.linli_posts.push({ ...tpl, id: 992, user_id: U, category: '二手', price: 0, title: '【测试】冰箱', content: '（测试）低价出售400' }, { ...tpl, id: 993, user_id: 't1', category: '二手', price: 400, negotiable: true, title: '【测试】自行车', content: '（测试）' }, { ...tpl, id: 994, user_id: 't1', category: '二手', price: 50, negotiable: false, title: '【测试】台灯', content: '（测试）' }, { ...tpl, id: 995, user_id: 't1', category: '二手', price: null, title: '【测试】书架', content: '（测试）' });
    const { page: p } = await open({ base, db, uid: U, hash: '#/new/sell' }); ok(await p.locator('#cpP').isVisible() && await p.locator('[name=cpSell][value="1"]').isChecked(), '发布二手：一打开就有价格'); await p.fill('#cpT', '（测试）桌子'); await p.fill('#cpP', '80'); await p.check('#cpN'); await shot(p, 'sell-1'); await p.click('#cpGo'); await p.waitForTimeout(700);
    let w = (await writes(p)).filter(([t]) => t === 'linli_posts').at(-1)[2]; ok(w.price === 80 && w.negotiable === true, '价格和可议价已保存'); ok((await txt(p, '.p-price')).includes('可议价'), '帖子上显示可议价');
    await go(p, '#/new/free'); ok(!await p.locator('#cpP').isVisible() && await p.locator('[name=cpSell][value=""]').isChecked(), '免费赠送：选着免费送'); await p.fill('#cpT', '（测试）冰箱'); await p.fill('#cpC', '低价出售400'); await p.click('#cpGo'); await p.waitForSelector('#gfNo'); await p.waitForTimeout(400); await shot(p, 'sell-2'); await p.click('#gfNo'); await p.waitForTimeout(400); ok(await p.locator('#cpP').isVisible(), '改成要卖，价格框出来'); await p.fill('#cpP', '0'); await p.click('#cpGo'); await p.waitForTimeout(300); ok((await p.evaluate(() => location.hash)) === '#/new/free', '价格写 0 不让发'); await p.fill('#cpP', '400'); await p.click('#cpGo'); await p.waitForTimeout(700); w = (await writes(p)).filter(([t]) => t === 'linli_posts').at(-1)[2]; ok(w.price === 400 && w.negotiable === false, '按 400 发布');
    await go(p, '#/post/992/edit', 700); ok(await p.locator('[name=cpSell][value=""]').isChecked(), '旧帖子：显示免费送'); await p.locator('.cp-deal .seg label').first().click(); ok(await p.inputValue('#cpP') === '', '价格框是空的'); await p.fill('#cpP', '400'); await shot(p, 'sell-3'); await p.click('#cpGo'); await p.waitForTimeout(700); ok((await txt(p, '.p-price')).includes('$400'), '旧帖子能改成 $400');
    await go(p, '#/post/993', 600); ok(await p.locator('#offBtn').isVisible(), '可议价：有出价'); await shot(p, 'offer-1'); await p.click('#offBtn'); await p.waitForTimeout(400); await p.click('#ofGo'); await p.waitForTimeout(200); ok(!(await writes(p)).some(([t]) => t === 'linli_messages'), '没填不能发'); await p.fill('#ofP', '350'); await shot(p, 'offer-2'); await p.click('#ofGo'); await p.waitForTimeout(900);
    const m = (await writes(p)).filter(([t]) => t === 'linli_messages').at(-1)?.[2]; ok(m?.body === '你好，我想出 $350 买“【测试】自行车”，可以吗？' && m.recipient_id === 't1' && m.post_id === 993, '出价变成私信：' + m?.body); ok((await p.evaluate(() => location.hash)).startsWith('#/messages/t1'), '进入私信'); await shot(p, 'offer-3');
    await go(p, '#/post/994', 600); ok(!await p.locator('#offBtn').count() && await p.locator('#dmBtn').isVisible(), '不议价的没有出价'); await go(p, '#/post/995', 600); ok(await p.locator('#offBtn').isVisible() && (await txt(p, '.deal')).includes('面议'), '没写价格：面议，可以出价'); await go(p, '#/c/二手', 700); await shot(p, 'market'); ok((await txt(p, '#view')).includes('可议价'), '列表里也有可议价');
    const { page: q } = await open({ base, db, hash: '#/post/993' }); await q.waitForSelector('#offBtn'); await q.click('#offBtn'); await q.waitForTimeout(300); ok(await q.locator('.sheet-join').count() === 1, '游客出价先登录'); ok(!p.errors.length && !q.errors.length, '没有报错：' + p.errors + q.errors);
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
