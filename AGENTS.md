## Dependencies

- `zustand` — 全局状态管理（auth/cycle/symptom/settings store）
- `date-fns` — 日期处理（已预装，周期计算实际用原生 Date）
- `supabase-wechat-js` — 微信小程序 Supabase 客户端适配

## Architecture

- **数据流**：页面 → Store (zustand) → API 层 → Supabase
- **Store 层**：`auth-store`（认证）、`cycle-store`（经期记录+预测）、`symptom-store`（症状）、`settings-store`（设置）、`theme-store`（主题切换+本地持久化）
- **API 层**：`api/cycles.ts`、`api/symptoms.ts`、`api/settings.ts`、`api/profile.ts`，所有 Supabase 调用集中在此，页面/组件禁止直接 import supabase
- **组件层**：`Calendar`（月历，安全期浅绿底 + 六项图例）、`CycleStatusCard`（渐变随周期阶段流动 + 光斑装饰）、`SymptomForm`（「至少填写一项」空保存拦截 + allowEmpty 例外旁路；激活色按类型分化：经量=主题色/痛经=暖橙/情绪=草绿）、`ProgressRing`、`CycleTrendLine`（纯 View/CSS 折线图：640×240rpx 固定画布，绝对定位数据点 + atan2 旋转连线 + 白描边双层圆点，≤8 点全显 X 轴标签否则隔点）
- **工具函数**：`lib/cycle-utils.ts` 负责阶段计算（getDayInfo：经期区间 > 预测经期 > 排卵窗口 > 卵泡/黄体，卵泡/黄体携带 isSafe）、预测起点单一事实源 `predictNextPeriodStart(latestStartDate, avgCycleLength, todayDate)`（从最近周期按平均周期步进滚动到未来，daysUntil 恒 ≥0）+ 常量 `MIN/MAX_CYCLE_LENGTH`（20–45 过滤窗口）+ 本地时区日期算术 `toDateStr/addDays/daysBetween`（store/页面统一复用），以及阶段视觉映射 `getPhaseStyle(phase, mutedForeground, heroGradient)`（六阶段语义色/渐变/贴心语，色值跨主题恒定）+ `hexToRgba`
- **合并记录页**：`pages/symptom-record` 是症状+经期开始/结束统一入口（URL 参数 `date`、`markPeriod=1` 预置开始开关）；`canMarkPeriodStart = 今天 && 无进行中周期 && 今天不在任何经期区间`（防当天结束的经期被重复创建）；头部有显式返回主页按钮，保存后 navigateBack 并在无历史栈（刷新/直达）时 switchTab 首页兜底
- **首页**：状态卡+日历+健康分析入口横条+免责声明四区块；「与底部 Tab 严格去重」原则仅针对记录类功能（行动卡已按用户反馈移除），健康分析属信息类入口保留；今日记录引导由状态卡承载（无数据态「+记录第一次经期」按钮、底部阶段贴心语）；日历点日期是页面内跳合并记录页的唯一入口
- **健康分析页**：`pages/health-analysis` 统计全家桶（三列指标/规律性标准差分档+「±N 天」/周期长度趋势三分支[≥3 周期走 CycleTrendLine 折线+波动范围·最长·最短指标行，1–2 周期柱状降级，0 不渲染]/经期天数分布四桶+「波动 X–Y 天」标注/痛经频率+三级徽章/身体信号频次条[痛经·经量偏多·情绪波动按频次降序水平条，全 0 整块不渲染]/经量分段条/情绪占比行/页面级空态+去记录按钮）；图表全部纯 View/CSS 实现（不用 canvas/echarts）；IS_DEV 免登录分支（浏览器无 session 时拉到空数据渲染空态）；入口在首页日历下方横条与「我的」页菜单两处
- **文件上传**：`lib/upload.ts` 的 `selectMediaFiles`/`uploadToSupabase`（bucketId 由调用方传入）；头像上传走 `avatars` 公开桶（公开读 + 登录写）
- **编辑资料链路**：`pages/profile-edit` → 微信端 `open-type=chooseAvatar` 原生 Button + `input type=nickname`；H5 降级为相册选择；保存写 `profiles.nickname/avatar_url`
- **TabBar**：3 个页签（首页/记录/我的），图标为 lucide 线性 PNG（src/assets/tabbar/）
- **视觉主题**：多主题系统（薰衣草紫默认/鼠尾草绿/静谧蓝/落日琥珀/墨夜黑）；色值中心为 src/app.css（CSS 语义 token + .theme-* 覆盖层）与 src/lib/themes.ts（JS token）；切换统一走 useTheme()；页面点缀色直接写在 style 内联（eslint 仅禁 Tailwind 任意值类名，不禁 style 色值）；阶段语义色跨主题恒定

## What Didn't Work

- `taro-lucide-tabbar` 依赖外网下载，曾连续 DOWNLOAD_ERROR → 稳定备选：读本地 `node_modules/@iconify-json/lucide/icons.json` 取 SVG path，用 cairosvg 渲染 PNG
- ❌ 沙箱实例重建后直接用旧预览 → H5 报 `error loading dynamically imported module` + `/@fs/...node_modules/.vite/deps/*.js` 返回 text/html（MIME 严格校验失败）→ 根因是 `.vite/deps` 预构建缓存版本失配 → 清除 `node_modules/.vite` 并重启 `pnpm run dev` 恢复（编译日志 0 错误可排除源码问题）
- ❌ 沙箱恢复后旧 dev 进程仍监听 3015 但 H5 白屏 + 浏览器报 `client.ts Missing environment variable: VITE_ONEDAY_APP_ID` → 根因：旧进程编译产物里的 import.meta.env 是启动时快照，恢复/重写的 `.env` 不会让旧进程自动重启生效（H5 端 env 走 Vite 标准 .env 加载，weapp 注入插件只管 TARO_ENV=weapp）→ 重启 `pnpm run dev` 恢复，新进程日志出现 `dotenv injecting env (N) from .env` 即为生效证据；若同时段 iframe 报 `/js/index.<hash>.js` 404，属旧预览构建产物引用失效（平台构建 API 500 编排失败，本地 dist 无 H5 产物），刷新预览重试即可
- 开发账号密码 `devtest123` 被 Supabase 判定弱密码（422 weak_password）→ 改为 `DevTest@2026!`
- ❌ 预览二维码构建报 `[handle502:sandboxAlive] 沙箱连接失败: ECONNRESET` → 属平台编排服务与沙箱控制面的瞬时网络故障，构建尚未开始、代码未被读取，改代码无意义；验证方式：本地端口监听 + `meoo-cli cloud status` 通道正常 + `pnpm run build:weapp` 成功，直接重试二维码即可

## Lessons

- `open-type="chooseAvatar"` 微信能力必须挂在原生 `<Button>` 上，其默认样式用 app.css 的 `.btn-plain`（含 `::after { border: none }`）重置
- 小数值 Tailwind 类名被 eslint 禁止 → 全部用整数类名；`process.env.NODE_ENV` 在 src 被禁 → 用 Taro `defineConstants` 注入
- 阶段判定必须以「经期区间 start<=date<=end」为单一事实源；记录页展示态已落地为区间派生（activePeriodCycle useMemo），「经期结束」按钮仅对 end_date 为空的进行中周期显示（canEndPeriod），当天已标记结束的经期不再提供结束入口（防重复创建）
- `Date.toISOString()` 是 UTC 格式化，东八区凌晨 0–8 点会返回前一天 → 日期字符串一律用本地时区拼接（cycle-utils 的 toDateStr），周期天数算术统一走 daysBetween
- 预测「下次经期」必须从最近周期开始日按平均周期向后滚动到未来（旧数据会让预测日停在过去、daysUntil 为负、排卵日算在过去）；store 与 getDayInfo 共用 predictNextPeriodStart 纯函数，避免两处预测各自实现（双源漂移）
- auto-test 子代理单轮 50 步上限，长链路测试需按用例拆分规格分多轮执行，且要求每完成一条立即写回结果文件
- read-browser-screenshot 不能滚动；auto-test 分段滚动截图验收长页面时，规格必须要求相邻截图有重叠、禁止跳段，否则中间区块会被漏拍产生「区块缺失」误报（复核轮再拍一遍即确认）
- auto-test 数据态验收前必须加 T0 预置登录步骤：IS_DEV 免登录分支在浏览器无 session 时 fetch 直接返回空数组渲染空态（devLogin 仅 login/profile 页有手动入口，无自动登录）；先在 login 页点「免登录进入（开发模式）」注入 session 再进被测页；造的测试数据还必须在 fetchRecent(90) 的 90 天窗口内
- 测试规格的预期值必须按实现口径推算，否则会把正确渲染误报成偏差：周期长度 = 相邻 start_date 的 daysBetween（不含 +1）；经期天数 = daysBetween(start, end) + 1（含首尾）——本轮「四桶 0/2/6/1 vs 预期 1/3/4/1」「±1.3 vs ±1.4」两处误报均系规格口径算错，页面输出正确
