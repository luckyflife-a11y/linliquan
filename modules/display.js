const catLabel = (k) => ({ 动态: '邻里动态', 二手: '二手与免费', 商家推荐: '商家推荐', 求助: '求助问答' })[k] || k;
function zhError(e) {
  const m = (e && e.message) || String(e);
  if (/Invalid login credentials/i.test(m)) return '邮箱或密码不对，请再试一次';
  if (/Email not confirmed/i.test(m)) return '邮箱还没验证，请先去邮箱点确认链接';
  if (/already registered/i.test(m)) return '这个邮箱已经注册过了，请直接登录';
  if (/Password should be/i.test(m)) return '密码至少需要 6 位';
  if (/rate limit|发得太快了/i.test(m)) return '发得太快了，请稍后再试';
  if (/valid email|invalid format/i.test(m)) return '邮箱格式不对';
  if (/exceeded the maximum allowed size|too large/i.test(m)) return '图片太大了';
  return '出错了：' + m;
}

export { catLabel, zhError };
