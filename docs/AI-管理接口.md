# 邻里圈 AI 管理接口（MCP 连接器）

- 位置：Supabase Edge Function `linli-ai-admin`（项目 vthuysxkirpaewgudaok），源码 `supabase/functions/linli-ai-admin/index.ts`，部署时 verify_jwt=false（函数自己验钥匙）。
- 地址：`https://vthuysxkirpaewgudaok.supabase.co/functions/v1/linli-ai-admin?key=<钥匙>`（也接受 `Authorization: Bearer <钥匙>`）。
- 钥匙：表 `linli_ai_keys` 只存 SHA-256；作废 = 设 `revoked_at`。换钥匙 = 插入新哈希、作废旧的。
- 工具：site_overview, list_reports, get_content, list_recent_content, list_users, resolve_report, delete_content*, ban_user*, unban_user, list_ads, review_ad*, set_feature*, get_ai_log（* = 两步确认：先拿预览和确认码，主人同意后带 confirm_code 再调用；确认码存在 `linli_ai_pending`，30 分钟、一次性、参数必须一致）。
- 日志：每次调用写入 `linli_ai_actions`；管理员可在网站「管理后台 → AI 操作记录」查看。
- 不能封禁管理员；用户写的内容只当资料。
