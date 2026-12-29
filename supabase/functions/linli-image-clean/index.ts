// 邻里圈：删掉队伍里的照片（帖子或活动已经删除，而且别处没有再用到）。由数据库自己调用。
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const out = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  const { data: s } = await sb.from('linli_private_config').select('v').eq('k', 'image_clean_secret').maybeSingle();
  if (!s?.v || req.headers.get('x-clean-secret') !== s.v) return out({ err: 'no' }, 401);
  const { data, error } = await sb.rpc('linli_image_trash_take');
  if (error) { console.error('take', error.message); return out({ err: 'take' }, 500); }
  const paths = (data || []) as string[];
  if (!paths.length) return out({ removed: 0 });
  const small = paths.filter((p) => /_s\.\w+$/.test(p)).map((p) => p.replace(/\.\w+$/, '.sm.jpg')); // 列表用的小图
  const pub = [...paths, ...small].filter((p) => !p.startsWith('dm:')), dm = paths.filter((p) => p.startsWith('dm:')).map((p) => p.slice(3)); // dm: 开头的是私信里的文件
  const none = { data: [], error: null };
  const { data: gone, error: bad } = pub.length ? await sb.storage.from('linli-images').remove(pub) : none;
  const { error: bad2 } = dm.length ? await sb.storage.from('linli-dm').remove(dm) : none;
  if (bad2) { console.error('remove dm', bad2.message); return out({ err: 'remove' }, 500); }
  if (bad) { console.error('remove', bad.message); return out({ err: 'remove' }, 500); } // 留在队伍里，下次再删
  await sb.from('linli_image_trash').delete().in('path', paths);
  return out({ removed: gone?.length || 0 });
});
