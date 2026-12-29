// 手机验证的主要流程。短信公司（Twilio）和数据库从外面传进来，这样本机测试不会真的发短信。
export const LIMIT = { per_user: 5, per_phone: 5, per_site: 100 }; // 24 小时内
// 只接受加拿大和美国的写法，统一成 +1xxxxxxxxxx；不对就返回空
export function usca(s: unknown): string {
  const d = String(s ?? '').replace(/[\s().\-\u2010-\u2015]/g, '').replace(/^\+?1(?=\d{10}$)/, '');
  return /^[2-9]\d{2}[2-9]\d{6}$/.test(d) ? '+1' + d : '';
}
const NO_TYPE = ['landline', 'fixedVoip', 'nonFixedVoip', 'tollFree', 'premium', 'sharedCost', 'uan', 'voicemail', 'pager'];
// deno-lint-ignore no-explicit-any
type Any = any;
export async function handle(b: Any, uid: string, db: Any, tw: Any): Promise<{ ok?: true; err?: string }> {
  const phone = usca(b?.phone);
  if (!phone) return { err: 'format' };
  const rpc = async (f: string, a: Any) => { const { data, error } = await db.rpc(f, a); if (error) throw new Error(f + ' ' + error.message); return data; };
  if (b.act === 'send') {
    const seat = await rpc('linli_phone_take', { uid, p_phone: phone, ...LIMIT });
    if (seat.err) return { err: seat.err };
    const undo = () => db.from('linli_phone_sends').delete().eq('id', seat.id); // 短信公司出错，不算次数
    const line = await tw.lookup(phone);
    if (line.err) { await undo(); return { err: line.err }; }
    if (!['CA', 'US'].includes(line.country)) return { err: 'country' }; // +1 里还有加勒比海的国家
    if (NO_TYPE.includes(line.type)) return { err: 'type' };
    const err = await tw.send(phone, b.lang === 'zh-TW' ? 'zh-HK' : 'zh');
    if (err === 'busy') await undo();
    return err ? { err } : { ok: true };
  }
  if (b.act === 'check') {
    const code = String(b.code ?? '').trim();
    if (!/^\d{6}$/.test(code)) return { err: 'code' };
    const t = await rpc('linli_phone_try', { uid, p_phone: phone });
    if (t !== 'ok') return { err: t };
    const err = await tw.check(phone, code);
    if (err) return { err };
    const r = await rpc('linli_phone_done', { uid, p_phone: phone });
    return r === 'ok' ? { ok: true } : { err: r };
  }
  return { err: 'format' };
}
