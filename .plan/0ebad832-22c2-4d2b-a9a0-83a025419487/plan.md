# 需求文档

## 1. 改动目标

在新功能开发前做一次全面复盘：修复周期预测算法的结构性缺陷（预测日过期不滚动、两处预测计算不同源）、消除日期算术的时区隐患、收敛记录页残留的双轨状态，让核心数据层变成可被新功能（健康分析增强、周期提醒等）安全复用的单一事实源。

## 2. 现状 vs 目标

| 问题 | 现状 | 目标 |
|---|---|---|
| 预测日过期不滚动（P1） | `predictNextPeriod` 只算 `最近周期开始日 + 平均周期`，若最近周期较旧，预测日停在过去：daysUntil 为负、首页「经期将至」提示失真、排卵日也算在过去 | 预测日向后滚动到未来最近一次，daysUntil 恒 ≥0，提示语义正确 |
| 预测计算双源（P1） | store 的 `predictNextPeriod`（latestStart+avg）与 cycle-utils 的 `getDayInfo` 预测经期起点各自实现，属「isInPeriod 双轨」教训的同类隐患，改一处漏一处 | 预测起点统一为 cycle-utils 单一纯函数，store 与 getDayInfo 共用 |
| 日期算术时区隐患（P2） | store 用 `new Date('YYYY-MM-DD').getTime()`（UTC 午夜）与本地午夜 `today` 相减，跨时区可差一天；record 页 `periodDayOf` 同样写法 | 统一改用 cycle-utils 已导出的 `daysBetween/addDays`（本地安全实现），删除散落的重复算术 |
| record 页 state 双轨（P2） | 「经期开始于/陪伴天数」仍是 useState+useEffect（基于 end_date 判空），徽章已用区间判定，两套判定并存 | 展示值改为 useMemo 派生（同一区间事实源），删除多余 state/effect |
| 平均周期窗口硬编码（P3） | 20–45 天过滤窗口内联在 store | 提为 cycle-utils 导出常量，供后续新功能引用 |

## 3. 视觉说明

本轮无视觉改动、无新增 UI 元素；仅一处连带影响：预测滚动修复后，「距下次经期」的天数从可能为负变为恒为未来天数，文案与样式不变。

## 4. 改动点说明

1. `src/lib/cycle-utils.ts` 新增纯函数 `predictNextPeriodStart(latestStartDate, avgCycleLength, todayDate)`：从最近周期开始日起按平均周期步进滚动，返回第一个 > 今天 的预测开始日；并导出常量 `MIN_CYCLE_LENGTH = 20`、`MAX_CYCLE_LENGTH = 45`
2. `getDayInfo` 内部的预测经期起点改为调用该纯函数（预测区间、安全期、黄体期判定随之统一为「未来最近一次预测」）
3. `src/store/cycle-store.ts`：`predictNextPeriod` 改用上述纯函数（daysUntil ≥ 0 恒成立）；`getOvulationDate` 基于新预测日；`getAverageCycleLength` 引用新常量；日期算术全部换成 `daysBetween`，删掉本地 `new Date(...).getTime()` 写法
4. `src/pages/record/index.tsx`：`periodDayOf` 改用 `daysBetween`；`isInPeriod/periodStart/periodDays` 三个 state + 对应 useEffect 改为 useMemo 派生值（判定基准与徽章一致：今天是否落在某经期区间），`handlePeriodToggle` 的「是否有进行中周期」语义保留（基于 end_date 判空）
5. 消费侧（首页、CycleStatusCard、Calendar、合并记录页）不改代码，自动受益于数据层修复

## 5. 影响面与调用链

```
src/lib/cycle-utils.ts
├─ 新增 predictNextPeriodStart 纯函数 + MIN/MAX_CYCLE_LENGTH 常量
├─ getDayInfo：predictedStart 改为共用预测函数 ← 影响：预测经期/安全期/黄体期区间整体「后移到未来」
└─ daysBetween/addDays（已有）→ 被 store/record 页复用

src/store/cycle-store.ts
├─ predictNextPeriod → 调 predictNextPeriodStart（daysUntil ≥ 0）
├─ getOvulationDate → 基于新预测日（排卵日 = 预测经期 − 14 天，不变）
├─ getAverageCycleLength → 引用常量
└─ 消费方：首页 CycleStatusCard（距下次经期/排卵日）、行动卡已移除、Calendar（预测经期虚线圈/排卵/易孕/安全样式）

src/pages/record/index.tsx
├─ periodDayOf → daysBetween
├─ isInPeriod/periodStart/periodDays：state+effect → useMemo 派生
└─ 今日记录卡文案/按钮/chips 渲染不变

src/pages/symptom-record/index.tsx、src/components/*：不改
```

## 6. 涉及文件定位

- `src/lib/cycle-utils.ts`（新增函数/常量；getDayInfo 预测段改造）
- `src/store/cycle-store.ts`（predictNextPeriod / getOvulationDate / getAverageCycleLength / 日期算术替换）
- `src/pages/record/index.tsx`（periodDayOf 替换；state → 派生重构）

## 7. 回归与兼容风险

| 风险点 | 是否破坏现有行为 | 应对策略 | 需回归验证的点 |
|---|---|---|---|
| 预测区间整体后移：旧周期数据用户的日历「预测经期/安全期/黄体」样式位置变化 | 属正确性修复（原位置停在过去属缺陷） | 云端造 2 条旧周期测试数据回归 | 日历预测虚线圈落在未来；首页「距下次经期」为正数天 |
| daysBetween 与原 `new Date()` 算术结果差异（±1 天） | 时区相关边缘差 | 执行首步先读 cycle-utils 现正文确认 daysBetween 实现为本地安全后再替换；用同一组日期对拍 | 经期第 N 天标记、周期天数与改前一致（同一时区下） |
| record 页 state→派生重构引入渲染差异 | 低 | validate 双绿 + 页面交互走查 | 今日记录卡徽章/文案/按钮/结束操作全流程 |
| getDayInfo 依赖签名变化影响 Calendar/首页/合并页调用方 | 不改签名仅改内部 | 无需调用方适配 | 日历着色、首页阶段文案 |

## 8. 验收标准

- [ ] 造 2 条间隔 ~28 天、最近一条在 40 天前的周期数据：首页「距下次经期」显示正数天（非「待预测」/负数），日历出现未来预测经期虚线圈
- [ ] 首页「排卵日」= 新预测经期前 14 天，为未来日期
- [ ] 记录页今日记录卡各状态（无数据/进行中/当天已结束）文案与按钮行为与改前一致
- [ ] 日历经期实心/预测虚线/排卵/易孕/安全样式与改前一致（同数据下仅预测区间位置修正）
- [ ] `pnpm run validate` 双绿
- [ ] 截图首页/记录页确认无视觉回归
- [ ] 测试数据清理并回读确认

## 9. 不改动范围

- SymptomForm 体温范围校验、symptom-store 并发保护策略、IS_DEV 免登录分支统一（记录为新功能候选，不纳入本轮）
- 主题系统、数据库 schema、app.config.ts、合并记录页与合并流程、知识库/健康分析页
- 所有 UI 组件的视觉样式