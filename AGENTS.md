# AGENTS.md

## Dependencies

- `zustand` — 全局状态管理（auth/cycle/symptom/settings store）
- `date-fns` — 日期处理（已预装，当前未直接使用，周期计算用原生 Date）
- `supabase-wechat-js` — 微信小程序 Supabase 客户端适配

## Architecture

- **数据流**：页面 → Store (zustand) → API 层 → Supabase
- **Store 层**：`auth-store`（认证状态）、`cycle-store`（经期记录+预测）、`symptom-store`（症状记录）、`settings-store`（用户设置）
- **API 层**：`api/cycles.ts`、`api/symptoms.ts`、`api/settings.ts`、`api/profile.ts`，所有 Supabase 调用集中在此
- **组件层**：`Calendar`（月历视图）、`CycleStatusCard`（周期状态卡片）、`SymptomForm`（症状表单）
- **工具函数**：`lib/cycle-utils.ts` 负责周期阶段计算、预测逻辑
- **TabBar**：3 个页签（首页/记录/我的），图标为 `taro-lucide-tabbar` 生成的 lucide 线性 PNG（src/assets/tabbar/）

## What Didn't Work

- `taro-lucide-tabbar` 图标下载曾因网络问题失败 → 重试即可成功；TabBar 已使用正式 lucide 线性图标，占位图方案已废弃
- 沙箱实例重建后 H5 预览报 `error loading dynamically imported module`（`.vite/deps` 预构建缓存失效）→ 清除 `node_modules/.vite` 并重启 `pnpm run dev` 恢复
- 小数值 Tailwind 类名（`h-1.5`、`py-1.5`、`py-2.5`、`py-3.5`）被 eslint 禁止 → 全部替换为整数类名
- `process.env.NODE_ENV` 在 src 目录被 eslint 禁止 → 改用 Taro `defineConstants` 注入 `NODE_ENV` 常量
- 开发账号密码 `devtest123` 被 Supabase 判定为弱密码（422 weak_password）→ 改为 `DevTest@2026!`
