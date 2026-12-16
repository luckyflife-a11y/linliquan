// 邻里守望 · 功能开关
// 前端开关只决定“显示什么”，不能代替服务端权限（RLS / 后端函数）。
// 正式站点（github.io）默认只开放公开求助与资源目录；
// 事件专题等需要后端的功能，在数据库迁移经测试库验证、并有审核值班前保持关闭。

const PROD_HOSTS = ['luckyflife-a11y.github.io', 'fongbee.com', 'www.fongbee.com'];

function readLocal(k) {
  try { return globalThis.localStorage?.getItem(k); } catch { return null; }
}

export function isDemoHost(host = globalThis.location?.hostname || '') {
  return !PROD_HOSTS.includes(host);
}

// 演示模式：非正式域名（预览、本地）才启用虚构数据与演示身份。
// 正式域名上即使有人手动设置 localStorage，也不会出现虚构事件。
export function demoMode(host) {
  if (!isDemoHost(host)) return false;
  return readLocal('watch.demo') !== '0';
}

export function flags(host) {
  const demo = demoMode(host);
  return {
    demo,
    publicHelp: true,          // W1 公开求助与资源目录：永久开放
    incidents: demo,           // W2 事件专题：正式站后端未接通，关闭
    follows: demo,             // W3 关注与站内通知
    actions: demo,             // W3 社区声援
    responses: demo,           // W3 政府回应追踪
    residentSubmissions: false, // 居民投稿：无审核值班，关闭
    referrals: false,          // W4 站内人工转介：无真实合作机构，关闭
    dossier: false,            // W5 私人档案：未完成权限与删除测试，关闭
    safeHome: false,           // W6 平安到家：无后台定时任务，关闭
    charityLinks: false,       // W7 公益募捐链接：无家属授权核验流程，关闭
    emailChannel: false,       // 邮件 / Web Push 通知：未接通，只做站内信
  };
}
