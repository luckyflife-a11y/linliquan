// 邻里圈：有新帖子、活动、店铺或小组时，叫 GitHub 马上重新生成转发网页。由数据库自己调用。
// 钥匙 GH_PAGES_TOKEN 只有“运行这个仓库的自动任务”的权限，改不了网站代码。
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const out = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  const { data: s } = await sb.from('linli_private_config').select('v').eq('k', 'pages_secret').maybeSingle();
  if (!s?.v || req.headers.get('x-pages-secret') !== s.v) return out({ err: 'no' }, 401);
  const token = (Deno.env.get('GH_PAGES_TOKEN') || '').replace(/\s+/g, ''); if (!token) return out({ err: 'no_token' }, 503);
  const r = await fetch('https://api.github.com/repos/luckyflife-a11y/linliquan/actions/workflows/post-pages.yml/dispatches', {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'linli-pages', 'Content-Type': 'application/json' }, body: JSON.stringify({ ref: 'main' }) });
  if (!r.ok) { console.error('github', r.status, (await r.text()).slice(0, 300)); return out({ err: 'github', status: r.status, shape: { ok_start: token.startsWith('github_pat_'), length: token.length } }, 502); // 只说样子对不对（正常是 github_pat_ 开头、93 个字），不说内容
  }
  return out({ ok: true });
});
