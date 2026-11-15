# 需求文档

## 1. 改动目标

让「健康分析」更容易被发现、进入后能看到真正的身体规律：①在首页新增直达入口（与「我的」页已有入口互补，摆脱「藏好几层」的可达性问题）；②健康分析页在现有统计基础上补齐三类缺口——经期天数分布、经量分布、情绪占比，并把痛经统计细化到分级，完善无数据时的引导空态，全部数据来自现有周期与症状记录，视觉延续多主题体系与阶段语义色。

## 2. 现状 vs 目标

| 维度 | 现状 | 目标 |
|---|---|---|
| 入口可达性 | 唯一入口在「我的」页菜单（`src/pages/profile/index.tsx` 第 28-36 行），首页完全没有入口 | 首页日历下方新增一张轻量横条入口（图标+标题「健康分析」+副标题+箭头），点击直达；「我的」页入口保留不动 |
| 周期长度趋势 | 已有纯 CSS 柱状图（最近 6 个周期） | 保留，仅把页内残留的 `new Date().getTime()` 算术替换为本地安全的 `daysBetween`（与上轮复盘修复对齐） |
| 经期天数分布 | 只有平均值，无分布 | 新增四桶分布柱状图（1-2 / 3-4 / 5-6 / ≥7 天），用经期语义色系呈现 |
| 经量统计 | `flow_level` 字段存在但完全未使用 | 新增近 3 个月经量分布分段条（少量/中等/大量三段占比 + 次数），经量属经期范畴，用经期色分透明度分层 |
| 情绪统计 | 只有「主要情绪」单值 | 新增情绪占比行条目（五类情绪各配主题情绪色，按次数降序，占比条+次数） |
| 痛经统计 | 只有频率百分比进度条 | 保留频率条，下方新增轻微/中度/严重三级计数徽章（用痛经分级语义色） |
| 空态 | 无任何周期数据时仍渲染零碎的「--」卡片，不引导记录 | 无任何数据时显示页面级空态（插画+文案+「去记录」按钮跳记录页）；规律性空态保留 |
| 预览免登录 | `health-analysis` 页缺 `IS_DEV` 免登录分支，H5 预览未登录点进来会被踢到登录页（与其他页面不一致的隐藏缺陷） | 对齐 record 页写法：IS_DEV 下直接拉数据不跳登录 |

## 3. 视觉说明

- 页面结构延续 `card-soft` 卡片流 + `page-gradient-head` 页头，新增图表全部纯 View/CSS 实现（不引入 canvas/echarts 依赖，主包体积不变）
- 色彩全部走 `useTheme()` token：统计数值用 `COLOR.primary`，经期天数/经量分布用 `COLOR.period`（#E05A7E 跨主题恒定）+ `hexToRgba` 派生深浅，情绪五色用 `COLOR.moodHappy/moodCalm/moodSad/moodAnxious/moodIrritable`，痛经三级用 `COLOR.painMild/painModerate/painSevere`
- 首页入口横条用 `hexToRgba(COLOR.primary, 0.1)` 图标底 + `COLOR.primary` 图标色，与首页状态卡/日历的主题语言一致；它不是「记录」类常驻按钮，与底部 Tab 功能不重复
- 布局参考现有趋势柱状图的写法（高度百分比 inline style、数值标顶、最后一根 GRADIENT_BUTTON 高亮的既有模式）

## 4. 改动点说明

1. **首页新增入口行**（`src/pages/index/index.tsx`）：在日历与免责声明之间插入 `card-soft` 横条——`i-lucide-bar-chart-3` 图标圆底、标题「健康分析」、副标题「周期规律与症状趋势」、`i-lucide-chevron-right`，点击 `Taro.navigateTo('/pages/health-analysis/index')`；登录校验不需要（目标页自身已有 redirectToLogin）
2. **健康分析页增强**（`src/pages/health-analysis/index.tsx`，整体重写文件，保留现有四块实现）：
   - 数据派生新增三个 useMemo：经期天数分布（全量有 end_date 的周期按 `daysBetween(start,end)+1` 分四桶计数）、经量三档计数（近 90 天 `flow_level≠none`）、情绪五类计数降序；痛经三级计数补入现有 symptomStats
   - 页内全部 `new Date(...).getTime()/86400000` 算术替换为 `daysBetween`；symptomStats 里冗余的 90 天日期过滤删除（`fetchRecent(90)` 已限定范围）
   - 渲染新增四块：经期天数分布柱状图、经量分布分段条、情绪占比行、痛经分级徽章行；周期趋势柱状图原样保留（仅算术替换）
   - 页面级空态：`cycles.length===0 && symptoms.length===0` 时用 `ILLUSTRATION.emptySprout` 插画 + 「记录一次经期，解锁健康分析」 + 「去记录」按钮（`Taro.switchTab` 到记录页）替代全部统计卡片
   - `useEffect` 补 `IS_DEV` 免登录分支（对齐 record 页 36-52 行模式）
3. **不改**：`src/pages/profile/index.tsx`（入口已有且排位合理）、store/api 层（`fetchRecent(90)` 能力够用）、`src/app.config.ts`（health-analysis 已注册）、Calendar/CycleStatusCard/ProgressRing/主题系统

## 5. 影响面与调用链

```
src/pages/index/index.tsx
└─ 新增入口行（渲染层插入，仅新增 navigateTo 跳转）
     └─ → /pages/health-analysis/index

src/pages/health-analysis/index.tsx（重写）
├─ 数据获取：useCycleStore().items + useSymptomStore().fetchRecent(90)（不变）
├─ 派生层：现有 avgCycleLength/avgPeriodLength/cycleLengths/regularity/symptomStats
│    ├─ 日期算术 → daysBetween（本地安全，与 cycle-utils 统一）
│    └─ 新增 periodLengthBuckets / flowCounts / moodCounts(降序) / pain 分级计数
├─ 渲染层：三列统计卡 → 规律性 → 周期趋势(保留) → 经期天数分布(新) → 症状卡
│    （痛经频率条保留 + 分级徽章(新) + 经量分段条(新) + 情绪占比行(新)）
├─ 空态：全空数据 → 页面级插画空态 + 去记录按钮
└─ 登录边界：useEffect 补 IS_DEV 分支

src/pages/profile/index.tsx、src/store/*、src/api/*、src/components/*、themes.ts、app.config.ts：均不改
```

## 6. 涉及文件定位

- `src/pages/index/index.tsx` —— 日历与免责声明之间插入口行（约 131-133 行区间），imports 不变
- `src/pages/health-analysis/index.tsx` —— 全量重写（现 291 行）：imports 增 `daysBetween/hexToRgba/IS_DEV`；移除手写 UTC 算术；新增派生与四块渲染 + 空态

## 7. 回归与兼容风险

| 风险点 | 是否破坏现有行为 | 应对策略 | 需回归验证的点 |
|---|---|---|---|
| 健康分析页整体重写引入回归 | 现有四块（三列统计/规律性/趋势/痛经频率）实现保留原样，仅算术替换 | 重写后逐块对照原实现；validate 双绿 | 三列统计数值、规律性分档、趋势柱与改前一致（同一数据下） |
| daysBetween 替换导致数值 ±1 差异 | 理论上时区相关边缘差，同一时区下等值 | 上轮复盘已验证 daysBetween 与原算术同值 | 平均经期天数、周期长度与改前一致 |
| 首页新增入口行占位 | 首页多一行，免责声明下移 | 入口行高度轻量（py-3 级），不挤压日历 | 首页截图确认布局与跳转可用 |
| 新图表在无数据/单周期等边界 | 桶计数为 0 时柱高异常 | 分布图整块条件渲染（有数据才渲染）；分段条/情绪行自带空态文案 | 无数据空态、单周期、无经量记录三种边界 |
| IS_DEV 分支对齐改变登录跳转行为 | 仅影响 H5 预览免登录场景（原会被踢登录页，属缺陷修复） | 与 record 页既有模式完全一致 | 预览未登录点入口直达数据页 |

## 8. 验收标准

- [ ] 首页日历下方出现「健康分析」入口横条，点击直达分析页，「我的」页原入口仍可用
- [ ] 云端造 4 条周期（经期 5/4/6/5 天）+ 6 条症状记录：经期天数分布图显示 3-4 天 1 次、5-6 天 3 次
- [ ] 经量分段条显示 少量 1 / 中等 2 / 大量 1；情绪占比行显示 开心 2 / 平静 1 / 焦虑 1 / 低落 1（降序，各配情绪色）
- [ ] 痛经区显示频率百分比 + 轻微 1 / 中度 1 分级徽章
- [ ] 周期趋势柱状图三根柱（29/28/28）+ 规律性「规律」，与改前视觉一致
- [ ] 清空数据场景：页面级空态插画 + 「去记录」按钮可跳记录页
- [ ] 新图表配色随主题切换（切墨夜黑确认非粉/非刺眼，阶段语义色不变）
- [ ] `pnpm run validate` 双绿；dev 运行正常
- [ ] 截图验收：首页入口行 + 分析页全景 + 空态页
- [ ] 测试数据按 ID 清理并回读确认 0 残留

## 9. 不改动范围

- 体温趋势图（`temperature` 字段本轮不动，记录为新功能候选）
- 「我的」页菜单结构与排序、知识库页、合并记录流程、状态卡/日历组件、主题系统、数据库 schema、store/api 层（无新增接口）、ProgressRing（本轮不复用）