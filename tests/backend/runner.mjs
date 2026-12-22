// 同时跑几项测试，并分清是哪一项没过。
import { AsyncLocalStorage } from 'node:async_hooks';
const cur = new AsyncLocalStorage(), bad = []; let pass = 0;
export const ok = (c, m) => { if (c) pass++; else { bad.push(m); const t = cur.getStore(); if (t) t.bad++; console.log('  ✕ ' + m); } };
const one = ([n, f]) => cur.run({ bad: 0 }, async () => {
  const s = Date.now(); try { await f(); } catch (e) { ok(false, `${n} 中断：${e.message.split('\n').slice(0, 4).join(' ')}`); }
  console.log(cur.getStore().bad ? '✕' : '✓', n, Date.now() - s + 'ms');
});
// alone：会影响别的测试的，放最后单独跑；first：比较慢的先跑
export async function run(tests, { alone = /$^/, first = /$^/, n = 5 } = {}) {
  // 参数：只跑名字里有这几个字的；前面加 ! 表示跳过
  const a = process.argv[2] || '', list = Object.entries(tests).filter(([k]) => (a[0] === '!' ? !k.includes(a.slice(1)) : k.includes(a)));
  const last = list.filter(([k]) => alone.test(k)), q = list.filter(([k]) => !alone.test(k)).sort(([a], [b]) => first.test(b) - first.test(a));
  await Promise.all(Array.from({ length: n }, async () => { while (q.length) await one(q.shift()); }));
  for (const x of last) await one(x);
  console.log(`\n通过 ${pass}，失败 ${bad.length}`); return bad.length ? 1 : 0;
}
