// 邻里圈：给收不到 App 提示的人发提醒邮件，并发新帖汇总（App 每天最多一次，邮件每周最多一封）。
// 由数据库定时任务调用（见 supabase/migrations/20261229_notify_email.sql）。
// 需要的保密设置：Edge Functions → Secrets 里的 LINLI_RESEND_KEY（Resend 的发信钥匙，只给发信权限）。
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { digestDue, digestSince, pickPosts, digestPush, digestMail, unreadMail } from './mail.js';
import { metroOf } from './areas.js';
const URL_ = Deno.env.get('SUPABASE_URL')!;
const sb = createClient(URL_, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const out = (o: unknown, status = 200) => Response.json(o, { status });
const conf = async (k: string) => (await sb.from('linli_private_config').select('v').eq('k', k).maybeSingle()).data?.v || '';
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const must = <T>(r: { data: T; error: unknown }) => { if (r.error) throw r.error; return r.data; };

// 返回 'ok' / 'retry'（发信服务忙或出错，下次再试）/ 'bad'（这封发不出去，不再试）
async function mail(to: string, m: { subject: string; html: string; text: string; kind: string }, token: string, user: string) {
  let state = 'retry', note = '';
  try {
    const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${Deno.env.get('LINLI_RESEND_KEY')}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: '邻里圈 <noreply@fongbee.ca>', reply_to: 'hello@fongbee.ca', to: [to], subject: m.subject, html: m.html, text: m.text,
        headers: { 'List-Unsubscribe': `<${URL_}/functions/v1/linli-notify?u=${token}&k=${m.kind}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } }) });
    if (r.ok) state = 'ok';
    else { note = `${r.status} ${(await r.text()).slice(0, 200)}`; if (r.status === 422 || r.status === 400) state = 'bad'; }
  } catch (e) { note = String(e).slice(0, 200); }
  if (note) console.error('resend', note);
  await sb.from('linli_mail_log').insert({ user_id: user, kind: m.kind, ok: state === 'ok', note: note || null });
  await wait(600); // 发信服务限制每秒几封
  return state;
}

async function unread() {
  const people = must(await sb.rpc('linli_mail_take')) as any[]; let sent = 0;
  for (const p of people) {
    const s = await mail(p.email, unreadMail(p), p.unsub_token, p.user_id);
    if (s === 'ok') sent++;
    if (s === 'retry') await sb.from('linli_notify_prefs').update({ mail_upto: p.prev_upto, last_mail_at: p.prev_mail }).eq('user_id', p.user_id);
  }
  return { people: people.length, sent };
}

async function digest() {
  const now = new Date(), all = must(await sb.rpc('linli_digest_people')) as any[];
  const due = all.filter((p) => digestDue(p.via, p.neighborhood, p.last_at, now));
  if (!due.length) return { due: 0 };
  let left = must(await sb.rpc('linli_mail_left')) as unknown as number, push = 0, sent = 0;
  const pushSecret = await conf('push_hook_secret'), cache = new Map<string, { posts: any[]; events: any[] }>();
  const load = async (area: string) => {
    if (cache.has(area)) return cache.get(area)!;
    const m = metroOf(area), week = new Date(+now - 7 * 864e5 - 36e5).toISOString();
    const posts = must(await sb.from('linli_posts').select('id,user_id,title,content,topic,neighborhood,created_at,sold,group_id').is('hidden_at', null).in('neighborhood', m).gt('created_at', week).order('created_at', { ascending: false }).limit(300)) as any[];
    const events = must(await sb.from('linli_events').select('id,created_by,title,starts_at').in('neighborhood', m).gt('starts_at', now.toISOString()).lt('starts_at', new Date(+now + 14 * 864e5).toISOString()).order('starts_at').limit(10)) as any[];
    const v = { posts, events }; cache.set(area, v); return v;
  };
  for (const p of due) {
    if (p.via === 'mail' && left <= 0) continue;
    const { posts, events } = await load(p.neighborhood), since = digestSince(p.via, p.last_at, now).toISOString();
    const blocked = new Set((must(await sb.from('linli_blocks').select('blocked_id').eq('blocker_id', p.user_id)) as any[]).map((b) => b.blocked_id));
    const pick = pickPosts(posts.filter((x) => new Date(x.created_at) > new Date(since)), p.neighborhood, p.user_id, blocked);
    const note = p.via === 'push' ? digestPush(p.neighborhood, pick) : null;
    const letter = p.via === 'mail' ? digestMail(p, pick, events.filter((e) => !blocked.has(e.created_by))) : null;
    if (!note && !letter) continue;
    // 先占住再发：万一同时跑了两次，也只会发一次
    const col = p.via === 'push' ? 'last_push_new' : 'last_mail_new';
    let q = sb.from('linli_notify_prefs').update({ [col]: now.toISOString() }).eq('user_id', p.user_id);
    q = p.last_at ? q.eq(col, p.last_at) : q.is(col, null);
    if (!(must(await q.select('user_id')) as any[]).length) continue;
    if (note) {
      const r = await fetch(`${URL_}/functions/v1/linli-push`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-push-secret': pushSecret }, body: JSON.stringify({ table: 'digest', record: { to: p.user_id, ...note } }) });
      await r.body?.cancel(); if (r.ok) push++;
    } else if (letter) {
      const s = await mail(p.email, letter, p.unsub_token, p.user_id); left--;
      if (s === 'ok') sent++;
      if (s === 'retry') await sb.from('linli_notify_prefs').update({ [col]: p.last_at }).eq('user_id', p.user_id);
    }
  }
  return { due: due.length, push, sent };
}

Deno.serve(async (req) => {
  // 邮箱软件自带的“退订”按钮：只认 POST，免得邮箱扫描链接时误退订
  const q = new URL(req.url).searchParams, token = q.get('u');
  if (token) {
    if (req.method !== 'POST') return new Response(null, { status: 303, headers: { Location: `https://fongbee.com/unsub.html?t=${encodeURIComponent(token)}&k=${encodeURIComponent(q.get('k') || 'all')}` } });
    if (!/^[0-9a-f-]{36}$/i.test(token)) return out({ ok: false }, 400);
    const { error } = await sb.rpc('linli_unsubscribe', { p_token: token, p_kind: q.get('k') || 'all' });
    return out({ ok: !error }, error ? 500 : 200);
  }
  const secret = await conf('notify_secret');
  if (!secret || req.headers.get('x-notify-secret') !== secret) return out({ err: 'no' }, 403);
  try {
    const { job } = await req.json();
    if (job === 'digest') return out({ ok: true, ...(await digest()) });
    if (!Deno.env.get('LINLI_RESEND_KEY')) return out({ ok: false, err: 'no_key' }, 503);
    if (job === 'unread') return out({ ok: true, ...(await unread()) });
    return out({ err: 'job' }, 400);
  } catch (e) { console.error(e); return out({ ok: false, err: String((e as any)?.message || e) }, 500); }
});
