// W7 · 公共安全汇总：按来源分开、跨来源去重、小样本不显示。不把自报数量写成犯罪率。
export const SOURCES = { official: '官方统计', media: '公开报道', self_report: '用户自报' };
export const MIN_CELL = 5;

export function aggregate(records, { by = 'region', min = MIN_CELL } = {}) {
  const seen = new Set(); const cells = {};
  // 跨来源去重：同一事件（dedupe_key）只在优先级最高的来源计一次：官方 > 报道 > 自报
  const rank = { official: 0, media: 1, self_report: 2 };
  const sorted = [...records].sort((a, b) => rank[a.source] - rank[b.source]);
  for (const r of sorted) {
    if (r.dedupe_key && seen.has(r.dedupe_key)) continue;
    if (r.dedupe_key) seen.add(r.dedupe_key);
    const k = `${r.source}|${r[by]}`;
    cells[k] = (cells[k] || 0) + 1;
  }
  return Object.entries(cells).map(([k, n]) => {
    const [source, key] = k.split('|');
    return { source, key, n: n < min ? null : n, suppressed: n < min, label: n < min ? `少于 ${min}，不显示` : String(n), note: source === 'self_report' ? '自报数量，不代表犯罪率' : '' };
  }).sort((a, b) => a.source.localeCompare(b.source) || a.key.localeCompare(b.key));
}
