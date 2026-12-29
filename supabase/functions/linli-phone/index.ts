// 邻里圈：手机短信验证。必须登录。{act:'send', phone} 发验证码；{act:'check', phone, code} 核对。
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { handle } from './core.ts';
import { twilio } from './twilio.ts';
const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const out = (o: unknown) => new Response(JSON.stringify(o), { headers: { ...cors, 'Content-Type': 'application/json' } });
const service = {
  get: async () => (await sb.from('linli_private_config').select('v').eq('k', 'twilio_verify_sid').maybeSingle()).data?.v || '',
  set: async (v: string) => { await sb.from('linli_private_config').upsert({ k: 'twilio_verify_sid', v }); },
};
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return out({ err: 'busy' });
  const { data: who } = await sb.auth.getUser((req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, ''));
  if (!who?.user) return out({ err: 'login' });
  // 和师傅订单共用一个 Twilio 账号，但用邻里圈自己的 API Key（SK 开头）和自己的验证服务
  const sid = Deno.env.get('LINLI_TWILIO_SID')?.trim(), token = Deno.env.get('LINLI_TWILIO_TOKEN')?.trim();
  if (!sid || !token) return out({ err: 'setup' });
  try { return out(await handle(await req.json().catch(() => ({})), who.user.id, sb, twilio(sid, token, service))); }
  catch (e) { console.error((e as Error).message); return out({ err: 'busy' }); }
});
