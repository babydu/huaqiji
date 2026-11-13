# AGENTS.md

## Dependencies

- `zustand` — 全局状态管理（auth/cycle/symptom/settings store）
- `date-fns` — 日期处理（已预装，当前未直接使用，周期计算用原生 Date）
- `supabase-wechat-js` — 微信小程序 Supabase 客户端适配

## Architecture

- **数据流**：页面 → Store (zustand) → API 层 → Supabase
- **Store 层**：`auth-store`（认证状态）、`cycle-store`（经期记录+预测）、`symptom-store`（症状记录）、`settings-store`（用户设置）、`theme-store`（主题切换+本地持久化）
- **API 层**：`api/cycles.ts`、`api/symptoms.ts`、`api/settings.ts`、`api/profile.ts`，所有 Supabase 调用集中在此
- **组件层**：`Calendar`（月历视图）、`CycleStatusCard`（周期状态卡，渐变随阶段流动）、`SymptomForm`（症状表单，含「至少填写一项」空保存拦截 + allowEmpty 例外旁路）、`ProgressRing`
- **工具函数**：`lib/cycle-utils.ts` 负责周期阶段计算（getDayInfo：经期区间 > 预测经期 > 排卵窗口 > 卵泡/黄体，卵泡/黄体携带 isSafe）、预测逻辑，以及阶段视觉映射 `getPhaseStyle(phase, mutedForeground, heroGradient)`（六阶段语义色/渐变/贴心语，色值跨主题恒定）与 `hexToRgba`
- **合并记录页**：`pages/symptom-record` 是症状+经期开始/结束的统一入口（URL 参数 `date`、`markPeriod=1` 预置开始开关）；`canMarkPeriodStart = 今天 && 无进行中周期 && 今天不在任何经期区间`（防当天结束的经期被重复创建）；页顶阶段上下文条 unknown 阶段用主题色提亮；头部有显式返回主页按钮，保存后 navigateBack 并在无历史栈（刷新/直达）时 switchTab 首页兜底
- **首页**：无快捷按钮，为阶段感知「今日行动卡」（unknown→记录第一次经期带 markPeriod=1；经期中→记录今天；≤2 天→经期将至；其余→记录今日状态），统一跳合并记录页
- **文件上传**：`lib/upload.ts` 的 `selectMediaFiles`/`uploadToSupabase`（bucketId 由调用方传入）；头像上传走 `avatars` 公开桶（公开读 + 登录写，见 migrations/20261110_130900_create_avatars_bucket.sql）
- **编辑资料链路**：`pages/profile-edit` → 微信端 `open-type=chooseAvatar` 原生 Button + `input type=nickname`；H5 降级为相册选择 + 普通输入；保存写 `profiles.nickname/avatar_url`；「我的」页用 `useDidShow` 拉 profiles 刷新
- **TabBar**：3 个页签（首页/记录/我的），图标为 lucide 线性 PNG（src/assets/tabbar/）
- **视觉主题**：多主题系统（薰衣草紫默认/鼠尾草绿/静谧蓝/落日琥珀/墨夜黑）；色值中心为 src/app.css 与 src/lib/themes.ts；切换统一走 useTheme()；页面点缀色直接写在 style 内联（eslint 仅禁 Tailwind 任意值类名，不禁 style 色值）；阶段语义色（period 玫红/follicular 暖橙/ovulation 雾蓝/luteal 柔紫/safe 草绿）跨主题恒定

## What Didn't Work

- `taro-lucide-tabbar` 依赖外网下载不稳定 → 备选：读本地 `@iconify-json/lucide/icons.json` 取 SVG path，用 cairosvg 渲染 PNG
- 沙箱实例重建后 H5 预览报 `error loading dynamically imported module` → 清除 `node_modules/.vite` 并重启 `pnpm run dev`
- 开发账号密码 `devtest123` 被 Supabase 判定弱密码（422）→ 改为 `DevTest@2026!`
- auto-test 子代理每轮固定 50 轮上限，完整长链路规格单轮跑不完 → 规格必须逐轮精简（每轮只留 2-3 条用例、限截图数、写明「已完成勿重做」），跨轮续接

## Lessons

- `open-type="chooseAvatar"` 微信能力必须挂在原生 `<Button>` 上，其默认样式用 app.css 的 `.btn-plain`（含 `::after { border: none }`）重置
- 小数值 Tailwind 类名被 eslint 禁止 → 全部整数类名；`process.env.NODE_ENV` 在 src 被禁 → 用 Taro `defineConstants` 注入
- 「经期中」判定必须统一以经期区间（start_date ≤ date ≤ end_date 或无 end）为准，不能混用「end_date 是否为空」——当天标记结束（start=end=今天）的周期会让两种判定矛盾（徽章退化、按钮态错乱）；区间判定函数在 record 页内联为 periodDayOf
- 大段 Edit 替换后务必重跑 validate：曾出现替换内容丢失成占位文本（TS1005 语法错误）的情况
