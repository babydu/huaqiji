# 项目档案

## Dependencies

- `zustand` — 全局状态管理（auth/cycle/symptom/settings/theme store）
- `date-fns` — 已预装，周期计算实际用原生 Date（cycle-utils 的本地时区算术）
- `supabase-wechat-js` — 微信小程序 Supabase 客户端适配

## Architecture

- **数据流**：页面 → Store (zustand) → API 层 → Supabase；页面/组件/store 禁止直接 import supabase
- **Store 层**：`auth-store`（认证）、`cycle-store`/`symptom-store`/`settings-store`（均含 `error: string | null`，fetch 失败不再静默）、`theme-store`（主题切换+本地持久化）
- **API 层**：`api/cycles.ts`、`api/symptoms.ts`、`api/settings.ts`、`api/profile.ts`（含 `isAdminProfile`）、`api/articles.ts`（列表/详情/CRUD/AI 草稿）、`api/reminders.ts`（提醒队列读取/标记已读）；listCycles/listRecentSymptoms 带 24 个月/指定天数时间窗口
- **AI 草稿双路径**：`generateArticleDraft` 先调云函数 `article-draft-gen`（携带 access_token，真 AI）；`DraftFunctionError` 状态码 400/401/403（业务/权限）直接抛出，404/405/0（未部署/网络）自动降级 `buildLocalDraft` 本地模板草稿，`draft.source` 标注 `ai | local`，管理页 toast 与卡片说明如实区分
- **组件层**：`Calendar`（月历+六项图例）、`CycleStatusCard`（渐变+`hintText` 预测提示透传）、`SymptomForm`（空保存拦截）、`QuickRecordChips`（一键快捷记录：经量/情绪 chip 点一下即 upsert 当日记录、再点取消，busy 锁防重复；首页与记录页共用）、`CycleReviewCard`（周期回顾叙事卡：经期结束后 7 天内首页出现，周期长度 vs 平均、记录天数、情绪 Top，按周期开始日存 Storage `cycle_review_dismissed` 每周期只出现一次）、`ProgressRing`、`CycleTrendLine`（纯 View/CSS 折线，640×240 画布+`Taro.pxTransform` 内联几何，健康分析页复用它渲染体温曲线）；图表类组件可被任意数值序列复用
- **cycle-utils**：getDayInfo 阶段判定（经期区间为单一事实源）+ `predictNextPeriodStart` 预测单一事实源 + `getPredictionHint`（仅 1 条记录/近两周期差>7 时输出「预测仅供参考」文案）+ `getPredictionConfidence`（20-45 窗口间隔 stdDev，≥3 样本输出「预测误差约 ±X 天」，定性提示优先、常态兜底）+ `computeStreakDays`（按记录日期去重、今天或昨天起向前连续计数，示例行不计入）
- **知识科普**：articles 表（content JSONB 章节数组）+ 公开读 RLS；`pages/knowledge` 云端列表+分类胶囊+按当前周期阶段推荐条（同分类 sort+发布时间最新优先、相邻阶段兜底链、按天取模轮换当日固定）；`pages/knowledge-detail` 章节渲染+错误/不存在态；`parseArticleSections` 容错解析 JSONB
- **管理后台**：`pages/article-admin`（发布/编辑/下架/删除/定时发布 Picker/AI 生成草稿回填）+ 页面级守卫（roleState：未登录→登录按钮、非 admin→「无权限」空态，拼 URL 也看不到管理界面）；`profile.role === 'admin'` 时才在「我的」页注入入口；`settings` 页提醒开关接 `requestSubscribeMessage`（weapp 门控，模板 ID 空时 modal 降级），未登录显示「去登录」按钮；首页按 `remind_enabled && 预测 0-3 天 && 非经期 && 未关闭` 显示可关闭提醒横幅（当日关闭状态存 Storage），确认云端提醒后当日联动收起本地横幅
- **管理员与权限**：role 唯一来源 `profiles.role`（CHECK user/admin），提权只能走服务端 SQL（`UPDATE profiles SET role='admin' WHERE id='...'`）；三道防线：①数据库列级 GRANT（迁移 tighten_profiles_update_grants：REVOKE UPDATE 后 GRANT UPDATE(nickname, avatar_url)，anon/authenticated 无法自改 role）②`api/profile.ts` updateProfile 白名单只透传昵称/头像 ③article-admin 页面守卫；`is_admin_user()` SECURITY DEFINER 决定 articles 写操作 RLS；示例行转真实补齐到 cycles：updateCycle 保存时强制 `is_sample: false`（与 daily_symptoms 同口径，防「清除示例」误删用户补录的周期）
- **云函数（functions/，部署即生效）**：`period-reminder`（每日检查提醒候选+微信订阅消息，凭据未配置时降级为纯统计）、`article-draft-gen`（校验登录+admin 角色后调平台 AI 生成文章草稿 JSON）。源码就绪，当前云函数额度受限未部署——AI 草稿走本地降级、订阅消息推送待部署后补上
- **定时任务**（单一每小时 SQL 任务，依次两条 SELECT）：① `publish_scheduled_articles()` 把到点的 `publish_at` 文章自动上线；② `queue_period_reminders()` 每日提醒入队（函数内部幂等，同日同预测只写一条）
- **经期提醒队列**：`period_reminders` 表（UNIQUE(user_id, remind_date, predicted_start) 幂等）+ RLS（SELECT/UPDATE 限 `user_id = auth.uid()`）+ 部分索引 (user_id, remind_date) WHERE is_read=false；`queue_period_reminders()` SECURITY DEFINER（REVOKE PUBLIC + GRANT EXECUTE 给 `<database>_authenticator`），预测口径与前端同构：相邻 start_date 差值取 20-45 天窗口平均 → 从最近周期按平均步进滚动到未来 → 0-3 天且 end_date 非空（不在经期中）入队经期提醒，恰 6 天入队一条黄体期 PMS 提醒（UNIQUE 天然保证每预测周期只发一次）；近 60 天有 moderate/severe 痛经时「当天/days=3/PMS」文案追加「提前备好止痛和热敷」（迁移 20261124_queue_pms_reminders）；首页登录后拉当日未读提醒 `Taro.showModal` 弹窗，确认后 `markReminderRead`，读取失败静默（本地预测横幅兜底）
- **分享**：首页/健康分析/知识列表/知识详情均接 `Taro.useShareAppMessage`（hook 页面顶层无条件调用）+ 页面 config `enableShareAppMessage: true`
- **文件上传**：`lib/upload.ts`；头像走 `avatars` 公开桶
- **多主题**：五套主题，色值中心 `src/app.css` + `src/lib/themes.ts`；阶段语义色跨主题恒定
- **示例数据机制**：cycles/daily_symptoms 以 `is_sample` 标记，`sample-bootstrap` 登录后自动载入一次（`user_settings.sample_seeded` 防重复）；示例行被用户补录时转真实（`is_sample: false`）；首页示例横幅带「开始真实记录 →」转化出口（清 cycles+symptoms 示例后直达记录页）
- **留存与激励（2026-11-24 P0/P1 迭代）**：首页状态卡下方「今日快捷记录卡」（未记录→一键 chips 直达、已记录→回显点亮 + 连续 N 天火焰徽标）；「我的」页连续记录改为真实 streak 口径；预测置信度经 `hintText` 透传状态卡

## What Didn't Work

- ❌ 沙箱实例重建后直接用旧预览 → H5 报 `error loading dynamically imported module` → 清除 `node_modules/.vite` 并重启 dev 恢复
- ❌ 沙箱重建后旧 dev 进程监听 3015 但 H5 白屏（`Missing environment variable`）→ 旧进程 env 是启动时快照 → 重启 dev；识别信号：预览域名前缀变化 + 旧进程残留监听
- ❌ 沙箱重建后 validate 报 `concurrently not found` → node_modules 部分丢失 → `pnpm install` 重装恢复，且需重启运行中的 dev
- ❌ 直连 Supabase auth REST 验证注册 → 平台数据库网关拦截沙箱内直连，注册链路验证交由真实 UI 环境
- ❌ taro-lucide-tabbar 依赖外网下载连续失败 → 读本地 `@iconify-json/lucide` 的 icons.json 用 cairosvg 渲染 TabBar PNG
- ❌ 预览截图通道 `browser-use preview URL mismatch`（沙箱重建后用户预览 iframe 还挂在旧会话）+ 降级沙箱浏览器截图指令超时 → 无法出图时改用「浏览器日志证实渲染正常 + SQL 断言」替代验收，等用户刷新预览后自行查看
- ❌ Bash 持久会话变量不跨调用保留 → 依赖 env 的 curl 单条命令内完成
- ❌ `pkill -f "pnpm run dev"` 被沙箱安全拦截 → 重启 dev 直接再次运行（自动替换旧进程）
- ❌ 新建第二个 SQL 定时任务报「已启用的定时任务数量已达上限」（已有每小时发布任务占位）→ 把新函数合并进既有任务（同名 apply 更新，一次跑两条 SELECT）；提醒函数幂等，每小时跑无副作用
- ❌ 平台重写 `.env`（补注入 VITE_ONEDAY_APP_ID）晚于 dev 启动 → 旧进程 env 快照缺新变量，H5 运行时报 `[Meoo Cloud] Missing environment variable` → 重启 dev 即恢复；连带陈旧 `node_modules/.vite` 预构建缓存让 fresh-load 出现 React 双副本（`Cannot read properties of null (reading 'useCallback')`，日志里两个 `?v=` hash chunk 混用）→ `rm -rf node_modules/.vite` 后重启 dev
- 识别信号补充：dev 启动输出 `injecting env (0)` 不是异常（变量已在 process.env 中被 dotenv 跳过不覆盖）；组合命令 `rm -rf node_modules/.vite && pnpm run dev` 可能报 `Port 3015 already in use` 且 exit 1，但 taro watch 进程仍会接管端口正常服务，以 curl+日志实测为准

## Lessons

- **受管文件类型检查**：平台预置的 `src/supabase/alipay-*.ts` 引用平台私有包 `@meoo/supabase-alipay`（registry 装不到），且 `TARO_ENV` 全局类型只有 weapp/h5 → 在 `tsconfig.json` `exclude` 排除未引用的受管文件，不改文件本身
- **Taro 类型细节**：`Textarea` 无 `placeholderTextColor` 属性；`Picker` date/time 模式 `value` 必填；`requestSubscribeMessage` 的类型定义与微信实际 API 不符需 `as unknown as` 断言；`ThemeColor` 只有 `mutedForeground/cream`，没有 muted/card 键
- **JSONB 收窄**：生成类型里 jsonb 是 `Json`，`filter` 类型谓词会报「缺索引签名」→ for-of + `Record<string, unknown>` 逐字段 typeof 收窄
- **Edge Function**：每个函数独立部署包，语法错误在 preflight 即拦截；模板字符串内 `${...}` 表达式错误常报在相邻 token（如 `}`/`]` 颠倒）；EDGE_FUNCTION 定时任务要求函数已部署（平台自动生成鉴权头，配置里不写 URL/key）
- **SQL 定时任务**：必须封装 SECURITY DEFINER 函数 + `REVOKE ALL FROM PUBLIC` + GRANT EXECUTE 给 `<database>_authenticator`；幂等靠 WHERE 条件天然保证；验证用 `cron get` + 直接 `query` 试跑函数
- **SQL 字符串拼接**：`date_col || '文本'` 会把无类型字面量推成 date 报错 → 每段显式 `::text`
- **云函数部署确认**：`deploy-function` 会弹用户确认卡片（含配额检查），用户跳过后不要重复发起，其余任务照常推进
- **验收数据口径**：首页提醒横幅需要「末次周期已结束 + 预测下次开始日在 3 天内 + remind_enabled + 非经期」四个条件同时满足，SQL 造示例周期时按此推算 `daysBetween` 口径
- `open-type="chooseAvatar"` 微信能力必须挂原生 `<Button>`；`Date.toISOString()` 是 UTC，东八区凌晨会差一天 → 日期一律用 cycle-utils 本地时区函数；预测必须从最近周期按平均周期滚动到未来，store 与 getDayInfo 共用同一纯函数
- 一次性引导用持久化标记（如 `sample_seeded`）而非本地存储，跨设备一致且防「清除后被塞回」
- Taro 内联 style 里 `'Nrpx'` 字面量在 H5 是非法 CSS 被整条丢弃 → 跨端内联几何一律 `Taro.pxTransform(n)`
- Tailwind 禁用清单（小数值类名/任意值/bg-color-N）由 eslint 强制；页面禁止 import supabase（走 api 层）
- 测试规格预期值按实现口径推算：周期长度=相邻 start_date 的 daysBetween；经期天数=daysBetween(start,end)+1
- **SQL 造数前先查表唯一约束（daily_symptoms 有 user_id+record_date 唯一键）；清理按本轮标记（is_sample/记录 ID）定位**
- Taro.request 的 `SuccessCallbackResult` 泛型不接受 `unknown` → 用 `Record<string, unknown>` 声明再逐字段收窄
- SQL 端提醒预测与前端预测可能差 1 天（平均周期取样口径不同：SQL 用 24 个月内全部相邻差值，前端 store 可能按近几条取）——两端预测都落在 0-3 天窗口内即触发提醒，属可接受偏差；把 `queue_period_reminders()` 合并进每小时任务正是为容忍这种口径漂移
- **Supabase 默认对 anon/authenticated GRANT 全表权限，RLS 策略只限「行」不限「列」** → 防普通用户自改敏感列（如 profiles.role）必须列级收窄：`REVOKE UPDATE ON TABLE ... FROM anon, authenticated; GRANT UPDATE (白名单列) ...`；API 层字段白名单只是第二道防线，数据库权限才是硬约束
- `meoo-cli cloud query --sql` 多语句只返回最后一条 SELECT 的结果 → 需要多份数据时分开单语句查询
- store 的 loaded 只在 fetch 成功才置 true → 页面「加载中」判断要带 error 短路（`!loaded && !error`），否则失败后永远卡加载态
- **产品复盘修复（2026-11-24 已完成）**：「我的」页 streakDays 旧口径（相邻周期开始日配对数）已替换为 `computeStreakDays` 按 daily_symptoms 连续天数（示例行剔除）；知识推荐条 articles.find 第一篇的缺陷已改为最新优先+相邻兜底+每日轮换；P0×5 + P1×3 全部落地，状态标记见 outputs/花期记产品复盘与迭代清单.md
- 快捷记录 chips 直接调 `symptomStore.save(date, {flow_level|mood})` 局部 upsert——DailySymptomInsert 的 flow_level/mood 是宽松 string 枚举，无需断言；回顾卡症状入参用结构化 `DailySymptomLike`（record_date+mood）即可复用 DailySymptom[]
- **有唯一键的「先查后插」是 TOCTOU 竞态**：daily_symptoms 并发保存（首页/记录页双实例、快速双击）时两个请求都判定不存在 → 第二个 insert 撞 `UNIQUE(user_id, record_date)` 返回 409 → upsertSymptom 已改为单请求 `.upsert(..., { onConflict: 'user_id,record_date' })`（Supabase 冲突分支只更新 payload 列，patch 语义保留），QuickRecordChips 加模块级 saveInFlight 锁跨实例串行化
- **QuickRecordChips toggle 语义**：再点同一项为取消（flow_level 传 'none'，mood 传 null），依赖 finally 释放锁即使 save 抛出异常被 catch 吞掉也能正确解锁
- **知识推荐日期边界**：`Math.floor(Date.now() / 86400000)` 按 UTC 午夜切分"天"，东八区用户会在早上 8 点看到文章轮换 → 改为 `Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000)` 使用本地时区
- **示例数据清除确认**：首页「开始真实记录 →」按钮加 Taro.showModal 确认弹窗，防误触丢失示例数据（用户可在「我的」页重新载入）
- **CycleReviewCard 症状范围**：closedLength 取下一周期的 start_date 作为本周期结束点（无则取今天），与「周期回顾」语义对齐；调用方已过滤 end_date 为空的周期，periodDays 必然非 null
