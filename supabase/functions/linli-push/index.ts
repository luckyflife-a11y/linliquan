// 邻里圈：给 iPhone App 发推送通知（苹果 APNs）。
// 数据库在 linli_notifications / linli_messages 新增一行时，由触发器（pg_net）调用这里。
// 唯一需要的保密设置：Supabase → Edge Functions → Secrets 里的 APNS_KEY_P8（.p8 文件全文）。
// Key ID / Team ID / Bundle ID 不是机密，写在下面。
// 触发器调用时带的暗号存在表 linli_private_config（k='push_hook_secret'），外人读不到。
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const DEFAULTS: Record<string, string> = { APNS_KEY_ID: 'LHFDXG25XR', APNS_TEAM_ID: '5H62FFH99G', APNS_BUNDLE_ID: 'com.fongbee.linliquan' };
// 注意：本项目已有游戏用的同名 Secret APNS_KEY_ID（另一把钥匙），所以这三项固定用上面的值，不读 Secret。
const env = (k: string) => DEFAULTS[k] || Deno.env.get(k) || '';
const sb = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'));

function b64url(buf: ArrayBuffer | Uint8Array | string) {
  const bytes = typeof buf === 'string' ? new TextEncoder().encode(buf) : new Uint8Array(buf as ArrayBuffer);
  let s = '';
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

let cachedJwt = { token: '', at: 0 };
async function apnsJwt() {
  const now = Math.floor(Date.now() / 1000);
  if (cachedJwt.token && now - cachedJwt.at < 50 * 60) return cachedJwt.token;
  const pem = env('APNS_KEY_P8').replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const head = b64url(JSON.stringify({ alg: 'ES256', kid: env('APNS_KEY_ID') }));
  const body = b64url(JSON.stringify({ iss: env('APNS_TEAM_ID'), iat: now }));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(`${head}.${body}`));
  cachedJwt = { token: `${head}.${body}.${b64url(sig)}`, at: now };
  return cachedJwt.token;
}

async function nick(id: string | null) {
  if (!id) return '有邻居';
  const { data } = await sb.from('linli_profiles').select('nickname').eq('id', id).maybeSingle();
  return data?.nickname || '有邻居';
}

// 把数据库里的一行变成通知文字和点开后要去的页面
async function describe(table: string, r: Record<string, any>) {
  if (table === 'digest') return { to: r.to, title: String(r.title), body: String(r.body), url: String(r.url) }; // 新帖汇总，文字由 linli-notify 写好
  if (table === 'linli_messages') {
    const who = await nick(r.sender_id);
    const text = String(r.body ?? r.content ?? '').slice(0, 80) || '发来一条私信';
    return { to: r.recipient_id, title: `${who} 发来私信`, body: text, url: `#/messages/${r.sender_id}` };
  }
  const who = await nick(r.actor_id);
  const map: Record<string, [string, string]> = {
    comment: ['评论了你的帖子', `#/post/${r.post_id}`],
    reaction: ['回应了你的帖子', `#/post/${r.post_id}`],
    reply: ['回复了你的评论', `#/post/${r.post_id}`],
    comment_like: ['赞了你的评论', `#/post/${r.post_id}`],
    follow: ['关注了你', `#/u/${r.actor_id}`],
    fave: ['收藏了你的商家', `#/b/${r.business_id}`],
    rsvp: ['报名了你的活动', `#/e/${r.event_id}`],
    group_request: ['申请加入你的小组', `#/g/${r.group_id}/manage`],
    group_approved: ['通过了你的入组申请', `#/g/${r.group_id}`],
    claim_ok: ['', `#/b/${r.business_id}`],
    claim_no: ['', `#/b/${r.business_id}`],
  };
  const [what, url] = map[r.type] || ['有新动态', '#/notifications'];
  if (r.type === 'claim_ok') return { to: r.user_id, title: '邻里圈', body: '你的商家认领申请已通过', url };
  if (r.type === 'claim_no') return { to: r.user_id, title: '邻里圈', body: '你的商家认领申请没有通过', url };
  return { to: r.user_id, title: '邻里圈', body: `${who} ${what}`, url };
}

async function sendTo(userId: string, title: string, body: string, url: string) {
  const { data: tokens } = await sb.from('linli_push_tokens').select('token').eq('user_id', userId).eq('platform', 'ios');
  if (!tokens?.length) return 0;
  const { count } = await sb.from('linli_notifications').select('id', { count: 'exact', head: true }).eq('user_id', userId).is('read_at', null);
  const jwt = await apnsJwt();
  let sent = 0;
  const errors: string[] = [];
  for (const { token } of tokens) {
    const res = await fetch(`https://api.push.apple.com/3/device/${token}`, {
      method: 'POST',
      headers: {
        authorization: `bearer ${jwt}`,
        'apns-topic': env('APNS_BUNDLE_ID') || 'com.fongbee.linliquan',
        'apns-push-type': 'alert',
        'apns-priority': '10',
      },
      body: JSON.stringify({ aps: { alert: { title, body }, sound: 'default', badge: count ?? 0 }, url }),
    });
    if (res.ok) sent++;
    else {
      const err = await res.text();
      // 手机卸载了 App 或令牌失效：删掉，下次不再发
      if (res.status === 410 || /BadDeviceToken|Unregistered|DeviceTokenNotForTopic/.test(err)) await sb.from('linli_push_tokens').delete().eq('token', token);
      else {
        console.error('apns', res.status, err);
        errors.push(`${res.status} ${err}`);
        if (/InvalidProviderToken|ExpiredProviderToken/.test(err)) cachedJwt = { token: '', at: 0 }; // 下次重新签
      }
    }
  }
  return { sent, errors };
}

let hookSecret = '';
async function getHookSecret() {
  if (hookSecret) return hookSecret;
  const { data } = await sb.from('linli_private_config').select('v').eq('k', 'push_hook_secret').maybeSingle();
  hookSecret = data?.v || '';
  return hookSecret;
}

Deno.serve(async (req) => {
  const secret = await getHookSecret();
  if (!secret || req.headers.get('x-push-secret') !== secret) return new Response('forbidden', { status: 403 });
  if (!env('APNS_KEY_P8')) return Response.json({ ok: false, error: 'APNS_KEY_P8 not set' }, { status: 500 });
  try {
    const { table, record } = await req.json();
    if (!record) return Response.json({ ok: true, skipped: 'no record' });
    const d = await describe(table, record);
    if (!d.to) return Response.json({ ok: true, skipped: 'no recipient' });
    const r = await sendTo(d.to, d.title, d.body, d.url);
    return Response.json({ ok: true, ...(typeof r === 'number' ? { sent: r } : r) });
  } catch (e) {
    console.error(e);
    return Response.json({ ok: false, error: String(e) }, { status: 500 });
  }
});
