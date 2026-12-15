// W7 · 公益募捐链接：只展示家属授权 + 收款主体核验 + 复核人确认 + 未过期未撤回的第三方链接。平台不经手资金。
export function charityVisible(l, today = new Date().toISOString().slice(0, 10)) {
  return !!(l && l.family_authorized && l.payee_verified && l.reviewed_by && /^https:\/\//.test(l.url || '') && !l.withdrawn_at && (!l.expires_on || l.expires_on >= today));
}
export function visibleCharity(list, eventId, today) { return list.filter((l) => l.event_id === eventId && charityVisible(l, today)); }
