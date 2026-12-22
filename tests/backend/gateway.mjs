// 测试入口：把本地网页和本机的测试后台（up.sh）接到同一个网址上，并代收测试邮件。
// 只连本机，不会碰到正式网站。登录和数据库权限规则都是真的，数据全是测试数据。
import { createServer, request } from 'node:http';
import { createServer as tcp } from 'node:net';
import { createHmac } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';

const PORT = +process.env.PORT || 8150;
export const BASE = `http://127.0.0.1:${PORT}`;
const SECRET = 'local-test-only-secret-with-at-least-32-chars';
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function jwt(role) {
  const h = b64({ alg: 'HS256', typ: 'JWT' }) + '.' + b64({ role, iss: 'test', iat: 1700000000, exp: 2000000000 });
  return h + '.' + createHmac('sha256', SECRET).update(h).digest('base64url');
}
export const ANON = jwt('anon'), SERVICE = jwt('service_role');
const MIME = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/json' };

// ---------- 代收测试邮件 ----------
export const mails = []; // { to, link }
export function mailbox(port = 52525) {
  return new Promise((ok) => {
    const server = tcp((c) => {
      let inData = false, buf = '', to = '';
      c.on('error', () => {});
      c.write('220 test\r\n');
      c.on('data', (d) => {
        buf += d;
        for (;;) {
          const end = inData ? '\r\n.\r\n' : '\r\n', i = buf.indexOf(end);
          if (i < 0) return;
          const part = buf.slice(0, i); buf = buf.slice(i + end.length);
          if (inData) {
            const text = part.replace(/=\r\n/g, '').replace(/=3D/gi, '=').replace(/&amp;/g, '&');
            mails.push({ to, link: (text.match(/https?:\/\/127[^\s"<>]+/) || [])[0] });
            inData = false; c.write('250 ok\r\n'); continue;
          }
          const rcpt = part.match(/^RCPT TO:<(.+?)>/i); if (rcpt) to = rcpt[1];
          if (/^DATA/i.test(part)) { inData = true; c.write('354 go\r\n'); }
          else if (/^QUIT/i.test(part)) c.end('221 bye\r\n');
          else c.write('250 ok\r\n');
        }
      });
    });
    server.listen(port, '0.0.0.0', () => ok(server));
  });
}

// ---------- 网页 + 接口 ----------
export const net = { delay: 0, fail: null, log: [] }; // 模拟慢网络、断网
const UP = { auth: 59999, rest: 53000, storage: 55000 };
export function gateway(root, port = PORT) {
  return new Promise((ok) => {
    const server = createServer((q, r) => {
      const m = q.url.match(/^\/(auth|rest|storage)\/v1(\/.*)?$/);
      if (m || q.url.startsWith('/verify')) {
        const pass = () => {
          net.log.push(`${q.method} ${q.url}`);
          if (net.fail?.test(q.url)) return q.socket.destroy();
          const headers = { ...q.headers, host: '127.0.0.1' };
          if (!headers.authorization) headers.authorization = 'Bearer ' + ANON;
          const p = request({ host: '127.0.0.1', port: UP[m ? m[1] : 'auth'], path: m ? m[2] || '/' : q.url, method: q.method, headers }, (x) => { r.writeHead(x.statusCode, x.headers); x.pipe(r); });
          p.on('error', () => { r.writeHead(502); r.end(); });
          q.pipe(p);
        };
        if (net.delay) setTimeout(pass, net.delay); else pass();
        return;
      }
      let p = normalize(decodeURIComponent(q.url.split('?')[0]));
      if (p.endsWith('/')) p += 'index.html';
      if (p === '/config.js') {
        r.writeHead(200, { 'content-type': 'text/javascript' });
        r.end(`export const SUPABASE_URL = 'http://127.0.0.1:${port}'; export const SUPABASE_KEY = '${ANON}';`); return;
      }
      const f = join(root, p);
      if (!f.startsWith(root) || !existsSync(f)) { r.writeHead(404); r.end(); return; }
      r.writeHead(200, { 'content-type': MIME[extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
      r.end(readFileSync(f));
    });
    server.listen(port, '127.0.0.1', () => ok(server));
  });
}

// ---------- 测试数据库和测试账号 ----------
export function sql(q) {
  return execFileSync('docker', ['exec', '-i', '-e', 'PGPASSWORD=local-test-only', 'llt-db', 'psql', '-h', '127.0.0.1', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-qAt'], { input: q, maxBuffer: 1e9 }).toString().trim();
}
export const PASS = 'test-pass-123';
// 建一个已经验证过邮箱的测试账号
export async function user(name, { city = 'Guelph', nick = name } = {}, port = PORT) {
  const res = await fetch(`http://127.0.0.1:${port}/auth/v1/admin/users`, { method: 'POST', headers: { authorization: 'Bearer ' + SERVICE, 'content-type': 'application/json' }, body: JSON.stringify({ email: `${name}@example.com`, password: PASS, email_confirm: true }) });
  const u = await res.json();
  if (!u.id) throw new Error('建测试账号失败 ' + JSON.stringify(u));
  if (nick) sql(`insert into linli_profiles(id, nickname, neighborhood, guidelines_accepted_at) values ('${u.id}', '${nick}', '${city}', now());`);
  return u.id;
}
