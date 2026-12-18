# r47 自查与优化：功能互相牵制 / 幽灵功能 / Bug 审计报告

> 目标：对 r46 之后的全量系统做一次「自我优化」审计——检查各功能是否互相打架/互相抵消、是否存在幽灵功能（界面或数据里有、实际不生效/已废弃）以及真实 Bug，并在不改变既有玩法框架的前提下修复、补回归测试、重新打包发布。

## 一、结论速览

本次自查共确认并修复 **6 类问题**（2 类严重：一个全并购软锁、一个系统性财报失真；其余为难度设定幽灵项、死代码/空操作、小修与文档纠错），新增 `scripts/r47test.ts` 11 项回归断言。自查后所有既有测试与长测全绿，40 年长测 196/196 覆盖、0 异常，UI 全页面 0 控制台错误、0 死按钮。

| # | 问题 | 级别 | 状态 |
|---|---|---|---|
| 1 | 玩家把对手公司全部并购后，下一周 `refreshRivals` 抛错 `rivals.labels is empty`，推进被卡死（软锁） | 高（边界） | 已修复 + 回归 |
| 2 | 周推进中 12 类现金收支绕过当周财报：周报净额 ≠ 实际现金变动，`cashStart` 错误，详细财报分项/事业部对不上，累计 `totalCosts/totalRevenue` 偏移 | 高（系统性） | 已修复 + 回归 |
| 3 | 难度修正半幽灵：`costMult` 与 `rivalMult` 定义并写入 UI 描述但**从未被任何代码读取**；`revMult` 只改总收入且落入"其他收入"、事业部分成不计 | 中 | 已修复 + 回归 |
| 4 | 幽灵文件 / 幽灵弹窗类型 / 空操作与死表达式多处（`RenpatsuPanel.tsx`、`tourCreate/merchCreate/imprintCreate`、`channelUpkeep` stub 等） | 低 | 已清理 |
| 5 | 王牌反击选择逻辑与注释不一致；收购目标图标不统一 | 低 | 已修复 |
| 6 | 文档称紫微星"平均每年 1–2 位"与实测（约 3–5 位/年）不符 | 文档 | 已更正 |

## 二、自查方法

1. **静态幽灵扫描**：用 TypeScript 编译器 `--noUnusedLocals --noUnusedParameters` 找未用导出/变量；扫描 `src/` 所有 `export` 与 import 关系，找出从未被任何文件引用的值导出；扫描 `types.ts` 全部 771 个字段在其余源码中的引用量，列出 0 引用字段；正则扫描占位符/TODO/空操作/自赋值/`+= 0`/`function(){ return 0 }` stub。
2. **UI 运行时巡检**：
   - 新脚本 `audit-r47-ui.cjs`（Electron 离屏）：新开存档遍历 12 个导航页、逐页点击全部 `.tab` 标签页、逐个打开 4 个侧栏弹窗（作弊/存档/音乐/帮助），检查控制台错误、文本中的 `NaN/undefined/[object Object]`、以及**每个 `<button>` 的 React props 是否真的绑定了 `onClick`**（检测幽灵按钮）。
   - 原有 `audit-r46.cjs` 竞争公司专页端到端巡检（动态档位筛选、展开全部、公司详情、艺人档案弹窗）复跑。
3. **逻辑不变量与随机混用测试**（临时诊断脚本，验证后已删除，结论沉淀进 `r47test.ts`）：
   - 收购全部对手 → 连续推进周；收购部分对手 → 80 周长跑检查引用完整性（无幽灵公司/艺人/榜单行）、已并购公司不复活；
   - 存档 JSON 往返 + `healStuckProjects` 幂等 + 继续推进；
   - 180 周「自动托管 + 随机市场打法/折扣/冲榜工具/拍台」混用 fuzz，每周检查全状态非有限数值、对手系统不变量；
   - 逐周核对 156 周自动托管的「报表净额 vs 实际现金变动」「累计收入/成本 vs 报表累计」「成本分项之和 vs 总成本」「事业部合计 vs 总账」。
4. **既有测试套件 + 长测 + 特殊路径诊断**：全部回归脚本、40 年长测、35 年早期开局长测、15 年一键托管长测。

## 三、发现与修复详情

### 1) 全并购后推进周软锁（`src/game/rivals.ts`、`src/ui/pages/Rivals.tsx`）

- **现象**：在沙盒/后期用 `acquireTarget` 收购掉全部对手公司后，`s.rivals.labels` 变空；下一次 `advanceWeek` 进入 `refreshRivals` 后，新作循环调用 `makeRivalRelease → pickLabelForRelease` 抛出 `Error: rivals.labels is empty`。store 捕获后只弹「推进出错」，存档卡死无法继续。
- **修复**：`refreshRivals` 开头判断 `hasRivals = labels.length > 0`；无对手时清空残留在宣作品、军备压力按统治力信号 0 自然回落并直接返回（不评分、不生成新作/节日曲、不触发反击）。`Rivals.tsx` 增加 0 对手空状态说明（「你已并购全部对手公司……新一局会重新随机生成 56–74 家」），不再显示「先问问这 0 家答不答应」。
- **回归**：`r47test` #1/#2（收购 68 家后连续推进 6 周无异常；行业榜只剩玩家、摘要为空、dominance 从 0.8 衰减）。

### 2) 周内现金收支绕过财报（系统性账目失真）

**审计实测（修复前）**：3 年（156 周）自动托管中 **148 周**出现 `实际现金变动 ≠ finance.lastWeek.net`，`cashStart` 有 148 周不等于周初现金；累计 21,753,164 美元成本与 378,055 美元收入未进入任何周报；`label.totalCosts` 增量与周报成本累计相差 2,175 万；详细财报的成本分项之和也对不上总成本。

**根因**：`advanceWeek` 以 `report.revenueTotal - report.costTotal` 计算周净额，但下列路径在周推进中**直接改 `s.label.cash` 且不写 report**：

| 路径 | 文件 | 原先行为 |
|---|---|---|
| 自动续约预付金 | `sim.ts` `autoRenewOrPrompt` | 直接扣现金/累计成本 |
| 休养假期费用 | `sim.ts` `applyAssignment('vacation')` | 直接扣现金 |
| 自动立项预付制作费 | `projects.ts` `createProject`（由 `autoProducePass` 调用） | 直接扣现金 |
| 自动周边备货成本 | `extras.ts` `createMerchLine`（由 `autoMerchPass` 调用） | 直接扣现金 |
| 自动接洽同步许可授权费 | `extras.ts` `applySyncOffer`（`sim.ts` 自动调用） | 直接加现金 |
| 自动补货开机排产费 | `pressing.ts` `processPressing` | 直接扣现金 |
| 偶像选秀每周制作成本 | `companyplus.ts` `processIdolShow` | 直接扣现金 |
| 制造事件加急费 / 产能返利 | `companyplus.ts` `processManufacturing` | 直接扣/加现金 |
| 巡演赞助商假唱索赔 | `tours.ts` `processTours` | 直接扣现金 |
| 事件自动结算现金效果 / 重录版税 | `events.ts` `applyEffects`（`autoResolveEvents`） | 直接改现金 |
| 回归企划自动执行特别企划费用/罚款 | `specials.ts` `applySpecial`（`executeEraPlans` 自动调用） | 直接扣现金 |
| 孤儿拍台预约退款（过期/封杀/艺人离队/曲库出售） | `radiopromo.ts` `refundRadioPlan`（`processUsRadioWeek`/`refundOrphanRadioPlans`） | 直接加现金、直接减 totalCosts |
| 海外分公司固定开销 | `sim.ts` 总部开销 | 计入了 `costTotal` 与事业部成本，但没有归入任何成本细项（详细财报分项和小计对不上总成本） |

**修复方案**（保持玩家手动操作路径完全向后兼容）：

- 所有上述函数增加**可选的 `report?: FinanceReport` 参数**：周推进内部调用时传入当周 `report`，把金额记入对应细项 + `costTotal/revenueTotal` + 对应事业部（唱片/管理/总部）；不直接改现金、不直接改累计数。玩家在周外手动调用（不传 report）时仍按原逻辑立即扣/入账。
- 分类口径：自动立项预付 → `production / label`；周边备货 → `manufacturing / label`；自动补货开机费 → `manufacturing / label`；自动续约预付 → `royalties / label`；休假、选秀周成本、制造加急 → `otherCosts / label` 或 `management`；制造返利/事件收入 → `revenueTotal / 对应事业部`（详细财报自动落入「其他收入」）；同步许可费 → `revenueTotal / management`；赞助索赔 → `otherCosts / management`；特别企划费用 → `promotion / label`、罚款 → `otherCosts / label`；拍台退款 → 冲减 `promotion / costTotal / divisions.label.costs`（负数即冲回）；分公司固定开销补记 `otherCosts`。
- `sim.ts` 周末结算改为**单一账本**：不再用周中余额覆盖 `report.cashStart`；`report.cashEnd = report.cashStart + report.net`，`s.label.cash = report.cashEnd`，`totalRevenue/totalCosts` 仅由 `report.revenueTotal/costTotal` 累加；并保留一条极轻量的防御：若周内仍有未走报表的直接现金变动（正常应为 0），归入「其他收支」，保证现金不丢且现金变动始终等于净额。
- 周内可用现金判断（自动立项/自动续约/休假/自动补货/自动周边/自动事件是否负担得起）统一改用 `s.label.cash + report.revenueTotal - report.costTotal`，避免自动决策透支。
- **修复后实测**：156 周自动托管逐周 0 偏差（现金变动 = 净额、周初现金一致、`label.totalCosts/totalRevenue` 增量 = 报表累计、成本/收入未入账额均为 0）；`r47test` 自动托管 70 周（含自动立项 39 周、周边备货、偶像选秀周成本、拍台孤儿退款单测、事件收支单测）财务恒等 0 偏差、详细财报分项和与事业部合计全部对平。

### 3) 难度修正半幽灵（`src/game/sim.ts`、`src/game/rivals.ts`）

- **现象**：`DIFFICULTY_DEFS` 写明「轻松：收入 +12%，成本 -6%，对手温和」「硬核：收入 -8%，成本 +8%，对手更强势」「沙盒：对手温和」，但全仓库搜索显示 `costMult`、`rivalMult` 从未被读取；`revMult` 只在周末对 `revenueTotal` 乘一次系数，且发生在事业部利润计算之后，导致详细财报里多出的 12% 被归到「其他收入（同步授权等）」，成本完全没变。
- **修复**：
  - 周末结算（计息之前）按难度系数统一缩放：收入侧 9 个细项 + `revenueTotal` + 三个事业部收入 + `byRelease` 单品行；成本侧 7 个经营成本细项（不含利息）+ `costTotal` + 三个事业部成本 + `byRelease` 单品行；随后再计息（利息不缩放）、算事业部分润、算净额。这样详细财报各分项/事业部/单品与总账仍严格对平。
  - `refreshRivals` 把 `DIFFICULTY_DEFS[s.difficulty].rivalMult`（轻松 0.88 / 标准 1.00 / 硬核 1.10 / 沙盒 0.95）乘入 `refScaleAi`，使所有对手作品点数（含新作、反击作、节日曲与军备加成）按难度缩放；对「标准」无任何影响。
- **回归**：`r47test` #3–#6（轻松成本 ×0.94、硬核 ×1.08；收入 ×1.12/×0.92 且作用于电台广告细项；分项/事业部/现金对平；对手点数比精确 0.88/1.10）。

### 4) 幽灵功能与死代码清理

| 清理项 | 位置 | 说明 |
|---|---|---|
| 删除 `RenpatsuPanel.tsx` | `src/ui/RenpatsuPanel.tsx` | 未被任何文件引用的旧「连发企划面板」组件；日本连发纪录已内联在 `Japan.tsx` |
| 删除 3 个从未打开的弹窗类型 | `src/store.ts` `ModalState` | `tourCreate / merchCreate / imprintCreate`：巡演/周边创建已内联在 `Tours.tsx`，子厂牌创建弹窗在 `Company.tsx` 本地实现，`GameModals` 中也没有对应分支 |
| 删除 `confirmCloseEditions()` 恒真空判断 | `src/ui/modals.tsx` | `() => { if (confirmCloseEditions()) closeModal(); else closeModal(); }` 简化为 `onClose={closeModal}` |
| 删除 `simulateMarketPlay` | `src/game/actions.ts` | 无任何调用方的重复包装（实际入口是 `applyMarketPlay` / `applyMarketPlayAction`） |
| 删除 `channelUpkeep` stub | `src/game/channeldeals.ts` | `void s; return 0;` 的占位函数，从未被调用，也没有任何渠道维护费玩法 |
| 清理空操作/死表达式 | `charts.ts`、`stunts.ts`、`sim.ts`、`tours.ts`、`rivals.ts`、`acquisition.ts` | `if (row.pos === 78) rel.peakSingle = rel.peakSingle;`、`no1Singles += 0;`、stunts 占位 `const rng = () => s.rngState`、`outcome = outcome`、自动续约 `totalPaid += 0`、`report.cashEnd = ...` 死表达式、`s.label.cash += 0`、节日经典 `if (r.age > 400) r.ended = false;` 无效赋值、收购里未使用的 `artistIds/scaleY` 变量 |
| 修正可疑笔误 | `rivals.ts` 专辑噪声 `rng.range(0.9, 609 / 540)` | `609/540 = 1.1278` 无来源，对照单曲噪声区间统一改为 `rng.range(0.9, 1.1)` |
| 更新过时注释 | `rivals.ts`、`rivalsview.ts`、`sim.ts`、`Rivals.tsx` | 把「65 家 / 5-10-20-30 固定」旧注释更新为随机区间说明 |

> 说明：`types.ts` 中仍有少量历史可选字段（如 `fanClub`、`cycleWeeks`、`limitedQty` 等）在当前代码中无引用，但它们只是旧存档兼容的数据占位，不出现在任何界面/宣称中，未做删除以免影响旧存档类型。

### 5) 小修

- **王牌反击选公司逻辑与注释对齐**（`rivals.ts`）：原代码在「有巨无霸但没有对口曲风的巨无霸」时仍从全部巨无霸中随机；现在按注释意图：有对口巨无霸 → 对口巨无霸；否则有对口大型 → 对口大型；否则再从全部巨无霸/大型中抽。仍只在 `dominance ≥ 0.25` 且冷却 ≥5 周时触发。
- **收购目标图标统一**（`acquisition.ts`）：对手厂牌改用 `RIVAL_COMPANY_TIER_ICON[档位]`（👑/🏢/🏙️/🌱），此前档位 1/0 也显示 🏢。
- **难度「沙盒」rivalMult 0.95** 现在实际生效（对手略温和 5%）。

### 6) 文档纠错

- **紫微星频率**：原 `docs/RIVAL_AI_R46.md` 写「平均每年全行业约 1–2 位紫微星」。按实测：自动托管 70 周出现 5 位、随机混用 fuzz 180 周出现 16 位（约 3–5 位/年，随当年发片量与随机小厂数量波动），已在 R46 文档注明更正；概率参数（初创 2.4% / 中等地区 1.0%）未改动。
- README / IPAD 文档同步 r47 版本号与改动摘要；README 主要系统里的难度描述补充 r47 生效说明。

## 四、确认「没问题」的检查项（避免误报）

- **44 种市场打法**：`MARKET_PLAYS` 全部 44 个 id 与 `applyPlayEffect` 的 `switch`/`case` 一一对应，`default` 的「该打法暂未实现（请反馈）」不可达；中途失败路径（`global_album_cut` 无企划/无未打单曲目/追加失败）在进入扣费前已完成前置校验。
- **8 种冲榜工具箱**：`CHART_TOOLS` 全部 8 个 id 均有实现分支与新闻/曝光逻辑，`processChartTools` 倒计时已接入周推进。
- **折扣系统**：`release.discount`/`storeDiscounts` 在 `releases.ts`（单品/d2c）、`extras.ts`（周边）、`tours.ts`（门票）中直接读取生效；`releaseDiscountPct/storeDiscountPct` 只是未被调用的便捷导出，不影响玩法。
- **UI 控件**：12 个导航页 + 全部标签页 + 4 个弹窗中，每个 `<button>` 都有真实的 `onClick`（扫描 0 缺失），0 控制台错误、0 NaN/undefined。
- **素材引用**：`audioManifest.ts` 的 68 首 BGM、40 个音效与 `MusicModal` 的 18 幅画卷、PWA 图标在 `dist`、`release`、`ios/App/App/public` 中全部存在；`<script>` 入口三处一致。
- **存档兼容**：读档 `healStuckProjects` 对 r46 存档幂等；60 周后 JSON 往返 + 迁移 + 再推进 10 周无异常；全并购后存档仍可读档继续。
- **r46 功能保留**：随机公司数量/名单（76 种子库、4–6/8–12/17–23/27–33）、军备竞赛 EMA 与 +32% 上限、巨无霸王牌反击、小公司天降紫微星、旧存档迁移仍通过 `r46test` 30 项与 `rivaltest` 82 项。

## 五、验证结果（r47 最终代码）

- **类型检查**：`tsc --noEmit` 通过。
- **新增 `scripts/r47test.ts`：11/11 全过**（全并购边界 ×2、难度成本/收入/对平/对手系数 ×4、70 周自动托管财务恒等 ×2、长跑对手多样性 ×1、事件收支 ×1、拍台孤儿退款 ×1）。
- **既有回归全过**：`r46test` 30 项、`rivaltest` 82 项、`r30test` 12 项、`r36test` 17 项、`r37test` 30 项、`r38test` 11 项、`r39test` 7 项、`r40test` 35 项、`r41test` 34 项、`r42test` 221 项、`featuretest` 28、`japantest` 21、`clubtest` 25、`realismtest` 16、`palatetest` 83、`r18test` 55、`r29test` 43、`r31test` 10、`unittest` 8、`status_test` 7、`stress_test`，以及 `chartstest`/`chartstest-run`、`regiontest-run`、`quicktest`–`quicktest6`、`simtest`、`playtest`、`fintest`、`retentiontest` 全部 exit 0。
- **40 年长测**（1990→2030，seed 390）：覆盖 **196/196**、异常 0、PASS；`advanceWeek` 平均 **49.78ms**；状态 **64.77MB**（stringify 445ms）；304 发行、276 企划、12,616 历史总榜、3,177 位对手艺人、60 奖项；玩家 No.1 单曲 17 条 / 专辑 119 条；最长非节日单曲在榜 47 周（<80 门槛）。
- **35 年早期开局长测**（1958→1993，seed 389 partial）：覆盖 157/196、异常 0、PASS；平均 39.21ms；状态 55.04MB（344ms）。
- **15 年一键托管长测**（1995→2010，seed 395）：98/98 自动企划完成；67 张专辑/EP、98 首单曲、68 首自动先行曲；26 轮巡演全部完成；40 条周边线售罄 240 万件；异常 0、PASS；平均 38.10ms；现金 $4,546,710,239；奖项 36。
- **Electron UI 巡检**：
  - `audit-r47-ui.cjs`（离屏，加载 `dist/index.html`）：12 页 + 全部标签页 + 4 个弹窗逐一点击，**0 控制台错误、0 死按钮、0 NaN/undefined**；侧栏显示 r47。
  - `audit-r46.cjs`（preview 服务）：本局随机到 **65 家（5 巨无霸 / 10 大型 / 22 中等地区 / 28 初创）**；档位筛选卡片数与按钮计数一致（5/10/22/28/65）；行业榜默认 20 行 → 展开 66 行可收起；公司详情与艺人档案弹窗正常；**0 控制台错误**。
- **打包与同步**：`node scripts/package.cjs` exit 0 → `release/Encore-win32-x64`（≈2,098.0 MB，209 文件），bundle `assets/index-Dr3-6KqD.js`（2,072,713 B）+ `assets/index-C2eH59p5.css`（68,745 B）；打包 exe 冒烟 `hasR37Bundle/hasR46Copy/hasR47Copy` 全部 true；iOS 工程 **1.47.0 (47)**，`ios/App/App/public` 已用 Node 24 `cap copy ios` 同步同一 bundle；`public/sw.js` `encore-shell-v47`；侧栏 **r47**。
