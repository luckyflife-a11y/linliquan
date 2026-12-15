// 邻里守望 · 入口（由 app.js 调用）
// 公开页面静态加载；审核后台按需动态加载。

import { flags as readFlags } from './flags.js';
import { WatchStore } from './store.js';
import { DEMO_ACTORS } from './fixtures.js';
import { renderWatch, renderWatchRightbar, demoBarHtml, bindDemoBar } from './public.js';

let store = null;
let F = null;

// 正式环境：后端未接通前，事件类读取一律返回空（开关同时关闭）。
class OfflineStore {
  publicEvents() { return []; } publicEvent() { return null; } publicUpdates() { return []; }
  publicDemands() { return []; } publicActions() { return []; } isFollowing() { return false; }
  reportLink() { return true; } requestCorrection() { return true; }
}

function getStore() {
  F = F || readFlags();
  if (!store) store = F.demo ? WatchStore.load({ persist: true }) : new OfflineStore();
  return store;
}

const SKEY = 'watch.demoActor';
function demoKey(state) {
  let k = null; try { k = sessionStorage.getItem(SKEY); } catch { /* 无 */ }
  if (k === 'real' && !state.session) k = null;
  return k || (state.session ? 'real' : 'visitor');
}

export function watchFlags() { F = F || readFlags(); return F; }

export function makeCtx({ state, view, T, toast, rerender }) {
  const flags = watchFlags();
  const ctx = {
    flags, view, T, toast, store: getStore(), session: state.session,
    demoKey: () => demoKey(state),
    setDemoKey: (k) => { try { sessionStorage.setItem(SKEY, k); } catch { /* 无 */ } },
    actor: () => {
      const k = flags.demo ? demoKey(state) : 'real';
      if (flags.demo && k !== 'real') return DEMO_ACTORS[k] || DEMO_ACTORS.visitor;
      if (state.session) return { id: state.session.user.id, role: state.isAdmin ? 'admin' : 'resident', name: state.profile?.nickname || '我' };
      return DEMO_ACTORS.visitor;
    },
    rerender: (o = {}) => { const y = window.scrollY; rerender(); if (o.keepScroll) requestAnimationFrame(() => window.scrollTo(0, y)); },
  };
  ctx.demoBarHtml = () => demoBarHtml(ctx);
  ctx.bindDemoBar = () => bindDemoBar(ctx);
  return ctx;
}

// 守望页面登录状态：真实登录或演示身份都算（演示身份只在预览环境存在）
export function watchSignedIn(state) {
  const f = watchFlags();
  if (state.session) return true;
  return f.demo && demoKey(state) !== 'visitor';
}

export async function showWatch(path, deps) {
  const ctx = makeCtx(deps);
  if (path === '/admin/watch') {
    const { renderReview } = await import('./review.js');
    return renderReview(ctx);
  }
  if (['/watch/referral', '/watch/dossier', '/watch/safe-home'].includes(path)) {
    const { renderPrivate } = await import('./private.js');
    return renderPrivate(path, ctx);
  }
  return renderWatch(path, ctx);
}

export function watchRightbar(deps) { return renderWatchRightbar(makeCtx(deps)); }
