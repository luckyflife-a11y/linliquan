// 邻里圈 iPhone App（Capacitor 外壳）里才会用到的手机功能。
// 在普通浏览器里这些函数什么都不做，网站照常工作。
const cap = () => window.Capacitor;
export const isApp = () => !!(cap() && cap().isNativePlatform && cap().isNativePlatform());
const plugin = (name) => (isApp() && cap().Plugins && cap().Plugins[name]) || null;

// 能不能让人把图片存进相册：App 要第 5 版起才有这个许可，旧版点“存储图像”会闪退
export async function canSavePic() {
  if (!isApp()) return true;
  try { return +(await plugin('App').getInfo()).build >= 5; } catch { return false; }
}

// 能不能录音：App 要第 6 版起才有麦克风许可，旧版一打开麦克风就会闪退
export async function canMic() {
  if (!isApp()) return true;
  try { return +(await plugin('App').getInfo()).build >= 6; } catch { return false; }
}

// 分享：App 里弹出系统分享面板；浏览器里支持就用系统分享，否则返回 false 让调用方去复制链接
export async function shareLink(title, url) {
  const Share = plugin('Share');
  try {
    if (Share) { await Share.share({ title, text: title, url, dialogTitle: '分享给邻居' }); return true; }
    if (navigator.share && /iPhone|iPad|Android/i.test(navigator.userAgent)) { await navigator.share({ title, url }); return true; }
  } catch (e) { if (e && /cancel|abort/i.test(String(e.message || e.name))) return true; }
  return false;
}

// 推送通知：登录后调用一次。第一次会弹出系统询问“允许通知吗？”
let pushReady = false;
export async function initPush(sb, go) {
  const Push = plugin('PushNotifications');
  if (!Push || pushReady) return;
  pushReady = true;
  try {
    await Push.addListener('registration', async (t) => {
      try { localStorage.setItem('pushToken', t.value); } catch {}
      const { error } = await sb.rpc('linli_save_push_token', { p_token: t.value, p_platform: 'ios' });
      if (error) console.warn('push token', error.message);
    });
    await Push.addListener('registrationError', (e) => console.warn('push reg', e && e.error));
    await Push.addListener('pushNotificationActionPerformed', (a) => {
      const url = a && a.notification && a.notification.data && a.notification.data.url;
      if (url && url.startsWith('#/')) go(url);
    });
    let p = await Push.checkPermissions();
    if (p.receive === 'prompt' || p.receive === 'prompt-with-rationale') p = await Push.requestPermissions();
    if (p.receive === 'granted') await Push.register();
    else await dropToken(sb); // 在手机设置里关了通知：删掉这台手机的令牌，网站就知道要改用邮件
  } catch (e) { console.warn('push', e); }
}

async function dropToken(sb) {
  const t = localStorage.getItem('pushToken'); if (!t) return;
  const { error } = await sb.from('linli_push_tokens').delete().eq('token', t);
  if (!error) localStorage.removeItem('pushToken');
}
// 这台手机现在让不让发通知：'granted' / 'denied' / 'prompt'；不在 App 里返回 ''
export async function pushState() {
  const Push = plugin('PushNotifications'); if (!Push) return '';
  try { return (await Push.checkPermissions()).receive; } catch { return ''; }
}

// 退出登录 / 删除账号时，把这台手机的推送令牌删掉，免得别人收到你的通知
export async function forgetPush(sb) {
  const Push = plugin('PushNotifications');
  if (!Push) return;
  try { await sb.from('linli_push_tokens').delete().eq('platform', 'ios'); } catch {}
  try { await Push.unregister(); } catch {}
  pushReady = false;
}

// 快速登录（谷歌 / 苹果）：App 里不能在内嵌网页里登录（谷歌会拒绝），
// 所以用系统的安全浏览器窗口打开登录页，登录完苹果/谷歌跳回 com.fongbee.linliquan://login-callback，
// App 收到这个地址后关掉窗口、把登录信息交给网站。旧版 App 没有 Browser 插件，就不显示这两个按钮。
export const NATIVE_REDIRECT = 'com.fongbee.linliquan://login-callback';
export const canNativeLogin = () => !!(plugin('Browser') && plugin('App'));
let authHooked = false, finHooked = false, authDone = () => {};
function hookAuthReturn(sb) {
  const App = plugin('App'), Browser = plugin('Browser');
  if (authHooked || !App) return;
  authHooked = true;
  App.addListener('appUrlOpen', async (e) => {
    const url = (e && e.url) || '';
    if (!url.startsWith(NATIVE_REDIRECT)) return;
    try { await Browser.close(); } catch {}
    const done = authDone;
    const q = new URLSearchParams((url.split('#')[1] || '') + '&' + (url.split('?')[1] || '').split('#')[0]);
    try {
      if (q.get('access_token') && q.get('refresh_token')) {
        const { error } = await sb.auth.setSession({ access_token: q.get('access_token'), refresh_token: q.get('refresh_token') });
        done(error);
      } else if (q.get('code')) {
        const { error } = await sb.auth.exchangeCodeForSession(q.get('code'));
        done(error);
      } else done(new Error(q.get('error_description') || q.get('error') || 'cancelled'));
    } catch (err) { done(err); }
  });
}
// 返回 null 表示已打开登录窗口；返回错误表示没打开
export async function nativeOAuth(sb, provider, done) {
  let settled = false;
  authDone = (e) => { if (settled) return; settled = true; done(e); };
  hookAuthReturn(sb);
  // 用户自己关掉登录窗口：把按钮恢复，不报错
  const B = plugin('Browser');
  if (B && !finHooked) { finHooked = true; B.addListener('browserFinished', () => setTimeout(() => authDone(new Error('cancelled')), 1500)); }
  const { data, error } = await sb.auth.signInWithOAuth({ provider, options: { redirectTo: NATIVE_REDIRECT, skipBrowserRedirect: true } });
  if (error || !data || !data.url) return error || new Error('no url');
  await plugin('Browser').open({ url: data.url, presentationStyle: 'popover' });
  return null;
}

// 键盘：App 里去掉键盘上方的 ^ v ✓ 小条；点页面空白处收起键盘（多行输入框也能收起）。
// 浏览器里什么都不做（网页没法去掉 Safari/Chrome 自己的小条）。
let kbReady = false;
export function initKeyboard() {
  if (kbReady || !isApp()) return; kbReady = true;
  // App 里整页固定，不能两指缩放（地图和看大图有自己的缩放）
  const vp = document.querySelector('meta[name=viewport]');
  if (vp && !/user-scalable/.test(vp.content)) vp.content += ', maximum-scale=1, user-scalable=no';
  const K = plugin('Keyboard');
  if (K && K.setAccessoryBarVisible) K.setAccessoryBarVisible({ isVisible: false }).catch(() => {});
  const typing = (el) => el && el.matches && el.matches('input,textarea,select,[contenteditable],[contenteditable] *');
  // App 里网页自己感觉不到键盘，由键盘插件告诉我们键盘多高：底部输入栏抬到键盘上面，正在填的框不被挡住
  if (K && K.addListener) {
    const root = document.documentElement;
    const setKb = (h) => {
      const shrunk = h > 0 && window.innerHeight < screen.height - h / 2; // 万一页面已经自己缩短了，就不用再抬
      const kb = h > 0 && !shrunk ? Math.round(h) : 0;
      root.style.setProperty('--kb', kb + 'px'); root.classList.toggle('kb', kb > 0); root.classList.toggle('kb-app', kb > 0);
      if (kb) setTimeout(() => {
        const a = document.activeElement; if (!typing(a) || a.closest('.replybar,.chat-send')) return;
        const r = a.getBoundingClientRect(), lim = window.innerHeight - kb - 16;
        if (r.bottom > lim) window.scrollBy({ top: r.bottom - lim, behavior: 'smooth' });
      }, 60);
    };
    K.addListener('keyboardWillShow', (e) => setKb((e && e.keyboardHeight) || 0));
    K.addListener('keyboardWillHide', () => setKb(0));
  }
  document.addEventListener('touchstart', (e) => {
    const a = document.activeElement;
    if (!typing(a)) return;
    const t = e.target;
    if (typing(t) || (t.closest && t.closest('button,a,label,[role=button],.replybar,#cform'))) return;
    a.blur();
  }, { passive: true });
}
