# r1021：员工代管默认值（不用老板事事亲为）+ 交接单给老板过目 + 每个厂牌自己的财报

> 基线：r1020（commit `c8c7658`）→ 本轮 r1021。所有改动为全局规则，玩家、对手同一套逻辑；旧存档读档自动迁移，不需要重开。

## 0. 触发（本轮用户原话）

1. 「公司里的员工都负责执行，最后我来拍版修改」「招了一堆员工，什么事都还要我亲自来（包括粉丝经济也交给员工）」
2. 「包括员工的巡演安排粉丝经济安排周边安排这些你做好了没？」
3. 「你看着办，还有**如果艺人真的交给厂牌负责，至少把关于他的安排给我过目一遍**」
4. 「还有**每个厂牌也有自己的财报**」

上一轮（r1020）员工自动公关 / 粉丝经济 / 巡演自动 / 周边自动其实都已存在，但被**两道默认值**卡死：`autoTour` 新档默认 `false`；新签艺人 `policy` 默认 `'manual'`，而 `autoTourPass / autoMerchPass / autoProducePass` 对 `manual` 艺人直接跳过，结果招了人也还是老板自己一项项点。本轮把默认值理顺，并补上「交接单给老板过目」和「子厂牌财报」。

---

## 1. 逐条落实对照表

| 需求 | 实装位置 | 玩家看到什么 |
|---|---|---|
| 自动巡演默认开 | `sim.ts newGame`：`autoTour: true`；旧存档 `healStuckProjects` 迁移时也置 `true` | 新档 / 老档一进来，巡演与周边总监就会按条件自动筹办巡演（不想让他排，到 公司 → 自动化 取消勾选即可） |
| 有员工在岗 → 手动经营艺人自动交给员工 | 新增 `src/game/staffhandover.ts`：`applyStaffTakeover / takeoverAllManualArtists`；接入点：① 旧存档迁移 `healStuckProjects`（`staffAutoV` 一次性版本号，来源 `migrate`）② 新签 / 回签 `signArtistAction / resignAlumniAction`（`sign`）③ 招人 `hireStaffAction`（`hire`）④ 员工复岗 `toggleStaffEnabled(true)`（`enable`）⑤ 一键托管 `setMasterAutopilot(true)`（`autopilot`） | 只要公司里有在岗员工（经纪人 / 制作 / 发行 / 宣传 / 巡演周边 / 商务任一），还是「手动经营」的艺人会自动切到**均衡发展 + 自动企划**：经理自动排期、制作主管自动立项、发行主管自动排期发片、宣传总监自动公关 + 粉丝经济、巡演周边总监自动巡演 + 周边、商务总监自动接通告 |
| 新签 / 招人优先派空闲经纪人 | `staffhandover.ts assignNewArtistAgent`；`signArtistAction` / `resignAlumniAction` 调用 | 以前是「老板直管没满 3 组就先塞给老板」，现在是**优先派给空闲经纪人**（每人最多带 3 组），只有经纪人满员才轮到老板直管 |
| 交接单 → 给老板过目一遍 | `types.ts` `Artist.staffTakeover`（`StaffTakeover` 接口）；`staffhandover.ts` `pendingTakeovers / markTakeoverSeenAction` | ① **总览页待办**出现「📋 待你过目：XXX 已交给员工代管 · 经纪人 张三、制作与企划总监 李四 …（时间 · 来源）」，按钮「看安排」直达艺人档案；② **艺人档案 → 概览与经营**新增「📋 员工代管安排」卡片：来源 / 时间 / 每位在岗总监**负责什么**（逐条写明）/ 默认打法（经营方针、自动企划、发片、公关粉丝经济、巡演周边、商务 6 条）；③ 卡片内「✅ 已过目」按钮 → 待办消掉，记录确认周；安排永久可回看 |
| 老板随时可以自己亲管 | `setArtistPolicy(...,'manual')` / `setArtistAutoProduce(false)`（手动经营时） | 艺人档案点回「手动经营」：自动撤回交接单、关掉自动企划，回到老板亲管；再次复岗 / 招人时会重新交接并生成新交接单 |
| 每个厂牌自己的财报 | 新增 `src/game/imprintfinance.ts` + `src/ui/ImprintFinancePanel.tsx`；入口：公司 → 总部与团队 → **「厂牌财报 (N)」**新子页签 | 顶部切换主厂牌 / 各子厂牌；KPI（总收入 / 总成本 / 直接经营利润 / 利润率 / 现役艺人 / 主理人）；收入构成 4 条业务线（作品 / 巡演 / 周边 / 粉丝经济）各自收入 · 成本 · 利润 · 利润率 + 条形图；年度台账（点年份切换视角，含合计行）；厂牌**作品盈亏排行**（点击进作品页）；**艺人贡献排行**（含已离队但作品仍归本厂牌的歌手） |

---

## 2. 员工代管交接（`src/game/staffhandover.ts`）

### 2.1 什么算「交给员工代管」
- 判定：`artist.policy !== 'manual'` 即视为交给员工；`manual` = 老板亲管。
- 交接动作 `applyStaffTakeover(s, a, source)`：
  1. `policy` 若是 `manual` → 改 `balanced`（均衡发展）；`autoProduce = true`；
  2. 没有启用中的经纪人 → 自动找一个空闲经纪人挂上（老板直管上限 3 组，经纪人不占老板名额）；
  3. 生成 `staffTakeover`：`{ absWeek, year, week, source, assignments[], plan[], seen:false }`。
- `assignments[]`：按岗位顺序 `manager → production → release → promo → live → booking`，逐个写明在岗员工姓名 + 职责（例：`巡演与周边总监 · 王XX：自动筹办巡演（按号召力选场馆场次）+ 自动上新/补货周边`）。
- `plan[]`：经营方针、自动企划开/关、发片排期、公关/粉丝经济、巡演周边、商务通告 6 条默认打法。
- 一次交接里**没有在岗员工的岗位不写**（比如没招宣传总监就只写有的岗），不虚构。

### 2.2 触发点
| 场景 | source | 行为 |
|---|---|---|
| 旧存档读档 / 推进（`healStuckProjects`） | `migrate` | `staffAutoV` 没置 1 的旧档：置 1、`autoTour=true`，把在岗能接的所有 `manual` 艺人一次性交接（一次性迁移，之后不再重复） |
| 新签 / 回签 | `sign` | 先 `assignNewArtistAgent` 派空闲经纪人，再交接；`ok` 提示「已自动交给员工代管…员工安排已放进总览待你过目」 |
| 招新员工 | `hire` | `hireStaffAction` 成功后调用 `takeoverAllManualArtists`，返回提示「已顺手把 N 位手动经营的艺人交给团队代管…」 |
| 员工复岗 | `enable` | `toggleStaffEnabled(id, true)` 后调用 `takeoverAllManualArtists` |
| 一键托管 | `autopilot` | `setMasterAutopilot(true)`：每名原来 `manual` 且没企划的艺人 → `balanced` + `autoProduce` + 交接单（`force:true`，没员工也记一份） |
| 没有任何在岗员工 | — | 不交接（`needsStaffTakeover=false`），保持老板亲管；一旦招人 / 复岗立刻补交接 |

### 2.3 老板过目
- `pendingTakeovers(s)`：现役旗下、`staffTakeover` 存在且 `seen=false` 的艺人（按交接周倒序）。
- 总览页待办：最多显示 3 条明细 + 1 条汇总（还有 N 份）；点「看安排」→ 直接打开该艺人档案 → 概览与经营。
- 艺人档案「📋 员工代管安排」卡：金色边框 + 「待老板过目」chip；点「✅ 已过目」→ `markTakeoverSeenAction` → `seen=true`、`seenAbsWeek=当前周`、总览待办立即消失；卡片保留，改绿色「已过目 · 第 N 周」chip。
- 改回手动经营：`setArtistPolicy(d,id,'manual')` 会自动 `autoProduce=false` + `clearTakeover()`（撤回交接单）；`setArtistAutoProduce(false)` 且 policy 为 manual 时也会撤回。

### 2.4 与现有自动化的关系（全部复用，不另写一套）
- `autoTourPass`（sim.ts）：`autoTour && roleEnabled('live')` + `policy` 非 manual/recover + 体力 ≥42、压力 ≤78、距上轮巡演 ≥78 周 … → 自动排巡演，每周最多起一轮。
- `autoMerchPass`（extras.ts）：`roleEnabled('live')` + `policy` 非 manual/recover → 每 8 周自动上新一款周边（最多 6 条健康在售线）。
- `autoProducePass`（sim.ts）：`autoProduce && roleEnabled('production')` + `policy` 非 manual → 自动立项（单曲 / EP / 专辑由制作主管在预算内决定）。
- `autoReleasePass`（sim.ts）：`roleEnabled('release')` → 自动筹备发行、电台预热与后续单曲。
- `staffFanEconomyPass`（staffautopilot.ts，r1020）：`roleEnabled('promo')` + 有在岗宣传总监 → 自动反黑 / 开会员 / 每周内容 / 限定掉落 / 应援冲榜 / 战斗粉打投，受周预算上限约束。
- 结论：**只要员工在岗 + 艺人是自动方针，以上全部自动跑**；老板不再需要逐项点公关、粉丝经济、巡演、周边。

---

## 3. 厂牌财报（`src/game/imprintfinance.ts` + `src/ui/ImprintFinancePanel.tsx`）

### 3.1 归属规则
- 作品 / 巡演 / 周边 / 粉丝经济的归属统一取 `imprintIdForArtist(s, artistId)`：
  1. 先在现役 `s.artists` 找艺人，再在 `s.alumni` 找（离队歌手的作品、巡演、周边、会员收入仍归原厂牌）；
  2. `artist.imprintId` 指向有效厂牌 → 归该厂牌；
  3. 缺省 / 指向已不存在的厂牌 → 归主厂牌（`isMain`）。
- 「每个厂牌」= `s.imprints` 全部（主厂牌 + 最多 4 个子厂牌），选中的子厂牌只统计自己名下艺人的项目，**不串账**（测试 E9 验证主厂牌不混入子厂牌收入）。

### 3.2 收入 / 成本口径
| 业务线 | 收入 | 直接成本 | 利润 |
|---|---|---|---|
| 💿 作品（唱片 / 单曲） | `release.history[].revenue` 按 `h.year` 汇总 | `h.revenue − h.profit` | `h.profit` |
| 🎫 巡演 | `tour.weeklyLog[].companyRevenue` 按 `w.year` 汇总 | `companyRevenue − companyProfit` | `companyProfit` |
| 🎽 周边 | `merch.history[].revenue` 按 `h.year` 汇总 | `h.units × m.unitCost` | 收入 − 成本 |
| 💎 粉丝经济 | 会员 `membership.weeklyLog[].net`（公司分成）+ 限定掉落 `companyRevenue` + VIP 体验 `companyRevenue` | 限定掉落 / VIP 体验 `companyRevenue − profit`；会员为净额成本 0 | 对应 `profit` / `net` |

口径说明（面板底部原文写明）：
- **只算能直接归属到厂牌的项目**：商务通告 / 代言 / 音乐同步 / 曲库并购 / 总部租金薪资等**不分摊**到厂牌，所以各厂牌利润相加会低于公司「详细财报」净利（差额就是未分摊部分）。
- 会员订阅游戏内只保留最近 26 周日志，更早年份的会员收入不会出现在厂牌年度账里。
- 粉丝众筹（全有或全无）没有把公司分成写进记录，暂不计入。
- 旧存档没有逐周 `release.history` 记录的作品，用 `totalRevenue` 兜底（有则计入发行年）。

### 3.3 面板内容（公司 → 总部与团队 → 厂牌财报）
1. **厂牌切换条**：每个厂牌一颗按钮（主厂牌标「主」），显示直接利润，未开张显示「暂无营收」。
2. **KPI 四格**：厂牌（定位 / 成立年 / 主理人）、旗下现役艺人（组数 + 名单）、台账覆盖（年份数 / 起止）、当前查看（期数 · 作品数 / 巡演数 / 周边线数）。
3. **厂牌损益**：全部年份 + 最近 12 个有记录年份的期数按钮；KPI（总收入 / 总成本 / 直接经营利润 / 利润率 / 覆盖倍数）；业务线 4 行表 + 合计行；收入构成条形图。
4. **厂牌年度台账**：最近 15 个有记录年份，列：年份 / 总收入 / 总成本 / 直接利润 / 利润率 / 作品收入 / 巡演收入 / 周边收入 / 粉丝经济 / 作品·巡演·周边线计数；点某年 → 切换上方损益与下方明细；底部合计行。
5. **厂牌作品盈亏排行**：Top 15，作品 / 艺人 / 单曲或专辑 / 收入 / 直接成本 / 利润 / 利润率，点击行 → 打开作品独立页。
6. **厂牌艺人贡献**：按收入排序，状态（现役旗下 / 已离队）、收入 / 成本 / 利润 / 收入占比。

---

## 4. 验证

### 4.1 类型检查
- `npx tsc --noEmit`：通过（0 error）。

### 4.2 新增验收测试 `scripts/r1021test.ts`（`node scripts/quicktest-run.mjs r1021test`）

| 组 | 覆盖 | 结果 |
|---|---|---|
| A1–A14 | 新档默认值（`autoTour=true`、`staffAutoV=1`）；旧存档迁移（`staffAutoV` 缺失 / `autoTour=false`）→ 自动接管、`migrate` 交接单含在岗岗位与打法、自动派经纪人、总览待办、`markTakeoverSeenAction` 清待办、幂等、改回手动经营撤回、员工复岗 `enable` 再接管、手动 + 关自动企划撤回 | 全过 |
| B1–B5 | 签约：老板直管不满 3 组也**优先派空闲经纪人**；自动交接 `sign` 交接单含经纪人；总览可见 | 全过 |
| C0–C2 | 没员工不交接；招人 `hireStaffAction` 顺手交接 `hire` 交接单、返回文案含「位手动经营的艺人」 | 全过 |
| D1–D2 | 一键托管 `autopilot` 交接单 + `balanced` + `autoProduce` + `autoTour` 保持开 | 全过 |
| E1–E11 | 厂牌财报：缺省 `imprintId` 归主厂牌；子厂牌总收入 **63,600** / 总成本 **39,250** / 直接利润 **24,350** / 利润率 38.29%；四线拆分（作品 20,000/13,000、巡演 40,000/25,000、周边 2,000/500、粉丝 1,600/750）；年度拆分 `[2005: 11,600/4,350, 2004: 52,000/20,000]`；作品排行 20,000/7,000；艺人贡献 63,600；主厂牌不串账；现役名单与计数 | 全过 |
| F1–F3 | 全员工（经纪 / 巡演周边 / 制作 / 发行 / 宣传在岗）+ 新签代管艺人跑 60 周：不崩；交接单仍在、方针仍 `balanced`；制作主管自动立项（60 周内产出 8 个企划） | 全过 |

输出：`✅ r1021 全部通过`。

### 4.3 回归
| 测试 | 结果 |
|---|---|
| `r1020test`（歌手榜 / 预警 / 过气 / 荣誉 / 财务大会 / 员工自动 / 司龄涨星） | ALL PASS |
| `r1005test`（对手单曲写实校准 3 种子中位） | 19 PASS / 0 FAIL |
| `quicktest` | 通过（exit 0） |
| `fintest` | 通过（exit 0） |

---

## 5. 改动文件清单

新增：
- `src/game/staffhandover.ts`（员工代管交接：`onDutyTakeoverStaff / isStaffManaged / needsStaffTakeover / findFreeAgent / assignNewArtistAgent / buildAssignments / applyStaffTakeover / takeoverAllManualArtists / markTakeoverSeen / pendingTakeovers / clearTakeover / takeoverHeadline / TAKEOVER_SOURCE_LABEL`）
- `src/game/imprintfinance.ts`（`imprintIdForArtist / buildImprintFinances / imprintFinanceById`）
- `src/ui/ImprintFinancePanel.tsx`（厂牌财报面板）
- `scripts/r1021test.ts`（验收测试）
- `docs/R1021_STAFF_TAKEOVER_AND_IMPRINT_FINANCE.md`（本文件）

修改：
- `src/game/types.ts`：新增 `StaffTakeover` 接口、`Artist.staffTakeover?`、`AutomationSettings.staffAutoV?`
- `src/game/actions.ts`：`signArtistAction` / `resignAlumniAction`（优先派空闲经纪人 + 自动交接）、`hireStaffAction`（招人接管）、`toggleStaffEnabled`（复岗接管）、`setMasterAutopilot`（托管交接单）、`setArtistPolicy`（手动经营 = 撤回交接单 + 关自动企划）、`setArtistAutoProduce`（手动 + 关自动企划撤回）、新增 `markTakeoverSeenAction`
- `src/game/sim.ts`：新档 `autoTour: true`、`staffAutoV: 1`；`healStuckProjects` 旧档一次性迁移
- `src/ui/pages/Company.tsx`：新增「厂牌财报」子页签 + 团队页 / 子厂牌页 / 自动化页文案更新（自动巡演默认开启、员工代管说明）
- `src/ui/pages/Dashboard.tsx`：总览待办新增「待你过目的员工代管安排」
- `src/ui/ArtistModal.tsx`：「📋 员工代管安排」卡片 + 「✅ 已过目」按钮

---

## 6. 构建与交付

- 桌面端：`tsc --noEmit && vite build` → `node scripts/package.cjs` → `release/Encore-win32-x64` → 压缩 `release/Encore-win32-x64-r1021.zip`
- iPad 端：push main 触发 GitHub Actions `ios-unsigned.yml` → 下载 `Encore-unsigned-ipa` → 解压为 `release/Encore-unsigned-ipa-r1021/Encore-unsigned.ipa`（时间戳改为本地北京时间）
- 校验：桌面端 `resources/dist/assets/index-*.js` 与 IPA 内 `Payload/.../assets/index-*.js` SHA256 一致