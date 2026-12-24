# r83 · 榜单与荣誉校准：Billboard 跨年榜期、多年度年榜、历史总榜全量与荣誉门槛

> 金曲年代 ENCORE 1.83.0 (83) · 2026-12-24  
> 本轮回应用户反馈：① 年榜成绩过了那年就没了；② 1989 年的歌在榜到 1991 年应显示三年年榜；③ 历史总榜只显示前 100 名；④ 第 101 名不应显示；⑤ 格莱美希望更苛刻；⑥ 离队后发不了精选；⑦ 招不到厂牌主理人。

---

## 一、Billboard 年榜到底怎么搞的？

### 1. 年榜是“榜期累计”，不是自然年、不是发行年

- **Billboard Year-End 是每年榜期（chart year）内每周榜单表现的累计**：Billboard 榜单负责人 Keith Caulfield 的说明是「把该榜年内所有单曲/专辑的周表现加总，再排序」；不是看单周最高名次，而是看**全年持续表现**（长红可以压过短暂夺冠；2021 年 Dua Lipa《Levitating》没拿过周冠却拿下年度 Hot 100 第一）。
- **榜期约 52 周，通常跨年且截止于 10–11 月**：
  - 2025 年榜：2024-10-26 至 2025-10-18 的周榜（Lady Gaga & Bruno Mars《Die With a Smile》2024-08 发行，拿下 2025 年度 Hot 100 冠军，在榜 60 周 / Top 10 51 周）。
  - 2026 年榜：2025-10-25 至 2026-10-17 的周榜（Morgan Wallen《I'm the Problem》2025-05 发行：2025 年榜 #2，12 周冠军计入 2025 榜期；2026 年榜 #1，其余 2 周冠军计入 2026 榜期——同一张专辑连续两年进入年榜）。
  - 2023 年榜：2022-11-19 至 2023-10-21；更早的 1990 年榜为 1989-11-18 至 1990-11-17（Billboard 1990-12-22 年刊说明：按各榜独立的逆向点数系统累计）。
  - 历史上 Billboard 年榜编制期大致为“12 月第一周至次年 11 月最后一周”，SoundScan 后改为按资格期内销售/流媒体/电台累计；近年截止提前到 10 月中旬，以便 12 月发布年榜。
- **榜位数量**：Year-End Hot 100 Songs 固定 **100 首**；Year-End Billboard 200 Albums **200 张**。第 101 名单曲 / 第 201 名专辑不进年榜，也不应作为年榜荣誉显示。
- **永久可回看**：Billboard 官网年榜归档（`billboard.com/charts/year-end/{year}/...`）保留每一年年榜，不会因为进入新一年而消失。
- **年榜与发行年解耦**：只要作品在某一年榜期内有在榜周，就按该榜期的周表现计入该年榜。1989 年发行、在榜到 1991 年的单曲，会分别进入 1989 / 1990 / 1991 三年的年榜。

### 2. 旧版游戏为什么出现“70% 作品年榜消失”

- `buildYearArchive` 旧版只截取 **Top 40** 单曲/专辑；`workHonors` 只在 Top 40 归档中反查，所以实时年榜里显示第 41–100 名，一到年末归档就消失。
- 旧版年度累计按自然年 1–12 月重置，年末清空；`charts.years` 虽保留，但没有快照/跨年榜期机制，也不足以表达 Billboard 榜期。
- `Work.tsx` 顶部荣誉 chip 还误用了 `albumChartName` 显示单曲年榜名称。

---

## 二、r83 实装：Billboard 式年榜

### 1. 跨年榜期与快照（`yearend.ts` / `charts.ts` / `sim.ts`）

- 每年榜期 = **上年第 45 周 – 本年第 44 周（52 周）**；游戏开局首年只有第 1–44 周（44 周）。
  - 1989 榜期（开局 1989）：1989 W1–W44（44 周）
  - 1990 榜期：1989 W45 – 1990 W44（52 周）
  - 1991 榜期：1990 W45 – 1991 W44（52 周）
- 每周结算：
  - 第 45 周开始前：上一年榜期若无快照则补封存；清空年度累计，`accumulators.year` 切到下一年，`chartYearStartAbsWeek` 记当前周，`chartYearWeeks=1`。
  - 第 44 周累计完成后：`freezeYearEndSnapshot` 保存快照（`charts.yearEndSnapshots[year]`，含榜期 `period`、全部单曲/专辑候选）并保留到年末。
  - 年末 `processYearEnd`：按快照生成正式年榜（Top 100 单曲 / Top 200 专辑）与年度大奖、年度总结，写入 `charts.years[year]` 永久归档，删除快照。**年末不清空 45–52 周累计**——这 8 周已属于下一年的榜期。
  - 第 44 周末至年末公布前（45–52 周）：`yearEndView` 把上一年快照作为 `pending`（已截榜）展示，新榜期同时开始实时累计（`live`）。
- 年榜与年度大奖/格莱美候选：`awards.collectCandidates` 同样优先读取该年榜期快照，避免第 45 周切换后候选误用下一榜期数据。
- 旧存档迁移：`ensureYearEndSystem(s)` 在载入/推进时运行一次；若旧存档旧版 Top 40 年榜对应的周榜归档 `archiveUS` 仍在，按同一 Billboard 榜期重建 Top 100/200 并写入 `period`、`rebuilt=true`；若没有足够周榜则保留旧 Top 40 并标注 `legacy=true`（UI 提示）。

### 2. 截断与作品页多年年榜

- `YEAR_END_SINGLES_LIMIT = 100`，`YEAR_END_ALBUMS_LIMIT = 200`。
- `workHonors` 遍历全部已归档年份 + 已封存待公布年份 + 当前实时榜期，每年按 `yearEndView(s, year, rel.kind)` 查名次（已截断到 Top 100/200）：
  - 1989 年发行、在榜至 1991 年的单曲会得到 `1989 / 1990 / 1991` 三条年榜记录（旧版 Top 40 下第 61 名会全部消失）。
  - 单曲年度第 101 名、专辑年度第 201 名**不在返回列表内**，作品页不显示该年名次；实时年榜同样只展示到 Top 100 / Top 200。
  - `yearRanks` 带 `status: archived | pending | live` 与 `periodLabel`；作品页 chip 显示「（进行中）/（已截榜）」以及榜期 tooltip，并修正单曲年榜名称错误。
- 年榜 UI（`Charts.tsx`）：
  - 「📅 年榜」年份下拉列全部可选年份（已归档 / 已截榜 / 实时）；标题显示榜单大小（Top 100 或 Top 200）、状态与榜期；
  - 说明卡片解释 Billboard 式榜期、多年年榜、截断与永久归档；
  - 实时年榜页分开展示美国（跨年榜期、Top 100/200）与各地区（自然年、Top 20）；不再把第 101 名单曲显示进实时年榜。

### 3. 历史总榜完整展示

- `AllTimeCharts` 移除 `list.slice(0, 100)`：完整排序全部入榜歌曲（`allTimeSingles` 不裁剪）。
- 默认每页 100 首，提供「首页 / 上一页 / 下一页 / 末页 / 页码选择」；搜索框在**全部历史总榜**内匹配歌名 / 艺人 / 厂牌，显示命中数量与当前名次区间。
- 标题/说明改为「历史总榜 · 全部 N 首」与「完整展示全部上榜作品（每页 100 首，可搜索）」。

---

## 三、格莱美更苛刻（`awards.ts`）

### 现实依据

- 格莱美由 Recording Academy 投票会员两轮投票（首轮定提名、终审定获奖），评审是音乐创作者/制作人/工程师，不是大众投票或纯销量榜；作品需在资格期（如 68 届 2024-08-31–2025-08-30、69 届 2025-08-31–2026-08-28）发行，正式专辑至少 5 首不同曲目且 15 分钟以上；2027 起年度专辑“新录制内容”门槛由 75% 降至 66%，最佳新人报名次数由 3 增至 4 次但仍不得是已获提名者。
- 游戏保留简化后的 5 个格莱美奖项（年度专辑 / 年度制作 / 年度歌曲 / 最佳新人 / 最佳流派艺人）与 5 位提名，但门槛和学院偏好显著提高。

### 新门槛与投票权重

| 奖项 | 旧门槛 | r83 新门槛 |
|---|---|---|
| 年度专辑 | 口碑≥55、在榜≥1周或口碑≥75、≥5 首 | **口碑≥64**，且在榜≥2周或最高≤#30或口碑≥80、**≥6 首曲目** |
| 年度制作 | 口碑≥50、在榜≥1周或积分≥8或口碑≥72 | **口碑≥60**，且在榜≥2周或年度积分≥12或最高≤#30或口碑≥80 |
| 年度歌曲 | 口碑≥50、在榜≥2周或最高≤#40或口碑≥70 | **口碑≥62**，且在榜≥3周或最高≤#20或口碑≥82 |
| 最佳新人 | 口碑≥45、在榜≥1周或口碑≥62 | **口碑≥55**，且在榜≥2周或年度积分≥8或口碑≥78 |
| 最佳流派艺人 | 口碑≥50、积分≥3或在榜≥2周 | **口碑≥58**，且年度积分≥6或在榜≥4周 |

- **提名打分更偏学院口碑**：年度专辑 `口碑×0.68 + 成绩×0.32`（旧 0.62/0.38）；年度制作 `口碑×0.52 + 成绩×0.48`（旧 0.40/0.60）；年度歌曲 `口碑×0.72 + 成绩×0.28`（旧 0.66/0.34）；最佳新人 `口碑×0.50 + 成绩×0.40 + 人气×0.10`（旧 0.40/0.45/0.15）；最佳流派艺人 `口碑×0.56 + 成绩×0.44`（旧 0.48/0.52）；所有格莱美 PR 公关加成在提名阶段由 ×1.0 降为 ×0.8。
- **终审投票更偏学院口碑、更能爆冷**：`种子分×0.72 + 学院口碑×0.28 + 公关 1.5 + 随机 ±2.4`（旧 `0.86/0.14 + 2.6 + ±1.0`）；商业人气高但口碑不够的作品可能连提名都进不去，或终审被口碑更强的对手翻盘。
- 注：VMA（视觉/粉丝）与 AMA（商业人气）保持原逻辑，不套用格莱美苛刻门槛。

---

## 四、离队艺人可发精选集（修复）

- **原因**：`CompilationModal` 的艺人下拉只遍历 `s.artists`（现役艺人），`ReleasesPage`、`StudioPage` 的可发精选判断也只基于 `s.artists.length`；离队后艺人进入 `s.alumni`，即使 `canCreateGreatestHits` 已允许“母带仍归公司”的离队艺人、后端也允许发行，UI 上却选不到人。
- **修复**：
  - `releases.ts` 新增 `greatestHitsEligibleArtists(s)`：现役非经纪约艺人 + 离队但 `leftAbsWeek != null && mastersWithCompany` 的艺人；
  - `CompilationModal` 下拉改用该名单，选项标注「离队（母带归公司）」；`recArtist` 同时查现役与 `alumni`；
  - `ReleasesPage`、`StudioPage` 的按钮启用条件与默认艺人改用它；
  - `ArtistModal` 离队艺人档案底部新增「📀 发行精选集」按钮（仅母带归公司时显示）；
  - 离队且母带归艺人仍不可发、不出现在名单中。

---

## 四点五、重录旧作必须有本人完整 credit（修复）

- **问题**：`triggerWeeklyEvents` 的“前艺人重录旧作”只检查 `fame ≥ 48` 与 `writing ≥ 58 || genius`，没有核对旧专辑的词曲署名。即使专辑是枪手代写、外援词曲作者供稿或公司其他艺人代写（艺人本人没有完整 credit），也会触发“重录旧专辑夺回版权”。
- **修复**：`events.ts` 新增 `artistRerecordableAlbums(s, artistId)`：只有艺人已发行的原创录音室专辑（排除精选、现场、混音、豪华/纪念版等），且对应企划 `ghostWriter=false`、`credit.writerKind === 'artist'`（旧存档无 `credit` 时按默认歌手本人署名兼容；`buyout` 无 `writerKind` 视为外援），才计入可重录旧作。事件触发前必须至少有一张这样的旧专辑；事件文案点名这些“由本人完整包办词曲的旧专辑”，`hasHits` 也只统计可重录旧作。VMA/AMA、重录后的销量分流与 `rerecordedAbsWeek` 机制不变。
- **测试**：`r83test` 新增 2 项——外援代写 / 买断外援 / 枪手 / 公司其他艺人供稿的旧专辑全部不计入；本人完整词曲署名专辑与旧存档默认署名专辑计入。

---

## 五、厂牌主理人招聘保底（修复）

- **原因**：`generateStaffCandidates` 每 4 位候选人按加权抽岗位（经纪人 1.5、主理人 0.6/1.2、其余 8 类各 1）；未开子厂牌时主理人权重 0.6/10.1 ≈ 5.9%/人，4 人池里至少 1 位主理人的概率仅约 21.8%，默认刷新或 26 周自动换池时经常没有主理人，而创立子厂牌必须消耗一位「厂牌主理人」候选人。
- **修复**：厂牌数不足 5 个时，每次 4 人池随机挑一个槽位保底放「厂牌主理人」（`forcedRoles` 指定岗位时仍按传入顺序优先）；`StaffTab` 明确提示保底规则，保留「重点寻找：厂牌主理人」下拉。满 5 个厂牌后取消保底，恢复原随机权重。

---

## 六、验证记录

- `r83test`：**20 PASS / 0 FAIL**（榜期/截断/三年年榜/第 101 与 201 名/第 44 周快照/第 45 周切换/年末不清空 45–52 周/旧存档 Top 40 重建/迁移幂等/离队精选/主理人保底与 forcedRoles 优先/重录旧作 credit 门槛）。
- `tsc --noEmit` 通过；全部快测 **66 / 66 PASS**（含 `r83test` 20 PASS）；三项长测全部 PASS（`longtest 1990 40 390`：2080 周、Coverage 195/195、Anomalies none；`longtest 1958 35 389 partial` PASS；`autolong 1995 15 395` PASS）。
- 构建 `vite build` 通过（`index-BiYLOQ28.js` / `index-C1eQz7zZ.css`）；UI 巡检 **28 / 28 PASS**、console 0 error；iPad 适配巡检 **ERRORS 0**；Windows 打包 `release/Encore-win32-x64` **209 文件 / 2098.9 MB**；打包 exe CDP 冒烟通过（`hasR83Copy=true`、`hasR82Copy..R52Copy=true`、`swV83=true`、`versionOk=true`、Electron IPC 字符串存档往返正常）。
- CI：GitHub Pages `51611988264` success；自动 iOS `51611988153` cancelled；手动 iOS `51612047671` success（步骤 5 Build web assets / 6 Sync Capacitor / 7 xcodebuild / 8 Package unsigned .ipa / 9 Upload artifact 全 success）。
- 线上校验：https://memyselfei.github.io/Encore/ 引用 `assets/index-BiYLOQ28.js` + `assets/index-C1eQz7zZ.css`，SW `encore-shell-v83`（旧 v82 已不存在）；线上 JS（2,944,692 B）/ CSS（78,278 B）SHA256 与本地 `dist` 一致；`check-online-r83` **30 / 30 PASS**。
- IPA：`release/Encore-unsigned-ipa-r83/Encore-unsigned.ipa`（38,830,184 B，SHA256 `A52762942D18AF542C001C5AD39DD972C56B2A520C9EF11860ABA040E94D91B3`），Bundle ID `com.encore.labelgame`、显示名「金曲年代」、版本 `1.83.0 (83)`、MinimumOSVersion 16.0；包内 `assets/index-BiYLOQ28.js` / `sw.js` 与本地 `dist`、`ios/App/App/public` 一致，r83 文案检查 27/27 通过。
- 提交：主体 `6b5bab6` → 远端 `e65d538`（main）；文档 `[skip ci]` 回填不触发新 CI。

---

## 七、参考来源

1. Billboard Explains: The Year-End Charts（2023-12-20） — https://www.billboard.com/music/music-news/billboard-explains-year-end-charts-1235562664/
2. Billboard：Morgan Wallen’s ‘I’m the Problem’ Is the Top Billboard 200 Album of 2026（2026-11-30） — https://www.billboard.com/music/chart-beat/morgan-wallen-im-the-problem-top-billboard-200-album-2026-1236387102/
3. Billboard：Lady Gaga & Bruno Mars’ ‘Die With a Smile’ 2025 Year-End Hot 100 No. 1（2025-12-09） — https://www.billboard.com/lists/lady-gaga-bruno-mars-2025-year-end-billboard-hot-100
4. Billboard 1990-12-22 Year In Music（World Radio History PDF） — https://www.worldradiohistory.com/Archive-All-Music/Billboard/90s/1990/Billboard-1990-12-22.pdf
5. Wikipedia：Billboard Year-End / Billboard Year-End Hot 100 singles of 2025 — https://en.wikipedia.org/wiki/Billboard_Year-End ; https://en.wikipedia.org/wiki/Billboard_Year-End_Hot_100_singles_of_2025
6. Recording Academy：69th GRAMMY Awards Rulebook（2026-06） — https://media.grammy.net/uploads/2026/06/69_Rulebook_06112026-FINAL2.pdf
7. Recording Academy：2027 GRAMMYs New Categories & Rule Updates（2026-06-16） — https://www.grammy.com/news/2027-grammys-new-categories-rule-updates
8. Recording Academy：The GRAMMY Awards Voting Process — https://www.grammy.com/awards/voting-process
