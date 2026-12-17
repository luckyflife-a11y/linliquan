# 邻里圈 iPhone App

- 外壳：Capacitor 9（`mobile/`），App 打开后直接加载 https://fongbee.com，网站一更新 App 里就是新版本，不用重新提交审核（除非改了手机原生部分）。
- Bundle ID：`com.fongbee.linliquan`，名称「邻里圈」，只支持 iPhone、竖屏，iOS 16+。
- App 里才有的功能（`modules/native.js`）：推送通知、系统分享面板；App 里只用邮箱登录（谷歌 / 苹果快速登录在 App 里隐藏，避免苹果审核 4.8 条和内置浏览器登录问题）。
- 苹果要求、网站已具备：删除账号（设置 → 删除账号，rpc `linli_delete_my_account`，只删邻里圈数据，不删共用的登录账号）、举报 / 屏蔽、`privacy.html`、`terms.html`（零容忍条款）、`support.html`。
- 推送：手机令牌存 `linli_push_tokens`（rpc `linli_save_push_token`）；发送用 Edge Function `linli-push`（需要 APNs .p8 密钥，见文件开头注释）。

## 在 Mac 上打包
```
cd mobile
npm install
npx cap sync ios
npx cap open ios      # 打开 Xcode → Signing 选自己的 Team → Product → Archive → Distribute App
```
图标：`icons/app-icon-1024.png`（脚本在仓库外，重画时用 PIL 按 logo 方案 A 的比例）。
