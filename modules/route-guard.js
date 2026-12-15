// 路由守卫（纯函数，可测试）
// 邻里守望的公开求助页必须绕过：选区引导、登录后跳转（afterLogin）。
// 只放行明确列出的公开路径，绝不把 #/watch/* 整体放进白名单。

const PUBLIC_WATCH = [
  /^\/watch$/,
  /^\/watch\/help$/,
  /^\/watch\/actions$/,
  /^\/watch\/events\/[A-Za-z0-9_-]{1,40}$/,
];
const PRIVATE_WATCH = [/^\/watch\/following$/, /^\/watch\/referral$/, /^\/watch\/dossier$/, /^\/watch\/safe-home$/];

export const isPublicWatch = (p) => PUBLIC_WATCH.some((r) => r.test(p));
export const isPrivateWatch = (p) => PRIVATE_WATCH.some((r) => r.test(p));

// 返回 { action, target? }
//  watch    → 直接渲染守望页（不进引导、不消费 afterLogin）
//  login    → 守望私有页但未登录：去登录，登录后回来
//  default  → 走原有流程
export function watchGuard(path, { signedIn }) {
  if (isPublicWatch(path)) return { action: 'watch' };
  if (isPrivateWatch(path)) return signedIn ? { action: 'watch' } : { action: 'login', target: path };
  return { action: 'default' };
}
