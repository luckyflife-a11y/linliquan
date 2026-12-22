// 没有内容时的小插画：同一套画法（品牌绿、浅绿底、一点橙色），每种页面一张
const G = '#17634B', S = '#EAF3EE', M = '#BFDACD', O = '#E07B3A', W = '#fff';
const line = (d, c = G, w = 3) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const fill = (d, c, s = '') => `<path d="${d}" fill="${c}"${s ? ` stroke="${s}" stroke-width="3" stroke-linejoin="round"` : ''}/>`;
const dot = (x, y, r, c = G) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const ART = {
  // 两栋房子，中间一句话
  home: fill('M22 96V58l22-18 22 18v38z', W, G) + fill('M38 96V76h12v20z', M) + fill('M94 96V58l22-18 22 18v38z', W, G) + fill('M110 96V76h12v20z', M)
    + fill('M58 14h44a7 7 0 0 1 7 7v14a7 7 0 0 1-7 7H84l-9 8v-8H58a7 7 0 0 1-7-7V21a7 7 0 0 1 7-7z', G) + dot(68, 28, 3, W) + dot(80, 28, 3, W) + dot(92, 28, 3, W),
  // 打开的纸箱和一把椅子
  market: fill('M84 60h46v36H84z', W, G) + fill('M84 60l-10-14h44l12 14z', M, G) + line('M107 60v12') + fill('M34 26h26v32H34z', M, G) + line('M30 62h36M35 62v34M61 62v34M35 78h26') + dot(121, 32, 9, O) + line('M121 27v10M116 32h10', W, 2.5),
  // 日历和气球
  event: fill('M42 30h64a7 7 0 0 1 7 7v52a7 7 0 0 1-7 7H42a7 7 0 0 1-7-7V37a7 7 0 0 1 7-7z', W, G) + fill('M35 48V37a7 7 0 0 1 7-7h64a7 7 0 0 1 7 7v11z', G) + line('M55 22v14M93 22v14', G, 4)
    + [52, 68, 84].map((x) => dot(x, 62, 4, M) + dot(x, 78, 4, M)).join('') + dot(99, 78, 6, O) + fill('M133 24a11 13 0 0 1 0 26 11 13 0 0 1 0-26z', O) + line('M133 51c-5 12 5 18 0 32', G, 2.5),
  // 两个对话框
  chat: fill('M34 24h58a9 9 0 0 1 9 9v22a9 9 0 0 1-9 9H56L43 76V64h-9a9 9 0 0 1-9-9V33a9 9 0 0 1 9-9z', W, G) + line('M40 39h44M40 50h28', M, 4)
    + fill('M88 54h40a9 9 0 0 1 9 9v16a9 9 0 0 1-9 9h-6v10l-12-10H88a9 9 0 0 1-9-9V63a9 9 0 0 1 9-9z', G) + dot(96, 71, 3.4, W) + dot(108, 71, 3.4, W) + dot(120, 71, 3.4, W),
  // 相册里夹着书签
  saved: fill('M36 34h72a6 6 0 0 1 6 6v50a6 6 0 0 1-6 6H36a6 6 0 0 1-6-6V40a6 6 0 0 1 6-6z', W, G) + line('M44 24h72a8 8 0 0 1 8 8v48', M, 4) + line('M44 52h26M44 64h20M44 76h26', M, 4) + fill('M82 34h20v40l-10-9-10 9z', O),
  // 伸出的手托着一颗心
  help: fill('M80 58S52 42 52 27a14 14 0 0 1 28-4 14 14 0 0 1 28 4c0 15-28 31-28 31z', O) + fill('M24 70h20l14 6h24a6 6 0 0 1 0 12H64', W) + line('M24 70h18l16 6h24a6 6 0 0 1 0 12H64M82 80l32-14a6.5 6.5 0 0 1 6 11L88 98H50l-10-4H24') + fill('M14 64h12v36H14z', G),
  // 有遮阳棚的小店
  shop: fill('M36 52h88v44H36z', W, G) + fill('M36 26h88l8 22H28z', S, G) + fill('M52 26h20l-2 22H46zM90 26h18l6 22H90z', G) + fill('M46 66h30v18H46z', M) + fill('M90 64h20v32H90z', G) + dot(105, 81, 2, W) + dot(134, 26, 7, O),
  // 铃铛
  bell: fill('M50 80c7-6 8-14 8-28a22 22 0 0 1 44 0c0 14 1 22 8 28z', W, G) + fill('M70 86h20a10 10 0 0 1-20 0z', G) + line('M80 22v7') + line('M40 42c1-8 4-14 9-19M120 42c-1-8-4-14-9-19', M, 4) + dot(100, 38, 8, O),
  // 放大镜
  search: '<circle cx="74" cy="52" r="27" fill="#fff" stroke="#17634B" stroke-width="3"/>' + line('M94 72l24 24', G, 7) + line('M62 46h24M62 57h15', M, 4) + dot(120, 32, 6, O),
  // 三个人
  group: dot(52, 46, 11, M) + fill('M32 96c0-17 8-28 20-28s20 11 20 28z', M) + dot(108, 46, 11, M) + fill('M88 96c0-17 8-28 20-28s20 11 20 28z', M) + dot(80, 40, 14, G) + fill('M54 96c0-21 11-35 26-35s26 14 26 35z', G) + fill('M80 87s-11-6-11-12a5.5 5.5 0 0 1 11-2 5.5 5.5 0 0 1 11 2c0 6-11 12-11 12z', O),
  // 纸和笔
  post: fill('M44 20h56a6 6 0 0 1 6 6v64a6 6 0 0 1-6 6H44a6 6 0 0 1-6-6V26a6 6 0 0 1 6-6z', W, G) + line('M52 38h38M52 51h38M52 64h20', M, 4) + fill('M120 44l10 10-32 32-14 4 4-14z', O) + line('M113 51l10 10', W, 2.5),
};
const byPath = [['/c/二手', 'market'], ['/c/求助', 'help'], ['/c/商家推荐', 'shop'], ['/b/', 'shop'], ['/events', 'event'], ['/e/', 'event'], ['/messages', 'chat'], ['/notifications', 'bell'], ['/s/', 'search'], ['/g', 'group'], ['/u/', 'post'], ['/post/', 'post']];
export const artFor = (path) => (byPath.find(([p]) => path.startsWith(p)) || [0, 'home'])[1];
export const art = (name) => `<svg class="art-i" viewBox="0 0 160 116" width="160" height="116" aria-hidden="true"><ellipse cx="80" cy="62" rx="74" ry="50" fill="${S}"/>${ART[name] || ART.home}<path d="M18 97.5h124" stroke="${G}" stroke-width="3" stroke-linecap="round"/></svg>`;
