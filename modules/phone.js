// 手机验证小窗口。数据库说“need_phone”时才弹出来，验证好以后自动把刚才的操作再做一次。
import { openSheet } from './ui.js?v=113';
import { PHONE_ERR } from './phone-err.js?v=114';
const call = async (sb, body) => {
  try { const { data, error } = await sb.functions.invoke('linli-phone', { body }); return error || !data ? { err: 'busy' } : data; } catch { return { err: 'busy' }; }
};
// 返回 true（验证好了）或 false（关掉了）
export function askPhone({ sb, T, lang }) {
  return new Promise((done) => {
    let ok = false, phone = '', tm = 0, busy = false;
    const s = openSheet(`<h2>${T('验证一下手机号')}</h2><div class="pv"></div>`, { label: T('验证手机号'), cls: 'sheet-phone', onClose: () => { clearInterval(tm); done(ok); } });
    const box = s.el.querySelector('.pv'), $ = (q) => box.querySelector(q);
    const say = (m) => { const e = $('.pv-err'); e.textContent = T(m || ''); e.hidden = !m; };
    const good = () => { ok = true; s.close('ok'); };
    function first() {
      clearInterval(tm);
      box.innerHTML = T(`<p>为了防诈骗，发布前要验证手机号，只需要一次。其他用户看不到你的号码。</p>
        <form><label for="pvN">加拿大或美国手机号</label><div class="pv-in"><span>+1</span><input id="pvN" type="tel" inputmode="tel" autocomplete="tel-national" maxlength="20" placeholder="416 555 0123"></div>
        <p class="pv-err" role="alert" hidden></p><button class="btn big wide">发送验证码</button></form>
        <p class="p-meta">我们会发一条短信，电话公司可能按你的套餐收费。<a href="privacy.html" target="_blank" rel="noopener">隐私政策</a><br>没有本地手机号？<a href="mailto:hello@fongbee.ca?subject=%E6%89%8B%E6%9C%BA%E9%AA%8C%E8%AF%81">发邮件给我们</a>，我们帮你人工验证。</p>`);
      const n = $('#pvN'), b = $('button'); n.value = phone; n.focus();
      $('form').onsubmit = async (e) => {
        e.preventDefault(); if (busy) return;
        const d = n.value.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, ''); if (d.length !== 10) { n.focus(); return say(PHONE_ERR.format); }
        phone = n.value.trim(); say(''); busy = b.disabled = true; b.textContent = T('正在发送…');
        const r = await call(sb, { act: 'send', phone, lang }); busy = false;
        if (r.ok) return second(); if (r.err === 'done') return good();
        b.disabled = false; b.textContent = T('发送验证码'); say(PHONE_ERR[r.err] || PHONE_ERR.busy);
      };
    }
    function second() {
      box.innerHTML = T('<p class="pv-to"></p><form><label for="pvC">短信里的 6 位数字</label><input id="pvC" class="pv-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]*"><p class="pv-err" role="alert" hidden></p><button class="btn big wide">确定</button></form><p class="pv-more"><button type="button" class="plain" id="pvAgain" disabled></button><button type="button" class="plain" id="pvBack">换个号码</button></p>');
      $('.pv-to').textContent = T('验证码已经发到 ') + phone;
      const c = $('#pvC'), b = $('form button'), again = $('#pvAgain'); c.focus();
      const count = () => { let left = 60; again.disabled = true; clearInterval(tm); const f = () => { again.textContent = left > 0 ? T(`${left} 秒后可以重发`) : T('重新发送'); if (left-- <= 0) { again.disabled = false; clearInterval(tm); } }; f(); tm = setInterval(f, 1000); };
      count();
      const check = async () => {
        if (busy) return; const code = c.value.replace(/\D/g, ''); if (code.length !== 6) return say('请填写短信里的 6 位数字');
        say(''); busy = b.disabled = true; b.textContent = T('正在核对…');
        const r = await call(sb, { act: 'check', phone, code }); busy = false;
        if (r.ok) return good();
        b.disabled = false; b.textContent = T('确定'); say(r.err === 'busy' ? '没有核对成功，请再试一次' : PHONE_ERR[r.err] || PHONE_ERR.busy); c.select();
      };
      c.oninput = () => { if (c.value.replace(/\D/g, '').length === 6) check(); };
      $('form').onsubmit = (e) => { e.preventDefault(); check(); };
      $('#pvBack').onclick = () => { if (!busy) first(); };
      again.onclick = async () => { if (busy) return; busy = again.disabled = true; const r = await call(sb, { act: 'send', phone, lang }); busy = false; if (r.ok) { c.value = ''; say(''); count(); } else { again.disabled = false; say(PHONE_ERR[r.err] || PHONE_ERR.busy); } };
    }
    first();
  });
}
