# 需求文档

## 一、改动目标

按研判报告逐项落地五类改动：①经期提醒真闭环（订阅消息授权 + 云端每日定时检查 + 通知下发）②健康分析页基础体温曲线 ③知识科普上云 ④管理员角色与文章管理（含 AI 生成草稿、周期阶段个性化推荐）⑤体验与健壮性修复（三态补全/分享/预测提示/时间窗口/RLS 补全/死代码清理）。

**形态约束**：本项目只交付「花期记」微信小程序。管理后台作为独立网页应用不在本项目内实现——管理员能力以「小程序内文章管理页」形式交付；如需网页版后台，请在平台首页新建网页应用并连接同一个云服务，两端通过共享的 articles 表互通数据。

## 二、现状 vs 目标

| 项 | 现状 | 目标 |
|---|------|------|
| 经期提醒 | 开关只存库无任何逻辑（假开关） | 开关→订阅消息授权→云端每日定时检查→通知下发 + **App 内提醒横幅兜底**（不依赖微信推送，H5/用户名密码用户也可用） |
| 体温 | 表单可录入、数据库已存，无任何展示 | 健康分析页体温折线卡（纯 View/CSS）+ 双相体温/排卵期解读文案 |
| 知识科普 | 8 篇文章硬编码在两个页面组件里 | articles 云端表 + 公开读，列表/详情读云端，可运营 |
| 管理员 | 无角色概念 | profiles.role 列，管理员在小程序内发布/编辑/下架文章、AI 生成草稿、定时发布 |
| 三态 | store fetch 失败被空 catch 吞掉，页面静默停留旧数据 | store 暴露 error，页面统一「加载失败 + 重试」态 |
| 分享 | 无 | 首页/健康分析/文章详情三页可分享 |
| 预测提示 | 只有 1 条记录时不解释、不规律时无提示 | 首页状态卡动态提示「预测仅供参考」 |
| 数据拉取 | cycles 全量拉取、symptoms 的 90 天窗口用 UTC 算术（凌晨偏差风险） | cycles 加 24 个月窗口、symptoms 改本地时区算术 |
| RLS | user_settings 缺 DELETE | 补全 + articles 表完整策略 + admin 判定函数 |
| 死代码 | use-keyboard-offset.ts 零引用 | 删除 |

## 三、改动点说明

### ① 经期提醒真闭环
- **设置页**（`src/pages/settings/index.tsx`）：打开提醒开关保存时，微信小程序端调 `Taro.requestSubscribeMessage` 请求订阅授权（模板 ID 一次性配置）；H5 端开关照常保存（走 App 内横幅兜底）。开关下加说明文案「以微信服务通知/App 内横幅提醒」。
- **数据**：`user_settings` 增加 `last_reminded_at TIMESTAMPTZ`（每日去重）。
- **App 内提醒横幅**：首页在 `remind_enabled && 距下次经期 ≤3 天 && 今天未在经期` 时显示「经期临近」横幅，点击跳记录页，当日关闭后不再打扰（本地存储标记）。
- **云端提醒函数**（`functions/period-reminder/index.ts` 新建）：服务端重新实现简化预测（最近周期 + 平均周期步进滚动，与 `src/lib/cycle-utils.ts` 同口径），找出「提醒已开启 + 预测经期 0–3 天内 + 未在经期 + 今日未提醒」的用户；对**微信登录用户**（有 openid）调微信订阅消息 API 下发（access_token 用已配置的 WX_APP_ID/WX_APP_SECRET）；发送后写 `last_reminded_at`。凭据/模板缺失时返回明确配置错误并记录日志，不中断其他用户。
- **每日定时任务**：每天上午（北京时间）通过云端定时任务调用该函数，创建后验证执行记录。

### ② 基础体温曲线
- `src/pages/health-analysis/index.tsx`：从症状数据派生 `tempSeries`（按日期排序、只取有体温的记录），复用 `CycleTrendLine` 纯 View/CSS 折线（稀疏点按序连线，X 轴显示日期）；≥2 点渲染曲线卡 + 双相体温解读文案（「排卵后基础体温升高 0.3–0.5°C 并持续至下次经期属正常双相变化」），<2 点渲染引导条（「在记录页补充体温，解锁排卵期解读」），0 点整块不渲染。

### ③ 知识科普上云
- 新建 `articles` 表：id/title/category/summary/content(JSONB 章节)/icon/sort/is_published/publish_at/published_at/created_by/时间戳。
- 公开读策略：已发布文章所有人可读，管理员可读草稿；写操作仅限管理员（通过安全权限函数判定，避免跨表子查询）。
- **种子数据**：现有 8 篇硬编码文章迁移入库（含详情章节，全部已发布），页面切换后内容无缝。
- `src/api/articles.ts` 新建：listArticles（已发布、按 sort）/getArticle；管理端 createArticle/updateArticle/deleteArticle/listAllArticles。
- `pages/knowledge` 两页删除硬编码常量改读云端，补 loading/error/empty 三态；分类筛选沿用。
- **周期阶段个性化推荐**：知识页顶部按用户当前周期阶段显示「为你推荐」条（经期→痛经缓解类文章、黄体期→情绪管理、卵泡/排卵期→排卵知识），点击切到对应分类。映射纯前端实现。

### ④ 管理员角色 + 文章管理 + AI
- 迁移：profiles 加 `role TEXT DEFAULT 'user'`，演示账号设为 admin（真实环境可用 SQL 提升任意用户）。
- `pages/article-admin`（新建，注册路由）：文章列表（含草稿，发布/下架/删除）+ 新建/编辑表单（标题/分类/摘要/章节编辑/图标/排序/定时发布时间）+「AI 生成草稿」。
- 「我的」页菜单：仅 role=admin 显示「文章管理」入口（沿用 sampleMenuItems 的动态注入模式）。
- **AI 生成草稿**（`functions/article-draft-gen/index.ts` 新建）：接收主题+分类，调用平台内置 AI 能力（Edge Function 内使用平台自动注入的 AI 密钥，无需配置第三方 key）生成标题/摘要/章节结构返回给管理页，管理员确认编辑后手动发布。**不实现无人值守的自动生成发布**（内容合规风险，AI 草稿必经人工确认）；「定时发布」做成排期机制：管理员设定发布时间，云端每日定时任务（`publish-scheduled` SQL 任务）把到期文章自动上线。
- 执行阶段需加载 meoo-llm-ai / meoo-ai-runtime 技能获取平台 AI 调用细节。

### ⑤ 体验与健壮性
- **三态**：cycle/symptom/settings store 的 fetch action 暴露 error state（替换空 catch），首页/记录页/健康分析页/知识页统一渲染「加载失败 + 点击重试」条；knowledge 云端化自带三态。
- **分享**：首页/健康分析/文章详情三页接 `Taro.useShareAppMessage`（页面配置开启），分享卡片用主题插画资源，知识详情分享单篇文章。
- **预测提示**：首页状态卡在「仅 1 条周期记录」或「近两周期长度差 >7 天」时显示「预测仅供参考」小字提示（`src/lib/cycle-utils.ts` 增加判定函数）。
- **时间窗口**：cycles 列表加最近 24 个月窗口；symptoms 的 90/7 天窗口改用本地时区算术（修 UTC 偏移）。
- **RLS 补全**：user_settings 补 DELETE 策略。
- **死代码**：删除 `src/lib/hooks/use-keyboard-offset.ts`。

## 四、影响面与调用链

```
[迁移×3] user_settings.last_reminded_at / profiles.role / articles表+RLS+种子
    │
    ▼
[API 层] api/settings.ts(+last_reminded_at)  api/articles.ts(新)  api/profile.ts(+role)
    │                    │                        │
    ▼                    ▼                        ▼
[Store] settings-store   symptom/cycle-store(+error)   knowledge 两页 / article-admin 页
    │                                              │
    ▼                                              ▼
[页面] settings 开关授权 → requestSubscribeMessage   「我的」菜单(admin 注入)
[首页] 提醒横幅 + 预测提示 ← cycle-utils 判定函数
[健康分析] 体温曲线卡 ← symptom-store 数据
    │
    ▼
[云端] cron(每日) → period-reminder(Edge Function) → 微信订阅消息 API
       cron(每日 SQL) → publish-scheduled(到期文章自动上线)
[管理页] AI 生成草稿 → article-draft-gen(Edge Function) → 平台 AI
```

波及面：三 Tab 页数据加载全改（error state）；app.config.ts 加页面（需重启 dev）；微信端订阅授权仅真机可完整验证。

## 五、回归与兼容风险

| 风险点 | 是否破坏现有 | 兼容策略 | 需回归 |
|---|---|---|---|
| store 加 error 字段 | 改动既有 fetch 签名 | 只增不改，页面渐进接入 | 三 Tab 页数据态 |
| knowledge 改云端 | 旧内容入口 | 8 篇种子入库保内容一致 | 知识列表/详情渲染 |
| articles 公开读 | 无 | SELECT 策略限定已发布 | 未登录可读、草稿不可见 |
| 订阅消息凭据未配置 | 无（外部依赖） | 函数 fail-fast 明确报错+App 内横幅兜底 | 提醒开关保存不报错 |
| H5 分享 hook | 无 | 微信端生效、H5 静默无效 | H5 三页正常渲染 |
| cycles 加时间窗口 | 预测用全量历史 | 24 个月窗口足够均值计算 | 首页预测/日历 |
| 删除键盘钩子 | 无 | 全项目零引用已确认 | tsc 编译 |

## 六、涉及文件定位

**迁移（meoo-cli cloud migrate，types 同步）**：user_settings 加 last_reminded_at + DELETE 策略；profiles 加 role + 演示账号提权；articles 表 + admin 判定函数 + 8 篇种子
**新建**：src/api/articles.ts、src/pages/article-admin/index.tsx(+config)、functions/period-reminder/index.ts、functions/article-draft-gen/index.ts
**修改**：src/app.config.ts（注册页面）、src/pages/settings/index.tsx（订阅授权）、src/pages/index/index.tsx（横幅+预测提示+分享+error）、src/pages/record/index.tsx（error）、src/pages/health-analysis/index.tsx（体温卡+error+分享）、src/pages/knowledge/index.tsx、src/pages/knowledge-detail/index.tsx（云端化+三态+详情分享）、src/pages/profile/index.tsx（admin 菜单）、src/store/cycle-store.ts、src/store/symptom-store.ts、src/store/settings-store.ts（error）、src/api/cycles.ts（窗口）、src/api/symptoms.ts（本地时区）、src/api/settings.ts、src/api/profile.ts、src/lib/cycle-utils.ts（预测提示判定）、src/components/CycleStatusCard.tsx（提示小字）、src/supabase/types.ts
**删除**：src/lib/hooks/use-keyboard-offset.ts

## 七、验收标准

1. validate 双绿（eslint 0 + tsc 0），dev 重启预览正常
2. 首页截图：示例数据态下「距下次经期 25 天」不出现提醒横幅；模拟临近场景（改示例周期使 daysUntil≤3）出现「经期临近」横幅，关闭后当日不再显示
3. 健康分析页截图：体温曲线卡渲染（演示数据补 2–3 条带体温记录）+ 解读文案
4. 知识列表/详情截图：内容来自云端（与原 8 篇一致），分类筛选正常，推荐条按当前阶段显示对应文案
5. 演示账号（admin）进入文章管理页：列表含 8 篇；新建→AI 生成草稿→编辑→发布→知识页立即可见；下架后知识页消失；定时发布时间到期后由云端任务自动上线
6. SQL 断言：articles 8 条种子、profiles.role=admin 生效、RLS 策略存在、定时任务创建且执行记录成功
7. 普通用户（role=user）不显示文章管理入口，直接访问管理页被拒
8. 三态：断网/错误场景（SQL 断言模拟不可行，代码审查 + 页面 error state 渲染路径确认）加载失败显示重试条
9. 分享：三页 useShareAppMessage 接线完成（真机菜单验证留待用户）
10. 订阅消息推送链路部署完成；模板 ID/凭据配置前函数返回明确配置提示（真机推送验收留待用户配置后）

## 八、不改动范围

- 不新建网页版管理后台（平台单项目单形态，需另建项目连同一云服务）
- 不实现无人值守 AI 自动生成发布（合规风险，AI 草稿必经人工确认；定时发布仅是排期机制）
- 不动核心记录链路（symptom-record 合并记录页）、多主题系统、示例数据机制
- 不做数据导出、症状自定义标签（研判报告第三梯队，本期不做）
- 不改 supabase client 与环境变量结构；不新增位置类隐私接口声明
