const catLabel = (k) => ({ 动态: '邻里动态', 二手: '二手与免费', 商家推荐: '商家推荐', 求助: '求助问答' })[k] || k;
function zhError(e) {
  const m = (e && e.message) || String(e);
  if (/Invalid login credentials/i.test(m)) return '邮箱或密码不对，请再试一次';
  if (/Email not confirmed/i.test(m)) return '邮箱还没验证，请先去邮箱点确认链接';
  if (/already registered/i.test(m)) return '这个邮箱已经注册过了，请直接登录';
  if (/Password should be/i.test(m)) return '密码至少需要 6 位';
  if (/need_phone/.test(m)) return '验证手机号以后才能继续';
  if (/rate limit|发得太快了/i.test(m)) return '发得太快了，请稍后再试';
  if (/valid email|invalid format/i.test(m)) return '邮箱格式不对';
  if (/mime type/i.test(m)) return '这种文件发不了，请换一张照片';
  if (/exceeded the maximum allowed size|too large/i.test(m)) return '图片太大了';
  if (/not banned/i.test(m)) return '你的账号已被限制，暂时不能发布。如有疑问，请联系管理员';
  if (/msg not blocked/i.test(m)) return '暂时不能给这位邻居发私信';
  if (/failed to fetch|load failed|networkerror|network request/i.test(m)) return '网络不太稳定，请再试一次';
  if (/jwt|token.*expired|not authenticated/i.test(m)) return '登录已过期，请重新登录';
  if (/row-level security|permission denied/i.test(m)) return '没有权限做这个操作。如果你已登录，请刷新后再试';
  if (/duplicate key/i.test(m)) return '已经提交过了，不用重复提交';
  if (/violates check constraint|value too long/i.test(m)) return '内容不符合要求，可能太长了，请改一下再试';
  return '出错了：' + m;
}

export { catLabel, zhError };
