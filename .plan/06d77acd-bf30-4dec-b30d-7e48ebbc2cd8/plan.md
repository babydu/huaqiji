# 需求文档

## 1. 改动目标

给「花期记」小程序增加**示例数据**功能：没有任何记录的用户可以一键载入一套约 4 个月的演示数据（6 条周期 + 10 条每日症状，覆盖痛经分级、经量、情绪等全部维度），立即在首页看到状态卡与日历标记、在健康分析页看到折线趋势图、经期分布、身体信号频次等全部图表效果；开始正式记录后可一键清除全部示例数据，且**绝不动用户自己录入的真实记录**（数据库加 `is_sample` 标记列区分）。入口与清除入口统一放在「我的」页菜单。

## 2. 现状 vs 目标

| | 现状 | 目标 |
|---|---|---|
| 新用户空态 | 首页/健康分析页只有插画空态，功能效果看不到 | 可一键载入示例，所有图表立刻有真实观感 |
| 数据区分 | 无标记，删数据只能逐条删 | 示例行带 `is_sample=true`，清除时按标记批量删 |
| 误删风险 | — | 清除只删标记行，真实记录原样保留；用户在示例日期上手动补录时该行自动转为真实数据 |
| 入口 | 无 | 「我的」页新增菜单项：无数据时显示「载入示例数据」，有示例时变「清除示例数据」，已有真实数据后隐藏 |

## 3. 改动点说明

1. **数据库加标记列**：`cycles` 与 `daily_symptoms` 两表各加 `is_sample BOOLEAN NOT NULL DEFAULT false`（存量真实行自动为 false，零迁移风险）
2. **示例数据生成器**（新建 `src/lib/sample-data.ts`）：纯函数按「今天」动态倒推生成 6 条周期（相邻间隔 28/27/29/28/26 天，经期天数 5/4/6/5/5/4 天）+ 10 条症状（分布在近 90 天内的 3 个周期里，覆盖 flow 三档/pain 四档/mood 五种/部分体温），全部带 `is_sample: true`。日期动态生成保证首页预测、安全期计算永远合理
3. **API 层新增 4 个函数**（对齐现有 `throw Error` 风格）：批量插入示例周期/症状、按标记批量删除示例周期/症状；另在 `upsertSymptom` 的更新分支显式写 `is_sample: false`——用户在示例日期手动补录即转为真实数据
4. **Store 层新增 load/clear action**：载入/清除后重拉列表（对齐现有 fetch 模式），zustand 全局状态更新后首页/健康分析页立即生效，无需逐页刷新
5. **「我的」页新增菜单项**（settings 项之后）：三个状态——无任何记录 →「载入示例数据」；有示例记录 →「清除示例数据」+ showModal 二次确认（明确提示「你自己录入的真实记录不受影响」）；只有真实记录 → 该项不渲染。载入成功弹窗提供「去看看」直达首页
6. **类型同步**：`supabase/types.ts` 两表的 Row/Insert/Update 手动补 `is_sample` 字段

## 4. 影响面与调用链

```
[我的页 profile] --tap 示例菜单--> handleSampleAction
   ├─ 载入: showLoading → cycleStore.loadSampleData ─┐
   │        symptomStore.loadSampleData ──────────────┤→ api insertSample*（is_sample:true 批量 insert）
   │        → 成功弹窗「去看看」→ switchTab 首页        │
   └─ 清除: showModal 确认 → clearSampleData ─────────┤→ api deleteSample*（delete where is_sample=true）
                                                      ┘→ store 重拉 listCycles/listRecentSymptoms
                                                        ↓ zustand items 更新（全局生效）
首页状态卡/Calendar、健康分析页全部图表 ←──同一 store 数据，自动重渲染
symptom-record 页 upsert 用户补录 → is_sample:false（示例行就地转真实，防清除误删）
```

波及模块：profile 页（菜单+动作）、api 层（新增 4 函数+1 处补丁）、两个 store（新增 actions）、types、DB schema。首页与健康分析页**零改动**——它们只消费 store。

## 5. 回归与兼容风险

| 风险点 | 是否破坏现有行为 | 兼容/灰度策略 | 需回归测试的点 |
|---|---|---|---|
| 新列 DEFAULT false | 否，存量行为不变 | 无需回填 | 存量记录读写正常 |
| types.ts 手动补列 | 否 | 与迁移同步提交 | validate tsc 通过 |
| upsertSymptom 补 is_sample:false | 否（用户真实记录本就默认 false） | 语义显式化 | 正常症状保存/编辑不受影响 |
| 示例与真实同日冲突（UNIQUE 约束） | 否 | 入口仅在无数据时出现，天然避开 | 载入一次成功、重复载入被状态机挡住 |
| profile 页多一次 fetchRecent(90) | 否 | 轻量查询 | 「我的」页统计数字正常 |

## 6. 涉及文件定位

| 文件 | 改动 |
|---|---|
| 数据库（meoo-cli cloud migrate，无新文件） | 两表各加 `is_sample BOOLEAN NOT NULL DEFAULT false` |
| `src/supabase/types.ts` | cycles 与 daily_symptoms 的 Row/Insert/Update 共 6 处补字段 |
| `src/lib/sample-data.ts`（新建） | 示例周期/症状生成纯函数 |
| `src/api/cycles.ts` | 新增 insertSampleCycles / deleteSampleCycles |
| `src/api/symptoms.ts` | 新增 insertSampleSymptoms / deleteSampleSymptoms；upsertSymptom 更新分支补 `is_sample: false` |
| `src/store/cycle-store.ts` | 新增 loadSampleData / clearSampleData actions |
| `src/store/symptom-store.ts` | 新增 loadSampleData / clearSampleData actions |
| `src/pages/profile/index.tsx` | menuItems 条件加「示例数据」项 + handleSampleAction（showModal 确认/成功弹窗）+ useEffect 补 fetchRecent(90) |
| `AGENTS.md`（收尾） | 沉淀示例数据链路与验收教训 |

首页、健康分析页、日历/状态卡组件均不改动。

## 7. 验收标准

1. `pnpm run validate` 双绿（tsc + eslint 0 错误），dev 预览正常
2. auto-test 截图验收「载入示例后的数据态」：我的页点载入 → 确认 → 首页状态卡有周期阶段/日历有历史经期与预测标记 → 健康分析页折线图 5 点、经期分布、身体信号频次、痛经/经量/情绪统计齐全
3. auto-test 截图验收「清除后的空态回落」：我的页点清除 → 确认 → 首页与健康分析页回到插画空态
4. 真实数据保护断言（DB 层回读）：预置 1 条真实周期（is_sample=false）→ 载入示例 → 清除示例 → 真实那条仍在、is_sample 行归零
5. 全部测试痕迹清理并回读 0 残留；AGENTS.md 更新

## 8. 不改动范围

- 首页、健康分析页、日历、状态卡、SymptomForm 等页面与组件（只消费 store，自动获得示例数据展示）
- 现有 RLS 策略（is_sample 列不改变行级权限，仍按 user_id 隔离）
- 知识科普、设置、主题等无关页面
- 不引入任何图表/依赖库，示例数据 UI 全部沿用现有多主题视觉体系