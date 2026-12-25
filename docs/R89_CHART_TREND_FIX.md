# r89 · 对手厂牌在榜周数 / 走势修复 + 走势列 + peak 金色标注 + Billboard 出榜规则明示

> 金曲年代 ENCORE 1.89.0 (89) · 2026-12-25  
> 用户反馈：「你这个榜单在榜有大问题啊。就是这里在榜都只有一周，你好好磨一下这些细节，最好其他公司的打榜歌曲也能看到他们的走势」「把 billboard 单曲榜的出榜规则给我说下，为什么会出现这种情况，按理这个走势说不应该早就出榜了吗？难道是我记错了？」「对了走势这一块要把 peak 要标起来，用引号或者换颜色看你自己」。

---

## 一、根因：r54 的索引缓存只按长度失效（严重 bug）

周榜结算 `computeWeeklyCharts` 回写对手作品时调用 `findRivalRelease(s, 'single'|'album', id)`，它使用 r54 为后期性能加的 WeakMap 索引缓存：

```ts
// r54–r88（错误）：只检查数组长度
let c = relIndexCache.get(arr);
if (!c || c.len !== arr.length) { rebuild(); }
```

而 `refreshRivals` 每周都会：

1. `pruneList` 把到龄的已结束作品从 `activeSingles` / `activeAlbums` 中 `splice` 掉（保留最近 80 个 ended）；
2. 再按 `targetSingles = 140` 补入等量新作 `push`。

**一删一补，数组长度常常不变**，缓存不会失效，`findRivalRelease` 继续返回缓存里的**旧对象副本**。于是周榜结算的所有回写：

- `r.weeksOnChart += 1`
- `r.lastPos = row.pos`
- `r.peak = min(r.peak, row.pos)`
- `r.run.push({ absWeek, pos, points })`
- `r.totalPoints += row.points`
- `r.weeksAtNo1 / r.everNo1`

全部写到过期副本上；线上真实对象永远停在初始值（`weeksOnChart = 0 / run = [] / lastPos = null`）。下一周结算读到的仍是初始值，于是 `row.weeks = c.weeks + 1` 恒为 **1**，`row.lastPos` 恒为 **null（NEW）**；`Charts.tsx` 的 `prevOfRow()` 找不到 `rv.run` 里的上周记录 → 所有 `%` 列显示 `—`；详情页 `run.length <= 1` → 看不到任何对手走势。

这个问题从 r54（2026-12-21）引入，影响 r54–r88 所有存档；与年代无关（1965、2020、2025 均会复现）。玩家作品不受影响（直接写 `Release` 对象）。

**修复**（`src/game/rivals.ts`）：

```ts
// r89：长度 + 首尾 id 指纹；push / splice / 替换立即重建
const len = arr.length, first = len ? arr[0].id : '', last = len ? arr[len - 1].id : '';
if (!c || c.len !== len || c.first !== first || c.last !== last) rebuild();
```

`rivalReleaseIndex / rivalArtistIndex / rivalLabelIndex` 统一走 `cachedIndex()`，杜绝同类问题。

---

## 二、旧存档自动修复（r54–r88 存档读档即恢复）

新增 `repairRivalChartHistory(s)`，由 `ensureRivalsUpgraded(s)` 在首次读档（以及新局首次推进）时执行一次，`rivals.chartRepairV1 = true` 标记幂等：

1. 取最近 3 个归档年（`charts.archiveUS`，`getUSArchivedYear` 解码）+ 当年未归档 `charts.weeklyArchive`，按 `absWeek` 升序回放。
2. 对每个对手作品重建：`weeksOnChart`（在榜周数）、`peak`、`weeksAtNo1 / everNo1`、`totalPoints`、`run`（最多 120 条 `{ absWeek, pos, points }`）、`lastPos`（最新一周在榜名次）。
3. 就地修正回放周中的 `row.weeks / row.peak / row.lastPos`（当年 `weeklyArchive` 直接持久化）。
4. 同步修正实时榜单 `s.charts.lastSingles / lastAlbums` 的对手行——即使不推进直接打开榜单，在榜 / ± / % / 走势也立即正确。
5. 最近 3 个归档年若检测到旧错误数据，用 `encodeUSArchive` 重新压包回写，旧归档周浏览也恢复正确周数 / 最高 / 上周名次。

只修补对手行；玩家行与填充池条目不动；单个年份解码失败会被忽略，不影响读档。

---

## 三、走势 / peak / 细节打磨

### 1. 周榜表格新增「走势」列（`Charts.tsx` + `theme-v88.css`）

- 列顺序：名次 · ± · 歌曲 · 点数 · % · 最高 · 在榜 · **走势** · 销量 · % · 流媒体 · % · 电台 · % · 折算单位（15 列）。
- `MiniTrend`：最近 12 周名次的迷你 SVG 折线（名次越小越靠上）；行方向着色（上升绿 / 下降红 / 新进蓝 / 持平灰），**金色圆点 = 最高名次 peak**；`title` 提示完整「近 N 周名次走势：… · 最高 #N」。
- 玩家作品读 `Release.chartRun`；对手作品读 `RivalRelease.run`（修复 / 回放后完整）；填充池条目无历史显示 `—`。
- 查看往期时按 `absWeek <= 所选周` 截断。

### 2. 对手厂牌详情页走势

- `ChartRowDetail` 统一玩家（`rel.history`）与对手（`rival.run`）的数据源：都有 `TrendChart` 名次曲线 + `SequenceLine` 走势数字。
- 对手新增「🗓️ 每周名次与点数（对手厂牌走势）」表：周次 · 名次 · 较上周 · 点数 · 点数变化（NEW / RE / ▲▼ / 百分比），金底行 + 左侧金条 + `【#N】` = 最高名次。
- 玩家原有「每周点数与情况」表同样金底标出最高名次周。
- 对手单曲 `销量% / 流媒体% / 电台%`：`prevOfRow` 从 `rv.run` 取上一周点数，用 `metricsForRivalSingle({ ...rv, points: 上周点数 }, 上周年份)` 按同一年代权重反推上周销量 / 流媒体 / 电台，不再全是 `—`。
- `metricsForRivalSingle` 设置 `equivalentUnits = r.points`，与玩家单曲 `metrics.equivalentUnits = points` 的折算单位口径一致（不再退化成销量）。

### 3. peak 标注（金色 + 方括号）

- `TrendChart` 新增 `peakValue`：`Charts.tsx` 传入 `row.peak`，`ReleaseParts` / `Work` 自动取名次窗口最小值。
  - 图上画**金色水平虚线** + 右侧「最高 #N」标注；
  - 在 peak 周画**金色光环 + 金点**（白描边）；
  - 图例行显示金色 chip「🏆 最高 #N · 周次」；
  - 内嵌走势数字中 peak 周 → 金色底 + `【方括号】`。
- `SequenceLine` 新增 `peak`（未传时自动取名次序列最小值）：
  - 所有等于 peak 的 token 金色高亮 + 圆角金底 + `【方括号】`；
  - 末尾显示「最高 #N」金色小标签。
- 详情页标题旁新增「🏆 最高 #N」金色 chip；每周明细表的 peak 周整行金底 + 名次 `【#N】`。
- 金色使用主题 `--gold`（暗色 `#fbbf24` / 浅色 `#d97706`），两种主题都清晰可读。

### 4. 出榜规则明示 + Billboard Recurrent 规则说明

详情页走势卡片底部新增一行（随作品所在年代变化）：

- `📉 出榜规则（{年}）：{recurrentRuleFor(年).note}`；1991 年前补充说明：**1991-11-30 前没有 Recurrent 强制转出——即使 peak 在 #50 之外，只要周点数仍够，就可以在榜超过 20 周（低位长线磨榜属规则允许）**；1991 年后注明「仅下滑中歌曲触发；节日单曲豁免」。

游戏 / Billboard 单曲榜出榜（Recurrent）规则时间线：

| 榜期 | 规则 |
|---|---|
| 1991-11-30 之前 | **无 Recurrent 强制转出**：老歌靠点数自然下滑出榜，低位长线在榜是正常的（1987–88 年 32 周在榜、peak #56 属于规则允许，不是 bug） |
| 1991-11-30 起 | 在榜满 20 周且低于 **#20**（且处于下滑）→ 转 Recurrent 出主榜 |
| 1992 年春起 – 2015 | 放宽为在榜满 **20 周且低于 #50**；没有 52 周条款，长红热单可一直留榜 |
| 2015-12-05 起 | 新增：在榜满 **52 周且低于 #25** 也转出 |
| 2025-10-25 起（游戏新规） | 四档：**20 周/#50、26 周/#25、52 周/#10、78 周/#5**，满足任一即转出 |

补充：只有**下滑中**（本周点数低于上周）的歌曲才会触发 Recurrent；节日主题单曲（圣诞经典）豁免、可每年回归；Recurrent 只影响 Hot 100 主榜，不影响销量 / 流媒体收入与历史累计。Billboard 200 专辑榜没有单曲式 Recurrent（仅在 1991-05-25 至 2009-11-28 期间有目录专辑规则）。

因此截图二中 1987–88 年的《Bourbon Payphone Champagne》（peak #56 左右、在榜 32 周、中途 63-82-OUT-62 回榜）在 **1988 年**并不违反「20 周/#50」——那条规则 1992 年才生效；1991 年前没有强制转出规则，只要点数够就能继续在榜。游戏实现与真实历史一致（`recurrentRuleFor` r64 校准）。

---

## 三·补：所有单曲都要有自己的名次序列 + 套用榜单规则

- **玩家作品**：`Release.history`（逐周名次，未上榜周为 null → OUT）+ `Release.chartRun`（在榜名次）。
- **对手厂牌作品**：`RivalRelease.run`（每周名次 + 点数，最多 120 周；本修复后正常累计）。未进榜（不在前 100 / 前 200）时清除 `lastPos`，回榜不会误按连续在榜显示。
- **补位虚构单曲 / 专辑**：新增 `GameState.charts.fillRuns: Record<id, {absWeek,pos,points}[]>`（最多 120 周），`fillChartRows` 每周为每条虚构条目追加序列；周数 / 最高名次直接由序列回推；`lastPos` 仅在上一周仍在榜时保留；虚构条目同样套用各年代 Recurrent 规则（`fillerRecurrentBlocked`：1991 / 1992–2015 / 2016–2024 / 2025+ 四档），满阈值后不再继续在榜。
- **归档周**：`Charts.tsx` 在查看归档周时回放「前一年 / 当年 / 后一年」归档（`getUSArchivedYear`，带缓存），为归档周里每条单曲 / 专辑（包括已从对手池删除的旧歌与旧虚构造物）建立各自的名次序列；详情弹窗同样可用。
- **缺口与回榜**：`expandRunWeeks` 将紧凑 run 展开成逐周序列，中间缺席 2–13 周自动补 `null` → 详情走势图断线、走势数字显示 `OUT`；缺口 >13 周（如节日经典跨年）不生成超长 OUT 段，保持可读。
- **榜单规则真正套到对手 / 补位单曲**：
  - 修复 `computeWeeklyCharts` 中对手候选 `prevPoints` 取错：`refreshRivals()` 已在本周结算前改写 `r.points`，旧代码拿「本周点数」与「本周点数」比较，`descending` 恒为 false，Recurrent 对对手永不触发。现在取 `r.run` 末条（上周榜内点数）。
  - 修复 `weeksOnChart` 永不增长（索引缓存 bug）后，对手的 20 周/#50 等规则才真正生效；`fillChartRows` 的虚构条目也按同样规则退出。
  - 详情页底部写明当前年代适用的 Recurrent 规则（见上文时间线）；「20 周强制出榜」准确说是：**满 20 周 + 低于阈值 + 本周点数下滑**（不是所有歌满 20 周一律出榜；1991-11-30 前没有该规则）。

---

## 三·补二：品牌代言取消限制 + 可以带新人 + 代言费降价

- **取消限制**：
  - `canHoldEndorsement` 对任何签约艺人返回 true（不再要求全约 360 / 经纪约或商务分成 > 0）；
  - `brandEligibility` 仅保留「品牌在该年尚未成立」的时间线检查：取消知名度 / 公众口碑门槛、取消休养 / 合约到期 / 媒体冷遇拦截、取消联名限制；
  - `endorsementConflict` 恒返回 null：不限同时持有份数（原最多 2 份）、不限独家份数（原同时只能 1 份）、不做品类独家冲突拦截；
  - 无商务分成合约（如纯唱片约）用 `endorsementShareFor()` 按 20% 兜底计提公司分成；`acceptEndorsement` 不再要求 `bookingShare > 0`；
  - 邀约刷新 `refreshEndorsementOffers` 对全部艺人开放，取消契合度 ≥45 过滤与「每艺人最多 2 份待答复」限制（仍避免同一艺人重复同一品牌）；`pickDealType` 取消联名仅限 `brand.collab` 品牌的限制。
- **可以带新人**：
  - 新增 `isEndorsementNewcomer()`（知名度 < 45 或尚无已发行单曲 / 专辑）；
  - 每批邀约刷新优先抽新人：新一批第一份邀约必为新人（有新人时），后续也保持约 50% 概率继续抽新人；
  - 面板邀约卡片显示「🌱 带新人」标签；自动接洽的契合度门槛下调（32 / 38，原 48 / 55），新人不会因天然低契合被自动过滤。
- **代言费降价**：
  - 新增 `ENDORSE_PAY_SCALE = 0.62`：全部代言保底 / 签约金 / 周付按原公式 ×0.62；
  - 新增 `ENDORSE_ROOKIE_FEE_MULT = 0.75`：新人再乘 0.75；
  - 三种合约结构比例（大使 25% 签约金 / 战役 60% / 联名 15% + 3%–7% 分成）与谈判加价规则不变。
- **面板**：`EndorsementPanel.tsx` 导入 `endorsementShareFor` 计算分成；KPI 说明、规则提示、品牌名录「门槛（已取消）」与基准保底列同步；点击接受时按兜底分成计算公司入账。

---

## 三·补三：后续打单只发行选中的那一首（不再把整张专辑带进方案）

- 新增 `lockTrack?: boolean`（`store.ts` 模态类型 / `modals.tsx` / `ReleaseWizardModal`）。
- 从曲目上的「以此曲打单 / 发后续单曲」按钮进入（`ReleaseParts.tsx` 专辑曲目打单、`Work.tsx` 曲目列表、`Studio.tsx` 制作日志曲目）传 `lockTrack: true`：
  - 向导锁定该曲为唯一发行曲目（`activeTrackId` 固定为该 `trackId`，预测 / 方案对比 / 提交也都用该曲）；
  - 「选择曲目」只显示这一首并标注「本次只发行这一首单曲 · 不包含整张专辑的其他曲目」；
  - 实际创建的 `Release` 仍然只含 `trackIds: [track.id]`、`kind: 'single'`。
- 通用「选曲打单（后续单曲 · 剩 N 首）」入口保持可挑选单曲（不锁曲）。

---

## 四、变更文件

- `src/game/rivals.ts`：索引缓存指纹修复（`cachedIndex`）；新增 `repairRivalChartHistory`；`ensureRivalsUpgraded` 首次读档执行修复。
- `src/game/charts.ts`：`metricsForRivalSingle` 折算单位 = 点数；对手候选 `prevPoints` 改取 `run` 末条（修复 Recurrent 下滑判定）；未进榜对手清除 `lastPos`。
- `src/game/chartfill.ts` + `src/game/types.ts`：补位虚构条目 `charts.fillRuns` 名次序列 + 虚构条目 Recurrent 规则。
- `src/ui/pages/Charts.tsx`：走势列 `MiniTrend`；对手 `prevOfRow` 反推；归档周回放 `archiveRunIndex` 与 `fillRuns` 兜底；`expandRunWeeks` 补 OUT；详情页走势统一（TrendChart / SequenceLine / 对手或补位每周轨迹表 / peak 标注 / 出榜规则）；单位列与每周表格 peak 行。
- `src/ui/TrendChart.tsx`：`TrendChart` `peakValue`（金色虚线 / 金点 / 图例 / 内嵌序列【】）；`SequenceLine` `peak`（金色 +【】+ 最高标签）。
- `src/theme-v88.css`：走势列 / 迷你折线 / peak 样式 / 金底 peak 行。
- `src/game/endorsements.ts`、`src/ui/EndorsementPanel.tsx`：代言取消限制 / 带新人 / 降价（`endorsementShareFor` / `isEndorsementNewcomer` / `ENDORSE_PAY_SCALE` / `ENDORSE_ROOKIE_FEE_MULT`）。
- `src/store.ts`、`src/ui/modals.tsx`、`src/ui/ReleaseParts.tsx`、`src/ui/pages/Work.tsx`、`src/ui/pages/Studio.tsx`：后续打单锁曲 `lockTrack`。
- `src/ui/Menu.tsx`、`README.md`、`docs/IPAD_SIDELOAD.md`、本文件；`public/sw.js` v89；`ios/.../project.pbxproj` 1.89.0 (89)；`src/App.tsx` 页脚 r89。
- 新增 / 更新回归测试：`scripts/r89test.ts`（30 项）、`scripts/endorsefreetest.ts`（11 项）、`scripts/r84test.ts`（按新规则更新）。

**未改动**：玩法数值 / 存档结构（仅新增 `rivals.chartRepairV1` 标记）；页面内容与其它系统。

---

## 五、验证记录

- 本地验证结果：
  - `tsc --noEmit` 通过；全部快测 **71 / 71 PASS**（含新增 `r89test` 30 项：对手周数 / 走势回写、旧存档修复与归档重压包、补位单曲 `fillRuns`、1995 年 20 周/#50 Recurrent 对对手生效、补位单曲套用 Recurrent、1962 年长线无全榜 1 周；`endorsefreetest` 11 项：取消限制 / 带新人 / 降价 / 20% 分成兜底；`r84test` 按新规则 25 项通过）；三项长测全部 PASS（`longtest 1990 40 390`：Coverage 195/195、Anomalies none；`longtest 1958 35 389 partial` PASS；`autolong 1995 15 395` PASS）。
  - 构建 `vite build` 通过：`index-CZo-sJBJ.js`（3,095,792 B）/ `index-8crnGPvh.css`（139,452 B）；Windows 打包 `release/Encore-win32-x64`：**209 文件 / 2099.1 MB**。
  - UI 巡检 **40 / 40 PASS**、console 0 error。新增 r89 检查：真实 1960 起推进 6 周（无注入）→ 榜内在榜周数多数 ≥2（最长 6 周）、涨跌 ± 77 处、% 294 处不再全是 —、15 列表头「走势」列 100 条迷你折线 + 100 个金色 peak 点；点击对手歌曲 → 详情显示走势曲线 + 金色虚线「最高 #N」+ 🏆 最高 chip + 走势数字【方括号】金色 peak + 金底 peak 行 + 对手每周名次/点数轨迹表 + 出榜规则（1965 年显示 1991-11-30 前无强制转出）；合成单曲榜检查列数 15 列通过。
  - iPad 适配巡检 **ERRORS 0**（744×1133 / 1133×744 全页面无横向溢出、弹窗全屏正常）。
  - 打包 exe CDP 冒烟通过：`./assets/index-CZo-sJBJ.js`、`hasR89Copy=true`、`hasR88Copy=true`、`hasR87Copy=true`、`hasR86Copy..R52Copy=true`、`swV89=true`、`versionOk=true`（页脚 r89）、`layoutR88=true`、Electron IPC 存档往返正常。
  - 人工视觉检查截图：`shot-r89-real-chart.png`（真实 1960 第 7 周单曲榜：走势列 + 活跃涨跌 + %）、`shot-r89-rival-detail.png`（对手歌曲详情：走势曲线 / peak 金标 / 轨迹表 / 出榜规则）、`shot-r87?` 等。
  - GitHub Actions：Pages `51735835139` success；自动 iOS `51735835154` cancelled；手动 iOS `51735862036` success（`macos-15-intel`，Build web assets / Sync Capacitor / xcodebuild / Package unsigned .ipa / Upload artifact 全 success）。
  - 线上校验：https://memyselfei.github.io/Encore/ 引用 `assets/index-CZo-sJBJ.js`（3,095,792 B）+ `assets/index-8crnGPvh.css`（139,452 B），SW `encore-shell-v89`（旧 v88 已不存在）；线上 JS / CSS SHA256 与本地 `dist` 一致；`check-online-r89` **73 / 73 PASS**。
  - IPA：`release/Encore-unsigned-ipa-r89/Encore-unsigned.ipa`（38,890,680 B，SHA256 `A6A2BB55EA773D0C0FD2300DE47410201509F19894655FC7B5D151EADBF049AD`），Bundle ID `com.encore.labelgame`、显示名「金曲年代」、版本 `1.89.0 (89)`、MinimumOSVersion 16.0；包内 `assets/index-CZo-sJBJ.js` / `assets/index-8crnGPvh.css` / `sw.js` 与本地 `dist`、`ios/App/App/public` 一致，r89 文案检查 **70 / 70 PASS**。
  - 提交：主体 `b2490fc` → 远端 `fc5423a`（main）；文档 `[skip ci]` 回填不触发新 CI。
