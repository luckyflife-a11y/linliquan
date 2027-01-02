// 邻里圈 及时新闻小程序：每 10 分钟由数据库定时任务调用一次（不用 Claude，不花额度）。
// 看几家可靠媒体的头条标题；多家报道的大事有新标题（含后续进展），或加拿大媒体头条有新消息时，叫醒 Claude 的「及时新闻」自动任务去核实、写稿、发布。
// 钥匙：表 linli_news_cfg 的 watch_key（调用本程序要带 x-watch-key）；ROUTINE_FIRE_URL + ROUTINE_TOKEN（叫醒 Claude 用，没有就只记录不叫醒）。
import { createClient } from "npm:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

const FEEDS: [string, string][] = [
  ["CBC", "https://www.cbc.ca/webfeed/rss/rss-topstories"],
  ["CBC World", "https://www.cbc.ca/webfeed/rss/rss-world"],
  ["CBC Canada", "https://www.cbc.ca/webfeed/rss/rss-canada"],
  ["Global News", "https://globalnews.ca/feed/"],
  ["CTV", "https://www.ctvnews.ca/rss/ctvnews-ca-top-stories-public-rss-1.822009"],
  ["BBC", "https://feeds.bbci.co.uk/news/world/rss.xml"],
  ["BBC Top", "https://feeds.bbci.co.uk/news/rss.xml"],
  ["Guardian", "https://www.theguardian.com/world/rss"],
  ["NPR", "https://feeds.npr.org/1001/rss.xml"],
  ["Al Jazeera", "https://www.aljazeera.com/xml/rss/all.xml"],
];
const OUTLET = (s: string) => s.split(" ")[0]; // CBC World 和 CBC 算同一家
const MAX_PER_FEED = 15, MIN_GAP_MIN = 30, MAX_PER_DAY = 12;
const STOP = new Set("a an the of to in on for and or but with at by from as is are was were be been has have had will would can could may might not no after before over under into about amid says say said new news live update updates latest what why how who when where this that these those it its their his her they he she we you your our more than up out off just first last one two three four five six seven eight nine ten year years day days week weeks s".split(" "));

const decode = (s: string) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&#39;|&#039;|&apos;|&rsquo;|&lsquo;/g, "'").replace(/&quot;|&ldquo;|&rdquo;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#\d+;/g, " ").trim();
const words = (t: string) => new Set(t.toLowerCase().replace(/[’']s\b/g, "").replace(/[^a-z0-9\u00c0-\u024f]+/g, " ").split(" ").filter((w) => w.length > 2 && !STOP.has(w)));

async function feed(name: string, url: string) {
  try {
    const r = await fetch(url, { headers: { "user-agent": "Mozilla/5.0 (compatible; NewsWatch/1.0)" }, signal: AbortSignal.timeout(8000) });
    if (!r.ok) return { name, ok: false, items: [] as { t: string; l: string }[] };
    const x = await r.text();
    const items = [...x.matchAll(/<item[\s>][\s\S]*?<\/item>/g)].slice(0, MAX_PER_FEED).map((m) => ({
      t: decode((m[0].match(/<title[^>]*>([\s\S]*?)<\/title>/) || [])[1] || ""),
      l: decode((m[0].match(/<link[^>]*>([\s\S]*?)<\/link>/) || [])[1] || ""),
    })).filter((i) => i.t);
    return { name, ok: true, items };
  } catch { return { name, ok: false, items: [] }; }
}

Deno.serve(async (req) => {
  const { data: cfg } = await sb.from("linli_news_cfg").select("v").eq("k", "watch_key").single();
  if (!cfg?.v || req.headers.get("x-watch-key") !== cfg.v) return new Response("no", { status: 401 });
  const dry = new URL(req.url).searchParams.has("dry");
  const all = await Promise.all(FEEDS.map(([n, u]) => feed(n, u)));
  const heads = all.flatMap((f) => f.items.map((i) => ({ src: f.name, out: OUTLET(f.name), ...i, w: words(i.t) })));
  // 两家不同媒体的标题有 3 个以上相同的关键词 → 算同一件事
  const clusters: (typeof heads)[] = [];
  for (const h of heads) {
    let c = clusters.find((cl) => cl.some((o) => o.out !== h.out && [...h.w].filter((w) => o.w.has(w)).length >= 3));
    if (!c) { c = []; clusters.push(c); }
    c.push(h);
  }
  const big = clusters.filter((c) => new Set(c.map((h) => h.out)).size >= 2);
  // 2027-01-02 joel 要求放开：
  // ① 多家媒体都在报的大事：只要出现没见过的新标题（包括后续进展）就算；
  // ② 加拿大媒体头条（CBC / Global / CTV 前 8 条）：一家报道就算；体育娱乐不算。
  const SKIP = /\b(nhl|nba|nfl|mlb|mls|raptors|leafs|oilers|canucks|canadiens|blue jays|world juniors?|hockey|basketball|soccer|football|baseball|tennis|golf|olympic|playoff|celebrity|actor|actress|singer|album|movie|film|oscars?|grammys?|netflix|recipe|horoscope)\b/i;
  const CA = new Set(["CBC", "CBC Canada", "Global News", "CTV"]);
  const caTop = all.filter((f) => CA.has(f.name)).flatMap((f) => f.items.slice(0, 8).map((i) => ({ src: f.name, out: OUTLET(f.name), ...i, w: words(i.t) })));
  const cand = [...big.flat(), ...caTop].filter((h) => !SKIP.test(h.t));
  const keys = [...new Set(cand.map((h) => h.t.toLowerCase()))];
  const { data: seen } = keys.length ? await sb.from("linli_news_watch").select("title").in("title", keys) : { data: [] };
  const seenSet = new Set((seen || []).map((s: { title: string }) => s.title));
  const freshHeads = cand.filter((h, i, a) => !seenSet.has(h.t.toLowerCase()) && a.findIndex((x) => x.t === h.t) === i);
  // 把新标题按事件分组：同一个多家报道的事件放一起，并附上这件事别家的标题作参考
  const fresh: (typeof heads)[] = [];
  for (const h of freshHeads) {
    const cl = big.find((c) => c.includes(h));
    const g = fresh.find((f) => cl && f.some((x) => cl.includes(x)));
    if (g) g.push(h); else fresh.push(cl ? [h, ...cl.filter((x) => x !== h && !freshHeads.includes(x)).slice(0, 2)] : [h]);
  }
  const report = { feeds: all.map((f) => `${f.name}:${f.ok ? f.items.length : "失败"}`), big: big.length, fresh: fresh.map((c) => c.map((h) => `[${h.src}] ${h.t}`)) };
  if (dry) return Response.json(report);

  // 把这次看到的候选标题都记下来（以后不再算新的）
  const rows = cand.filter((h, i, a) => a.findIndex((x) => x.t === h.t) === i).map((h) => ({ title: h.t.toLowerCase(), src: h.src, link: h.l }));
  if (rows.length) await sb.from("linli_news_watch").upsert(rows, { onConflict: "title", ignoreDuplicates: true });
  if (!fresh.length || new URL(req.url).searchParams.has("seed")) return Response.json({ ...report, fired: false, why: fresh.length ? "只记录（seed）" : "没有新的大事" });

  // 限制：两次叫醒至少隔 30 分钟，一天最多 12 次；没叫醒的留到下一次一起
  const now = new Date(), dayAgo = new Date(now.getTime() - 86400000).toISOString();
  const { data: fires } = await sb.from("linli_news_fires").select("at").gte("at", dayAgo).order("at", { ascending: false });
  const last = fires?.[0]?.at ? new Date(fires[0].at) : null;
  const url = Deno.env.get("ROUTINE_FIRE_URL") || "https://api.anthropic.com/v1/claude_code/routines/trig_01NQ3tqcPhbBzbGbvvWC7Yfi/fire", token = Deno.env.get("ROUTINE_TOKEN");
  let why = "";
  if (!url || !token) why = "还没有设置叫醒钥匙";
  else if ((fires?.length || 0) >= MAX_PER_DAY) why = "今天叫醒次数已到上限";
  else if (last && now.getTime() - last.getTime() < MIN_GAP_MIN * 60000) why = "距上次叫醒不到 30 分钟";
  if (why) {
    if (!url || !token) return Response.json({ ...report, fired: false, why }); // 还没设钥匙：只记录
    // 这次没叫醒：把新的大事标题从记录里去掉，下次还能算新的
    await sb.from("linli_news_watch").delete().in("title", freshHeads.map((h) => h.t.toLowerCase()));
    return Response.json({ ...report, fired: false, why });
  }
  const text = fresh.slice(0, 10).map((c, i) => `${i + 1}. ` + c.slice(0, 3).map((h) => `[${h.src}] ${h.t} ${h.l}`).join(" | ")).join("\n");
  const r = await fetch(url!, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "anthropic-beta": "experimental-cc-routine-2026-04-01", "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ text }),
  });
  const ok = r.ok;
  await sb.from("linli_news_fires").insert({ ok, status: r.status, text });
  return Response.json({ ...report, fired: ok, status: r.status });
});
