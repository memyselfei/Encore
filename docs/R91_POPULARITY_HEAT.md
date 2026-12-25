# r91 · 人气也会退热 + 打单为专辑维持热度

> 金曲年代 ENCORE 1.91.0 (91) · 2026-12-25  
> 用户反馈：「人气不能只涨不下降啊」「就跟单曲专辑一样，都是会退热的，打单就是为了给专辑维持住热度」。

---

## 一、问题定位

1. **艺人知名度（人气）只涨不跌**：旧实现（r58）只在「一整年没有新作」时每周象征性 `-0.03`（≤60）或 `-0.05`（>60）——一年最多降 2.6 点，而一次登榜 / 宣传 / 通告 / 代言 / 获奖就加 0.1–5 点。结果名气是单调累积的棘轮：出道几年后即使不再发片也常驻 80–100，不会像作品热度一样退热；精选集、专辑 40 周后热度会掉到 20 以下，但艺人本人不会过气。
2. **打单只引流销量，不维持专辑热度**：r60 的「打单联动」让同企划单曲按名次 / 热度 / 电台为专辑带来销量与流媒体加成（最高 +48% / +24%），但**专辑每周热度演化**（`releases.ts` 的 `retention` 留存公式）只吃到后续单曲上线当周的一次性 `+6` 热度；之后哪怕同企划单曲正在 Hot 100 高位，专辑热度仍按 `×0.82 − 年龄衰减` 一路下滑。现实里「打单」的核心目的之一就是让专辑在榜期间持续有曝光与热度，单曲越红专辑越能留在公众视野里，单曲退热后专辑才跟着降温。

---

## 二、r91 方案

### 1. 艺人知名度 / 人气：热力学均衡模型

实现位于 `src/game/sim.ts`：

```
export interface ArtistFameEquilibrium { equilibrium, legacy, activity, parts }
export function artistFameEquilibrium(s, artist): ArtistFameEquilibrium
export function nextArtistFame(fame, equilibrium, hasSupport = true): number
```

每周在 `driftReputationAndFans` 中把 `artist.fame` 向均衡值推进：

```
均衡值 = clamp(基本盘 legacy + 当红支撑 activity, 0, 96)

基本盘 legacy（上限 55）：
  4 基础
  + min(22, √(死忠粉 / 1000) × 0.6)          // 10 万死忠 ≈ +6；100 万 ≈ +19；200 万触顶 +22
  + min(10, max(0, log10(1 + 粉丝) − 4) × 2.4) // 150 万粉 ≈ +5.2；1000 万 ≈ +9.6
  + min(12, 巅峰档位 peakTier × 2.6)          // 一线 4 档 ≈ +10.4；传奇 5 档 +12（封顶）
  + min(8, 冠军单曲 × 0.9 + Top10 单曲 × 0.12)
  + min(4, 奖项 × 0.18)
  + min(4, 单曲数 × 0.04 + 专辑数 × 0.14)     // 目录厚度（老本）

当红支撑 activity：
  + 近两年（104 周）活跃作品的热度与榜位：最热两首权重 1 / 0.28
      单首得分 = 52 × (热度/100)^1.05 × 时间权重 + 榜位加成 × 时间权重
      时间权重：发行 8 周内 = 1；之后 exp(−(周龄−8)/34)；104 周归零
      榜位加成系数：posW × 0.55（#1 0.28、Top10 0.22、Top40 0.12、Top100 0.04）
  + 巡演中 +8
  + 有商务通告 / 经纪接洽 +4
  + 打单期（promoCycle.freshness / 100）× 6
  + 每个有效代言 +2.5（上限 +6）
  + 高话题度 max(0, buzz − 28) × 0.12（上限 +5）

每周演化：
  fame > equilibrium → fame −= (fame − equilibrium) × 0.02   // 2%/周，半衰期约 34 周
  fame < equilibrium → fame += (equilibrium − fame) × (有活动 ? 0.006 : 0.002)
  在制企划（项目 recording 或有尚未上线的已定档 release）期间不算空窗：若 fame > equilibrium 则暂不扣名气
```

**行为示例（实测）**：

- 82 知名度一线巨星（500 万粉 / 100 万死忠 / 巅峰 4 档，基本盘约 40）停止一切活动：空窗 13 周 ≈ 72.2（−9.8）、26 周 ≈ 64.7（−17.3）、52 周 ≈ 54.3（−27.7），随后继续收敛向 40 的基本盘但不会穿底。
- 同一艺人正在录制专辑（在制企划）：13 周后仍保持 82（不扣名气）。
- 当红 #1 新单（6 周 / 热度 92）可带来约 +55 当红支撑，把均衡值推到 80–90+；单曲退热（40 周 / #80 / 热度 20）支撑降到个位数；超过 104 周完全归零。
- 高于均衡值时，即使接通告（每周 +约 0.1 知名度）也挡不住空窗退热；低于均衡值时通告与曝光能把名气缓慢拉回。

**说明**：

- `buzz`（话题度，r66：每周 ×0.84 + 当红作品托底）与 `fans`（粉丝，超过一年无新作且无巡演时每周流失约 0.22–0.26%）保持原有机制；本轮把最后一个「只涨不跌」的 `fame` 也纳入同一套退热逻辑。
- 榜单位置、登顶、奖项、转型成功、大型演出等一次性脉冲加知名度保留；它们会被均衡值「拉回去」，不再永久沉淀。
- 喜忧参半的副作用是合理的：原本靠吃老本挂在「一线巨星」的艺人，空窗期名气跌到 70 以下后，`computeArtistStatus` 的 `inCycleStar` / `establishedStar` 判定会自然把他们降档（「过气」）；发新作 / 打单 / 巡演重新把名气拉起来即可翻红。

### 2. 打单维持专辑热度

实现位于 `src/game/releases.ts`：

```
export interface AlbumHeatSupportItem { releaseId, title, role, pos, heat, ageWeeks, strength, contribution }
export function albumSingleHeatSupportDetail(s, album, absWeek): { total, items }
export function albumSingleHeatSupport(s, album, absWeek): number
```

对同企划（`projectId` 相同）、已上线、非特别版、非 DVD 专辑，统计 78 周内的每首同企划单曲：

```
强度 strength = clamp(max(榜位分, 热度分 + 电台分), 0, 1)
  榜位分：#1 1.00；Top5 0.88；Top10 0.74；Top20 0.56；Top40 0.36；Top100 0.16
  热度分：(单曲热度 / 100) × 0.86
  电台分：min(1, 累计 airplay / 45) × 0.24
时间权重 recency = 1（发行 10 周内）；之后 exp(−(周龄 − 10)/42)
单项补热 = 6.2 × strength × recency × 权重[1, 0.55, 0.3, 0.15]（按分数从高到低取前 4 首）
合计上限 = 11 热度/周
```

- 每一周结算专辑时，把 `singleHeatSupport` 直接加进专辑热度公式：  
  `newHeat = heat × retention + cEff.heatGain + chartGain + radioGain + viralBoost + (inCycle ? 0.9 : 0) + platformDiscovery×10 + singleHeatSupport + ...`
- 效果量级：单首 #1 新单（热度 90、Top1）约 +6.2 热度/周；在留存率 0.75–0.82 下可把专辑热度均衡点抬高约 25–33 点；两首当红单曲（#1 + Top10 先行曲）约 +8.7/周，托高约 35–45 点。单曲退热（热度 18、未上榜）后补热降到约 0.6/周、不再能对抗留存衰减，专辑热度随之回落——与单曲热度的生命周期同步。
- 后续打单曲上线当周的 `专辑热度 +6 / 3 周销量 ×1.12 / funnel +3.5%` 保留，并与每周补热叠加。
- 补热数值同时写入专辑周历史的 `heatSupport` 字段（`types.ts` 的 `ReleaseWeekRecord`，旧存档缺省视为无记录）；专辑页 / 单曲页的补热 KPI 按当前榜单 / 热度 / 电台即时估算（与单曲明细口径一致），未扶正 filler 不计入。

### 3. UI 显性化

- **专辑页「🎵 打单联动」面板**（`src/ui/pages/Work.tsx`）：从 3 个 KPI 扩为 4 个——新增「**打单维持专辑热度**」（显示 `+X/周`、逐曲贡献 `《曲名》+X/周`，并说明单曲越红补热越多、退热后补热消失）；单曲引流明细每行新增金色「曝光维持热度 +X/周」标签；面板底部说明同步更新。
- **单曲页「💿 这张单曲如何带动专辑」面板**：新增「**本曲为专辑维持热度 +X/周**」KPI；先行曲 / 后续打单曲 / 同企划单曲文案补充每周补热说明。
- **艺人侧**：旗下艺人名册与 Era 页的「知名度」chip 增加悬停提示（会随空窗退热，发片 / 打单 / 巡演 / 通告 / 代言维持）；艺人档案的知名度区块新增 r91 说明。
- **规则百科 / 文案**：新增 r91 规则块；r58 条目注明被 r91 取代；r60 打单联动条目、发行向导后续打单说明、制作企划打单提示同步补充补热说明。

---

## 三、变更文件

- `src/game/sim.ts`：新增 `ArtistFameEquilibrium` / `artistFameEquilibrium` / `nextArtistFame`；`driftReputationAndFans` 用均衡模型替换旧年度衰减，并加入在制企划判定。
- `src/game/releases.ts`：新增 `AlbumHeatSupportItem` / `albumSingleHeatSupportDetail` / `albumSingleHeatSupport`；专辑每周热度公式接入 `singleHeatSupport`；周历史写入 `heatSupport`；`albumPromoLinkSummary` 增加 `liveHeat` 与 `lastWeek.heatSupport`。
- `src/game/types.ts`：`ReleaseWeekRecord.heatSupport?`。
- `src/ui/pages/Work.tsx`：打单联动 4 KPI（补热 KPI、逐曲标签、明细），单曲页补热 KPI 与文案。
- `src/ui/ReleaseParts.tsx`、`src/ui/pages/Studio.tsx`：后续打单说明补充「每周补热维持专辑热度」。
- `src/ui/pages/Roster.tsx`、`src/ui/pages/ArtistEra.tsx`、`src/ui/ArtistModal.tsx`：知名度退热提示。
- `src/ui/Menu.tsx`、`README.md`、`docs/IPAD_SIDELOAD.md`、本文件；`public/sw.js` v91；`ios/.../project.pbxproj` 1.91.0 (91)；`src/App.tsx` 页脚 r91。
- 测试：新增 `scripts/r91test.ts`（13 项）；`scripts/r58test.ts` 更新 r91 下的知名度预期；`scripts/r71test.ts` 无需改动（录制 / 定档待发算在制，不因进棚掉名气）。

---

## 四、验证记录

- 本地验证：
  - `tsc --noEmit` 通过；全部快测 **73 / 73 PASS**（新增 `r91test` 13 项；`r58test` 按 r91 知名度预期更新后 39 项通过；`r71test` 录制 / 定档待发算在制，无需改动通过；其余 r52–r90 全部回归）。
  - 三项长测全部 PASS（`longtest 1990 40 390`：Coverage 195/195、Anomalies none；`longtest 1958 35 389 partial` PASS；`autolong 1995 15 395` PASS）。
  - 构建 `vite build` 通过：`index-CzZKtUPe.js`（3,108,169 B）/ `index-8crnGPvh.css`（139,452 B）；Windows 打包 `release/Encore-win32-x64`：**209 文件 / 2099.1 MB**。
  - UI 巡检（`audit-r91-ui.cjs`）：**40 / 40 PASS**、console 0 error（含规则百科新增 r91 条目；所有 r89/r90 榜单与走势检查保持通过）。iPad 适配巡检（`audit-r91-adapt.cjs`）：**ERRORS 0**。
  - 专辑 / 单曲页 r91 专项 UI 实战（`audit-r91-work.cjs`，1995 年真实发专 + 后续打单曲）：专辑页「打单联动 · 单曲如何带动这张专辑」渲染 4 KPI，显示「打单维持专辑热度 +5.8/周」「《少约》+5.8/周」与金色「曝光维持热度 +5.8/周」标签；单曲页「这张单曲如何带动专辑」显示「本曲为专辑引流 +25.8%」「本曲为专辑维持热度 +5.8/周」「补热 +5.8/周」；0 NaN、console 0 error。截图：`shot-r91-album-heat.png`、`shot-r91-single-heat.png`。
  - exe CDP 冒烟通过：`./assets/index-CzZKtUPe.js`、`hasR91Copy=true`、`hasR90Copy=true`、`hasR89Copy..R52Copy=true`、`swV91=true`、`versionOk=true`（页脚 r91）、Electron IPC 存档正常。
- 上线与 CI：
  - 主体提交 `c606b8d`（r91：艺人知名度退热 + 打单维持专辑热度），`main` 已同步。
  - GitHub Actions：Pages `51744392304` **success**；推送触发的自动 iOS `51744392150` 已取消；手动 iOS（`workflow_dispatch`，`macos-15-intel`）`51744467106` **success**。
  - 线上校验 `check-online-r91.cjs` **87 / 87 PASS**：线上 `assets/index-CzZKtUPe.js` 3,108,169 B / `assets/index-8crnGPvh.css` 139,452 B 与本地逐字节一致；`sw.js` 为 `encore-shell-v91`（旧 v90 已清除）。
  - IPA：`release/Encore-unsigned-ipa-r91/Encore-unsigned.ipa`，**38,895,125 B**，SHA256 `E1A8618EFBEBEB54A471F8F8DA2B9DC562DAA95AC3F60C5E8A5EA6CD2C030000`；`1.91.0 (91)`，包内 r91 文案检查 **84 / 84 PASS**，包内 assets 与本地 `dist` / `ios/App/App/public` 逐字节一致。
