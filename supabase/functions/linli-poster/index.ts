// 邻里圈：发起活动时“AI 帮我画”海报。必须登录；每人每天 5 张，全站每天 85 张（免费额度约 95 张）。
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { draw } from './draw.ts';
const PER_USER = 5, PER_SITE = 85;
const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const out = (o: unknown) => new Response(JSON.stringify(o), { headers: { ...cors, 'Content-Type': 'application/json' } });
const cut = (s: unknown, n: number) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return out({ err: 'busy' });
  const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  const { data: who } = await sb.auth.getUser(token);
  if (!who?.user) return out({ err: 'login' });
  const b = await req.json().catch(() => ({})), title = cut(b.title, 100);
  if (!title) return out({ err: 'title' });
  const { data: seat, error } = await sb.rpc('linli_poster_take', { uid: who.user.id, per_user: PER_USER, per_site: PER_SITE });
  if (error) { console.error('take', error.message); return out({ err: 'busy' }); }
  if (seat.err) return out({ err: seat.err });
  const r = await draw({ title, type: cut(b.type, 10), about: cut(b.about, 300) });
  if (r.err) { await sb.from('linli_poster_uses').delete().eq('id', seat.id); return out({ err: r.err }); } // 没画成，不算次数
  return out({ image: r.image, left: seat.left });
});
