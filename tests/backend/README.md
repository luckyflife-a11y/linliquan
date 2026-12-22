# 独立测试后台

`up.sh` 用 Docker 在本机开一套和正式网站一样的后台（登录、数据库权限规则、图片存储），里面只有测试数据，和正式网站完全分开。

1. `tests/backend/up.sh`：重新建一个空的测试后台
2. `node tests/backend/p0.mjs`：登录、返回、登录页布局的回归测试（会先放入测试数据）
3. `NOSEED=1`：沿用已有测试数据；`ROOT=旧版本目录`：拿旧版本来对比；`ENGINE=webkit`：用苹果浏览器的内核

4. `node tests/backend/full.mjs`：全功能测试；`OLD_DB=1 tests/backend/up.sh`：不执行 20261223_social.sql，用来确认数据库升级前网页也正常

需要 `node_modules` 里有 `playwright-core`、`@supabase/supabase-js`、`opencc-js`。

`vendor/` 里的程序库是固定版本：supabase-js 2.121.0（esbuild 打包成一个文件）、opencc-js 1.4.2。以前每次都从外部网站取最新版，外部网站慢或出错时整个页面会空白。
