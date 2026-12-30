// 测试专用：浏览器里的假 Supabase（只给 tests/e2e 用，网站不会加载它）。
// 数据来自 window.__DB（测试脚本注入）；支持网站用到的查询写法，改动只留在内存里。
const DB = window.__DB;
const uid = () => window.__UID || null;
const REL = { // 嵌套查询：表名 → 怎么找到
  linli_profiles: (r, t) => DB.linli_profiles.find((p) => p.id === (r.actor_id || r.user_id || r.created_by)) || null,
  linli_comments: (r) => DB.linli_comments.filter((c) => c.post_id === r.id),
  linli_reactions: (r) => DB.linli_reactions.filter((c) => c.post_id === r.id),
  linli_event_rsvps: (r) => DB.linli_event_rsvps.filter((c) => c.event_id === r.id),
  linli_business_faves: (r) => DB.linli_business_faves.filter((c) => c.business_id === r.id),
  linli_group_members: (r) => DB.linli_group_members.filter((c) => c.group_id === r.id),
  linli_businesses: (r) => DB.linli_businesses.find((b) => b.id === r.business_id) || null,
  linli_posts: (r) => DB.linli_posts.find((b) => b.id === r.post_id) || null,
  linli_events: (r) => DB.linli_events.find((b) => b.id === r.event_id) || null,
  linli_groups: (r) => DB.linli_groups.find((b) => b.id === r.group_id) || null,
};
function embed(row, sel) {
  const o = { ...row };
  for (const m of (sel || '').matchAll(/(?:(\w+):)?(linli_\w+)(?:!\w+)?\(([^)]*)\)/g)) {
    const [, alias, t, cols] = m; let v = REL[t] ? REL[t](row) : null;
    if (/^count$/.test(cols.trim()) && Array.isArray(v)) v = [{ count: v.length }];
    o[alias || t] = v;
  }
  return o;
}
const cmp = (a, b) => (a == null ? 1 : b == null ? -1 : a < b ? -1 : a > b ? 1 : 0);
const lit = (v) => (v === 'null' ? null : v === 'true' ? true : v === 'false' ? false : /^-?\d+(\.\d+)?$/.test(v) ? +v : v.replace(/^"|"$/g, ''));
function splitTop(s) { const out = []; let d = 0, q = false, cur = ''; for (const c of s) { if (c === '"') q = !q; if (!q && c === '(') d++; if (!q && c === ')') d--; if (c === ',' && !d && !q) { out.push(cur); cur = ''; } else cur += c; } if (cur) out.push(cur); return out; }
function cond(s) {
  let m;
  if ((m = s.match(/^and\((.*)\)$/s))) { const l = splitTop(m[1]).map(cond); return (r) => l.every((f) => f(r)); }
  if ((m = s.match(/^or\((.*)\)$/s))) { const l = splitTop(m[1]).map(cond); return (r) => l.some((f) => f(r)); }
  m = s.match(/^(\w+)\.(not\.)?(\w+)\.(.*)$/s); if (!m) throw new Error('假数据库不认识的条件 ' + s);
  const [, k, not, op, v] = m; let f;
  if (op === 'eq') f = (r) => String(r[k]) === String(lit(v));
  else if (op === 'neq') f = (r) => String(r[k]) !== String(lit(v));
  else if (op === 'is') f = (r) => (r[k] ?? null) === lit(v);
  else if (op === 'in') { const l = splitTop(v.slice(1, -1)).map(lit).map(String); f = (r) => l.includes(String(r[k])); }
  else if (op === 'ilike') { const re = new RegExp(v.split('%').map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*'), 'is'); f = (r) => re.test(r[k] || ''); }
  else if (op === 'lt') f = (r) => r[k] < lit(v); else if (op === 'gt') f = (r) => r[k] > lit(v);
  else throw new Error('假数据库不认识的运算 ' + op);
  return not ? (r) => !f(r) : f;
}
class Q {
  constructor(t) { this.t = t; this.f = []; this.o = []; this.op = 'select'; window.__LOG?.push(t); }
  select(s, o = {}) { if (this.op === 'select') this.sel = s; else this.ret = s || '*'; this.cnt = o.count; this.head = o.head; return this; }
  insert(v) { this.op = 'insert'; this.v = v; return this; } upsert(v) { this.op = 'upsert'; this.v = v; return this; }
  update(v) { this.op = 'update'; this.v = v; return this; } delete() { this.op = 'delete'; return this; }
  eq(k, v) { this.f.push((r) => String(r[k]) === String(v)); return this; } neq(k, v) { this.f.push((r) => String(r[k]) !== String(v)); return this; }
  is(k, v) { this.f.push((r) => (r[k] ?? null) === v); return this; } in(k, l) { const s = l.map(String); this.f.push((r) => s.includes(String(r[k]))); return this; }
  not(k, op, v) { this.f.push(op === 'is' ? (r) => (r[k] ?? null) !== v : cond(`${k}.not.${op}.${v}`)); return this; }
  gte(k, v) { this.f.push((r) => r[k] != null && r[k] >= v); return this; } lte(k, v) { this.f.push((r) => r[k] != null && r[k] <= v); return this; }
  lt(k, v) { this.f.push((r) => r[k] != null && r[k] < v); return this; } gt(k, v) { this.f.push((r) => r[k] != null && r[k] > v); return this; }
  ilike(k, v) { this.f.push(cond(`${k}.ilike.${v}`)); return this; } contains(k, l) { this.f.push((r) => l.every((x) => (r[k] || []).includes(x))); return this; }
  or(s) { this.f.push(cond(`or(${s})`)); return this; }
  order(k, o = {}) { this.o.push([k, o.ascending !== false]); return this; } limit(n) { this.n = n; return this; } range(a, b) { this.a = a; this.n = b - a + 1; return this; }
  single() { this.one = 1; return this; } maybeSingle() { this.one = 2; return this; }
  run() {
    const T = DB[this.t] || (DB[this.t] = []); const hit = (r) => this.f.every((f) => f(r));
    if (window.__FAIL?.includes(this.t + ':' + this.op)) return { data: null, error: { message: '测试：模拟出错' } };
    if (this.op === 'insert' || this.op === 'upsert') {
      if (!uid()) return { data: null, error: { message: 'new row violates row-level security policy' } };
      const rows = [].concat(this.v).map((v) => ({ id: Math.max(0, ...T.map((x) => +x.id || 0)) + 1, created_at: new Date().toISOString(), ...(/profiles|messages|posts$|comments|reactions|saved|faves|rsvps|members/.test(this.t) && !v.user_id && !/profiles|messages/.test(this.t) ? { user_id: uid() } : {}), ...(this.t === 'linli_messages' ? { sender_id: uid(), read_at: null } : {}), ...(this.t === 'linli_events' ? { created_by: uid() } : {}), ...v }));
      if (this.op === 'upsert') for (const r of rows) { const i = T.findIndex((x) => x.user_id === r.user_id && x.post_id === r.post_id); if (i >= 0) T.splice(i, 1); }
      T.push(...rows); window.__WRITES = [...(window.__WRITES || []), [this.t, this.op, rows]];
      const d = rows.map((r) => embed(r, this.ret)); return { data: this.one ? d[0] : d, error: null };
    }
    if (this.op === 'update') { const l = T.filter(hit); l.forEach((r) => Object.assign(r, this.v)); return { data: this.one ? l[0] : l, error: null }; }
    if (this.op === 'delete') { DB[this.t] = T.filter((r) => !hit(r)); return { data: null, error: null }; }
    if (!uid() && /messages|notifications|saved|blocks|reports/.test(this.t)) return { data: [], count: 0, error: null };
    let l = T.map((r) => embed(r, this.sel)).filter(hit); const count = l.length;
    for (const [k, asc] of [...this.o].reverse()) l.sort((x, y) => (x[k] == null || y[k] == null ? cmp(x[k], y[k]) : cmp(x[k], y[k]) * (asc ? 1 : -1)));
    l = l.slice(this.a || 0, this.n != null ? (this.a || 0) + this.n : undefined);
    if (this.head) return { data: null, count, error: null };
    return { data: this.one ? l[0] || null : structuredClone(l), count: this.cnt ? count : null, error: null };
  }
  then(ok, bad) { return new Promise((r) => setTimeout(r, window.__DELAY ?? 30)).then(() => this.run()).then(ok, bad); }
}
export function createClient() {
  const subs = []; const ses = () => (uid() ? { user: { id: uid(), email: 'tester@example.com', user_metadata: {} } } : null);
  const login = async ({ email }) => { if (/wrong/.test(email)) return { data: {}, error: { message: 'Invalid login credentials' } }; window.__UID = window.__LOGIN_AS || '8458d389'; sessionStorage.setItem('__uid', window.__UID); const s = ses(); setTimeout(() => subs.forEach((f) => f('SIGNED_IN', s)), 10); return { data: { session: s }, error: null }; };
  return {
    from: (t) => new Q(t),
    functions: { invoke: async (n, o) => { (window.__CALLS ||= []).push([n, o.body]); await new Promise((r) => setTimeout(r, 300)); return { data: window.__POSTER || { err: 'busy' }, error: null }; } },
    rpc: async (n, a) => {
      if (n === 'linli_post_hide') { const p = DB.linli_posts.find((x) => x.id === a.pid); p.hidden_at = a.on_ ? new Date().toISOString() : null; return { data: null, error: null }; }
      return { data: n === 'linli_is_admin' ? !!window.__ADMIN : null, error: null };
    },
    auth: { getSession: async () => ({ data: { session: ses() } }), onAuthStateChange: (f) => { subs.push(f); return { data: { subscription: { unsubscribe() {} } } }; }, signInWithPassword: login,
      signUp: async () => ({ data: {}, error: { message: 'User already registered' } }), signOut: async () => { window.__UID = null; sessionStorage.removeItem('__uid'); subs.forEach((f) => f('SIGNED_OUT', null)); return {}; }, signInWithOAuth: async () => ({ error: null }), resetPasswordForEmail: async () => ({ error: null }), updateUser: async () => ({ error: null }) },
    storage: { from: () => ({ upload: async () => ({ error: null }), getPublicUrl: (p) => ({ data: { publicUrl: '/street.webp#' + p } }) }) },
  };
}
