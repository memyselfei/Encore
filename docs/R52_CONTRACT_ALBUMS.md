# r52：合约年限 + 专辑张数承诺（专辑交齐前/后双向约束）+ r51 二次审计修复

> 版本：r52（iOS 工程 1.52.0 / build 52，`encore-shell-v52`，侧栏 `更新版 · 2026-12-21 · r52`）
> 本轮包含两部分：① 用户提出的新玩法「签约除年限外还约定专辑张数」；② r51 二次审计发现并修复的引擎口径问题，以及修复周事件逻辑时顺带发现并修掉的几个底层缺陷。

## 一、合约专辑承诺规则

### 1. 签约 / 续约约定张数
- **全约（360）/ 唱片约**：签约时必须约定「合约期内交付的原创录音室专辑张数」，最少 1 张（即使报价传 0 也强制为 1）。
- **经纪约 / 发行授权约**：不含录音室专辑义务，固定 0 张。
- 签约弹窗（`src/ui/modals.tsx`）新增「合约专辑张数（原创录音室专辑）」滑杆（1–max）+「按年限推荐（N 张）」「−1 张」「+1 张」快捷按钮；切换年限时自动同步推荐张数（`albumCommitmentForYears`：按年限 × 艺人层级/名气/年龄系数，0.45–0.9，至少 1 张）；经纪约/发行授权约显示 0 张说明。
- 接受度（`evaluateOffer`）：要求张数高于对方期望会扣分（超过对方可容忍范围后最多扣 22 分，并给出「合约要求 N 张专辑偏多」建议）；少要则每张 +0.8 分（最多 +4，提示「专辑承诺偏少」）。
- 签约/续约（手动、事件、自动、压价）都会写入 `albumsRequired / albumsDelivered = 0 / albumDeliveryReleaseIds = [] / overdueNotified = false`；新闻与提示明确写出承诺张数。
- 旧存档没有这些字段：`albumCommitmentOf` 安全降级为 0 张（无承诺、不追溯、不拦截），旧约到期正常离队；旧约续约后按新规写入新承诺；旧约不能「谈判追加」。

### 2. 什么算「交付一张合约专辑」（`countsTowardAlbumCommitment` / `recordAlbumDelivery`）
- **计入**：原创录音室专辑**首发**正式上线（`launchRelease` 内登记）——
  - `project.type === 'album'`（≥8 首；不足 8 首会被判定为 EP，不计入）；
  - 非现场专辑（`variant !== 'live'`）、非混音专辑（`variant !== 'remix'`）；
  - 非特别版本（`release.editionType`）、非精选/合辑（`release.compilation`）、非 DVD/影像（`category !== 'dvd'`）、`release.kind === 'album'`；
  - **专辑合集企划（r48+ 玩家标准路径）同样计入**：`collection: true` 的专辑合集要求其中「非旧作新收（无 `fromReleaseId`）」的新录原创曲目**超过半数**；用旧单曲「旧作新收」拼出的合集拼盘不计入。标准非合集原创专辑（AI 制作主管/旧存档路径）直接计入。
- **不计入**：现场专辑、混音专辑、精选集、厂牌合辑、再版/豪华/纪念版、巡演 DVD / 影像作品、单曲、EP，以及旧作新收过半的合集拼盘。
- **幂等**：`albumDeliveryReleaseIds` 记录已登记计入的发行 ID；同一发行重复登记不会超计，交齐后多余专辑不再累加（`delivered` 上限为 `required`）。
- 上线时发布交付新闻：未交齐 → `💿 艺人 交付合约专辑《…》（d/r 张）`；刚好交齐 → `📝 艺人 已交齐合约专辑承诺（d/r 张）`，并说明「剩余合约期只能非录音活动」或（若年限也已到）「将在近期离队」。
- 交付进度在 UI 可见：旗下艺人卡片 chip（`💿 合约专辑 d/r` / `✅ 专辑已交齐 d/r` / `⏳ 欠专辑 X 张`）、艺人完整档案「合约与版权」页、签约/续约条款文案。

### 3. 专辑交齐、年限未到（`exhausted`）
- 剩余合约期只能安排**巡演、现场演出、商务通告、周边、现场专辑/DVD、旧作再版**等非录音活动。
- 不能再开启任何**新录音企划**：`contractRecordingBlocker` 统一拦截 `createProject`（单曲/EP/专辑/混音）、`createAlbumCollection`、`recordUnitSingle`（任一限定组合成员被拦即拒绝）；AI 自动立项 `autoProducePass` 同样跳过。
- 解禁路径（二选一）：
  1. **谈判追加 1 张专辑承诺**（`negotiateExtraAlbumsAction`）：支付 `extraAlbumNegotiationCost`（随名气/死忠/忠诚浮动），`albumsRequired + 1`、`albumsDelivered` 保持、`exhausted` 解除、恢复录音；快乐 +3、忠诚 +4。边界：欠专辑未交齐 / 年限已到 / 旧约无承诺 / 经纪约或发行约 / 快乐<28 或忠诚<22 / 现金不足均拒绝。
  2. **续签新约**（`renewArtistAction`、续约事件、自动续约）：重置承诺并清零交付进度。
- 已有发行计划/已录完待发行的作品仍可照常发行（不算新录音企划）。

### 4. 年限到了、专辑没交齐（`overdue`）
- **不能单方面解约，也不自动离队**：
  - `buyoutArtistAction` 公司主动有偿解约被 `contractExitBlocker` 拒绝；
  - 事件 `artistLeave` 未带 `waivedAlbums: true` 时被拒（发出「合约仍未履行完毕」新闻），艺人留队；
  - 隐退 Farewell 巡演被拒（`forecastTour` / `createTour`）；正在举行 Farewell 巡演的艺人不可续约（`renewArtistAction` 拒绝），`autoRenewOrPrompt` 跳过其续约逻辑；巡演收官 `finishTour` 若仍欠专辑也会阻止隐退并留队，避免借隐退绕开专辑义务；
  - 到期兜底（艺人周循环）只在 `left <= 0` 时离队；`autoRenewOrPrompt` 对欠专辑且年限已到的艺人**不自动离队、不自动续约**，首次发「年限已到但仍欠 N 张」新闻并标记 `overdueNotified`。
- **到期谈判事件 `contract_album_overdue`**（`autoRenewOrPrompt`）：
  - 选项 a：续签新约（扣预付、年限延长、承诺重置为新条款并清零交付进度）；
  - 选项 b：谈判豁免剩余张数并解约（`albumWaiverPrice` 计入公司收入，`artistLeave.waivedAlbums = true` 放行）；
  - 选项 c：暂不处理，继续履行（30 周冷却后再提醒，不叠加多个事件）；
  - 生成该事件时会清理该艺人过期的普通 `contract_renewal` 提醒，避免重复弹出；任何续签 / 豁免 / 离队路径都会清理该艺人的 `contract_renewal` 与 `contract_album_overdue` 待决事件。
- **谈判豁免 action**（`negotiateContractWaiverAction`）：只要还欠专辑（无论是否已到期）即可在艺人档案「合约与版权」页发起，入账 `albumWaiverPrice` 后立即解约；无剩余义务时拒绝。
- **艺人主动赎买事件**（`buildBuyout`）：赎买金自动加入未完成专辑补偿 `albumWaiverPrice`，事件文案与选项提示标明「含未完成专辑补偿」，选项效果带 `waivedAlbums: true`，接受后正常离队。
- 欠专辑到期/未到期时，艺人仍可正常录音履约（`contractRecordingBlocker` 对 overdue 返回 null），交齐最后一张后若年限已过则进入「近期离队」，下次推进按正常到期离队。

### 5. UI 入口
- **签约弹窗**：专辑张数滑杆 + 推荐/±1 按钮 + 规则说明；类型切换为经纪约/发行授权约时隐藏滑杆并显示 0 张说明。
- **旗下艺人卡片**：合约专辑进度 chip（`💿 合约专辑 d/r` / `✅ 专辑已交齐 d/r` / `⏳ 欠专辑 X 张`，带 title 说明）。
- **艺人完整档案**：
  - 概览：`为 TA 开启新企划` 按钮在合约录音被拦时禁用并带 title；合约页概览行显示 `已交付 d / 共 r 张原创录音室专辑 · 还欠 X 张`；
  - 未交齐 / 交齐未到期提示条；
  - 「🤝 合约专辑谈判」卡片：已交齐但年限未到 → 追加 1 张谈判费用 + 按钮；仍欠专辑 → 豁免补偿金 + 「谈判豁免 N 张并解约」按钮（带 confirm）；
  - 续约卡片显示新合约专辑承诺张数，并按是否欠专辑调整说明；
  - 欠专辑时赎买卡片替换为拦截说明（不再提供「查看解约选项」）。
- **制作企划页**：当所有艺人被合约拦截时，显示「当前没有可以开启录音企划的艺人」提示条（列出前 3 位原因）；`新建专辑 / EP`、`录一首新歌`、`混音专辑` 按钮禁用并带原因 title；`录一首新歌` 自动选中首位可录音艺人；`AlbumPickerModal` 的艺人选项/新建按钮按 `contractRecordingBlocker` 禁用与说明。
- **企划向导 / 回归企划弹窗**：艺人选择卡片标注 `⛔ 合约不可开启录音企划`，摘要区与提交按钮按 `contractRecordingBlocker` 拦截；回归企划的单曲候选只列未打单曲目（r51 口径）。
- **规则百科（菜单 → 合约页签）**：新增「📀 合约专辑承诺（r52 新增）」完整说明。

### 6. 核心文件
- `src/game/contracts.ts`（新增）：`albumCommitmentOf`、`albumCommitmentForYears`、`isContractAlbumProject`、`countsTowardAlbumCommitment`、`recordAlbumDelivery`、`contractRecordingBlocker`、`contractExitBlocker`、`albumWaiverPrice`、`extraAlbumNegotiationCost`。
- `src/game/types.ts`：`ArtistContract` 新增可选 `albumsRequired / albumsDelivered / albumDeliveryReleaseIds / overdueNotified`；`ScoutCandidate.demands.albums?`；`EventEffect.artistLeave.waivedAlbums?`。
- `src/game/artists.ts`、`src/game/actions.ts`、`src/game/releases.ts`、`src/game/projects.ts`、`src/game/sim.ts`、`src/game/events.ts`、`src/game/units.ts`、`src/game/tours.ts`。
- UI：`src/ui/modals.tsx`、`src/ui/ArtistModal.tsx`、`src/ui/pages/Roster.tsx`、`src/ui/pages/Studio.tsx`、`src/ui/pages/Tours.tsx`、`src/ui/wizards.tsx`、`src/ui/Menu.tsx`。

## 二、r51 二次审计修复

1. **回归企划执行器 `executeEraPlans`（`src/game/sim.ts`）**：
   - 专辑记录缺失（`releaseId` 找不到 Release）→ `albumDone = true` 并标注「专辑发行记录缺失，已取消排期」；
   - 专辑已定档但未上线（`releaseId` 指向未 `launched` 的 Release）→ 专辑日顺延一周（「专辑已定档，等待正式上线」），后续单曲排期同步顺延（「专辑已定档但尚未上线，后续单曲顺延」），不提前发单曲；
   - 现场专辑不走回归企划自动发行（`albumDone = true`，标注「现场专辑不走回归企划自动发行」），单曲排期永久取消（「现场专辑不可拆单曲」）；
   - 单曲排期统一用 `isTrackSingled`（`singleReleaseId` / `fromReleaseId` / 同企划已有单曲 Release），已打单/旧作新收/历史单曲直接取消并标注；
   - 专辑正式上线后仍可按期自动创建 `singleRole='promo'` 的后续单曲。
2. **日本连发作品池 `japanWorkPool`（`src/game/japanplan.ts`）**：单曲统一 `isTrackSingled`；已定档未上线的专辑不列专辑也不列先行/后续单曲；已上线专辑未打单曲目列为「后续单曲」；现场专辑只列「待发行现场专辑」永不拆单曲。
3. **市场打法失败回滚（`src/game/marketplays.ts`）**：`applyPlayEffect` 返回 `{ ok, message, outcome, error }`；`global_head_to_head` / `jp_best_of_showdown` 无对撞对手、`global_album_cut` 找不到企划/无可追加曲目/追加单曲失败（`createSingleRelease` 失败）都返回失败。`applyMarketPlay` 在状态校验阶段失败不扣费；若执行阶段失败则完整回滚现金、公司/作品成本、`used` 次数与冷却，不写历史、不写新闻、不触发版本通胀反噬。`marketPlayStatus` 的 `extraRequirement` 同步补齐对应前置校验。
4. **专辑后续打单入口统一**：`src/game/projects.ts` 新增 `albumPromoProject(s, rel)`（`kind==='album'`、`launched`、非 `editionType`/`compilation`/`dvd`、企划 `releaseId === rel.id`、排除 `variant==='live'`）；Studio 的 `albumPromoReady` 与 Work 页 `promoProject` / `promoEligible` 共用该口径。
5. **全 UI 已打单口径统一**：Studio 初始筛选/待发行判断/单曲发单按钮/制作日志发单、ArtistEra 单曲筹备按钮、Dashboard 待办、Japan 连发单曲 chip、ReleaseParts 已发行判定/模式排除等全部改用 `isTrackSingled`，兼容历史存档缺 `singleReleaseId` 的情况。
6. **Farewell 巡演与续约漏洞**：见上文第 4 节（欠专辑禁隐退、隐退巡演期间禁续约、自动续约跳过隐退巡演艺人、收官仍欠专辑则阻止隐退）。

## 三、顺带修复的底层缺陷

1. **常规周事件长期不触发（`src/game/events.ts` `eligibleArtists`）**：
   - 原代码 `s.artists.filter((a) => !a.rehab || a.rehab.kind === 'jail' ? false : true)` 因三元表达式优先级写反，实际返回的是「正在非入狱休养中的艺人」，所有健康艺人都被排除在 `active` 之外——赎买、挖角、丑闻、乐队内讧、公益、灵感爆发、粉丝来信等常规艺人事件以及后续公司事件基本从不触发。
   - 修复为 `s.artists.filter((a) => !a.rehab)`（休养/治疗/服刑中的艺人仍不参与常规周事件）。长测中艺人主动赎买事件、长测「每回合处理待决事件」逻辑随之真实生效（长测显式买断覆盖改用 0 专辑承诺的经纪约；长测对 `buyout_request` 选拒绝、对 `contract_album_overdue` 选暂不处理，避免中途放走核心艺人）。
2. **0 值冷却失效（`src/game/sim.ts` / `src/game/events.ts`）**：`artist.cooldowns['renewPromptAbs'] && ... < 30` 在冷却记录为 0（开局第一周创建事件）时因 0 为假值而失效，导致欠专辑提醒事件每周重复生成。改为 `!= null` 判断；`events.ts` 的 `can()` 冷却判断同样改为 `!= null`。
3. **艺人离队清理不完整**：`applyEffects artistLeave` 与 `leaveArtistInternal` 原本只放弃 `recording` 状态的企划，已录完未发行的 `finished` 企划会变成无法处理的孤儿；现同时把 `recording` 与 `finished`（未发行）企划置为 `abandoned`，已发行的 `released` 作品保留为厂牌曲库档案。离队（事件、豁免、巡演隐退、到期）都会清理该艺人的 `contract_renewal` / `contract_album_overdue` 待决事件。

## 四、测试与验证

- **新增 `scripts/r52test.ts`：75 项断言全过（R52 ALL PASS）**，覆盖：
  - A：签约期望张数（全约/唱片约 ≥1，经纪/发行 0）、按年限推荐、接受度「少要加分/多要扣分」与建议、唱片约 3 张写入、全约 0 张强制 1、经纪约传张数记 0、经纪约不可追加承诺；
  - B1：原创录音室专辑上线交付 1/2、重复登记幂等、非计入清单（现场/混音/EP/单曲/旧作新收过半合集/豪华再版/精选/DVD/单曲发行）、正面口径（标准专辑/全为新歌合集/3 旧+5 新合集）、第二张上线交齐 2/2 进入已交齐、录音拦截 5 类新企划（单曲/EP/专辑/混音/合集）全拒、仍可巡演、无剩余义务不可豁免、追加谈判边界（状态低/现金不足/成功/重复追加）与费用、追加后恢复录音、**玩家标准路径「录 8 首新歌 → 新建专辑合集 → 收歌 → 整体发行」上线计入交付并再次交齐 3/3**；
  - B2：欠专辑状态识别、主动买断被拒、`artistLeave` 被拒并写新闻、隐退 Farewell 被拒、`waivedAlbums` 放行、谈判豁免 action 入账 `albumWaiverPrice` 并清理待决事件；
  - B3：3 位欠专辑到期艺人全部留队 + 新闻 + `overdueNotified` + 各 1 个 `contract_album_overdue` 事件（无重复普通续约提醒）；选项 c 暂不处理（承诺不变、冷却生效、事件消费）；选项 b 豁免解约入账事件内金额；选项 a 续签扣预付、年限延长、承诺重置、清理其他待决事件；冷却 30 周不重复不叠加、艺人始终留队、满 30 周再次提醒；
  - B4：到期前 `contract_renewal` 事件文案（还欠 2 张、年限到了也不能解约、续签重置、选项 c 改为先履行）；选项 a / 压价成功选项 b 均写入新承诺、清零交付/登记、清理其他待决合约事件；
  - B5：自动续约（托管 + autoRenew）写入新承诺、清零交付与登记、延长年限、新闻；
  - B6：艺人主动赎买事件文案含未完成 2 张专辑补偿、选项 a 入账含补偿、`waivedAlbums=true`，接受后现金入账且艺人离队进 alumni；
  - B7：旧存档缺字段按 0、不拦截、不追溯不写字段、旧约不可追加、旧约到期正常离队、旧约续约写入新承诺；
  - B8：限定组合单曲录制对「专辑已交齐」成员与「经纪约」成员拦截、恢复正常后可录；隐退巡演期间不能续约；
  - B9：`executeEraPlans` 五项（已定档未上线专辑日/后续单曲顺延、三种已打单取消、现场专辑不自动发专+取消单曲、发行记录缺失取消排期、已上线后自动发 `promo` 后续单曲）；
  - B10：`japanWorkPool` 七项（未定档专辑+先行曲、已打单/旧作新收/历史 release 剔除、先行曲满 3、已定档未上线不列、已上线列后续单曲、现场专辑不拆单曲、单曲企划历史 release 去重）；
  - B11：市场打法无对手状态拦截不扣费不写状态；执行阶段失败（`global_album_cut` 遇经纪约）完整回滚现金/成本/used/冷却/历史/新闻；恢复正常后成功扣费与生成待发行单曲；
  - B12：`albumPromoProject` 9 种排除 + EP 原企划通过。
- **类型检查**：`tsc --noEmit` 通过（0 错误）。
- **既有回归脚本 36 个 + r52test 共 37 个全部 exit 0**：r48test / r49test / r50test / r51test / r46–r42 / r41–r36 / r31–r29 / r18 / status_test / unittest / retentiontest / featuretest / realismtest / stress_test / simtest / playtest / quicktest / negot_test / covertest / fmttest / palatetest / chartstest / clubtest / fintest / japantest / rivaltest / regiontest。
  - 说明：`r49test` 与 `r51test` 的热度阈值断言因恢复周事件后随机序列变化而略有浮动（周结算先按留存率衰减再结算后续单曲 +6 / 旧曲回温），已按实际结算顺序放宽 1–3 点阈值（核心加成数值、销量 boost、流媒体倍率与状态断言不变）；`retentiontest` 原依赖 `advanceWeeksAuto` 一路跑到 112 周，现在会按设计停在待决事件上，改为显式推进 112 周并清空待决事件；`longtest` 的买断覆盖改用经纪约（符合 r52 欠专辑不可买断规则），其事件处理对赎买选拒绝、对欠专辑谈判选暂不处理。
- **长测**：
  - `longtest 1990 40 390`（1990→2030，2080 周）：**Coverage 196/196、Anomalies none、LONG TEST PASS**；平均 `advanceWeek` 33.27ms，303 发行 / 271 企划 / 12,577 历史总榜 / 3,114 位对手艺人 / 20 轮巡演 / 60 奖项。
  - `longtest 1958 35 389 partial`（1958→1993，1820 周）：**LONG TEST PASS**，Coverage 157/196（仅年代未到的曲风与玩法未覆盖），Anomalies none；364 发行 / 208 企划 / 17 轮巡演。
  - `autolong 1995 15 395`（1995→2010，780 周）：**AUTO LONG PASS**，Anomalies none；自动企划 10 个（10 张专辑/EP + 10 首单曲 + 10 首先行曲），21 轮巡演全部完成，40 条周边线售罄 240 万件，15 个年榜 + 2 个十年榜归档；平均 `advanceWeek` 21.74ms。注：托管艺人在交齐合约专辑承诺后会按新规停止自动进棚（等待续约 / 追加承诺），因此自动发片数量少于旧版，属于规则预期行为。
- **Electron UI 端到端巡检**（`audit-r52-ui.cjs`，连跑两次覆盖不同随机新人与年限）：
  - 创立 1991 新公司 → 侧栏 `更新版 · 2026-12-21 · r52` → 星探谈判弹窗：专辑张数滑杆（`+1`/`−1`/`按年限推荐` 数值正确）、规则说明、切经纪约显示 0 张说明且无滑杆 → 降为 1 张后签约成功；
  - 旗下艺人卡片 chip `💿 合约专辑 0/1` → 完整档案「合约与版权」：承诺行（已交付 0/共 1 张·还欠 1 张）、规则说明、合约谈判卡片（豁免按钮）、赎买被拦（无「查看解约选项」）、续约条款显示新合约专辑承诺；
  - 真实玩家流程：录 8 首新歌 → 新建专辑合集 `R52 Album` → 收进 8 首（8/24，专辑判定）→ 筹备发行定档 → 推进 1 周上线：已发行专辑卡片保留 `🎵 选曲打单（后续单曲 · 剩 8 首）`；制作企划显示「当前没有可以开启录音企划的艺人」提示条且 `新建专辑 / EP`、`录一首新歌`、`混音专辑` 均禁用并带「合约专辑承诺已完成（1/1 张）」title；名册 chip 变 `✅ 专辑已交齐 1/1`；概览「为 TA 开启新企划」禁用；合约页显示已交齐提示与「追加 1 张谈判费用」；
  - 点击「谈判追加 1 张专辑承诺」→ 承诺变 `已交付 1 / 共 2 张…还欠 1 张`、豁免按钮出现、追加按钮消失、概览开启新企划恢复可用、制作企划「录一首新歌」恢复可用、提示条消失、名册 chip `💿 合约专辑 1/2`；
  - 点击「谈判豁免 1 张并解约」→ 确认后艺人离队、名册为空（0 张艺人卡 + 还没有签约艺人）、总览工作台新闻出现「谈判豁免剩余 1 张专辑义务并解约」；
  - 全程 **0 控制台错误、0 死按钮、0 NaN**。
- **打包与冒烟**：
  - `release/Encore-win32-x64`：209 文件 / 2,200,086,846 B（**2,098.2 MB**），bundle `assets/index-CRnQc7zu.js`（**2,203,482 B**）+ `assets/index-tvWiSF5U.css`（**73,693 B**），`resources/dist/sw.js` 为 `encore-shell-v52`；
  - 打包 exe 冒烟（`cdp-r52.mjs`）：加载 `./assets/index-CRnQc7zu.js`，进入新公司后侧栏显示 `更新版 · 2026-12-21 · r52`，r46 / r48 / r49 / r50 / r51 / r52 功能文案全部为 true；
  - iOS 工程 `App.xcodeproj`：`MARKETING_VERSION = 1.52.0`、`CURRENT_PROJECT_VERSION = 52`，`ios/App/App/public/` 已同步 `index-CRnQc7zu.js` + `index-tvWiSF5U.css` 并清除旧 bundle。
