# r55：后期性能再优化 + 团队/办公室扩编

> 版本：r55（iOS 工程 1.55.0 / build 55，`encore-shell-v55`，侧栏 `更新版 · 2026-12-21 · r55`）
> 适用：Windows 桌面版、网页 / iPad PWA、未签名侧载 IPA。旧存档与旧归档格式保持兼容。

## 一、性能结果（同机同 seed 长测）

| 指标 | r54 基线 | r55（最终） | 变化 |
| --- | ---: | ---: | ---: |
| 40 年长测平均 `advanceWeek`（1990 + 40y，seed 390） | 19.97 ms/周 | **10.86–11.10 ms/周**（两轮） | **约 -45%** |
| 40 年长测总耗时 | 44.6 s | **24.5–25.1 s** | 约 -44% |
| 35 年长测平均（1958 + 35y partial，seed 389） | 17.75 ms/周 | **12.28 ms/周** | 约 -31% |
| 15 年自动托管长测（1995 + 15y，seed 395） | 9.03 ms/周 | **6.87 ms/周** | 约 -24% |
| 40 年长测全存档 JSON | 45.81 MB | 45.99 MB | 存档格式未变（+0.18 MB 来自团队协作后的长测轨迹差异） |
| Coverage / Anomalies | 196/196 / none | **196/196 / none** | 无回退 |

40 年长测最终计数：299 发行 / 269 企划 / 单曲榜 100 / 专辑榜 200 / 历史总榜 8,094 / 对手艺人 2,345 / 20 轮巡演 / 60 奖项；`LONG TEST PASS`。
- 仅完成性能重构、尚未接入团队协作时，同 seed 长测周数、发行数（299）、企划数（269）、历史总榜（7,989）、对手艺人数（2,237）、存档（45.81 MB）与 r54 逐项一致，确认性能优化没有扰动 RNG 消费顺序与数值口径。
- 接入团队协作后长测数值随岗位加成发生变化（历史总榜 8,094 / 对手艺人 2,345 / 存档 45.99 MB），属于预期玩法改动。
- 35 年长测：`Coverage 157/196`（仅年代未到内容）、`Anomalies none`、`LONG TEST PASS`，全存档 43.11 MB。
- 自动托管长测：`AUTO LONG PASS`、异常 0，10 企划全部完成、10 张专辑 + 10 首单曲、21 轮巡演全部完成、周边售罄 240 万件，现金 $1,417,721。

最终一轮主要热点耗时（ms，整段长测累计）：
`4_chartsAndSystems` 8,282 / `2_merchToursReleases` 5,380 / `4b_regionCharts` 4,239（其中 `4b1_candidates` 2,202、`4b2_snapshots` 1,165）/ `3_rivals` 3,051 / `4a_computeCharts` 2,720 / `8_dateYearEnd` 2,003 / `7_poolsCompact` 1,648。

## 二、性能优化内容（不改变 RNG 调用顺序）

- **`genres.ts`**：`genrePopularity` 由逐年逐流派调用曲线求值改为按年份整表缓存 `Map<number, Float64Array>`（34 流派，数值索引），未知 id 仍回退 `evalCurve`；`genreAvailable` 改 `for` 循环。
- **`regionspalate.ts` / `marketwind.ts`**：删除字符串键的 `TASTE_CACHE` / `WIND_SCORE_CACHE`，改为按年 `Float64Array(7×34)` 口味表与 `Uint8Array(7×34)` 分数表，地区/流派数值索引；未知输入保留旧语义兜底；`marketWindScore` 直接转调 `palateScore`。
- **`global.ts`**：地区索引改为数值表，`regionScaleTable` / `regionFanTable` / `FORMAT_PREF_TABLES` 按年预计算；`rawRegionShare` / `regionFanPools` 保留原求和顺序；`singlesByProject` 按企划单曲索引（引用+长度校验）；`computeOverseas` 使用索引并实时过滤已上线/版本/年龄；`jpPhysBias` 年表；地区榜加成的每地区计算只做一次；`bumpRegionPop` 缺数据时一次建全 7 地区；`overseasRegionsOf` 与 `REGION_AFFINITY` 提为常量。
- **`channels.ts`**：新增渠道数值索引与按年快照（可用性、份额、幂次份额、全渠道覆盖）；`computeRetailMix` 每渠道只算一次 `dmAll` 并复用于七条产品线与均值，保留覆盖率/需求公式与求和顺序；`allocateStreams` 预取平台/份额/付费份额，去掉循环内 `filter/reduce`，提前累加音频/节目/视频权重，保持同一求和与零 RNG。
- **`localscene.ts`**：本地艺人按市场数组引用+长度缓存；`pickGenre` 按（年→市场）缓存候选项（仍每周消费一次 `rng.weighted`）；`localUnitsBase` 预计算 7 市场×3 品类基准；`localReleaseUnits` 用 WeakMap 缓存单作品周计算，同 `absWeek` 复用 noise 并保留跨年/市场失效；`simulateLocalScene` 开场按市场一次分组，去掉每市场多次 `filter`。
- **`regioncharts.ts`**：每击构建 `ChartCtx`——艺人/作品 Map 索引（保持 `artists` 优先于 `alumni` 的原查找顺序）、各市场本地艺人 Top 9 与本地作品按 `market:kind` 预分组、玩家单曲/专辑/影像/综合候选预筛；候选函数改用索引与预分组；`tourCandidates` 反向查找 `weeklyLog`；`playerWeeklyUnits` 用逆序循环；`hasPhysicalFormat` 用 Set + WeakMap 缓存；反馈循环改用 Map 索引并保持原写回 key 格式与顺序。
- **`trackmeta.ts`**：`releaseGenreForMarket` 按（发行品→曲风数组引用+年份）缓存 7 市场结果；`tmFindProject` 复用已有索引。
- **`releases.ts` / `forecast.ts`**：宣传主管技能、财务折扣与现金预测统一经 `roleStaff` / 角色团队读取；剖面标记保留在条件启用状态（仅当 `globalThis.__ENCORE_PROF__` 为对象时计时，普通运行无开销）。

## 三、员工与办公室扩编

| 办公室等级 (`officeLevel`) | 名称 | 工位 `staffSlots`（旧 → 新） | 艺人容量 `rosterCap`（旧 → 新） | 升级费基准 | 周租基准 |
| --- | --- | --- | --- | ---: | ---: |
| 0 | 车库工作室 | 1 → **3** | 3 → **3** | $0 | $700 |
| 1 | 小型办公室 | 3 → **10** | 4 → **6** | $150,000 | $3,500 |
| 2 | 高层写字楼 | 5 → **20** | 6 → **12** | $550,000 | $9,500 |
| 3 | 唱片大厦 | 7 → **40** | 8 → **24** | $1,800,000 | $22,000 |
| 4 | 娱乐帝国 | 10 → **80** | 12 → **48** | $6,000,000 | $48,000 |

- 保留原有 5 级办公室、等级索引 0–4、升级费与周租基准；升级费与租金随年代 CPI 折算规则不变，旧存档的 `officeLevel` 直接沿用。
- **重复雇佣的实际意义**：
  - **经纪人 `manager`**：每人最多带 3 组艺人（维持原规则，多招经纪人可管理更多艺人）。
  - **厂牌主理人 `head`**：每位主理人分别负责自己的子厂牌（最多 5 个厂牌），按所负责厂牌的主理人星级结算加成；`roleStaff('head')` 保持旧版“首位在岗者”语义以免破坏旧测试/旧行为。
  - **其余 8 类专业岗位**（商务经纪 `booking`、巡演周边 `live`、宣传电台 `promo`、制作企划 `production`、发行企划 `release`、财务 `finance`、A&R `ar`、渠道供应链 `supply`）：同一岗位可雇佣多人协作——**星级最高者为主责**（同星时先入职者优先），其余所有**已启用**同岗员工按自身星级 × **0.16** 提供团队协作加成，合计上限 **+2.5 星**；等效星级 = 主责星级 + 协作加成（最高 7.5 星）。停用员工不计入团队。单员工时 `roleStaff` 仍返回存档中的原员工对象、技能不变，因此单人数值与旧版完全一致。
  - 所有按岗位读取技能的引擎入口（宣传/财务/发行/制作/演出/周边/制造/渠道/A&R/巡演预测等）均通过 `roleStaff` 或 `roleTeamInfo` 读取，自动吃到团队等效星级；财务折扣仍受 10% 上限、宣传投放折扣仍受原有上限约束。
- **UI**：「公司与财务 → 总部与团队 → 团队」显示 `工位 x/y`、每个岗位在岗人数/成员列表/薪资/带艺人或负责厂牌、团队等效星级与协作加成（如 `团队等效星级 ★5.48（主责 ★5 + 协作 +0.48）`）；人才市场卡片提示「可加入同岗团队（协作加成）」；总部办公室 KPI 显示新艺人容量与工位数；电台拍台与巡演页面的主管技能显示同步采用团队等效星级。
- `generateStaffCandidates` 默认 4 人批次与 RNG 消耗保持不变；现有长测手动招人流程与测试未改动。

## 四、验证与兼容

- `tsc --noEmit`：0 错误。
- 回归脚本 **44 个全部 exit 0**：原 43 个（含 `archivetest` 11 项、`r52test`、`simtest`、`regiontest`、`chartstest`、`fintest`、`palatetest` 等）+ 新增 **`scripts/teamtest.ts`**（26 项断言：容量表、旧 `officeLevel`、单员工旧语义、多员工最高星主责与上限 +2.5、停用排除、经纪人/主理人不叠加、8 岗位协作、财务/宣传入口、车库 3 人上限、升级后继续招聘、娱乐帝国第 80 人可入/第 81 人被拒、旧存档兼容）。
- 长测：`longtest 1990 40 390`（两轮，Coverage 196/196、异常 0、`LONG TEST PASS`）、`longtest 1958 35 389 partial`（Coverage 157/196、异常 0、PASS）、`autolong 1995 15 395`（异常 0、`AUTO LONG PASS`）。
- UI 巡检（`audit-r55-ui.cjs`，Electron + 预览构建）：
  - 版本 `r55`；首页/继续游戏/旧对象格式 IndexedDB 兼容均通过；0 控制台错误、0 死按钮、0 NaN。
  - 新公司 2020 开局现金 $500,000；推进 1 周后自动存档为 `{meta,text}` 字符串格式；存档位 1 同样为字符串格式；刷新后从菜单继续游戏正常；旧 `{meta,state}` 对象格式自动存档（现金 $777,777、2021 年第 7 周）可继续读取。
  - 公司与财务 → 团队页签显示 `团队 (0/3)`、10 个岗位、工位 `0/3`、人才市场，以及「娱乐帝国最多可容纳 80 名员工、48 组旗下艺人」和团队协作规则（每星 +0.16、合计最多 +2.5 星）。
- 打包产物：
  - `release/Encore-win32-x64`：**209 文件 / 2,200,113,764 B（约 2,098.2 MiB）**；bundle `assets/index-Cg4Quwcu.js`（2,230,189 B）+ `assets/index-tvWiSF5U.css`（73,693 B）；`sw.js` = `encore-shell-v55`。
  - 打包 exe 冒烟（`cdp-r55.mjs`）：页面从 `resources/dist/index.html` 加载，bundle 哈希正确；侧栏显示 `更新版 · 2026-12-21 · r55`；bundle 含 r55 团队/工位说明与 r54/r53/r52 文案；推进 1 周后通过 Electron IPC `saveMeta` / `saveRead('auto')` 读回字符串存档，meta 与 state 周次一致、公司名一致、现金一致，存档文件位于 `%APPDATA%/金曲年代/saves/auto.json`。
  - iOS 工程 `MARKETING_VERSION = 1.55.0`、`CURRENT_PROJECT_VERSION = 55`，`ios/App/App/public/` 已同步 r55 构建产物；未签名 IPA 由 `.github/workflows/ios-unsigned.yml` 云构建。

## 五、兼容性说明

- 旧 lz-string 归档、旧 `{meta, state}` 格式 IndexedDB 存档、旧桌面 JSON 存档继续可读（`archivetest` 与 UI 巡检双重覆盖）。
- 旧存档的 `officeLevel`（0–4）不做迁移：只是可容纳的工位/艺人上限变大；已有员工、合同、专辑承诺、财务与 RNG 状态不被改动。
- 团队协作加成为纯派生计算，不写入员工对象、不向旧存档添加字段；单员工时行为与 r54 完全一致。
