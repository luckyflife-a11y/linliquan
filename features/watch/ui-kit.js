// 守望页面共用的小工具（不依赖 app.js，便于单独加载）
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const TZ_ZH = {
  'America/New_York': '美东时间', 'America/Toronto': '东部时间', 'America/Detroit': '美东时间', 'America/Indiana/Indianapolis': '美东时间',
  'America/Chicago': '中部时间', 'America/Winnipeg': '中部时间', 'America/Regina': '萨省时间', 'America/Denver': '山地时间', 'America/Edmonton': '山地时间',
  'America/Boise': '山地时间', 'America/Phoenix': '亚利桑那时间', 'America/Los_Angeles': '太平洋时间', 'America/Vancouver': '太平洋时间',
  'America/Halifax': '大西洋时间', 'America/St_Johns': '纽芬兰时间', 'America/Anchorage': '阿拉斯加时间', 'Pacific/Honolulu': '夏威夷时间',
  'America/Whitehorse': '育空时间', 'America/Yellowknife': '山地时间', 'America/Iqaluit': '东部时间', UTC: 'UTC',
};
export const tzLabel = (tz) => TZ_ZH[tz] || tz;

export function fmtTime(iso, tz) {
  if (!iso) return '';
  try {
    return new Intl.DateTimeFormat('zh-CN', { timeZone: tz || undefined, year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso));
  } catch { return new Date(iso).toLocaleString('zh-CN'); }
}
export function fmtDate(iso, tz) {
  if (!iso) return '';
  try { return new Intl.DateTimeFormat('zh-CN', { timeZone: tz || undefined, year: 'numeric', month: 'long', day: 'numeric' }).format(new Date(iso)); } catch { return iso; }
}
export function localTz() { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return 'UTC'; } }

// 举办地时间 + 用户本地时间（不同时区时同时显示）
export function venueTime(iso, tz, viewerTz = localTz()) {
  const v = `${fmtTime(iso, tz)}（${tzLabel(tz)}）`;
  const a = fmtTime(iso, tz), b = fmtTime(iso, viewerTz);
  if (!viewerTz || a === b) return v;
  return `${v}<br><span class="w-muted">你所在地：${fmtTime(iso, viewerTz)}</span>`;
}

// 外链：安全协议、不带来源页
export function extLink(url, text) {
  if (!url || !/^https:\/\//.test(url)) return esc(text || '');
  return `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">${esc(text || url)}<span class="w-ext" aria-hidden="true">↗</span><span class="sr-only">（在新窗口打开外部网站）</span></a>`;
}
