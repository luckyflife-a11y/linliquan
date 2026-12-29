// 线上活动：地点固定写“线上”，会议链接另外存（只有登录的人能看到）
export const ONLINE = '线上';
export const isOnline = (e) => e?.location === ONLINE;
// 从粘贴的内容里找出链接。整段 Zoom 或腾讯会议邀请直接贴进来也可以
export function pickLink(text) {
  const s = String(text || '').trim(), hit = s.match(/https?:\/\/[^\s<>"'，。；、）】]+/i)?.[0] || s.match(/(?:^|[\s：:])((?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s<>"'，。；、）】]*)?)/i)?.[1];
  if (!hit) return '';
  try {
    const u = new URL(/^https?:/i.test(hit) ? hit : 'https://' + hit); u.protocol = 'https:';
    return u.hostname.includes('.') && !u.username && u.href.length <= 1000 ? u.href : '';
  } catch { return ''; }
}
export const linkHost = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };
