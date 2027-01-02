// 邻里圈：给自动新闻配图。只给发新闻的程序用（要带 x-watch-key，和新闻小程序同一把钥匙）。
// op=search：在维基共享资源找可以免费商用的照片（只留 CC0 / 公有领域 / CC BY / CC BY-SA）
// op=save：把选中的那张照片存进网站自己的图库，返回图片地址和署名
// op=draw：照片找不到时，让 Cloudflare 免费 AI 画一张插图（不写字），存进图库
import { createClient } from "npm:@supabase/supabase-js@2";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const env = (k: string) => (Deno.env.get(k) ?? "").trim();
const out = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json" } });
const UA = { "User-Agent": "LinliNewsBot/1.0 (https://fongbee.com/; news pictures)" };
const OK_LIC = /^(cc0|public domain|pd|cc by(-sa)? ?\d(\.\d)?|cc by(-sa)?$)/i;
const strip = (s: string) => String(s || "").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim().slice(0, 120);

let lastErr = "";
async function info(params: Record<string, string>) {
  const u = new URL("https://commons.wikimedia.org/w/api.php");
  Object.entries({ action: "query", format: "json", prop: "imageinfo", iiprop: "url|extmetadata|mime", iiurlwidth: "1280", ...params }).forEach(([k, v]) => u.searchParams.set(k, v));
  let j: any = {};
  for (let t = 0; t < 3; t++) {
    const txt = await (await fetch(u, { headers: UA, signal: AbortSignal.timeout(15000) })).text();
    try { j = JSON.parse(txt); } catch { j = { error: txt.slice(0, 120) }; }
    if (j?.query || !(j?.error)) break;
    await new Promise((r) => setTimeout(r, 2000 * (t + 1)));
  }
  if (!j?.query) lastErr = JSON.stringify(j?.error ?? j?.warnings ?? j).slice(0, 200);
  return Object.values(j?.query?.pages ?? {}).map((p: any) => {
    const ii = p.imageinfo?.[0] ?? {}, m = ii.extmetadata ?? {};
    const lic = strip(m.LicenseShortName?.value), restrict = strip(m.Restrictions?.value);
    return { file: p.title, thumb: ii.thumburl, page: ii.descriptionurl, mime: ii.mime, license: lic, artist: strip(m.Artist?.value) || "佚名", desc: strip(m.ImageDescription?.value), ok: OK_LIC.test(lic) && !restrict && /jpeg|png|webp/.test(ii.mime || "") };
  });
}

async function store(bytes: Uint8Array, type: string) {
  const ext = type.includes("png") ? "png" : type.includes("webp") ? "webp" : "jpg";
  const path = `news/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await sb.storage.from("linli-images").upload(path, bytes, { contentType: type, upsert: false });
  if (error) throw new Error(error.message);
  return sb.storage.from("linli-images").getPublicUrl(path).data.publicUrl;
}

Deno.serve(async (req) => {
  const { data: cfg } = await sb.from("linli_news_cfg").select("v").eq("k", "watch_key").maybeSingle();
  if (!cfg?.v || req.headers.get("x-watch-key") !== cfg.v) return out({ err: "key" }, 403);
  const b = await req.json().catch(() => ({}));
  try {
    lastErr = "";
    if (b.op === "search") {
      const r = await info({ generator: "search", gsrsearch: `${String(b.q || "").slice(0, 100)} filetype:bitmap`, gsrnamespace: "6", gsrlimit: "12" });
      return out({ results: b.all ? r : r.filter((x) => x.ok), ...(r.length ? {} : { note: lastErr }) });
    }
    if (b.op === "save") {
      const [x] = await info({ titles: String(b.file || "") });
      if (!x?.ok || !x.thumb) return out({ err: "license", x }, 400);
      const r = await fetch(x.thumb, { headers: UA, signal: AbortSignal.timeout(30000) });
      if (!r.ok) return out({ err: "download " + r.status }, 502);
      const url = await store(new Uint8Array(await r.arrayBuffer()), r.headers.get("content-type") || x.mime);
      return out({ url, credit: `图片：${x.artist}，${x.license}，维基共享资源`, page: x.page });
    }
    if (b.op === "draw") {
      if (!env("CF_ACCOUNT_ID") || !env("CF_AI_TOKEN")) return out({ err: "setup" }, 500);
      const f = new FormData();
      f.append("prompt", `Editorial news illustration, flat vector style, calm muted colours. ${String(b.scene || "").slice(0, 400)} No text, no letters, no numbers, no logos, no flags with writing, no real recognisable people, no blood or violence.`);
      f.append("width", "1216"); f.append("height", "832"); f.append("seed", String(Math.floor(Math.random() * 1e9)));
      const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${env("CF_ACCOUNT_ID")}/ai/run/@cf/black-forest-labs/flux-2-klein-4b`, { method: "POST", body: f, headers: { Authorization: `Bearer ${env("CF_AI_TOKEN")}` }, signal: AbortSignal.timeout(60000) });
      let bytes: Uint8Array | null = null, type = r.headers.get("content-type") || "";
      if (type.startsWith("image/")) bytes = new Uint8Array(await r.arrayBuffer());
      else { const j = await r.json().catch(() => ({})); const img = j?.result?.image ?? j?.image; if (img) { bytes = Uint8Array.from(atob(img), (c) => c.charCodeAt(0)); type = "image/jpeg"; } else return out({ err: "draw", detail: JSON.stringify(j).slice(0, 300) }, 502); }
      const url = await store(bytes!, type);
      return out({ url, credit: "配图：AI 插图，仅作示意" });
    }
    return out({ err: "op" }, 400);
  } catch (e) { return out({ err: String(e).slice(0, 300) }, 500); }
});
