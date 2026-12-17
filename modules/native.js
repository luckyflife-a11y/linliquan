// 邻里圈 iPhone App（Capacitor 外壳）里才会用到的手机功能。
// 在普通浏览器里这些函数什么都不做，网站照常工作。
const cap = () => window.Capacitor;
export const isApp = () => !!(cap() && cap().isNativePlatform && cap().isNativePlatform());
const plugin = (name) => (isApp() && cap().Plugins && cap().Plugins[name]) || null;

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
  } catch (e) { console.warn('push', e); }
}

// 退出登录 / 删除账号时，把这台手机的推送令牌删掉，免得别人收到你的通知
export async function forgetPush(sb) {
  const Push = plugin('PushNotifications');
  if (!Push) return;
  try { await sb.from('linli_push_tokens').delete().eq('platform', 'ios'); } catch {}
  try { await Push.unregister(); } catch {}
  pushReady = false;
}
