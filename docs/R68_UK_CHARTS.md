# r68：UK Official Charts 深度校准 · ACR 状态机 · 主艺人 3 首上限 · 专辑 SEA-2

> 版本：1.68.0 (68) · 2026-12-23 · 基于 Official Charts Company 官方规则（2023-08 单曲 / 专辑规则 PDF 与 2014–2023 历史公告）继续深度学习，补齐英国 Official Charts 此前只在文案中描述、引擎未落实的规则。

## 1. 研究结论（官方规则与真实历史）

### 1.1 英国单曲榜折算时间线（不计电台）
- **2014-07-06**：音频流媒体首次计入 Official Singles Chart，统一 **100 次流媒体 = 1 单位**。
- **2017-01**：流媒体折算改为统一 **150 流 = 1 单位**。
- **2017-07-07 起**：同一主艺人单周最多 **3 首** 进入 Top 100（按销量 + 流媒体折算后的最热门 3 首，防止 Ed Sheeran《÷》16 首进 Top 20 式的专辑曲目霸榜；feat. 次要艺人不占主艺人名额，合作曲按发行厂牌指定主艺人计数）。同日引入 **ACR（Accelerated Chart Ratio）**，最初 SCR 150:1 → ACR 300:1。
- **2018-07-06 起**：官方视频流（官方 MV/歌词视频等，不含 UGC）计入单曲榜，与音频流同权；**SCR 拆分为付费订阅 100 流 = 1、广告支持 600 流 = 1**；ACR 相应变为 **付费 200 / 广告 1,200 流 = 1**。此比例沿用至今（2023-08 规则文本仍为 100/600 与 200/1200）。

### 1.2 ACR（Accelerated Chart Ratio）真实机制
- **触发**：在榜满 **9 周**（最早第 **10** 周）且连续 **3 周**出现「周环比为负、并且低于流媒体大盘周环比变化（combined streaming market rate of change）」的下滑。游戏按年代折算帮助页表述为「低于大盘」，纯函数精确比较 `wow < 0 && wow < marketWow`。
- **效果**：只把 **流媒体贡献** 减半（付费/广告折算分母都翻倍），**销量/下载部分照计**，不是把总榜分减半。官方示例：付费 60 万 + 广告 40 万 = SCR 约 6,667 单位 → ACR 约 3,333 单位（均指流媒体部分）；若另有 2,000 销量，则总贡献约 8,667 → 5,333，降幅约 38.5%。
- **重置**：
  - 3 年内的歌曲：周环比涨幅比流媒体大盘变化 **高 25 个百分点**（如 +14% vs −11%）可自动回到 SCR；
  - 超过 3 年的旧作自动 ACR；只有非圣诞曲目且过去 3 年未进 Top 100 时，才能走同一 +25pp 自动重置路径；圣诞经典因此通常长期留在 ACR，需要两倍流媒体才能抵 1 单位（2025-12 Wham!《Last Christmas》即为例）；
  - 官方另有厂牌手动重置（每张专辑最多 2 首、在 Top 100 外、提前一周通知、需 OCC/CSC 批准），以及 2021 年起 1 月初自动重置暂停等人工/日历细节；游戏不模拟人工申请，保留自动状态机。
- **音乐 Week 2019-01**：ACR 的判定只看流媒体数据（下载销量不再参与是否下滑的判定）。

### 1.3 专辑榜 SEA-2（2015-03 起；2023-01 起视频流同权）
- **2015-03** 起 Official Albums Chart 纳入音频流媒体，采用 **SEA-2** 方法；**2023-01** 起官方视频流同权计入。
- 规则 9.1–9.4：
  1. 取专辑流媒体最高的 **16 首** 曲目（标准版 + 豪华版曲目会聚合去重；少于 16 首取全部）；
  2. **前 2 首最热门曲目被「中和」到其后 14 首的平均流媒体播放量**（防止一首/两首超级热单把整张专辑抬上榜；Billie Eilish、Ed Sheeran、Sam Smith 等案例均源于此）；
  3. 零播放曲目不计入平均（9.2）；专辑须至少有 **7 首** 可在流媒体播放的曲目（9.4）；若完整曲目表只有 5–6 首，须 100% 曲目都有播放；
  4. 16 首总播放量 ÷ **1,000** = 专辑流媒体单位，与纯专辑销量（实体 + 数字下载）相加得到专辑榜单位；
  5. Live 专辑只计 Live 版本曲目；合作专辑分计各艺人。
- 历史公告确认：2015 年原始规则为「12 首中前 2 首中和」，后续升级到 **16 首（前 2 首中和为其余 14 首均值）**，2023-01 视频流进入后沿用 SEA-2。

### 1.4 历史实体格式上限（规则说明）
- 1990 年 4 月：计榜格式上限 5 个 → 1991-06 降至 4 个 → **1995-04-02 降至 3 个**（Oasis《Some Might Say》第 4 个 12 寸格式另列 #71 的著名案例）。
- 现行 2023-08 规则：最多 3 个实体格式 + 3 个数字 bundle，外加不限量的数字版本（digital variants）；厂家可提前指定计入组合。

### 1.5 官方来源
- Official Charts：Official UK Singles Chart Rules（2023-08 PDF）— https://www.officialcharts.com/sites/default/files/2023-08/Official%20UK%20Singles%20Chart%20Rules%20August%202023.pdf
- Official Charts：Official UK Album Chart Rules（2023-08 PDF）— https://www.officialcharts.com/sites/default/files/2023-08/Official%20UK%20Album%20Chart%20Rules%20August%202023.pdf
- Official Charts：New rules to be introduced to the Official Singles Chart from July 2017 — https://www.officialcharts.com/chart-news/new-rules-to-be-introduced-to-the-official-singles-chart-from-july-2017__19501/
- Official Charts：Video streams to enter UK Official Singles Chart（2018-06-25）— https://www.officialcharts.com/chart-news/video-to-enter-uk-s-official-singles-chart-this-summer__23212
- Official Charts：UK Albums Chart to include streaming data（2015-02-11）— https://www.officialcharts.com/chart-news/uk-s-official-albums-chart-to-include-streaming-data-for-first-time__8012/
- Music Week：UK albums chart to count video streams from 2023 — https://www.musicweek.com/labels/read/uk-albums-chart-to-count-video-streams-from-2023/087134
- Music Week：Everything you need to know about 2019 singles chart rule changes — https://www.musicweek.com/talent/read/everything-you-need-to-know-about-2019-singles-chart-rule-changes/074872
- Wikipedia：UK singles chart（历史格式/上限/ACR 节点）— https://en.wikipedia.org/wiki/UK_singles_chart

## 2. 实现内容

### 2.1 新增 `src/game/ukcharts.ts`（纯函数单一事实来源）
- **时间线**：
  - `ukSingleScrFor(year, week)`：2014-07-06 前 `null`；2014–2016 统一 `100/100`；2017–2018-07-05 统一 `150/150`；2018-07-06 起 `100/600`（`unified=false`）；第 27 周近似 7 月初。
  - `ukSingleAcrFor(year, week)`：2017-07-07 前未启用；2017–2018-07-05 `300/300`；2018-07-06 起 `200/1200`。
  - `ukSingleArtistCapFor(year, week)`：2017-07-07 起 `3`，此前 `null`（不限）。
  - `ukFormatCapFor(year)`：1991 前 `5`、1991–1994 `4`、1995 起 `3`（规则说明用）。
  - `ukAlbumStreamRuleFor(year)`：2015 起 `audio=true`（SEA-2）、2023 起 `video=true`、`ratio=1000`、`topTracks=16`、`neutralisedTracks=2`、`minTracks=7`。
- **折算纯函数**：
  - `ukStreamingUnits(premium, ad, ratio)`：按 SCR/ACR 比例折流媒体单位；未计入年代返回 `null`，空值/负值安全。
  - `ukAcrApply(units, streamShare, acr)` / `ukAcrAdjustedUnits(units, year, acr)`：ACR 只对估算流媒体占比部分减半（2017 约 0.78 → 2020 年代约 0.89–0.90），销量部分保持；`NaN` 安全。
  - `ukSingleStreamShareFor(year)` / `ukAlbumStreamShareFor(year)`：年代流媒体占比估算（2014 0.05 → 2017 0.78 → 2026 0.90；专辑 2015 0.30 → 2020 0.73 → 2026 0.90）。
- **ACR 状态机 `ukUpdateAcrState(input)`**：
  - 输入：`year/week`、`weeksOnChart`、`prevUnits`、`currentUnits`、`marketWow`、`prevDeclineStreak`、`prevAcr`、`ageWeeks`、`isHoliday`、可选 `oldResetEligible`；
  - 输出：`{ acr, declineStreak, wow, declined, reset, reason }`；
  - 逻辑：`declined = wow < 0 && wow < marketWow`；满足 3 周连续下降且 `weeksOnChart >= 10`（或前一周已连续 3 周下滑、本周补足第 10 周）→ 进入 ACR；已 ACR 保持；`wow - marketWow >= 0.25` 且（`ageWeeks <= 156` 或非圣诞旧作满足 `oldResetEligible`）→ 重置；`ageWeeks > 156` 未进入 ACR 自动进入；非限制年代不启用；边界 `ageWeeks === 156` 不自动 ACR。
- **主艺人上限 `ukApplyArtistCap(entries, cap)`**：按输入（已按榜分降序）每主艺人保留前 `cap` 首；`artistId` 缺失时回退 `artist` 名；`cap=null` 原样返回。
- **专辑 SEA-2**：
  - `ukAlbumSea2StreamUnits(tracks)`：**逐曲流媒体精确公式**——取正播放最高 16 首（至少 7 首；5–6 首专辑须全部曲目有播放，否则不计入流媒体）、零播放曲目不计入均值、前 2 首中和为其余均值、总流 / 1,000；
  - `ukAlbumSea2AdjustedUnits(units, year, neutralisationFactor)`：游戏内建模——只对年代流媒体占比部分乘中和因子（2015 前不作用），无 NaN。
- **文案**：`ukChartRulesNote(year)` 按年代输出中英文混合规则说明（2014/2015/2017/2018/2023 等分界年均写明日期、比例、门槛）。

### 2.2 `src/game/regioncharts.ts` 引擎接入
- `RawEntry` 新增 `ageWeeks / isHoliday / ukRawUnits / ukDecline / ukAcr / ukFirstAbs`；本地乐坛候选补上 `artistId` 与 `ageWeeks`（玩家候选按 `releaseAbsWeek` 取年龄、带上 `isHoliday`）。
- `processRegionCharts` 在排序取 top20 前对 UK 应用：
  - **UK 单曲**：`applyUkSinglesChartRules`——用上周 `regionChartsMeta.units` 计算候选市场 Wow，逐曲运行 ACR 状态机（3 周连续低于大盘低点、最早第 10 周、3 年重置/超 3 年自动 ACR/旧作路径），把 ACR 应用到候选流媒体部分；再按 2017-07-07 起每主艺人 3 首上限截断；meta 写入原始单位 `units` 与 `ukDecline / ukAcr / ukFirstAbs`，供下周比较。
  - **UK 专辑**：`applyUkAlbumsChartRules`——玩家专辑以同企划在榜单曲占专辑本周消费的集中度近似「前两首热单」集中度，计算 `neutralisationFactor`（0.42–0.98，热单越集中越低），再经 `ukAlbumSea2AdjustedUnits` 只作用于流媒体部分；本地专辑用稳定 hash 因子（0.83–0.97）模拟不同专辑的曲目集中度差异。
- `types.ts` 的 `regionChartsMeta` 可选追踪字段扩展，旧存档缺少字段全部按缺省 0/null 安全处理；`chartarchive` 归档结构不变。

### 2.3 规则百科、地区榜文案与研究来源
- `REGION_CHART_DEFS.uk.note`、`MARKET_CHARTS.uk.notes`、`marketFormulaText('uk', year)` 改为 `ukChartRulesNote(year)` 的动态口径（此前文案「10 周后下滑触发」不准确）。
- `marketplays.ts` 英国 `chart / formulas / pitfalls / eras` 更新为精确时间线、ACR 只减半流媒体、主艺人 3 首上限、专辑 SEA-2；来源追加 **6 条** Official Charts / Music Week 官方规则与公告。
- `sim.ts` 年度规则提示新增 2015 / 2017 / 2023 的 UK 条目，并在 2014 / 2018 提示中补充英国榜节点。
- `Charts.tsx` 规则弹窗新增「🇬🇧 英国 Official Charts 规则（r68 按官方规则）」卡片并用 `ukChartRulesNote(year)` 按当前年份显示，同时说明游戏内集中度近似的建模方式。
- `Menu.tsx` 玩法指南「榜单规则」与「经营与自动化」新增 r68 规则块；`App.tsx` 页脚 r68；`public/sw.js` `encore-shell-v68`；`project.pbxproj` `1.68.0 / 68`。

### 2.4 旧存档兼容
- 新增 `ukcharts.ts` 全部纯函数；`regionChartsMeta` 新字段均为可选，旧存档缺 `units / ukDecline / ukAcr / ukFirstAbs` 时按 `null/0/false` 处理，不会产生 NaN。
- `RawEntry` 新字段在本地与玩家候选构造时补齐；旧存档的已有 `regionWeekly`、`releaseAbsWeek` 字段始终存在；`perf.ts` 70 周 meta 清理逻辑不变。
- 不修改地区榜数量与地区销量结构（保留美国 / 英国 / 欧洲 / 日本 + 全球巡演榜；韩/拉美/澳新仍只有销量与知名度）。

## 3. 与真实规则的建模边界（透明说明）
- 游戏不保存逐首英国流媒体明细，因此：
  - ACR 的「流媒体大盘」用候选榜单位周环比代理；流媒体占比按年代估算；ACR 的判定与重置状态机按真实规则实现。
  - 专辑 SEA-2 用「同企划在榜单曲本周 UK 消费占比」近似前两首热单集中度；`ukAlbumSea2StreamUnits(tracks)` 保留官方逐曲精确公式供交叉验证/未来逐曲数据接入。
- 官方人工手动重置（每专辑 2 首、提前一周、OCC/CSC 审批）与 1 月自动重置暂停不模拟；实体格式上限只作为规则说明，不改动地区销量/收入结算（引擎格式需求与销售结构保留原样）。

## 4. 验证

- 新增 `scripts/r68test.ts`：**24 项断言全过**。
  - 时间线：SCR / ACR / 主艺人上限 / 格式上限 / 专辑 SEA-2 各边界（2014 W26/W27、2017 W26/W27、2018 W26/W27、2013/2016/2026、2014/2015/2022/2023 专辑）。
  - 折算：流媒体单位 SCR/ACR 对比（100 付费 + 600 广告 = SCR 2 / ACR 1）、ACR 只减半流媒体贡献（1000 单位 × 0.8 流媒体占比 → 600，不是 500）、年代占比、NaN/负值安全。
  - ACR 状态机：启用前不触发、第 9 周不触发、第 10 周连续 3 周下降触发、第 9 周已连续 3 周下降后第 10 周补足、低于大盘的严格比较（-4% vs -5% 不算、+1% 不算、-10% vs -2% 算）、ACR 保持、3 年内 +25pp 重置/20pp 不重置、>156 周自动 ACR/恰好 156 周不自动、圣诞旧作不可旧作重置、非圣诞 oldResetEligible 才重置。
  - 主艺人上限：A/B 各 3 首、C 保留、顺序保持；无 artistId 回退；cap=null 不限制。
  - 专辑 SEA-2：16 首均等、前两首高度集中、5/6 首全正/含零、4 首不计、零播放不计入均值、超过 16 首只取最高 16 首；游戏建模只作用流媒体部分、2014 前无影响、NaN 安全。
  - 规则文案：1990/2014/2015/2017/2018/2020/2023 全部关键日期、比例、门槛与关键词。
  - 引擎集成：2019 年开局推进 14 周，UK 单曲榜快照存在、榜分有限无 NaN、同一主艺人 ≤3 首，`regionChartsMeta` 写入原始 `units` 与 `ukAcr` 状态。
- 全套快测：**54 个测试全部 PASS**（53 个既有 + `r68test`）。
- 3 个长测全部 PASS / 异常 0：`longtest 1990 40 390`（2080 周，覆盖 2014–2030 英国规则）、`longtest 1958 35 389 partial`、`autolong 1995 15 395`（覆盖 2014–2018 英国规则节点）。
- `tsc --noEmit` 通过；`vite build` 产出 `assets/index-Bszsjgq4.js`（2,457,010 B）+ `assets/index-C1eQz7zZ.css`（78,278 B）；`release/Encore-win32-x64` 209 文件 ≈ 2,098.4 MB，`Encore.exe` 打包成功并同步新版前端。
- r68 UI 巡检 **10/10**、console error 0：页脚 r68；规则百科含 r68 UK 规则块（ACR / 3 首上限 / SEA-2）与 r67/r66/r65/r64 规则；榜单中心 4 地区 + 全球巡演；规则弹窗新增「🇬🇧 英国 Official Charts 规则（r68 按官方规则）」卡片（2020 年显示 SCR 100/600、ACR 200/1,200、25 个百分点、超过 3 年自动 ACR、主艺人 3 首上限、SEA-2 至少 7 首 / 16 首 / 前 2 首中和 / 1,000 流=1 张，视频流 2023-01 起计入）；颁奖礼、论坛、财务无 NaN；字符串自动存档正常。
- iPad 适配巡检（触屏粗指针模拟）竖屏 744×1133 / 横屏 1133×744：11 个主页面全部打开、无横向溢出、独立窗口不超出视口、规则百科 / 创立子厂牌弹窗铺满视口且底部按钮可见、无控制台错误（0 errors）。
- 打包 exe CDP 冒烟：页面加载 `resources/dist/index.html` 的 `./assets/index-Bszsjgq4.js`；页脚「更新版 · 2026-12-23 · r68」；SW `encore-shell-v68`；r68 / r67 / r66 / r65 / r64 / r63 / r62 / r61 / r60 / r58 / r57 / r56 / r55 / r54 / r53 / r52 文案均存在于 bundle；推进一周后 Electron IPC `saveMeta`/`saveRead` 字符串存档正常（`auto.json` 约 1.18MB、周次一致、`community.rates` 存在、自动存档开启）。
- iOS IPA：推送后计划用 GitHub Actions 手动 `workflow_dispatch`（`runner=macos-15-intel` 规避 macos-26 容量排队）产出 `Encore-unsigned-ipa-r68`，下载校验版本 `1.68.0 (68)`、bundle 与本地 `ios/App/App/public` 一致。
