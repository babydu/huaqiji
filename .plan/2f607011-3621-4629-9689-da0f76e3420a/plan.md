# 需求文档

## 1. Task summary

在现有薰衣草紫主题基础上，构建**应用级多主题系统**：内置 5 套精心设计的主题，用户在「主题外观」页面一键切换，全应用（页面配色/渐变/插画/TabBar/导航栏）即时跟随变化并本地记忆。主打**好看、美观、简洁**——切换零延迟、视觉统一、入口清爽。

## 2. 视觉风格

**主题库（5 套，切换即时生效）：**

| 主题 | 气质 | 取向 |
|---|---|---|
| 薰衣草紫（默认） | 温柔治愈 | 现有丁香紫 + 米白微紫，保留 |
| 鼠尾草绿 | 自然清爽 | 草木绿主色 + 奶油白底，Apple Health 般的干净专业 |
| 静谧蓝 | 冷静信任 | 雾霾蓝主色 + 云白底，付费医疗级应用的沉稳 |
| 落日琥珀 | 温暖活力 | 杏橙主色 + 暖白底，阳光下午茶般的暖意 |
| 墨夜黑（深色） | 高级沉浸 | 深紫黑底 + 亮紫主色，夜间使用的舒适深色模式 |

**每套主题包含**：主色系（主色/浅底/强调）、背景/卡片/文字/边框中性色、周期语义色（经期/预测/排卵/安全/易孕）、主视觉渐变与阴影、专属水彩插画、TabBar 双态色。
**插画策略**：4 套浅色主题各配 3 张专属色调的 AI 水彩插画（花簇/盆栽/花束）；墨夜黑复用薰衣草紫插画。
**受影响区块**：全部 9 个页面 + 3 个组件 + TabBar + 导航栏，即全应用视觉。

**主题选择页设计**：简洁色卡网格——每张卡片展示主题名 + 渐变色球 + 双色预览条，选中态主色勾选角标，点选即换、全程无加载感。

## 3. 现状 vs 目标

| 维度 | 现状 | 目标 |
|---|---|---|
| 主题数量 | 1 套（薰衣草紫写死） | 5 套可选，本地记忆 |
| 色值来源 | app.css 静态变量 + ui.ts 静态常量 | app.css 变量 + ui.ts 常量全部运行时化（随主题切换） |
| 切换能力 | 无 | 一键切换，页面/插画/TabBar/导航栏全量跟随 |
| TabBar | 静态紫系 PNG | 每主题专属双态 PNG，切换时动态更新 |

## 4. 改动点说明（Implementation approach）

**换肤机制（三层联动）：**
1. **CSS 变量层**：app.css 已用 `@theme inline` 将 Tailwind 语义类（bg-background/text-primary 等）映射到 CSS 变量——为其余 4 套主题各建一个变量覆盖 class（.theme-sage 等），挂在每个页面根 View 上，语义类名自动跟随；.page-gradient-head 与 .card-soft 的硬编码色改为变量引用
2. **JS 样式层**：新建 `src/lib/themes.ts` 主题定义中心（每套主题的渐变/阴影/COLOR/PHASE_META/插画/TabBar 色与 CSS 变量表），新建 `src/store/theme-store.ts`（当前主题 + Taro storage 本地持久化 + 切换时同步 Taro.setTabBarStyle/setTabBarItem/setNavigationBarColor，失败静默降级）；提供 useTheme() hook，键名与现 ui.ts 常量完全一致，引用处只改 import 方式不改用法
3. **资产层**：AI 批量生成 12 张浅色主题插画（4 主题 × 3 张）；cairosvg 参数化脚本生成 5 套主题 × 6 张 TabBar PNG（本地渲染，不依赖外网）

**页面与入口：**
- 新建主题选择页 `pages/theme/index`（色卡网格 + 选中态），注册路由
- 「我的」页新增「主题外观」菜单项（渐变图标 + 当前主题名预览）
- 9 个页面根 View 挂当前主题 class（一行改动/页）
- 12 个文件将 `import { COLOR, ... } from '@/lib/ui'` 静态引用改为 `useTheme()` 解构（含 3 个组件）
- 墨夜黑深色适配：所有卡片/底色走 CSS 变量自动切换；残留写死的白底色值随改造一并为变量化

## 5. 影响面与调用链

```
theme-store(当前主题+持久化) ──► useTheme() ──► 12 个引用文件(渐变/阴影/COLOR/插画)
                              └─► rootClass ──► 9 个页面根 View ──► app.css 变量覆盖 ──► 全部 Tailwind 语义类名
                              └─► Taro.setTabBarStyle/setTabBarItem/setNavigationBarColor ──► 原生 UI 跟随
themes.ts(5 套定义) ──► theme-store；ui.ts 常量迁入后删除（避免双源）
assets/tabbar/30 张 PNG ──► setTabBarItem 动态图标
12 张插画 CDN ──► themes.ts 各主题 ILLUSTRATION
```

## 6. Files to be modified

**新建：**
- `src/lib/themes.ts`（5 套主题定义中心）
- `src/store/theme-store.ts`（主题状态 + 持久化 + 原生 UI 同步）
- `src/pages/theme/index.tsx` + `index.config.ts`（主题选择页）

**修改：**
- `src/app.css`（4 个主题变量 class + 工具类变量化 + page 背景变量化）
- `src/app.config.ts`（注册 theme 页面路由）
- `src/lib/ui.ts`（删除，值迁入 themes.ts）
- 引用改造（import 静态常量 → useTheme）+ 根 View 挂 class：
  - 组件：`src/components/CycleStatusCard.tsx`、`src/components/Calendar.tsx`、`src/components/SymptomForm.tsx`
  - 页面：`src/pages/index/index.tsx`、`src/pages/record/index.tsx`、`src/pages/profile/index.tsx`（+主题入口）、`src/pages/login/index.tsx`、`src/pages/symptom-record/index.tsx`、`src/pages/health-analysis/index.tsx`、`src/pages/knowledge/index.tsx`、`src/pages/knowledge-detail/index.tsx`、`src/pages/settings/index.tsx`
- 资产：`src/assets/tabbar/`（30 张新 PNG）、12 张插画（CDN URL 写入 themes.ts）

## 7. 回归与兼容风险

| 风险点 | 说明 | 对策 |
|---|---|---|
| TabBar 动态图标 | 微信 setTabBarItem 要求本地路径 | 全部 PNG 本地生成 ✓；H5 端调用失败静默降级 |
| 深色主题漏网白底 | 个别 style 内联 #FFFFFF | 改造时逐文件清扫为变量/useTheme |
| 动态 class 名 | Tailwind 扫描不到动态类 | 主题 class 在 app.css 手写定义，不依赖扫描 ✓ |
| 双色值源 | ui.ts 与 themes.ts 并存 | ui.ts 删除，单源 themes.ts |
| app.config.ts 变更 | 需重启 dev | 批4 统一重启验证 |

## 8. Testing considerations（验收标准）

- `pnpm run validate` 通过（lint + tsc 零错误）；`pnpm run dev` 重启后预览正常
- 主题选择页：5 张色卡渲染正确，点选即时切换 + 勾选态正确
- 切换每套主题后截图抽查：首页渐变主卡/日历语义色/TabBar 图标与文字色跟随，无残留旧主题色
- 深色主题（墨夜黑）专项截图：卡片/文字对比度可读，无刺眼白块
- 杀掉预览重进：主题选择被本地记忆
- TabBar 图标随主题正确更换（微信端能力，H5 端降级不报错）

## 9. 不改动范围

页面布局与信息架构、组件 Props 契约、store/api/云函数与数据表、周期预测逻辑、进度环实现方式、既有薰衣草紫主题的色值（作为默认主题原样迁移）。