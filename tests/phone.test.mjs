// 手机验证：号码格式、流程顺序、短信公司的各种回答（不联网，不发短信）
import test from 'node:test'; import assert from 'node:assert/strict';
import { usca, handle } from '../supabase/functions/linli-phone/core.ts';
import { twilio } from '../supabase/functions/linli-phone/twilio.ts';
import { PHONE_ERR } from '../modules/phone-err.js';
test('号码格式', () => {
  for (const s of ['4165550123', '(416) 555-0123', '+1 416 555 0123', '1-416-555-0123', '416.555.0123']) assert.equal(usca(s), '+14165550123', s);
  for (const s of ['', '123', '+8613800138000', '0165550123', '4161550123', '41655501234', null, '416555012a']) assert.equal(usca(s), '', String(s));
});
const fake = (o = {}) => { const log = [], rpc = { linli_phone_take: { id: 7 }, linli_phone_try: 'ok', linli_phone_done: 'ok', ...o.rpc };
  return { log, db: { rpc: async (f) => { log.push(f); return { data: rpc[f] }; }, from: () => ({ delete: () => ({ eq: async (_, id) => { log.push('undo' + id); } }) }) },
    tw: { lookup: async () => (log.push('lookup'), o.line || { country: 'CA' }), send: async () => (log.push('send'), o.send || ''), check: async () => (log.push('check'), o.check || '') } }; };
const run = async (b, o) => { const f = fake(o); return [await handle({ phone: '4165550123', ...b }, 'u', f.db, f.tw), f.log.join()]; };
test('发送', async () => {
  assert.deepEqual(await run({ act: 'send' }), [{ ok: true }, 'linli_phone_take,lookup,send']);
  assert.deepEqual(await run({ act: 'send' }, { rpc: { linli_phone_take: { err: 'user' } } }), [{ err: 'user' }, 'linli_phone_take']);
  assert.deepEqual(await run({ act: 'send' }, { line: { country: 'JM' } }), [{ err: 'country' }, 'linli_phone_take,lookup']);
  assert.deepEqual(await run({ act: 'send' }, { line: { country: 'US', type: 'nonFixedVoip' } }), [{ err: 'type' }, 'linli_phone_take,lookup']);
  assert.deepEqual(await run({ act: 'send' }, { send: 'busy' }), [{ err: 'busy' }, 'linli_phone_take,lookup,send,undo7']);
  assert.deepEqual(await run({ act: 'send', phone: '+8613800138000' }), [{ err: 'format' }, '']);
});
test('核对', async () => {
  assert.deepEqual(await run({ act: 'check', code: '123456' }), [{ ok: true }, 'linli_phone_try,check,linli_phone_done']);
  assert.deepEqual(await run({ act: 'check', code: '123456' }, { check: 'code' }), [{ err: 'code' }, 'linli_phone_try,check']);
  assert.deepEqual(await run({ act: 'check', code: '12' }), [{ err: 'code' }, '']);
  assert.deepEqual(await run({ act: 'check', code: '123456' }, { rpc: { linli_phone_done: 'used' } }), [{ err: 'used' }, 'linli_phone_try,check,linli_phone_done']);
  assert.deepEqual(await run({ act: 'x' }), [{ err: 'format' }, '']);
});
test('短信公司的回答', async () => {
  const calls = []; let sid = ''; const svc = { get: async () => sid, set: async (v) => { sid = v; } };
  const tw = (s, j) => twilio('AC1', 't', svc, async (u, o) => { calls.push([u, o.body?.toString() || '']); return u.endsWith('/Services') ? { ok: true, status: 201, json: async () => ({ sid: 'VA1' }) } : { ok: s < 300, status: s, json: async () => j }; });
  assert.equal(await tw(201, { status: 'pending' }).send('+14165550123', 'zh'), ''); assert.equal(sid, 'VA1');
  assert.match(calls.at(-1)[0], /Services\/VA1\/Verifications$/); assert.match(calls.at(-1)[1], /To=%2B14165550123&Channel=sms&Locale=zh/);
  for (const [c, e] of [[60205, 'type'], [60203, 'phone'], [21608, 'trial'], [60410, 'blocked'], [99, 'busy']]) assert.equal(await tw(400, { code: c }).send('+1', 'zh'), e);
  assert.equal(await tw(200, { status: 'approved' }).check('+1', '1'), ''); assert.equal(await tw(200, { status: 'pending' }).check('+1', '1'), 'code');
  assert.equal(await tw(404, {}).check('+1', '1'), 'old'); assert.equal(await tw(429, { code: 60202 }).check('+1', '1'), 'tries'); assert.equal(await tw(500, {}).check('+1', '1'), 'busy');
  assert.deepEqual(await tw(200, { valid: true, country_code: 'CA' }).lookup('+1'), { country: 'CA' }); assert.deepEqual(await tw(200, { valid: false }).lookup('+1'), { err: 'format' });
  assert.deepEqual(await tw(200, { valid: true, country_code: 'US', line_type_intelligence: { type: 'mobile' } }).lookup('+1'), { country: 'US', type: 'mobile' });
  const down = twilio('a', 'b', svc, async () => { throw new Error('x'); }); assert.equal(await down.send('+1', 'zh'), 'busy'); assert.deepEqual(await down.lookup('+1'), { err: 'busy' });
});
test('每种失败都有中文说明', () => { for (const k of ['format', 'country', 'type', 'wait', 'user', 'phone', 'site', 'code', 'old', 'tries', 'used', 'ban', 'login', 'blocked', 'trial', 'setup', 'off', 'busy']) assert.ok(PHONE_ERR[k], k); });
