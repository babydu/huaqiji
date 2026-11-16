# 用户认证路由

本文件负责注册登录类型路由、阻塞询问和新项目的共享用户数据基线。命中具体类型后，立即读取对应子文档作为 Auth API / 页面 / 云函数 / 测试用户的实现 SOP；已有项目的 `profiles`、业务表外键和角色权限结构以真实代码、迁移和数据库现状为准，不能仅因为本文存在模板就重构。

> **强制：** 业务前端的注册、登录、Session 和用户操作必须使用平台生成的 `supabase.auth`。禁止裸请求 `/auth/v1`，禁止重新 `createClient()` 或自建认证 Client。


小程序场景命中登录、注册、当前用户、个人中心或“我的”页时，直接读取 `skills/meoo-cloud/references/basic_auth.md`，遵循其微信／支付宝运行分支；`miniprogram` 不等于微信，不能把微信换码函数或密钥要求套到支付宝。






### 代码资产与完成门禁

- 实现或修改 Web/Expo 的注册/登录动作、认证状态、全局 `AuthProvider/useAuth`、页面跳转、安全 `returnTo`、错误分类或路由守卫前，必须加载唯一入口 `meoo-cloud-auth`，复用其公共合同与当前流程接线。合同已在上下文时直接使用；缺失时读取公共入口或 `skills/meoo-cloud-auth/references/runtime-api.md` 的对应接口。修改模板内部、迁移认证架构或具体工程兼容失败时才读取 `skills/meoo-cloud-auth/references/integration.md`，不把整篇工程约束作为普通页面接线的必读前置。新项目使用 `<available-project-capability name="meoo-cloud-auth">` 回执确认已注入的公共入口；已有等价实现时不复制，局部缺口只做最小修补或兼容适配，不强制统一状态名和文件结构。第一因子使用共享 `createAuthActions()` 时，只按已确认的 `authImplementationSop` 实例化一个模式，不得根据可选的 username/email/phone 字段动态猜测。多个页面需要认证状态时只挂载一个全局 Provider/监听器，展示字段从权威 `user` 派生。
- 存量项目如需调整 Auth store、Session 来源、路由体系、`profiles`、角色表、外键或 RLS，必须先列出差异和迁移风险并获得用户明确确认；禁止因模板存在而批量替换。
- 用户反馈无法登录、注册失败、登录过期、登录后不跳转、循环跳转、管理员进入普通页面、登录后数据为空，或出现 400/401/403/406/422/429/500 时，必须读取 `skills/meoo-cloud/references/auth-diagnosis.md`，按六层证据链定位最早失败阶段。
- 禁止通过 localStorage 模拟登录、硬编码 userId/role/Token、删除登录页或放宽 RLS 来规避认证故障；除非用户明确改变产品需求。
- 只有标准 Auth 登录、Session 恢复、profiles/角色一致性、授权与拒绝路径、登出清理均完成适用验证后，才能声称登录功能完成。存在邮箱密码恢复时必须另外验证 `verifyOtp(type: 'recovery')` 建立 Recovery Session，再到 `USER_UPDATED` 的流程；存在 MFA 时必须验证 AAL2 及 API/RLS 强制。缺少测试身份或验证码时必须标记 `BLOCKED`。
