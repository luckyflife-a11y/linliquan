// Twilio 接口：查号码、发验证码、核对验证码。日志里只写错误编号，不写手机号。
// deno-lint-ignore no-explicit-any
type Any = any;
export function twilio(sid: string, token: string, service: { get(): Promise<string>; set(s: string): Promise<void> }, go: typeof fetch = fetch) {
  const call = async (url: string, form?: Record<string, string>): Promise<{ s: number; j: Any }> => {
    try {
      const r = await go(url, { method: form ? 'POST' : 'GET', headers: { Authorization: 'Basic ' + btoa(`${sid}:${token}`), ...(form && { 'Content-Type': 'application/x-www-form-urlencoded' }) }, body: form && new URLSearchParams(form), signal: AbortSignal.timeout(12000) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) console.error('twilio', r.status, j?.code);
      return { s: r.status, j };
    } catch (e) { console.error('twilio', (e as Error).name); return { s: 0, j: {} }; }
  };
  // 第一次用时自动建好“验证服务”，以后一直用同一个
  const svc = async () => {
    const had = await service.get(); if (had) return had;
    const r = await call('https://verify.twilio.com/v2/Services', { FriendlyName: '邻里圈', CodeLength: '6' });
    if (r.j?.sid) await service.set(r.j.sid);
    return (r.j?.sid as string) || '';
  };
  return {
    async lookup(phone: string): Promise<{ country?: string; type?: string; err?: string }> {
      const base = `https://lookups.twilio.com/v2/PhoneNumbers/${encodeURIComponent(phone)}`;
      const r = await call(base);
      if (r.s === 404 || r.j?.valid === false) return { err: 'format' };
      if (r.s !== 200) return { err: 'busy' };
      if (r.j.country_code !== 'US') return { country: r.j.country_code }; // 加拿大号码的类型要另外申请才能查，先不查
      const t = await call(base + '?Fields=line_type_intelligence');
      return { country: 'US', type: t.j?.line_type_intelligence?.type || 'unknown' };
    },
    async send(phone: string, locale: string): Promise<string> {
      const s = await svc(); if (!s) return 'busy';
      const r = await call(`https://verify.twilio.com/v2/Services/${s}/Verifications`, { To: phone, Channel: 'sms', Locale: locale });
      if (r.s === 201 || r.s === 200) return '';
      const c = r.j?.code;
      return c === 60200 || c === 60205 ? 'type' : c === 60203 ? 'phone' : c === 21608 ? 'trial' : c === 60410 || c === 60605 ? 'blocked' : 'busy';
    },
    async check(phone: string, code: string): Promise<string> {
      const s = await svc(); if (!s) return 'busy';
      const r = await call(`https://verify.twilio.com/v2/Services/${s}/VerificationCheck`, { To: phone, Code: code });
      if (r.j?.status === 'approved') return '';
      return r.s === 404 ? 'old' : r.j?.code === 60202 ? 'tries' : r.s === 200 || r.s === 201 ? 'code' : 'busy';
    },
  };
}
