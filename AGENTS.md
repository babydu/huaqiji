## Dependencies

- `zustand` — 全局状态管理（auth/cycle/symptom/settings/theme store）
- `date-fns` — 已预装，周期计算实际用原生 Date（cycle-utils 的本地时区算术）
- `supabase-wechat-js` — 微信小程序 Supabase 客户端适配

## Architecture

- **数据流**：页面 → Store (zustand) → API 层 → Supabase
- **Store 层**：`auth-store`（认证）、`cycle-store`（经期记录+预测）、`symptom-store`（症状）、`settings-store`（设置）、`theme-store`（主题切换+本地持久化）
- **API 层**：`api/cycles.ts`、`api/symptoms.ts`、`api/settings.ts`、`api/profile.ts`，所有 Supabase 调用集中在此，页面/组件禁止直接 import supabase
- **组件层**：`Calendar`（月历，安全期浅绿底 + 六项图例）、`CycleStatusCard`（渐变随周期阶段流动 + 光斑装饰）、`SymptomForm`（「至少填写一项」空保存拦截 + allowEmpty 例外旁路；激活色按类型分化）、`ProgressRing`、`CycleTrendLine`（纯 View/CSS 折线图：640×240 固定画布，绝对定位数据点 + atan2 旋转连线；**内联几何必须经 `Taro.pxTransform` 输出**——`'Nrpx'` 字面量在 H5 是非法 CSS 被整条丢弃，图表会塌陷）
- **工具函数**：`lib/cycle-utils.ts`（getDayInfo 阶段判定：经期区间 > 预测经期 > 排卵窗口 > 卵泡/黄体；预测单一事实源 `predictNextPeriodStart` 从最近周期按平均周期步进滚动到未来；MIN/MAX_CYCLE_LENGTH 20–45 过滤窗口；本地时区 `toDateStr/addDays/daysBetween`；`getPhaseStyle` 阶段视觉映射 + `hexToRgba`）
- **合并记录页**：`pages/symptom-record` 是症状+经期开始/结束统一入口；`canMarkPeriodStart` 防当天结束的经期被重复创建；保存后 navigateBack 无历史栈时 switchTab 首页兜底
- **健康分析页**：`pages/health-analysis` 统计全家桶（三列指标/健康洞察卡[insights useMemo 个性化解读最多 3 条]/规律性分档/周期趋势三分支/经期天数分布/痛经频率/身体信号频次条/经量分段/情绪占比/空态+去记录+「先载入示例数据看看效果」按钮）；图表全部纯 View/CSS 实现；入口在首页横条与「我的」页菜单两处
- **示例数据机制**：cycles/daily_symptoms 各有 `is_sample` 标记列；`lib/sample-data.ts` 用 `addDays(today, offset)` 动态倒推生成（末次经期进行中，覆盖痛经三级/经量三档/情绪五类）；清除仅删 `.eq('is_sample', true)` 行，用户在示例日期补录时 upsertSymptom 显式写 `is_sample: false`（示例行就地转真实，防清除误删）；两 store 的 action 同名 `loadSampleData/clearSampleData`，页面双 store 解构需用别名区分
- **新用户自动引导**：`lib/sample-bootstrap.ts` 订阅 auth-store（非一次性 useEffect，覆盖登录/微信一键注册/dev 自动登录全部路径），登录就绪且账号 0 周期+0 症状时自动载入示例并 showModal 告知；`user_settings.sample_seeded` 布尔列做一次性标记——清除示例后不会被再次塞回，已有数据的账号只补标记不弹窗；失败静默（首页空态按钮兜底）；首页 hasSampleData 时显示「当前展示示例数据」提示条，login 页 signup 模式有注册提示小字
- **文件上传**：`lib/upload.ts` 的 `selectMediaFiles`/`uploadToSupabase`；头像走 `avatars` 公开桶
- **编辑资料链路**：微信端 `open-type=chooseAvatar` 原生 Button + `input type=nickname`；H5 降级相册选择
- **TabBar**：3 个页签（首页/记录/我的），图标为 lucide 线性 PNG（src/assets/tabbar/）
- **视觉主题**：多主题系统（薰衣草紫默认/鼠尾草绿/静谧蓝/落日琥珀/墨夜黑）；色值中心为 src/app.css 与 src/lib/themes.ts；切换统一走 useTheme()；页面点缀色 style 内联（eslint 仅禁 Tailwind 任意值类名）；阶段语义色跨主题恒定

## What Didn't Work

- `taro-lucide-tabbar` 依赖外网下载，曾连续 DOWNLOAD_ERROR → 稳定备选：读本地 `node_modules/@iconify-json/lucide/icons.json` 取 SVG path，用 cairosvg 渲染 PNG
- ❌ 沙箱实例重建后直接用旧预览 → H5 报 `error loading dynamically imported module` + `.vite/deps` MIME 失配 → 清除 `node_modules/.vite` 并重启 dev 恢复
- ❌ 沙箱恢复后旧 dev 进程监听 3015 但 H5 白屏 + 报 `Missing environment variable: VITE_ONEDAY_APP_ID` → 旧进程 import.meta.env 是启动时快照 → 重启 `pnpm run dev`（日志出现 `dotenv injecting env (N)` 即生效）；沙箱隔夜重建识别信号：预览域名前缀变化 + 旧进程残留监听 3015
- ❌ 沙箱重建后 validate 报 `concurrently not found` → node_modules 部分丢失 → `pnpm install` 重装后恢复；重装后正在运行的 dev 进程也应重启
- ❌ Node 20 沙箱内直连 Supabase auth REST（`/auth/v1/signup`）验证注册流程 → supabase-js SDK 因缺原生 WebSocket 构造失败；纯 fetch（仅 apikey / 补 Authorization+x-client-info）均 400 空 body → 判定为平台数据库网关对沙箱内直连 auth 端点的拦截，注册链路验证交由真实 UI 环境
- ❌ Bash 持久会话的 shell 变量不跨调用保留（每条命令独立 sh）→ 依赖 env 变量的 curl 必须在单条命令内完成 `. /home/project/.env && curl ...`；POSIX sh 无 `source`/`${VAR:0:N}`，.env 值引号用 tr -d 剥（node --env-file 自动剥）
- 开发账号密码 `devtest123` 被 Supabase 判定弱密码（422 weak_password）→ 改为 `DevTest@2026!`
- ❌ 预览二维码构建报 `[handle502:sandboxAlive] ECONNRESET` → 平台编排瞬时故障，构建尚未开始，改代码无意义；本地端口监听 + `meoo-cli cloud status` + `pnpm run build:weapp` 正常即直接重试
- ❌ dev 重启后截图仍见旧页面 → 纯 hash 导航是同文档切换不整页加载 + 网关回落旧构建产物（页面从 `/js/vendors.<hash>.js` 加载、日志无 `[vite] connecting`）→ 用 `--path "/?cb=N#/路由"` 带 query 强制整页刷新；app.tsx 级 HMR 重挂载可能让页面实例失联，重启 dev + 强刷恢复

## Lessons

- `open-type="chooseAvatar"` 微信能力必须挂在原生 `<Button>` 上，默认样式用 `.btn-plain` 重置
- 小数值 Tailwind 类名被 eslint 禁止 → 全部用整数类名；`process.env.NODE_ENV` 在 src 被禁 → 用 Taro `defineConstants` 注入
- 阶段判定以「经期区间 start<=date<=end」为单一事实源；「经期结束」按钮仅对 end_date 为空的进行中周期显示
- `Date.toISOString()` 是 UTC 格式化，东八区凌晨会返回前一天 → 日期字符串一律用本地时区（cycle-utils 的 toDateStr），天数算术统一走 daysBetween
- 预测「下次经期」必须从最近周期开始日按平均周期向后滚动到未来；store 与 getDayInfo 共用 predictNextPeriodStart 纯函数，避免双源漂移
- 自动登录/引导类钩子挂 app.tsx useEffect 会与 auth 的 getSession 恢复竞态（执行时 loaded=false 被条件挡掉）→ 订阅 auth-store 等 loaded=true 再判断；识别信号：日志无输出且页面空态
- 一次性引导用持久化标记（user_settings.sample_seeded）而非本地存储：跨设备/重装一致，且天然防「清除后又被塞回」；已有数据账号只补标记不弹窗，避免打扰老用户
- 演示类数据的验收清理≠交付状态：dev 演示账号的示例数据验收后应保留在库中，真实残留才清理
- UI 点击验收通道不可用时，替代路线：预览触发 + SQL 回读实证模块真实执行（如引导补标记 sample_seeded=true + 业务表计数幂等），写入路径与已验收的既有功能共用同一批 api 时可判定链路可靠
- Taro 内联 style 里 `'Nrpx'` 在 H5 是非法单位被整条丢弃 → 跨端内联几何一律 `Taro.pxTransform(n)`
- SQL 造数据前先查表唯一约束（daily_symptoms 有 user_id+record_date 唯一键）；造数/断言/清理回读全走 `meoo-cli cloud query`，清理按本轮标记定位
- Taro.showModal 在 H5 是页面内 DOM 模拟弹窗，按钮可被自动化直接点击；网关 HTML 与本地 dev HTML 可 curl 对照（`/@vite/client` 有无）判断代理状态
- 测试规格的预期值必须按实现口径推算：周期长度 = 相邻 start_date 的 daysBetween；经期天数 = daysBetween(start, end) + 1
