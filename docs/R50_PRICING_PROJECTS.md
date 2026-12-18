# r50：全品类企划化 + 发行前定价（上线后锁定）

> 起因：玩家反馈——「作品定价不应该是发布前定嘛？包括 mv 合集这些乱七八糟的都是企划啊。」  
> 问题不在单点，而在发行流程不统一：一边是单曲/专辑在筹备向导里定价，另一边是发行后「定价与版本」页签还能随意「应用新定价」；精选集 / 厂牌合辑、特别版本、影像作品（MV 合集 / 纪录片 / 现场精选）、巡演现场 DVD、豪华版衍生混音单曲又散落在作品页的发行后操作或小弹窗里，一键按默认价定档、无法在发行前设价，也不出现在统一企划列表里。

## 一、核心原则

1. **所有独立发行的作品都是「企划」**：单曲 / 专辑 / EP / 合集、精选集、厂牌合辑、特别版本（豪华版 / 现场版 / 周年纪念版）、影像作品（MV 合集 / 现场精选 / 纪录片）、巡演现场 DVD、混音专辑、豪华版衍生混音单曲。
2. **定价只在发行前定**：发行格式、售价、版本配置（官网 D2C / 签名版 / 限量编号版）、渠道、发行地区、流媒体、宣传自动投放、MV 预拍都在企划的「发行方案」里确定；提交后定档下周（或按提前攒货周数）发行。
3. **正式上线后锁定**：作品 `launched === true` 后，定价、格式、渠道与版本配置全部锁定，`updateReleaseOptionsAction` 直接拒绝；发行档案的「🏷️ 发行方案 / 定价」页签改为只读并显示锁定标记。发行后只做宣传投放、特别企划、营销活动与「打折」促销（打折是营销手段，不改作品定价）。
4. **定档也是企划，可统一查看 / 调整 / 取消**：`release.launched === false` 的发行方案统一显示在制作企划 → ✅ 待发行 → 「📅 已定档待上线企划」；上线前可点「查看 / 调整方案」调整定价与版本配置（或取消定档企划回滚），上线后立即锁定并移入 📀 已发行。

## 二、引擎改动

### 1) 上线后定价与版本配置锁定（`actions.ts` `updateReleaseOptionsAction`）
- `rel.launched === true` 时任何修改直接返回失败：`作品已经正式发行：定价、格式、渠道与版本配置在发行前已经锁定，发行后不可修改。促销可用特别企划里的「打折」或营销活动。`
- `rel.launched === false`（已定档未上线）时仍允许调整 `prices / formats / distChannels / webStore / signedEdition / limitedEdition`，并返回提示「仅限正式发行前；上线后定价与版本配置将锁定」。

### 2) 所有品类接受发行方案 `ReleaseConfig`
`ReleaseConfig`（`releases.ts`）继续承载 `formats / prices / streaming / salesPlan / limited / distChannels / webStore / signedEdition / limitedEdition / overseasRegions / explicitLevel / campaignAuto / campaignLevels / initialPressingQty / prepWeeks / reorderMult / plannedMvs`。此前只有项目型单曲/专辑/EP/合集/混音/现场读取它，r50 把其余独立发行也全部接通：

| 品类 | 入口函数 | r50 接入的发行方案字段 |
|---|---|---|
| 精选集 / 厂牌合辑 | `createCompilationRelease`（`releaseCompilationAction` 已支持 `cfg`） | `streaming`、`webStore`、`signedEdition`、`limitedEdition`、`distChannels`、`overseasRegions`（精选集补上）、`campaignAuto/levels`、`explicitLevel`、`pressing` 计划（`applyPressingPlan`） |
| 特别版本（豪华版 / 现场版 / 周年纪念版） | `createEditionRelease`（`releaseEditionAction(originalId, type, cfg)`） | `streaming`、`webStore`、`signedEdition`、`limitedEdition`、`distChannels`、`overseasRegions`、`campaignAuto/levels`、`explicitLevel`、`pressing` 计划；原有 `formats/prices/cover` 保持 |
| 影像作品（MV 合集 / 现场精选 / 纪录片） | `releaseVideoWork(d, rng, artistId, vtype, { title, tier, extras, cfg })`（`releaseVideoWorkAction` 同步扩展 `opts.cfg`） | 影像碟定价 `cfg.prices.cdvd`（默认 $20 × 通胀档）、`webStore`、`signedEdition`、`limitedEdition`、`distChannels`、`overseasRegions`、`campaignAuto/levels`；格式固定影像碟 `cdvd`、`streaming:false`、`explicitLevel:'clean'` |
| 巡演现场 DVD | `releaseTourDvd(d, rng, tourId, { title, tier, extras, cfg })`（`releaseTourDvdAction` 同步扩展 `opts.cfg`） | 同上（默认价格 $24 × 通胀档），仍必须由已收官巡演的真实录制场衍生，保持 `tour.dvdReleased` 占用标记 |
| 豪华版衍生混音单曲 | `createDeluxeRemixSingle(s, rng, deluxeId, bonusIndex?, cfg)`（`deluxeRemixSingleAction(d, deluxeId, bonusIndex?, cfg)`） | `formats`、`prices`、`streaming`、`salesPlan`（wide/radio_first/withheld → `onSale`）、`limited`、`cover`、`webStore`、`signedEdition`、`limitedEdition`、`distChannels`、`overseasRegions`（缺省沿用豪华版）、`campaignAuto/levels`、`explicitLevel` |
| 项目型单曲 / 专辑 / EP / 合集 / 混音 / 现场 | `createSingleRelease` / `createAlbumRelease`（原有） | 新增：单曲发行方案也支持 `plannedMvs` 预拍官方 MV（与专辑同一机制 `normalizePlannedMvs → plannedMvsCost → applyPlannedMvsConfig → applyPlannedMvsOnLaunch`，发行当周同步上线）。`applyPlannedMvsOnLaunch` 对单曲预拍官方 MV 同步写入 `rel.mvPlan.officialReleased / officialTier / officialQuality / style / views`，且 `releaseOfficialMv` 额外检查 `mvList` 中已有官方 MV——发行后不会在「MV 与宣传」里重复出现「未发正式 MV」而再花一次钱；`releaseLyricVideo` 也会因 `officialReleased` 被拒 |

所有新参数均为可选且缺省行为保持原样（旧测试/旧存档/自动托管兼容）。

### 3) 已定档发行企划统一取消：`cancelScheduledRelease(s, releaseId)` / `cancelScheduledReleaseAction`
- 已 `launched` 的作品拒绝：`作品已经正式发行：不能取消定档（定价与版本配置已锁定）`。
- 未上线发行方案从 `s.releases` 移除并回滚关联状态：
  - **单曲方案**：清除曲目 `singleReleaseId`；若是单曲企划整体方案（`p.releaseId === rel.id` 如豪华版混音单曲）清 `p.releaseId` 并把 `released` 状态退回 `finished`；若是专辑/EP 的未上线先行曲（`singleRole === 'pre'`）则 `preSinglesReleased - 1`（不低于 0），专辑方案不受影响。
  - **专辑 / EP 整体方案**（非特别版本、非合辑、非影像）：同一企划下尚未上线的先行曲 / 后续曲方案一并撤回（解除曲目 `singleReleaseId`、归还先行曲计数），企划 `releaseId` 清除、`status` 退回 `finished`，回到「待发行」可重新改定价后再筹备；已上线的先行单曲保留不动。
  - **豪华版衍生混音单曲**：清除对应的新单曲企划 `releaseId` 与曲目 `singleReleaseId`；从原豪华版的 `deluxeRemixSingles` 中移除并同步移除 `deluxeRemixIndexes` 的同一槽位，释放该附加曲目以便重新企划。
  - **巡演现场 DVD**：把对应巡演的 `tour.dvdReleased` 重置为 `false`，可重新选档位与定价。
  - **影像作品 / 精选集 / 厂牌合辑**：只撤回发行方案（无关联制作项目需回滚）。
- 已投入的录制 / 制作 / 预拍费用不退回（与未上线取消企划的规则一致）；所有取消都会写入新闻与提示。

### 4) 预览与既有逻辑的配合
- 制作企划页分类改为按主导发行 Release 的 `launched` 判断：已定档未上线的项目不再出现在「已发行」里，而是统一由 `s.releases.filter(r => !r.launched)` 在「待发行 → 已定档待上线企划」渲染；正式上线后自动移入「已发行」。
- 手动新建 / 取消定档后的项目会回到「待发行」项目列表，可重新打开筹备向导改定价与方案。

## 三、界面改动

### 1) 制作企划页（`Studio.tsx`）
- 页头说明与「制作要诀」更新为 r50 口径：**所有作品都是企划，发行前定价、上线后定价与版本锁定；未上线的企划与定档方案都可取消。**
- 右侧新增 **「🧩 企划工坊」** 卡片（全品类企划入口）：`📀 艺人精选集`、`🏢 厂牌合辑`、`✨ 特别版本企划`、`📼 影像作品企划`、`🎥 现场 DVD 企划`、`🎛️ 混音专辑`，每个按钮带流程提示，打开对应企划弹窗（内容 + 发行方案定价 → 定档）。
- 「✅ 待发行」标签在最上方新增 **「📅 已定档待上线企划（n 个）」** 区块：
  - 卡片展示封面、标题、艺人、类型徽标（单曲 / 先行单曲 / 后续打单曲 / 专辑 / EP / 精选集 / 厂牌合辑 / 豪华版 / 现场版 / 周年纪念版 / 影像作品 / 巡演现场 DVD / 混音专辑）、上线倒计时、版本配置徽标（官网 D2C / 签名版 / 限量编号版）、`🎬 预拍 MV ×n`、**定价（按格式精确到小数，如 `CD+DVD $27.5`）**、发行地区范围与「发行方案已在企划里确定；上线前可改、上线后锁定」说明。
  - 操作：`📋 查看 / 调整方案（上线前）`（打开发行档案）与 `🗑️ 取消定档企划`（确认后撤回未上线方案）。
  - 「待发行」标签计数 = 待筹备项目 + 已定档发行企划；`initFilter` 在没有录制中项目时优先展示待发行（含已定档）。
- 新增 `fmtPrice`（`components.tsx`）：单价显示保留小数（不再用四舍五入到整美元的 `fmtMoney` 显示定价 / 建议价 / 成本）；已定档卡片定价、定价页签、发行方案面板统一使用。

### 2) 发行向导与发行档案（`ReleaseParts.tsx`）
- **单曲也支持 MV 预拍企划**：`ReleaseWizardModal` 的「🎬 MV 预拍企划（可选）」不再只对专辑显示——单曲模式展示当前选中曲目一行（勾选 + 风格 + 预算档位），`cfg.plannedMvs` 按当前模式（专辑=所有勾选曲目 / 单曲=当前曲目）提交；费用随方案结算，发行当周同步上线。底部说明改为「单曲与专辑都可以在发行前预拍官方 MV；未预拍的单曲发行后可在作品页走歌词版先导 → 正式 MV，专辑曲目可随时补拍」。
- 发行向导底部提示与方案摘要更新为 r50：定价 / 格式 / 版本 / 地区 / MV 预拍发行前确定，提交后定档，上线后锁定；精选集等从企划工坊筹备。
- **发行档案（`ReleaseDetailModal`）**：
  - 未上线（已定档）时顶部显示 `⏳ 已定档企划` 提示条：说明上线前仍可调整定价与版本配置、上线后立即锁定，并提供 `🗑️ 取消定档企划` 按钮。
  - 已上线时显示 `🔒 本作已正式发行：定价、格式与版本配置已在发行前确定并锁定，不可改价；促销请用特别企划「打折」与营销活动`。
  - 「🏷️ 发行方案 / 定价」页签重写：上线前表单可编辑（定价输入、定价预测师、应用按钮、版本配置复选框）并明示「正式发行前可改；上线后锁定」；**上线后全部只读**——显示锁定标题、各格式建议价 / 成本 / 发行定价、版本配置状态徽标（已开启 / 已推出 / 未推出）、渠道 / 流媒体 / 歌词尺度 / 折扣说明，不再有价格输入与「应用新定价」按钮。
  - 财务页签建议改为「定价在发行前筹备向导 / 企划里定好；上线后价格与版本锁定，促销用特别企划 → 打折与营销活动」；`Work.tsx` / `ArtistEra.tsx` 按钮文案从「操盘台（… / 调价）」改为「发行档案（投放 / 特别企划 / 营销 / 数据）」。
  - 弹窗副标题补全品类：影像作品 / 巡演现场 DVD / 混音专辑 / EP 不再一律显示「专辑」。

### 3) 新文件 `PlanModals.tsx`：统一发行方案面板 + 全品类企划弹窗
- **`ReleasePlanState` / `initReleasePlanState` / `planStateToConfig` / `ReleasePlanPanel`**：可复用发行方案面板，包含 `💿 发行格式与定价`（格式多选、建议价、单份成本、小数精确价格输入、定价预测师）、`🎁 版本配置与发行渠道`（流媒体开关、官网 D2C、签名版、限量编号版、自动投放开关、歌词尺度、三类零售渠道复选）、`🌍 发行地区与版本规格`（仅美国 / 按口味推荐 / 全球 + 7 地区逐个切换）。支持影像作品模式（格式锁定影像碟、关闭流媒体与歌词尺度）。
- **`CompilationModal`（精选集 / 厂牌合辑）** 重做为两步企划：① 选类型 / 艺人 / 标题 / 曲目（保留最低首数、制作费、日本卖气预测、多碟提示）→ `下一步：定发行方案（定价 / 格式）`；② 摘要 + `ReleasePlanPanel` → `✓ 定档发行《…》`（带完整 `cfg` 调 `releaseCompilationAction`）。切换步骤可返回改曲目。
- **`EditionModal`（特别版本企划）** 重做：可从企划工坊无参数打开（列出已正式发行的专辑 / EP 下拉选择）或从作品页带 `originalReleaseId` 打开；三步展示：原专辑选择 → 三个版本卡片（费用与 `canCreateEdition` 原因，点击选择并初始化按规格预估的定价面板）→ `ReleasePlanPanel` → `✓ 定档发行《…》`（完整 `cfg` 调 `releaseEditionAction`）。
- **`VideoWorkModal`（影像作品企划，新增）**：选择艺人、作品类型（MV 合集 / 现场精选 / 纪录片，条件不满足时展示原因并禁用）、制作档位（3 档）、附加内容（4 项）、标题 + 预估制作费；再加 `ReleasePlanPanel`（影像碟定价 / 版本配置 / 渠道 / 地区）→ `✓ 定档发行影像作品企划`（`cfg` 调 `releaseVideoWorkAction`）。
- **`TourDvdPlanModal`（巡演现场 DVD 企划，新增）**：选择已收官巡演（列出已发行 / 未选录制场状态）、展示录制场当晚评分 / 上座 / 姿态与预计影像质量、制作档位 / 附加内容 / 标题；加 `ReleasePlanPanel` → `✓ 定档发行现场 DVD 企划`；未选录制场的巡演提示到巡演历史补选。
- **`DeluxeRemixModal`（豪华版衍生混音单曲企划，新增）**：列出豪华版附加曲目（已衍生占用标记）、选择一首待衍生曲目 + `ReleasePlanPanel` → `✓ 定档发行混音单曲企划`（`cfg` 调 `deluxeRemixSingleAction`）；取消定档后占用释放可重新企划。
- 全部弹窗在提交成功后关闭并打开发行档案（已定档状态提示 + 可继续调整或取消定档）。

### 4) 作品运营面板清理（`WorkExtras.tsx`）
- 移除「📀 影像 DVD」子页签及其中嵌在发行后操作里的影像作品一键表单（类型 / 档位 / 附加内容 / 标题→默认价发行）；改为在单曲 MV 页签与专辑「再版衍生」页签提供 `📼 打开影像作品企划` / `🎥 巡演现场 DVD 企划` 按钮（进入正式企划弹窗，含发行方案与定价）。专辑「再版衍生」仍保留 Remaster / 纪念版（并入原版的版本谱系操作）、封面、豪华版混音单曲入口（改为打开企划弹窗）。
- `TourDvdButton`（巡演历史行内）改为：未选录制场时先补选录制场，随后自动打开「现场 DVD 企划」弹窗；已选录制场直接显示 `📀 筹备现场 DVD 企划（定价 / 定档）` 按钮；已发行后显示绿色徽标（取消定档后自动恢复可筹备）。
- 面板标题/注释更新为「发行后宣传与运营」，不再把特别版本、影像作品、现场 DVD、混音单曲等独立发行物混在发行后操作里。

### 5) 规则百科与文档（`Menu.tsx` / README / 本文档）
- 单曲先行条目追加 r50 全品类企划化与发行前定价规则；MV 与影像作品条目改写为「MV 是宣传物料（发行向导可预拍官方 MV）；影像作品 / 现场 DVD 是独立企划，从企划工坊筹备并走发行方案」；现场 DVD、豪华版混音单曲条目改为企划弹窗 + 发行前定价表述；冲榜工具箱顶部提示改为「r50 作品怎么发（所有作品都是企划）」。

## 四、兼容性与旧存档

- `ReleaseConfig` 新参数全部可选，旧测试调用（不传 cfg）行为不变：`releaseEditionAction(d, origId, type, {})`、`deluxeRemixSingleAction(d, deluxeId, idx)`、`releaseTourDvdAction(d, tourId, { tier, extras })`、`releaseVideoWorkAction(d, artistId, type, { tier })`、`releaseCompilationAction(d, params)` 都按原默认方案正常定档。
- 旧存档中已正式上线的作品：读取后定价与版本配置只读展示且锁定；已定档未上线的发行记录自动出现在「已定档待上线企划」列表（可查看方案或取消定档）；旧存档中已存在的影像作品 / 精选集 / 特别版本不受影响，只读/可取消未上线。
- 长测脚本 `scripts/longtest.ts` 的 `release:options` 覆盖项更新为验证「上线后锁定被拒 + 克隆退回未上线可改」。
- 自动托管 / 回归企划 / 日本连发等自动流程继续以默认发行方案创建发行并在上线后锁定定价，不受影响。

## 五、验证结果

（详细数字见 README r50 段落；均为最终代码实测）
- 新增 `scripts/r50test.ts`：**25 项断言全过**（发行后定价/版本锁定与上线前可改、单曲方案预拍 MV 上线同步并写入 `mvPlan.officialReleased` 防止发行后重复发正式 MV / 歌词版先导、精选集/厂牌合辑/豪华版/影像作品/巡演现场 DVD/豪华版混音单曲带 cfg 定档与上线锁定、取消定档企划回滚：单曲 / 专辑+未上线先行曲 / 豪华版附加曲目占用释放与可重新衍生 / 现场 DVD 释放巡演标记、重复衍生拒绝、旧接口默认配置向后兼容）。
- 全量既有回归与 40 年 / 35 年早期 / 15 年托管长测、Electron UI 端到端巡检、Windows 打包、iOS 同步与云端构建、GitHub Pages 在线 PWA 部署结果见 README r50 段落。
