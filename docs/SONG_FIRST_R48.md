# r48 单曲先行工作流：每首歌单独录制 → 再决定发单曲 / 收进专辑 / 放入曲库

> 起因：玩家反馈「制作企划里单曲标题写的是 holiday，点进筹备单曲发行却变成另一首歌 Let's Pretend the Boardwalk」；随后明确希望换一个更顺的思路——**每首歌都要单独录制，录完再决定是发单曲还是发专辑；这个 era 不要的曲就放入曲库**。

## 一、思路与总览

把原来「先选单曲 / EP / 专辑，再在企划里边录边出歌」的制作流程，改成以**单首歌**为单位的单曲先行工作流：

```
🎙️ 录一首新歌（单曲企划，逐首录制、逐首计费）
        │  录制 1–2 周完成，歌名 = 企划标题 = 主曲目名
        ▼
✅ 待发行 · 已录完的歌曲（由你逐首决定去向）
        ├─ 💿 发单曲（筹备单曲发行 → 单曲发行）
        ├─ 📀 收进专辑…（收进已有 专辑/EP 合集，或新建一张专辑/EP 并收进）
        │         └─ 专辑/EP 企划只是「歌单合集」：不自动录歌、无周成本、不收费
        │              · 可继续「收进已录歌曲 / 从曲库收歌」、改专辑名、精修母带
        │              · 凑齐后 💿 筹备专辑发行（可整体发行，也可先挑一首作为先行单曲）
        └─ 🗄️ 放入曲库（不需要 / 这个 era 用不上的歌：留待以后从曲库收进专辑，或用于精选集 / 厂牌合辑）
```

- **歌名统一**：单曲企划（一首歌的录制单元）里你填的歌名就是这首歌的曲名——企划标题、主曲目名、筹备发行与发行标题三处统一；改歌名（制作日志）、改作品名（作品页）都会同步；旧存档首次读取自动统一旧版错位的单曲名（玩家当前 `holiday` 存档即自动修复）。
- **旧流程兼容**：既有引擎动作、自动托管（`autoProducePass` 等）、回归企划（EraPlanModal）与旧存档里的「边录边收 / 开放录制」专辑企划仍保留可用；新 UI 只把「录一首新歌 + 专辑合集」作为主流程入口（混音专辑继续沿用旧流程，因为它是重混已发行旧作）。

## 二、数据模型（全部可选、旧存档兼容）

| 位置 | 字段 | 说明 |
|---|---|---|
| `Project`（`types.ts`） | `collection?: boolean` | 新版「专辑 / EP 合集企划」：每首歌单独录好后收进来；不自动录歌、无录制周成本、无前期制作费。旧式专辑 `collection` 为 undefined，行为完全不变。 |
| `VaultTrack`（`types.ts`） | `theme?: string` | 独立录制的歌曲放入曲库时保留主题（其余字段沿用：标题、曲风、质/钩、时长、备注、制作人、火花、来源企划、入库年等）。 |

- **已录完待定的歌曲** = `type === 'single' && status === 'finished' && tracks[0] 存在 && 未发单曲`（`isRecordedSongProject` / `recordedSongsOf`，`projects.ts`）。这类企划本身就是「这首歌的录制档案」：包含歌名、流派、主题、制作人、录音棚、制作方式、脏标、封面、词曲署名/分账、预录 Remix 版、火花与质量/抓耳。
- **收进专辑** 时把 `Track` 对象从原单曲企划移进合集专辑（保留 `title / quality / hook / durationSec / note / genre / producerId / producerName / spark / feat` 等全部字段），清空并从 `s.projects` 移除原单曲企划；专辑累计 `totalCost` 加上原录制成本，第一首歌决定专辑 `genre / theme`，整体性按平均合并，`mastered` 重置为未精修。
- **放入曲库** 时写入 `s.songVault`（`VaultTrack`），并从 `s.projects` 移除原单曲企划。

## 三、核心逻辑（`projects.ts` / `actions.ts` / `releases.ts` / `sim.ts`）

### 1) 录一首歌与命名统一

- `ProjectWizardModal`（`wizards.tsx`）的「录制内容」只保留 **🎙️ 录制一首歌**（`type: 'single'`）与 1980 年后的 **🎛️ 混音专辑**；原 EP / 专辑 / 现场专辑选项从向导移除（现场专辑仍在巡演录制场制作；旧式边录边收专辑仅保留给旧存档与自动托管）。单曲标题栏文案改为「歌名（留空自动生成；之后也可在制作日志 / 作品页改名，单曲名会统一同步）」，启动按钮为「🎙️ 开始录制这首歌」。
- `finalizeProject`：单曲企划的第 1 首（唯一）曲目显式使用 `project.title` 作为曲名（不再随机成另一首歌；不填歌名时自动生成的企划名同样成为曲名）；**不改变**原有单曲质量/抓耳加成（不额外给 `isTitle` +2/+2）。
- `renameProjectTrack`：单曲企划改歌名时同步 `project.title`、主曲目名、预录 Remix 版标题（`主曲名 (Style)`）与已发单曲标题。
- `updateReleaseMetaAction`：作品页改单曲作品名时同步主曲目名、企划标题与预录 Remix 版标题。
- `healStuckProjects`（`sim.ts`，幂等）：旧存档单曲企划标题与主曲目名不一致时——
  - 未发行且 `notes` 中无「→《当前曲名》」改名记录 → 以老板在企划里填的标题为准，同步主曲目名与预录 Remix 标题（玩家当前 `holiday` 存档走此分支）；
  - 已发行，或玩家手动改过曲目名 → 以主曲目名（发行名）为准回写企划标题，保留玩家亲定曲名、不改动已发行榜单标题。

### 2) 录完去向 A：💿 发单曲

- 已录完的歌曲卡片提供「💿 发单曲（筹备单曲发行）」→ 既有 `ReleaseWizardModal`（单曲模式）→ `releaseSingleAction / createSingleRelease`；发行标题 = 企划标题 = 主曲目名。
- 单曲发行后该歌离开「待发行」进入「已发行」；企划标题仍与作品页标题同步（改作品名三处联动）。已发行单曲不能再被收进专辑或放入曲库（明确提示）。

### 3) 录完去向 B：📀 收进专辑 / EP 企划

- **新建专辑 / EP 合集**（Studio 顶部「📀 新建专辑 / EP」）：`createAlbumCollection` 建空壳 `collection: true` 企划——`status: 'finished'`、0 首、`weeksTotal: 0`、不扣现金、不自动录歌、无周成本；`weeklyCost` 仅作为精修母带计费基准（`1,800 × 通胀`）；`trackCount: 0`、`cohesion: 80`、`mastered: false`。专辑名留空时 `genAlbumTitle` 自动生成。经纪约艺人没有唱片发行权，不能建专辑。
- **收进已有 / 新建并收进**：
  - `addRecordedSongToAlbum(s, songProjectId, albumProjectId)`：校验源为未发行已录歌曲、目标为同艺人且未发行的 `collection` 企划、未达上限；移出并移除原单曲企划（不消耗 RNG），`trackNo` 顺延；保留歌曲全部字段；`target.totalCost += source.totalCost`；第一首时写入 `genre/theme`；整体性 `clamp(round((旧整体性×(n−1) + 源整体性)/n), 55, 97)`；`mastered = false`；写入专辑日志（含原主题、原单独录制成本）。
  - `createAlbumAndAddSongAction`：原子地新建合集并收进（失败则移除刚建的空专辑回滚）。
  - 约束与错误提示：源已发行 →「已经作为单曲发行，不能再收进专辑」；目标非合集 → 仅新版合集支持；跨艺人 →「只能收进同一位艺人的专辑企划」；已发行/不可编辑 → 拒绝；上限 **24 首**（`COLLECTION_ALBUM_MAX_TRACKS`）。
- **合集专辑卡片的操作**（`Studio.tsx`）：
  - 「🎼 收进歌曲 / 从曲库收歌（n 首）」打开 `ShelfPickerModal`（见下）；
  - 「✏️ 改专辑名」→ `renameAlbumCollectionAction`（空名/同名/已定档拒绝）；
  - 「✨ 精修母带」→ 既有 `masterProjectAction`（全部曲目质量 +4、整体性 +3；收进新歌会重置未精修，可再次统一精修）；
  - 曲目徽标预览（`n. 曲名 · 曲风 · 质/钩`）；「📖 制作日志与曲目」查看日志与曲目、改曲目名、移出到曲库（≥2 首时可移出单曲；歌曲移出后进入曲库）；
  - 「💿 筹备专辑发行（可先发先行曲）」→ 既有 `ReleaseWizardModal` 专辑模式：整体发行或先挑歌作为先行单曲（`singleRole: 'pre'`）；空专辑禁用按钮并提示先收歌；`createAlbumRelease` 增加空合集守卫（「专辑里还没有歌曲：先把已录好的歌曲收进这张专辑，再筹备发行」）；预测看板 `forecastProjectRelease` 克隆后同样走该逻辑。
- **收进/从曲库收歌弹窗 `ShelfPickerModal`**：左栏列出该艺人所有待发行已录歌曲（标题/曲风/主题/质钩/投入/制作人/火花/录制年），点「📀 收进《专辑》」→ `addRecordedSongToAlbumAction`；右栏列出 `artistVaultTracks(s, artistId)` 曲库歌曲（显示来源、主题、制作人、火花、入库年、收歌费 `vaultReclaimCost` ≈ $300 档），点「🗄️ 从曲库收进（$）」→ 既有 `addVaultTrackToProjectAction`（重制排期费；合集专辑收歌后会重置 `mastered=false`）。
- **没建过专辑也能一步收进**：在歌曲卡片点「📀 收进专辑…」打开 `AlbumPickerModal`——列出现有合集（显示类型、已收首数、累计投入、曲目列表，点「📀 收进这张专辑」）；下方可直接填规格（专辑/EP）与专辑名，点「📀 新建专辑并收进《歌名》」一步完成。

### 4) 录完去向 C：🗄️ 放入曲库

- `moveRecordedSongToVault(s, songProjectId)`：校验为未发行已录歌曲；把主曲目转换成 `VaultTrack`（保留标题、曲风、质/钩、时长、备注、制作人、火花、来源企划标题、入库年、主题）；写入 `s.songVault`；清空并移除原单曲企划；不收费；提示中给出重制排期费金额。
- 曲库歌曲之后可用于：
  - 任意同艺人合集专辑的「从曲库收歌」（`addVaultTrackToProjectAction`，收费 `vaultReclaimCost`，保留制作人/火花/主题，计入专辑累计投入，重置未精修）；
  - 精选集（≥8 首）或厂牌合辑（≥6 首）——既有 `vaultTracksForArtist` 逻辑已支持；
  - 在合集专辑制作日志里「移出到曲库」可把已收进专辑但后来觉得不合拍的歌退回曲库（曲目重新编号、整体性 +1、进度清零）。
- 曲库面板（Studio 右栏）文案更新：说明已录完但不要的歌在「待发行」点「放入曲库」、专辑里不合拍的歌在日志点「移出到曲库」，并说明如何重新收进专辑/精选集。

### 5) 其他同步

- **制作企划页**（`Studio.tsx`）：页头说明改为单曲先行；按钮为「📀 新建专辑 / EP」「🎙️ 录一首新歌」；「✅ 待发行」分两段——「🎙️ 已录完的歌曲（逐首决定去向）」与「📀 专辑 / EP 企划（把已录歌曲收进来）」；有歌/有专辑时的空态提示、录制中歌曲提示、单曲卡片「歌曲：《…》」/ 专辑卡片「主打候选：《…》」；卡片按钮按类型呈现（单曲：发单曲 / 收进专辑… / 放入曲库；合集专辑：收进歌曲·从曲库收歌 / 改专辑名 / 筹备专辑发行；旧式专辑：保留原收歌/加录、收歌/加录 modal、回归企划等）；**单曲卡片的「回归企划」入口移除**（旧引擎对 single 项目本就会清空 eraPlan，此前按钮是无效入口）；合集专辑也不显示回归企划入口；混音专辑 / 旧存档旧式专辑仍可用回归企划。
- **制作企划页侧栏**「制作要诀」新增「单曲先行（r48）」条目并更新母带/专辑合集/回归企划说明。
- **规则百科**（`Menu.tsx`）：世界/新系统页签把「专辑多曲风、慢慢攒歌与火花」改写为「🎙️ 单曲先行工作流（r48 重做制作与专辑流程）」完整规则；冲榜工具箱页签顶部新增「💡 r48 录完歌后怎么发」说明。
- **测试与自动托管兼容**：既有动作（`createProjectAction`、`releaseSingleAction`、`releaseAlbumAction`、`addTrackToProjectAction`、`collectTrackToProjectAction`、`removeTrackToVaultAction`、`addVaultTrackToProjectAction`、`masterProjectAction` 等）签名与旧行为全部保留；自动托管继续使用旧流程且无回归；`addVaultTrackToProjectAction` 对 `collection` 专辑允许收歌并重置未精修。

## 四、验证结果

- **新增 `scripts/r48test.ts`：32 项断言全过**，覆盖：
  - 录一首新歌（单曲企划）：歌名 `holiday` → 录制完成企划标题 = 主曲目名 = `holiday`、预录 Remix 标题同步、进入待定歌曲池；录制中不算已录完；改歌名三处同步；决定发单曲后发行标题统一、离开待定池、上线结榜；作品页改作品名同步发行/企划/主曲目/预录 Remix 标题；不填歌名自动统一；
  - 新建空专辑合集：`collection`、0 首、不扣现金、0 周、不自动录歌；空合集不能筹备发行（提示先收歌）；录两首收进已有专辑（原单曲企划消失、歌曲字段与封面保留、累计投入合并、整体性平均、曲目顺延）；跨艺人拒绝且不改状态；一步「新建 EP 并收进」；已发单曲拒绝收进专辑/放入曲库；克隆状态验证 24 首上限拒绝；精修母带扣费/全部曲目 +4/整体性 +3，再收新歌重置未精修且新歌保持原质量；改专辑名（空名拒绝）；发行预测正常；合集整体发行（标题 = 专辑名、曲目全收）；已定档后再收歌/改名/精修均被拒；专辑上线结榜；合集 EP 先发先行单曲（`singleRole: 'pre'`）再整体发行；
  - 放入曲库：原单曲企划消失、曲库保留标题/曲风/主题/质钩/制作人/火花/来源/入库年；新建专辑自动命名；从曲库收歌扣重制排期费、曲库移出、字段保留、计入专辑投入；现金不足拒绝且曲库保留；合集专辑内「移出到曲库」曲目 -1、重新编号、曲库新增；
  - 旧存档迁移 4 项：未发行错位以企划标题为准（主曲目 + 预录 Remix 同步）、已发行错位回写企划标题且不改发行标题、玩家改名记录优先保留玩家曲名、重复 heal 幂等。
- **既有回归全过**：`r47test` 11、`r46test` 30、`rivaltest` 82、`r30test` 12、`r36test` 17、`r37test` 30、`r38test` 11、`r39test` 7、`r40test` 35、`r41test` 34、`r42test` 221、`featuretest`、`japantest`、`clubtest`、`realismtest`、`palatetest`、`r18test`、`r29test`、`r31test`、`unittest`、`status_test`、`chartstest`/`chartstest-run`、`regiontest-run`、`quicktest`–`quicktest6`、`simtest`、`playtest`、`fintest`、`retentiontest`、`stress_test` 全部 exit 0；`tsc --noEmit` 通过。
- **40 年长测**（1990→2030 seed 390）：覆盖 **196/196**、异常 0、PASS；平均 `advanceWeek` **46.76ms**；状态 67.72MB（stringify 526ms）；371 发行、342 企划、12,580 历史总榜、3,051 位对手艺人、60 奖项；玩家 No.1 单曲 12 条 / 专辑 123 条；最长非节日单曲在榜 48 周。
- **35 年早期开局长测**（1958→1993 seed 389 partial）：覆盖 157/196、异常 0、PASS；平均 33.16ms；状态 54.78MB（stringify 320ms）。
- **15 年一键托管长测**（1995→2010 seed 395）：98 个自动企划全部完成发行（68 张专辑/EP + 98 首单曲、68 首自动先行曲）、26 轮巡演全部完成、40 条周边线售罄 240 万件、异常 0、PASS；平均 33.01ms；现金 $4,760,667,857；奖项 35。
- **Electron UI 端到端巡检**：
  - 新增 `audit-r48-ui.cjs`（preview 新构建）：新游戏 → 作弊加钱 → 谈判签约艺人 → 制作企划页头显示单曲先行新流程 → 点「🎙️ 录一首新歌」验证向导为录一首歌模式并输入歌名 `holiday` 启动 → 作弊立即完成企划 → 推进 1 周 → 待发行：「已录完的歌曲」出现 `holiday` 与「发单曲 / 收进专辑 / 放入曲库」按钮、无回归企划入口；点「📀 收进专辑…」→ 新建专辑并收进 → 专辑卡片「My Era Album」出现并显示 `1. holiday`、操作按钮、空歌曲卡片消失；再录 `second song` → 收进已有专辑列表点「收进这张专辑」→ 专辑显示 `1. holiday / 2. second song`、已收 2/24；再录 `third unwanted song` → 点「🗄️ 放入曲库」→ 歌曲移出待定池并出现在右栏「艺人曲库」；专辑点「收进歌曲 / 从曲库收歌」→ 弹窗显示待发行歌曲与曲库两栏 → 点「从曲库收进」→ 曲库移除且专辑变 3/24（`3. third unwanted song`）；专辑点「筹备专辑发行」→ 发行向导弹出「筹备发行 · 专辑《My Era Album》」且含单曲/专辑切换；全程 **0 控制台错误、0 死按钮、0 NaN**。
  - `audit-r47-ui.cjs` 12 页 + 全部标签页 + 4 弹窗：0 控制台错误、0 死按钮、0 NaN/undefined；`audit-r46.cjs` 竞争公司专页：0 错误、随机 65 家（5/10/22/28）筛选/展开/详情/艺人弹窗正常。
- **打包与同步**：`release/Encore-win32-x64` ≈ 2,098.1 MB（209 文件），bundle `assets/index-DIS4tgQx.js`（2,100,110 B）+ `assets/index-C2eH59p5.css`（68,745 B）；打包 exe 冒烟 `hasR37Bundle/hasR46Copy/hasR47Copy/hasR48Copy` 全 true；iOS 工程 **1.48.0 (48)**，`ios/App/App/public` 已用 Node 24 `cap copy ios` 同步同一 bundle；`public/sw.js` `encore-shell-v48`；侧栏 **r48**。
