// 邻里守望 · 公众诉求与政府公开回应追踪（W3）
// 没有证据不能标为“已落实”；没有答复如实标明“尚无公开回应”。

export const DEMAND_STATUS = {
  no_response: '尚无公开回应', acknowledged: '已受理', responded: '已回应', implemented: '已落实',
};

export function validateDemand(d) {
  const errs = [];
  if (!d.item) errs.push('请写明具体诉求');
  if (!d.agency) errs.push('请写明主管机构');
  if (!d.basis_url) errs.push('请提供公开依据链接');
  if (!DEMAND_STATUS[d.status]) errs.push('状态无效');
  if ((d.status === 'responded' || d.status === 'implemented') && !d.response_url) errs.push('“已回应 / 已落实”必须附回应原文链接');
  if (d.status === 'implemented' && !d.outcome) errs.push('“已落实”必须写明实际结果及证据');
  if (!d.maintainer) errs.push('请指定维护人');
  if (!d.next_review) errs.push('请设置下次复核日');
  return errs;
}

export function isOverdue(d, today = new Date().toISOString().slice(0, 10)) {
  return !!d.next_review && d.next_review < today && d.status !== 'implemented';
}
