# r67：真实榜单历史补完 · RIAA 认证时间线 · 2027 专辑 SEA 修复 · 认证里程碑反馈

> 版本：1.67.0 (67) · 2026-12-23 · 基于 Billboard / YouTube / RIAA 官方资料继续深度学习，补完真实榜单历史、认证口径与走势细节。

## 1. 研究结论（真实规则与时间线）

### 1.1 Billboard 200 目录专辑（Catalog Albums）规则：1991-05-25 至 2009-11-28
- 1991-05-25 起，Billboard 把发行超过 18 个月的专辑划为目录专辑（catalog）：**目录专辑若跌出 Billboard 200 前 100，且没有仍在电台榜在播的当前单曲，就会被移出 Billboard 200**（转入 Top Catalog Albums 等目录榜）。
- **2009-12-05 榜期起取消目录专辑限制**：Billboard 200 重新允许目录专辑凭实际消费量在榜/回榜；Billboard 官方榜单图例明确 **Billboard 200 没有 Recurrent（旧作强制转出）规则**，这与 Hot 100 的 Recency/Recurrent 体系不同。典型例子：Pink Floyd《The Dark Side of the Moon》后来达成千周在榜、Journey《Greatest Hits》在 2009-12-05 规则取消当周回归并最终超过 500 周。
- 游戏用「年内第 21 周」近似 1991-05-25、「第 49 周」近似 2009-12-05（与既有 35 年长测使用年内周次近似历史日期的做法一致）。

### 1.2 2027 年 Billboard 200 SEA 规则修正（及 2026 过渡口径）
- 2026-01-17 起（2026 榜期）：**1 专辑消费单位 = 1,000 付费订阅点播流 或 2,500 广告支持音频流**；YouTube 因付费/广告权重分歧自 2026-01-16 后暂停向 Billboard 报送数据，**视频流暂不计入**。
- 2026-11-09 公告、**2027-01-16 起（2027 榜期）**：YouTube 恢复报送；Billboard 将付费与广告支持流权重比从 1:2.5 收窄为 **1:1.5**——**1 专辑单位 = 1,000 付费订阅流 或 1,500 广告支持/官方视频流**（官方音频与官方视频同权；r92 按 Billboard 公告原文精确校准，原 r67 约数 1,100/1,650 已修正）。这与 Hot 100 2027 折算（100 付费 / 150 广告 / 150 视频 / 250 程序化被动流 = 1 单曲单位）来自同一次年度收入审查。
- 修复前 `computeAlbumChart` 在 2026 年之后所有年份（含 2027）都沿用 1000 / 2500，与 `albumSeaUnits`、玩法指南与 2027 规则说明不一致；且 2027 视频流被错误地按 2500 档折算（应为与广告同档；r92 进一步校准为 1,500 档）。

### 1.3 RIAA 金 / 白金 / 钻石认证时间线
- 门槛：金唱片 **500,000** 单位、白金 **1,000,000**、多白金自 **2,000,000** 起每百万一档、钻石 **10,000,000**（1999 起）。
- **单曲认证**：
  - 2013-05-09 起点播（on-demand）流媒体纳入数字单曲认证：当时 **100 次点播流 = 1 单位**；
  - **2016-02-01 起：150 次点播流 = 1 单位**（数字下载/实体单曲 1 份仍为 1 单位）；
  - 2013-05-09 之前只计销量/下载，流媒体不计入单曲认证。
- **专辑认证**：
  - **2016-02-01 之前**：只计专辑销量（多碟套装按碟数规格倍数计），曲目下载（TEA）与流媒体（SEA）均未纳入；
  - **2016-02-01 起**：专辑销量×多碟规格 + **TEA（10 首曲目下载 = 1 张）** + **SEA（1,500 次点播流 = 1 张）**；TEA/SEA 不随多碟重复乘倍；
  - RIAA 的 SEA 付费/广告/官方视频**同权**（1500 : 1），**不含程序化被动流（Pandora 式电台等）**，也不含 UGC/普通用户上传内容；海外销量不计入美国认证。
- 游戏按「结算当年」适用规则处理，不在同一年内按 5 月/2 月日期切分，保持可解释与旧存档兼容。

### 1.4 走势序列与 OUT
- 名次序列（Hot 100 / Billboard 200）连续未上榜合并为单个 `OUT×N`；非名次序列（如热度、收入等指标序列）缺失值应显示 `—`，不应被当作「出榜」折叠成 OUT。r67 将名次/非名次逻辑统一到 `collapseRankTokens(..., rank)`。

## 2. 实现内容

### 2.1 新增 `src/game/riaa.ts`（RIAA 纯函数单一事实来源）
- `RiaaKind = 'single' | 'album'`；`RiaaCertRule { streamsPerUnit: number | null; tracksPerAlbumUnit: number | null; note: string }`。
- `riaaCertRuleFor(year, kind)`：
  - 单曲：`<2013` → `streamsPerUnit=null`；`2013–2015` → `100`；`2016+` → `150`；
  - 专辑：`<2016` → 无 TEA/SEA；`2016+` → `streamsPerUnit=1500`、`tracksPerAlbumUnit=10`；
  - 每个分支附带中文规则说明，作品页直接展示。
- `riaaCertUnitsFor(year, kind, inputs)`：
  - 输入对空值/NaN/负值/缺省多碟规格安全（全部夹到 ≥0，多碟 1–4，无 NaN）；
  - 单曲：`units + onDemandStreams / streamsPerUnit`（当年不计流则仅 `units`）；
  - 专辑：`units × discMult + trackSales / tracksPerAlbumUnit + onDemandStreams / streamsPerUnit`（仅计入当年已生效项；TEA/SEA 不乘 `discMult`）。
- 接入 `src/game/releases.ts` `processReleaseWeek`：
  - 单曲：`metrics.certifiedUnits = riaaCertUnitsFor(year, 'single', { units, onDemandStreams: streamsPaid + streamsAd + streamsVideo })`；
  - 专辑：`metrics.certifiedUnits = riaaCertUnitsFor(year, 'album', { units, discMult, trackSales: linkedTrackDigitalSales, onDemandStreams: albumOwn + linkedStreams 的 paid+ad+video })`；
  - 程序化被动流（`streamsProgrammed`）与海外销量不计入认证。

### 2.2 认证里程碑反馈（认证喜报不只是新闻）
- 当 `certLevelFromUnits(bookRel.totalCertUnits)` 超过 `bookRel.lastCertLevel` 时（保留原有新闻/喜报与 `lastCertLevel` 更新）：
  - 知名度 `fame`：金 +0.45 / 白金及以上 +0.8 / 钻石（lv≥11）+1.2；
  - 话题度 `buzz`：金 +1.2 / 白金及以上 +2 / 钻石 +5；
  - 幸福感 `happiness`：+3；
  - 通过 `queueFans` 给粉丝盘/死忠小幅脉冲（金 +0.12% 粉丝 / +0.1% 死忠加成；白金 +0.3% / +0.25%；钻石 +0.6% / +0.6%；并带少量路人转死忠），按周聚合，不重复复利。
- 特别版本并入原版认证时由原版统一触发（沿用 r57 逻辑）。

### 2.3 2027 专辑 SEA 修复
- `src/game/releases.ts` `computeAlbumChart` 删除重复年份判断，改为直接调用 `eras.albumSeaUnits(year, { paid, ad, video })`（单一事实来源）：
  - 2014–2017：`(paid + ad) / 1500`（视频不计）；
  - 2018–2023：`paid / 1250 + ad / 3750`（视频不计）；
  - 2024–2025：`paid / 1250 + (ad + video) / 3750`；
  - **2026**：`paid / 1000 + ad / 2500`（视频不计，YouTube 暂停报送）；
  - **2027+**：`paid / 1000 + (ad + video) / 1500`（YouTube 回归；r92 校准为公告原文精确值）。
- 与 2014–2030 全年代回归断言一致；`albumRuleNoteFor` 仍保留 2026 / 2027 文案并追加目录专辑规则说明。

### 2.4 Billboard 200 目录专辑规则
- `src/game/charts.ts`：
  - `billboard200CatalogRuleFor(year, week=26)`：`restricted = (year>1991 || (year===1991 && week>=21)) && (year<2009 || (year===2009 && week<49))`；`ageWeeks=78`（超过 18 个月即 >78 周）、`belowPos=100`；附规则说明（1991–2009、取消后、1991 前）。
  - `billboard200CatalogExcluded(rule, { ageWeeks, pos, hasCurrentRadioSingle })`：仅限制期且 `ageWeeks > 78 && pos > 100 && !hasCurrentRadioSingle` 为真。
  - 专辑候选新增 `ageWeeks` 与 `hasRadioSingle`：
    - 玩家：同企划（`projectId`）单曲 `launched && !editionType && !soldCatalog` 且 `lastSinglePos != null || metrics.airplay >= 1` 视为在播/在榜豁免；
    - 对手：同艺人 `activeSingles` 中 `!ended && lastPos != null` 近似豁免。
  - 限制期每轮按点数排序取前 200，剔除满足条件的老专辑并重排，最多 8 轮后由 `fillChartRows` 补满 200 张；被剔除的玩家专辑 `lastAlbumPos` 由回写路径清空、对手专辑 `lastPos = null`（不累计在榜周数、不写本周走势点）；被移除后若后续凭新消费量/在播单曲重新挤进前 100，仍可回榜（符合规则取消前的真实行为）。
  - 非限制年代（1991 前、2009-12-05 起）走原快速路径，不剔除任何专辑。
- `albumRuleNoteFor(year)`、`sim.ts` 年度规则提示（1991 加目录规则、2009 取消、2026 注明视频不计）、工作台规则提示自动同步。

### 2.5 非名次走势序列
- `src/game/chartformat.ts` `collapseRankTokens(tokens, format?, rank=true)`：
  - `rank=true`（默认）：保持 r66 行为，连续 `null`/`undefined`/空串/`'OUT'` 合并为 `OUT×N`；
  - `rank=false`：每个缺失值独立输出 `{ text: '—', out: false, count: 1 }`，有效值（含 `0`）正常格式化并支持 `format` 回调。
- `src/ui/TrendChart.tsx` `SequenceLine` 新增 `rank = true` 参数并透传给 `collapseRankTokens`；既有调用不传时行为不变。

### 2.6 UI 与文档
- `src/ui/pages/Work.tsx` 认证卡新增当前年份 RIAA 规则说明（`riaaCertRuleFor(year, kind).note`）。
- `src/ui/Menu.tsx`：玩法指南新增 r67 规则块；更新 ④ 多碟与认证的 RIAA 时间线、专辑榜 ③ 的目录规则、专辑 SEA/TEA 速查与目录规则速查。
- `src/ui/pages/Charts.tsx` 规则弹窗：专辑榜历年 SEA/TEA 口径补充 2027 与目录规则；Recurrent 卡片改用 `recurrentRuleFor(year).note`（移除旧的失实固定文案）。
- `src/game/marketplays.ts`：美国市场规则更新 2027 专辑 SEA、目录规则、RIAA 时间线；研究来源追加 Billboard Charts Legend、Billboard 200 Makeover、YouTube 官方公告、RIAA 认证门槛与流媒体纳入公告、RIAA Quick Submit Facts（共 6 条）。
- `src/App.tsx` 页脚 `r67`；`public/sw.js` `encore-shell-v67`；`ios/App/App.xcodeproj/project.pbxproj` `1.67.0 / 67`；README、`docs/IPAD_SIDELOAD.md` 同步。

## 3. 旧存档兼容
- 新增逻辑全部为纯函数 / 运行时计算，不新增必须写入存档才可运行的字段。
- 旧存档缺 `lastSinglePos`、`lastAlbumPos`、`metrics.airplay`、`metrics.streamsPaid/Ad/Video`、`certMult`、`rivals.activeSingles` 等均通过默认值/`??`/`Math.max(0, …)` 处理；`riaaCertUnitsFor` 对 NaN/undefined/负值/异常多碟返回有限非负值。
- 旧存档已有 `totalCertUnits` / `lastCertLevel` 的行为不被追溯回滚，只在后续周结算按新 RIAA 规则累加。

## 4. 研究来源
- Billboard：Billboard Charts Legend — https://www.billboard.com/billboard-charts-legend/
- Billboard：Billboard 200 Undergoes Makeover（2009-12-05 取消目录专辑限制）— https://www.billboard.com/pro/billboard-200-undergoes-makeover/
- Billboard：Billboard Charts Add More Weight to On-Demand Streaming in 2026 — https://www.billboard.com/pro/billboard-charts-add-more-weight-on-demand-streaming-2026/
- Billboard：Billboard Update Chart Methodology in 2027 Following Annual Industry Revenue Review — https://www.billboard.com/pro/billboard-update-chart-methodology-2027-revenue-review/
- YouTube Official Blog：YouTube & Billboard chart update — https://blog.youtube/news-and-events/youtube-billboard-chart-update/
- RIAA：Gold & Platinum Certification Criteria — https://riaa.com/gold-platinum/about-awards
- RIAA：RIAA Adds Digital Streams to Historic Gold & Platinum Awards — https://www.riaa.com/riaa-adds-digital-streams-to-historic-gold-platinum-awards
- RIAA：Quick Submit Portal Facts — https://riaa.com/wp-content/uploads/2026/08/Quick-Submit-Portal-Facts.pdf

## 5. 验证

- 新增 `scripts/r67test.ts`：**26 项断言全过**。
  - RIAA 规则时间线与纯函数：2012 无流媒体 / 2014 100 流 / 2016 150 流；专辑 2015 无 TEA/SEA、2016 1500 流 + 10:1 TEA；多碟只乘销量、不重复乘 TEA/SEA；50 万金 / 100 万白金 / 1000 万钻石；零值/NaN/负值安全。
  - 2026 / 2027 专辑 SEA：2026 视频不计（1000/2500）、2027 视频回归（r92 校准为 1000/1500）、视频单独对比（2026=0，2027=30000/1500）、2014–2030 `computeAlbumChart === albumSeaUnits` 全一致、2014 前纯实销。
  - 目录规则边界：1990 / 1991 w20→w21 / 2009 w48→w49 / 2010 / 2026；78 周与 #100 门槛、在播单曲豁免、非限制年代不剔除；说明文案。
  - 榜单结算集成：限制期 1995 老专辑（100 周 / #106）被剔除、`lastPos=null` 且在榜周数不增，补齐 200 张；恰好 78 周（#106）与同艺人在榜单曲（#107）豁免；2010 同状态正常排进 #106 并累计周数。
  - 实战结算集成（2020 年专辑）：首周 `certifiedUnits` = 销量×多碟 +（付费+广告+视频）/1500，`streamsProgrammed > 0` 且未计入；克隆对照下周达到金唱片（49.9999 万 → 50 万+）触发金唱片新闻与 +0.45 知名度 / +1.2 话题度 / +3 幸福感 / 粉丝盘略高。
  - 规则说明：`albumRuleNoteFor` 保留 2026/2027 口径并附加目录规则。
  - 非名次走势：默认名次序列仍 OUT×3；`rank=false` 缺失逐个显示 `—`、不标 out、`0` 有效、支持 format。
- 全套快测：**53 个测试全部 PASS**（52 个既有 + `r67test`）；3 个长测全部 PASS / 异常 0：
  - `longtest 1990 40 390`（1990–2030，2080 周）
  - `longtest 1958 35 389 partial`（1958–1993，覆盖 1991–1992 目录规则）
  - `autolong 1995 15 395`（1995–2010，覆盖目录规则限制与取消）
- `tsc --noEmit` 通过；`vite build` 产出 `assets/index-D3pHsMb7.js`（2,442,976 B）+ `assets/index-C1eQz7zZ.css`（78,278 B）；`release/Encore-win32-x64` 209 文件 ≈ 2,098.4 MB，`Encore.exe` 打包成功并完成新版前端同步。
- r67 UI 巡检 **10/10**、console error 0：页脚 r67；规则百科含 r67 榜单历史/RIAA 时间线/2027 专辑规则与 r66/r65/r64 全部规则；榜单中心 4 地区 + 全球巡演；规则弹窗含 2027 付费 1000/1500（r92 校准）、目录专辑 1991-05-25、当前年份 Recurrent 真实规则（旧版 1950s 强制转出文案已移除）；颁奖礼拆信封、长名单卡片、论坛、财务页面无 NaN；字符串自动存档正常。
- iPad 适配巡检（触屏粗指针模拟）竖屏 744×1133 / 横屏 1133×744：11 个主页面全部打开、无横向溢出、独立窗口不超出视口、规则百科 / 创立子厂牌弹窗铺满视口且底部按钮可见、无控制台错误（0 errors）。
- 打包 exe CDP 冒烟：页面加载 `resources/dist/index.html` 的 `./assets/index-D3pHsMb7.js`；页脚「更新版 · 2026-12-23 · r67」；SW `encore-shell-v67`；r67 / r66 / r65 / r64 / r63 / r62 / r61 / r60 / r58 / r57 / r56 / r55 / r54 / r53 / r52 文案均存在于 bundle；推进一周后 Electron IPC `saveMeta`/`saveRead` 字符串存档正常（`auto.json` 约 1.19MB、周次一致、`community.rates` 存在、自动存档开启）。
- iOS IPA：推送后用 GitHub Actions 手动 `workflow_dispatch`（`runner=macos-15-intel` 规避 macos-26 容量排队）产出 `Encore-unsigned-ipa-r67`，下载校验后同步在 README / IPAD_SIDELOAD 说明。
