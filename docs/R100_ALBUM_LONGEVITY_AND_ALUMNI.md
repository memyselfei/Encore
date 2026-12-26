# r100 · 专辑常卖长尾（各市场 / 各年代）· 2 年打单限制 · 离开艺人实时状态与回签

> 金曲年代 ENCORE 1.100.0 (100) · 2026-12-26

## 一、玩家反馈与问题定位

1. **「哪怕是美国 2 钻石的专辑，专辑也是常卖型的吧」**：旧模型所有专辑都按同一条单指数衰减（2013 前 `0.916^周`、2013 后 `0.955^周`，再叠加热度快速衰减）。结果任何专辑——包括 Thriller、Adele《21》这种 2× Diamond 级巨作——半年左右销量就跌到几乎为零，不可能长卖，也不可能长期留在 Billboard 200。
2. **「为什么离开后不能打单」**：不是一条单独的规则，而是多处代码仍只查现役名单 `s.artists`：
   - `radiopromo.ts` 的拍台 / 发酵 / 买播 / `refundOrphanRadioPlans`（离队即取消全部电台计划）；
   - `MarketPlaybook.tsx` 的市场打法候选过滤 `s.artists.some`；
   - `releases.ts` 的 `createSingleRelease`（从专辑曲目打后续单曲）只查 `s.artists`；
   - 但公司持有母带（全约 / 唱片约 / 卖身契）的离队艺人旧作在 r57 起本就应可继续返工 / 精选 / 市场打法。现统一改为「看母带权 + 2 年窗口」，不再因艺人离队一刀切。
3. **「应该限制发行两年后不能打单和发豪华版」**：新增明确的 104 周（2 年）规则，见第三节。

## 二、论坛 / 行业资料研究（专辑榜单周与销量长尾）

| 市场 / 年代 | 关键事实 | 来源 |
| --- | --- | --- |
| 美国 Billboard 200 | Pink Floyd《The Dark Side of the Moon》2026-12-12 达 **1,000 周**（首周仅 1973、累计 15× Platinum 级）；Bob Marley《Legend》968 周、Journey《Greatest Hits》938 周、Metallica《Metallica》861 周、Thriller 747 周；耐卖经典在榜 10–20 年 | Billboard / Guardian / allthetopten 2026-12；Louder Sound 2023 |
| 美国 RIAA 2× Diamond 级 | Adele《21》美国首周 352k，2011 年 5.82M + 2012 年 4.41M（两年 10.23M），最终 14× Platinum；首周只占约 3%，第二年仍卖 4.41M | Billboard 2011/2012 年终、Hollywood Reporter、Wikipedia 21 |
| 美国 1991–2009 目录规则 | 1991-05-25 起：发行 >18 个月、跌出 #100 且无在播单曲的专辑退出 Billboard 200（另有 Catalog Albums 榜）；**2009-12-05 起完全取消限制**，老专辑可凭实际消费回榜长卖 | Billboard 2009-11 公告、Wikipedia Catalog Albums、Rolling Stone |
| 英国 Official Albums Chart | Top 100 长期容纳经典老专：ABBA《Gold》**1,283 周**、Bob Marley《Legend》1,264 周、Queen《Greatest Hits》**1,237 周**、Fleetwood Mac《Rumours》1,179 周；Adele《21》英国首周 208k、总 5.0–5.4M（首周约 4%），57 周才到 400 万，2020 年平均每周仍有约 1,213 等效销量 | Official Charts（ABBA 1000 周报道、Adele 21 十周年、Queen 1000 周）、Wikipedia UK longest |
| 日本 Oricon | 首周集中度高（宇多田《Distance》首周约 300 万 / 累计 447 万；Billboard Japan 统计次年周均跌至首周 17.6%），但经典 / 精选极长卖：Southern All Stars 593 周、Karisawa 545 周、Miyuki Nakajima 497 周等 33 张 200+ 周 | Billboard Japan 深ヨミ、Oricon 200+ 周整理、ChartMasters Japanese Album Sales |
| 韩国 Circle / Gaon | 实体专辑高度首周 / 首月集中（粉丝冲首周、特典签售、版本收集），大多数专辑 4 周内出榜；少数 BTS / SKZ 旧专靠持续补货与收藏需求多年累积 | Reddit r/kpopthoughts 榜单统计、r/kpop 讨论、Circle 年榜 |
| 流媒体时代 catalog | 2023 年美国 catalog（>18 个月）占专辑等效消费 **72.6%**（2022 72.2%，2021 69.8%）；流媒体让老专长尾显著变厚，同时新专仍有首周冲量 | Billboard / Luminate 2023 年终、Billboard 2022 catalog 分析 |
| 论坛讨论 | r/popheads「Best selling albums in 2019 SPS」：2019 年《21》仍卖 32.9 万等效、Nirvana《Nevermind》33.3 万、Metallica 32.9 万——30 年老专仍年年卖；ATRL「Longevity for all 23M+ album debuts」「BB200 Longevity」「Albums which peaked way after release」讨论专辑首周占比、慢热与多年在榜（Shania《Come On Over》第 110 周才创最大周、The Fame 首周 #17 最终 #2 且在榜 400+ 周） | Reddit r/popheads / UKMix、ATRL threads |

### 结论

- **专辑不是单曲**：专辑销售是「前置首周冲榜 + catalog 常卖长尾」两段混合；质量、艺人盘、精选属性和市场/年代决定两段比例。
- **市场差异**：英国 / 欧洲最慢热长卖；美国次之且流媒体时代 catalog 极厚；日本首周更集中但经典长尾持久；韩国实体最首周化、长尾最薄；拉美 / 澳新介于其间。
- **年代差异**：1970–80 年代经典专辑常卖；90 年代 CD 爆发更首周化；2000s 数字下载前后偏首周；2013+ 流媒体（尤其 2018+）长尾显著变厚。
- **排行榜**：1991–2009 美国目录规则由代码 `billboard200CatalogExcluded` 如实执行；其余年代不应再有「104 周后强制 ×0.95/周衰老」杀死长卖专辑。

## 三、实现

### 1. 专辑两段式长卖（`src/game/albumlegs.ts` + `releases.ts` + `global.ts`）

- 每个市场 / 年代的参数：`frontBase`（前置段周留存）、`weight`（常卖段占比）、`legsBase`（常卖段周留存）。
  - 前置基准：US 0.916 / 0.955（2013+）、UK 0.930 / 0.962、Europe 0.926 / 0.960、Japan 0.900 / 0.947、Korea 0.870 / 0.928、LatAm 0.920 / 0.958、ANZ 0.927 / 0.960。
  - 常卖权重基数：UK 0.20 > Europe 0.18 > ANZ 0.17 > LatAm 0.15 > US 0.13 ≈ Japan 0.13 > Korea 0.06；叠加年代（2018+ +0.085、70–80s +0.045、90s +0.025、2000s 0）、质量（`qNorm`）、知名度 / 死忠盘、精选集（+0.12）、节日（×0.5）、现场 / 混音 / 影像折减。
  - 常卖段周留存：UK 0.9890 > Japan 0.9895 ≈ Europe 0.9880 > US / ANZ 0.9870 > LatAm 0.9855 > Korea 0.9815；叠加年代（2018+ +0.0045、2013+ +0.0030、70–80s +0.0010、90s +0.0005）、质量 ±0.0018、精选 +0.0015、节日 +0.0010；clamp 0.972–0.9940。
- 周销量系数：`(1 - weight) × frontBase^周 × 前置热度 + weight × legsBase^周 × 常卖热度`；前置热度仍为 `0.08 + 0.92×heat/100`，常卖热度为 `0.62 + 0.38×heat/100`。热度退潮后常卖段仍稳定出货。
- 海外：`computeOverseas` 用 `albumRegionShapeRatio` 将美国口径周销量换算为当地曲线（如英国/欧洲 2 年后高于美国、韩国低于美国）。
- 榜单：移除 `albumAgeMult = wk > 104 ? 0.95^(wk-104)` 的强制衰老，改为 `albumAgeMult = 1`；1991–2009 仍由 `billboard200CatalogExcluded` 处理目录专辑规则。
- 数值校准探针（高质量 88 分 / 死忠比 0.4 / 知名度 75）：热退后第 2 年相对首周峰值——US 1984 约 7.9%、US 2020 约 14%、UK 1984 约 12.7%；第 5 年 US 1984 仍约 1.5%（旧模型约 0.0001%）。

### 2. 发行 2 年限制（104 周）

- `RELEASE_PROMO_WINDOW_WEEKS = 104`、`releasePromoWindow`、`releasePromoBlocker`（`releases.ts`）。
- 超过 104 周进入目录期：
  - 禁止：渠道投放 / 自动投放（`campaignEffects` 清零、`setCampaignLevelManual` / `setCampaignAuto` / `autoPromoPass` 停投）、特别企划（`specialStatus`）、营销活动（`stuntStatus`）、电台拍台 / 发酵 / 买播（`radioPromoStatus`、`radioFermentStatus`、`buyQuoteBlocker`、`buyRadioStations`、`refundOrphanRadioPlans` 自动取消并退款）、地区营销 / 当地合作（`applyRegionMarketingAction`、`regionCollabAction`）、单曲返工（`reworkSingleAction`）、市场打法（`marketPlayStatus`）、从专辑曲目打后续单曲（`createSingleRelease`）。
  - 禁止：豪华版与改版专辑（`canCreateEdition` 对 `deluxe` / `repackage` 检查 104 周）；周年纪念版、现场版、精选集不受此限制。
  - 仍可：正常销售、流媒体长尾、发精选集 / 现场版 / 5 周年纪念版、出售曲库。
- 离队但母带仍归公司（全约 / 唱片约 / 卖身契）：2 年内旧作照常可打单 / 电台 / 后续单曲（修复「离开后不能打单」）；母带归艺人则仍不可。市场打法面板、电台面板、作品页、发行向导与发布新闻均支持 `alumni` 回退查找。

### 3. 离开艺人实时状态 + 回签（`src/game/alumni.ts`、`actions.ts`、`Roster.tsx`、`ArtistModal.tsx`）

- 新增 `Artist` 字段：`leftReason`、`retiredAbsWeek`、`alumniActivity`（`free_agent` / `independent` / `hiatus` / `signed_rival` / `retired`）、`alumniActivitySince`、`alumniLastUpdateAbsWeek`、`alumniRivalLabel`、`alumniRivalUntil`。
- 每周 `processAlumniWeek`：
  - 实时更新知名度、总粉、死忠、话题度、关系（快乐 / 忠诚缓慢修复至上限）；
  - 状态流转：自由身 →（26 周后可能）独立发展；独立发展 → 声势下滑可能休整；休整 → 恢复后回自由身 / 独立发展；离队 16 周后起可能被对手厂牌挖走（签约 52–104 周，期间不可回签；合约到期自动恢复自由身）；52 周后低知名度年长艺人可能自然退休；Farewell 隐退直接永久 `retired`。
  - 旧存档 `healStuckProjects` 调用 `ensureAlumniLife` 补齐基线（不会瞬间掉粉）。
- 回签 `alumniResignCheck`：
  - 必须非隐退、非对手合约、非休整、离队满 12 周冷静期、快乐 ≥18 且忠诚 ≥14、旗下艺人未达办公室上限、老板直管未满 3 组或有空闲经纪人、现金足够预付金（沿用 `computeRenewalTerms` 按原合约类型拟定的新合同）。
  - 返回逐条阻碍（cool 剩余周数 / 对手合约剩余周数 / 现金差等），UI 与动作共用同一事实来源。
- 动作 `resignAlumniAction`：扣预付金、写新合同（新起止周、版税、分成、专辑承诺）、从 `alumni` 移回 `artists`、清空离队/实时状态字段、分配经纪人 / 主厂牌、写新闻。
- UI：
  - 「旗下艺人」页签改为「离开艺人（n · x 可回签）」；卡片实时显示状态标签、近况说明、已离队周数、最后更新周、实时知名度 / 粉丝 / 死忠 / 关系、可回签或阻碍原因、预付金与回签按钮。
  - 离队艺人实时档案弹窗：当前状态 / 上次更新 / 对手合约倒计时、是否可回签 + 全部原因、实时 KPI、回签按钮、精选集入口。

## 四、验证

- 新增 `scripts/r100test.ts` **14 项**：市场 / 年代 / 质量长卖参数与长尾形状、104 周边界、豪华版 / 改版 / 周年纪念、特别企划拦截、离队母带权与 2 年窗口、旧存档初始化、实时状态更新、对手合约到期、隐退 / 休整不可回签、可回签条件与回签动作。
- 更新 `scripts/r42test.ts` 第 10 节适配 2 年规则（500 周前目录期老歌不再活跃结算且不可预约拍台；90 周内老歌仍可付费重拍并写 3 周跟进窗口）。
- `tsc --noEmit` 通过；**78 个快测脚本全部 PASS**（含 r100test 14/14、r42test ALL PASS、r30test ALL PASS、r98test 4/4、r99test 4/4）。
- 三个长测全部 PASS / 异常 0：
  - `longtest 1990 40 390`：Coverage 195/195、Anomalies none、**LONG TEST PASS**；
  - `longtest 1958 35 389 partial`：Coverage 156/195（其余为年代未解锁内容）、Anomalies none、**LONG TEST PASS**；
  - `autolong 1995 15 395`：**AUTO LONG PASS**、异常 0。
- UI 巡检（Electron 1440×960 + 远程预览页）：**40/40 PASS，console errors 0**，页脚「更新版 · 2026-12-26 · r100」，规则百科含 r100 新规则。
- `vite build`：`assets/index-DBcNKNrc.js` **3,210,414 B** + `assets/index-8crnGPvh.css` 139,452 B；`public/sw.js` 缓存版本 `encore-shell-v100`；`ios/App` 版本 **1.100.0 (100)**。
- Windows 打包：`release/Encore-win32-x64` **209 文件 / 2,201,161,671 B（2,099.2 MB）**，`Encore.exe` 正常生成。
- 线上 Pages run **51826339308 success**：线上 JS `index-DBcNKNrc.js`（3,210,414 B）/ CSS `index-8crnGPvh.css`（139,452 B）与本地 SHA-256 完全一致；sw=`encore-shell-v100`；在线检查 143/144（唯一未命中为未打进 bundle 的 docs 文件名字符串，其余规则文案含 r100 全部命中）。
- 手动 iOS 未签名 IPA run **51826373104 success**：`release/Encore-unsigned-ipa-r100/Encore-unsigned.ipa`，大小 **38,931,983 B**（zip 38,932,320 B），SHA-256 **`BFFD524F9E691338CF2E5391A4174BCC348292738A591740D7D866B86A490414`**，版本 1.100.0 (100)，bundle 与本地 dist / iOS public SHA-256 一致，IPA 内 r100 检查全部通过（仅旧 r97 页脚检查为历史项）。

---

# r100.1 增补（同轮不升版本号：1.100.0 / 100 / 页脚 r100 / sw v100）

## 一、Hot 100 点数换算与显示（`src/game/eras.ts`、`src/game/format.ts`）

### 研究口径
- Billboard 不公开完整 Hot 100 公式；采用公开估算（ChartEssentials / Firebird 2023、Talk of the Charts 2020 估算）与 Billboard 官方历史说明：
  - **销量除数**：1991–2004 实体单曲 ÷10（Billboard 2005-02-12 明确“零售单曲此前除以 10”）；2005-02-12 数字下载计入后实体+数字 ÷5；2007-08-04 起调回 ÷10（数字下载激增后降低销量权重）；2013–2021 ÷5（TOTC 2020 估算 Sales/5）；2022-01 ÷7.5 → 2022-11 ÷10（Firebird / ChartEssentials）。
  - **电台除数**：1991–2012 听众 ÷10,000（Billboard 官方口径：1 亿听众 ≈ 10,000 点）；2013–2017 ÷7,500 → ÷6,750；2018–2021 ÷6,000（Talk of the Charts 2020：Airplay/6,000，采用 Radio Songs 口径）；2022 ÷7,000；2023+ ÷8,000（ChartEssentials / Firebird 2023）。
  - **流媒体点数除数**：2013–2017 付费/广告/YouTube 视频同权，÷1,250；2018–2022 付费 1,250 / 广告·视频 1,875 / 程序化被动 2,500（Talk of the Charts 2020：1,250 / 1,875 / 2,500 权重 1 : 2/3 : 1/2）；2023–2025 付费 1,250 / 免费与视频 3,750 / 被动 5,000（ChartEssentials / Firebird 2023）。2026 权重继续按 1 : 2.5 : 4 换算到点数口径（1,250 / 3,125 / 5,000，YouTube 暂停报送不计视频）；2027 YouTube 回归并改为 1 : 2/3 : 2/3 : 0.4（1,250 / 1,875 / 1,875 / 3,125）。
  - **2005-02 前数字单曲不计 Hot 100 榜分**：2004 年 `digitalSingle` 只计销量与收入，`buildPointsBreakdown` 在 `year < 2005` 时从榜分销量中扣除数字单曲销量（有 formats 明细时）。
  - **Luminate 专辑等效单位 ≠ Hot 100 点数**：2026 Luminate Song Equivalent 为 100 付费 / 250 广告 / 400 被动流 = 1 专辑等效单位；Hot 100 点数仍为 Score（典型冠军 3–5 万/周），两者量级不同，不能直接套用 1,000 为单位。
- 参考量级校验：
  - `refPointScale(2023)=44,762`、`refPointScale(2026)=41,037`、`refPointScale(1999)=14,000`、`refPointScale(1984)=51,464`。
  - 2023 现实热单示例（3,300 万点播 + 6,600 万电台听众 + 8,000 销量）≈ **26,774 点**（销量 800 + 电台 8,250 + 付费流 13,640 + 广告流 1,697 + 被动流 509 + 视频 1,877）。
- **显示**：新增纯函数 `fmtPoints`（`src/game/format.ts`，`components.tsx` 再导出）：完整整数 + 千分位（`35,420` / `291,200`），**绝不使用 K/M 缩写**；Hot 100 / Billboard 200 周表、走势详情、拆解、周历史、发行档案、预测、电台面板、对手页、总览与作品页全部切换。折算摘要不再把销量写成「1:1」，改为各年代实际除数（如 2023「销量 10:1 · 电台 8000:1 · 付费流 1250:1 · 广告流 3750:1 · 被动流 5000:1 · 视频流 3750:1」）。
- **连带修复**：
  - 对手 Billboard 200 点数彻底与 Hot 100 参考点数解耦：`albumFactor = 0.95`、`albumScaleAi = refs.album × AI 加成`（旧公式用 `refs.album / refPointScale × 1.85`，Hot 100 点数校准后失真，1984 冠军专辑仅剩 5.9 万）。
  - 对手专辑展示用估算指标（`metricsForRivalAlbum`）改按专辑参考量量级反推，不再借用单曲参考点数。
  - 专辑曲目自行入榜点数（`charts.ts`）：TEA 曲目销量按当年销量除数折算为点数、流媒体按加权流 ÷1,250/套用 `streamPointsFor`、门槛改为 `refPointScale(year) × 2.5% / 3%`（不再拿原始销量张数当点数）。
  - `chartfill` 补位尾部的参考点数改用 `refPointScale(year) / refs.album`。

## 二、电台统治时代（1999–2004）：实体单曲崩塌 + airplay-only 单曲

- **实体单曲退场**（`eras.ts`）：`cdsingle` 需求 `[1998,1.4] → [1999,0.014] → [2004,0.016] → [2005,0.05] → [2008,0.08]`；`cassingle` 需求 `1998 0.3 → 1999 0.012 → 2000 0.008`。`formatAvailable` 阈值 0.02 → 1999–2003 `availableFormats('single', year)` 为空；2004 仅 `digitalSingle`；2005 起 CD 单曲仅作小众收藏格式可手动勾选（默认推荐仍由 `suggestFormats` 22% 规则排除）。
- **默认 airplay-only**：`defaultSingleSalesPlan(year)` 在 1999–2004（及无任何可售单曲格式的年份）返回 `withheld`；`createSingleRelease` 未传 `salesPlan` 时用它。向导 `ReleaseWizardModal` 初始节奏、切模式/选曲/沿用方案都按该默认；向导在 1999–2004 顶部显示「电台统治时代（1999–2004）实体单曲市场崩塌」说明，选择 withheld 时格式定价区替换为「无需选择发行格式与定价」说明（不显示单曲格式选择器），wide / radio_first 卡片置灰且点击给出提示；回归企划向导单曲排期默认与可用性同样处理；自动发行主管（`autoPickSinglePlan`）在 1999–2004 返回 `withheld`，回归企划执行器对旧存档/旧模板的 wide / radio_first 自动降级为 withheld。
- **withheld 不再只限 2013+ 流媒体**：`withheldSingleAirplayAllowed(year, week)`：1999+ 恒真，1998 第 49 周起为真，1997 前为假；`singleChartEligible` 原有 1998 第 49 周起 airplay-only 规则配合生效。显式 wide / radio_first 但当年没有任何可用单曲格式时（`createSingleRelease` / `releaseSingleAction`）返回明确错误并提示改选「不发售商业单曲」；`putSingleOnSale` 在当年无可售单曲格式时拒绝空转上架。
- **2004 数字单曲**：可显式 wide + `['digitalSingle']` 发售并产生销量/收入，但 2005-02 前不计入 Hot 100 销量分：`buildPointsBreakdown` 的销量分项只计实体部分，总分只来自电台（端到端测试验证）。
- **市场/宣发按 de facto airplay-only 处理**：`marketplays.ts` `global_album_cut` 不再写死 `salesPlan: 'wide'`，交由 `createSingleRelease` 按年代默认。

## 三、同台同艺人只能播一首（`radiopromo.ts`）

- **优先级** `radioReleaseOutranks(a,b)`：`releaseAbsWeek` 更晚者优先；同周按 release id 字典序小者优先（完全确定）。
- **选台与占台**：
  - `findArtistStationConflict`：扫描同艺人其它未售曲库作品里在该台 status 2/3 的最高优先级者。
  - `claimRadioStationForRelease`：不同艺人/已售曲库不冲突；若存在更高（或同级优先）作品 → 本作不能在该台加播/买播（若本作此前在本台在播则被清下）；否则清下所有更低优先级的同艺人旧作（status=4、lastOutcome='dropped'、清空 spins/audience/share、addsWeek/recurrent/downWeeks/spinTier、promoBoost、boughtUntilAbs/boughtAtAbs）。
  - `reconcileRadioStationExclusivity`：按 `artistId|stationId` 分组，只留优先级最高者；返回清下数量；`refundOrphanRadioPlans` 末尾调用（周初/读档兜底）。
- **买播**：`radioBuyQuote` 的 `free` 过滤冲突台（旧作不能买更高优先作品占用的台；新作可买旧作占用的台并在买播时替换）；`radioBuyStationQuote` 明确 blocked 文案「同台同艺人只能播一首：该台正在播 X 的《…》」；`buyRadioStations` 过滤冲突台、claim 后再扣费入账，被挡返回明确错误且不扣费。
- **周结算** `processUsRadioWeek`：周初先对在播台 claim 让位；拍台新增加播 → claim 失败记 no_add 并说明被哪首挡住，成功则备注「替换下旧单曲《…》」；有机加播 → claim 失败跳过；保底至少 1 家在播 → 跳过被更高优先同艺人占据的台，遍历可用台直到成功或全被挡；买播期强制 Power 的台同样受周初让位约束。
- **账实一致**（长测不变量）：
  - 若全美所有可用电台都被同艺人更高（同级优先）作品占据（`radioBlockedByExclusivityAllStations`），单曲计算周 airplay 前置为 0（无台可播即无听众），避免「逐台全空但顶层 airplay 仍有数」。
  - 若旧单已在本周先完成结算（`lastProcessedAbs === absWeek`），同周稍后被新单抢台：该台 status=4 但不立即清零本周已计入逐台合计的 spins/audience，只把旧单 currentWeek 与 history 末条的在播台数 −1；下周结算再清零，从而保持 `sum(逐台听众) = metrics.airplay`、`sum(逐台播放) = 周日志 spins`、active 数与日志一致。
- **规则百科**：`Menu.tsx` 电台段新增 ④ 同台同艺人限播一首说明；单曲榜段重写为 Hot 100 点数口径。

## 四、离队艺人生涯起伏（`alumni.ts` / `types.ts` / `Roster.tsx` / `ArtistModal.tsx`）

- 新字段：`alumniHotUntilAbsWeek`（爆红/翻红热度期截止周）、`alumniLastEvent`（`breakout` / `flop`）、`alumniLastEventAbsWeek`、`alumniLastEventNote`；`clearAlumniLife` 统一清理（离队/回签/隐退入口复用）。
- **周更基础漂移**：离开后无公司投入自然退热——自由身名氣 ×0.9955/周、粉丝 ×0.9962、死忠 ×0.9958；独立 ×0.9982/0.9984/0.9980；对手合约 ×0.9988/0.9990/0.9988；休整 ×0.9920/0.9940/0.9930；36 岁后按年龄加速衰减（指数 `1+(age−36)×0.006`）；热度期内逆势上涨（名氣 ×1.0012+0.05、粉丝 ×1.0015、死忠 ×1.0012，话题度下限 48）。
- **随机事件**（离队 ≥4 周且非热度期，每周判定；按自由身/独立/对手/休整不同概率与年龄、成长/写作/魅力修正）：
  - **爆红/翻红** `triggerAlumniBreakout`：名氣 +(13–29)×0.75–1.30×名气空间系数，粉丝 +25%–65%，死忠 +12%–34%，话题度 ≥58–80，关系/口碑小幅改善；获得 **26–64 周**热度期；若在休整则直接转独立发展（独立复出）；记录 4 类随机动态文案。
  - **过气** `triggerAlumniFlop`：名氣 −(8–20)×0.8–1.3，粉丝 −8%–17%，死忠 −6%–14%，话题度 ×0.45，关系/口碑下降；清空热度期；自由身/独立时若名气 <28 或 35% 概率转休整；记录 4 类动态文案。
  - 进入 2020 前后时间线（任意年代可用）；对手挖人概率在热度期 +1.2pp；热度期内不会触发大起大落。
- **实时地位同步** `syncAlumniStatus`：每周与 `ensureAlumniLife`（旧存档首次）用 `computeArtistStatus(s, a)` 重算 `statusId` 并更新 `peakTier`（不降历史峰值），不再保留离队时旧标签。离队艺人实时档案标题的 StatusBadge 与「当前乐坛地位」KPI 都按实时状态显示。
- **回签报价**沿用 `computeRenewalTerms`（基于实时 `fame^1.55`、粉丝、死忠、关系等）：同一起点下爆红后预付金约 ×1.7（135,500 → 229,000）、过气后约 ×0.75（135,500 → 101,000）；`resignAlumniAction` 回签后调用 `refreshArtistStatuses` 继承当前实时地位（爆红回来即 `breakout`、过气回来即 `past`，不是 legend 快照），并清理热度期/最近动态字段。
- **UI**：Roster 离队卡片显示 `StatusBadge`、🔥 爆红/翻红期 chip（剩余周数）、📈/📉 最近动态与周数、当前地位重算与非快照说明；实时档案弹窗新增 StatusBadge、热点 chip、最近爆红/过气段落、当前乐坛地位 KPI（按实时状态重算）；文案强调离开后会起伏、报价随当前身价变化。
- 旧存档：`ensureAlumniLife` 自动兼容缺失的新字段并按当前状态重算地位；离队/回签/隐退入口统一用 `clearAlumniLife` 清理起伏字段。

## 五、r100.1 验证

- `tsc --noEmit` 通过；**80 个快测全部 PASS**（原 78 个 + 新增 `r100radiotest`、`r100pointstest`）：
  - `r100test` 22 项：原 14 项 + 过气事件、爆红/翻红事件、热度期周更逆势上涨与实时地位同步、热度退去回落过气、旧存档 ensure 重算地位、爆红/过气回签报价差异、爆红/过气回签继承实时地位并清理字段。
  - `r100radiotest` 16 项：优先级/同周 tie/替换与让位/其他艺人与已售曲库隔离、买播单台与打包报价拦截/新单买播替换旧单/替换后旧单被拦、全量对账与 `refundOrphanRadioPlans` 兜底、周结算拍台 4 站全 no_add + 有机 0 + 保底不破例、新单反攻替换并全美零并存、同周先结算旧单后抢台保留逐台合计。
  - `r100pointstest` 21 项：各年代销量/电台/流媒除数、2026/2027 权重、refPointScale 量级、2023 现实热单 ≈26,774 点、2026/2027 非 Luminate 等效单位、2004 数字单曲不计榜分 vs 2005 计分、折算摘要、`fmtPoints` 完整整数无 K/M、1999–2004 格式清零与默认 withheld、suggest/defaultFormats、1998 W48/W49 边界、2000 默认 airplay-only 真实流程上线进榜且销量分 0、显式 wide/radio_first 被拒、2004 数字单曲产生销量但榜分 0、`releaseSingleAction` 非法配置不产生半成品。
  - 更新旧测试适配新规：`r64test` 2026/2027 点数除数；`r40/r41/r52/r57/r58/r59/r60test` 电台时代默认 airplay-only；`r60test` 后续单曲热度上限（airplay-only 单曲可给满 6.2 热支持 + 6 上线热度）。
- 三个长测全部 PASS / 异常 0：
  - `longtest 1990 40 390`：Coverage 195/195、Anomalies none；
  - `longtest 1958 35 389 partial`：Anomalies none、Coverage 与旧轮一致；
  - `autolong 1995 15 395`：AUTO LONG PASS、异常 0。
- UI 巡检：主审计 **42/42 PASS，console errors 0**（新增 r100.1 帮助条与榜单点数完整整数无 K/M 校验）；专项特性冒烟 **6/6 PASS，console errors 0**（2000 年电台时代向导默认 airplay-only、格式区隐藏、全面首发被拦截、敲定成功显示 airplay-only；离队爆红艺人卡片与实时档案显示热度期/动态/地位重算）。
- 构建与交付见下方「六、r100.1 构建与交付记录」。

## 六、r100.1 构建与交付记录（同轮不升版本号：1.100.0 (100) / 页脚 r100 / sw v100）

- 远程提交：`6225d1e`（API 推送自本地提交 `521c8b8`；remote main 新树 `3cc6317a…`，与本地 HEAD 树一致）。
- GitHub Pages：run **51835995082 success**；线上 `index.html` 引用 `assets/index-h4eeJrUQ.js`（**3,229,603 B**，SHA-256 `1A1589DFA91A688AA21283BB2AA63651B7D05E5BB024064D63BC99363210E423`）与 `assets/index-8crnGPvh.css`（139,452 B，SHA-256 `975FDB203A98D0B099EB5AB92BA9DE02C1A7344B4991667E7CFEA5104CD0CF95`）；`sw.js`=`encore-shell-v100`；在线 JS/CSS 与本地 dist 字节级 SHA-256 一致；在线检查 **154/154**（含 r100.1 全部新规则文案与 docs 文件名）。
- 手动 iOS 未签名 IPA：push 自动 iOS run 51835995113 已取消，手动 `ios-unsigned.yml`（`runner=macos-15-intel`）run **51836031060 success**；
  - `release/Encore-unsigned-ipa-r100.zip`：**38,939,602 B**，SHA-256 `3E38377BC6522CDA9600CDA0AFC0F546FA34942806E9532974C55EAC4521E949`；
  - `release/Encore-unsigned-ipa-r100/Encore-unsigned.ipa`：**38,939,003 B**（zip 38,939,602 B），SHA-256 **`4B1C3D7B663AB48B7DACED92BCCEC41EF5E6275D3E0E591DCB803C92438232F8`**，58 个条目；Info.plist `CFBundleShortVersionString=1.100.0`、`CFBundleVersion=100`、`MinimumOSVersion=16.0`、Bundle ID `com.encore.labelgame`；
  - IPA 内 `public/index.html` 引用 `assets/index-h4eeJrUQ.js` / `assets/index-8crnGPvh.css`，bundle SHA-256 与本地 dist 及 `ios/App/App/public` 完全一致（CSS 一致），`sw.js` 缓存名 `encore-shell-v100`；
  - IPA 内 r100.1 规则串检查 **141/142**（唯一未命中为历史项「更新版 · 2026-12-25 · r97」旧页脚字符串，已不在新包中；含 r100.1 全部新文案）。
- 本地 `dist/` 与 `ios/App/App/public/` 已同步为同一 bundle（旧 `index-DBcNKNrc.js` 已移除）；`dist/sw.js` 缓存保持 `encore-shell-v100`（不升版本），页面导航 network-first 确保在线/桌面更新即时生效。

## 七、r100.2 销量写实校准（接续同版本 1.100.0 (100) / r100）

- 完整规则、研究来源、公式、上限曲线、7 地区 × 13 年代模拟与测试见 **`docs/R100_SALES_REALISM.md`**。
- 与 r100.1 的衔接：单曲 1999–2004 **默认仍为 withheld（airplay-only）**，但不再把 CD/磁带单曲需求压到 0.02 以下——改为低需求、不自动推荐、可手动勾选，并由发行年低上限约束（美国 1999 150 万 → 2002 45 万 → 2003 30 万；2004 数字下载过渡 65 万、CD 单曲需求仍 0.062；各海外市场上限均 <400 万；英/欧/日 1999–2004 按本地需求倍率仍健康运转），绝无千万实体单曲。
- 本文件前述 r99/r96/r98 的旧说明中「2% 永续长尾」「美国专辑 2000 上限 4000 万 / 2025 8M」「日本单曲 1998 4.5M」及流媒体年代 0.955 前置衰减等均为历史轮次记录，已在 r100.2 由 `docs/R100_SALES_REALISM.md` 与 `src/game/global.ts` / `eras.ts` / `albumlegs.ts` 新值取代：2013+ 专辑 `FRONT_BASE.stream` 0.947–0.962 → 0.75–0.82、eraWeightAdj 2018+ 0.085 → 0.040、质量 bonus 0.09 → 0.04、legs 上限 0.62 → 0.55，并叠加纯专辑分级萎缩/首周化与专辑流媒体 core/tail 重配（见 `R100_SALES_REALISM.md` 3.4）。
- r100.2 交付（全时段×7地区曲线修订版）：快测 **81/81 PASS**（含 `r1002test` **21 项**；`r98test` 5 项、`r99test` 4 项、`r96test` 12 项、`r100test` 22 项、`r31test` 均更新通过）；`salescal --assert` 默认 14 年代 + 额外 19 年代 PASS；3 长测 PASS/异常 0（195/195、156/195 partial、AUTO LONG）；UI 主审计 **42/42** + 电台/流媒体等效专项 **5/5**、**4/4**（console errors 0）；本地构建 `index-DQb5yyRe.js`（3,250,743 B，SHA-256 `86675EEED849A09D9ABEF714F97006DDE913CD024CA5C1A230211D738ACA603E`）。交付信息：代码远程提交 **`b522b6c7`**（本地 `76588a0`）；Pages run **51939194228 success**（在线校验 172/172，线上 JS `index-DQb5yyRe.js` 3,250,743 B / SHA-256 `86675EEE…603E`）；手动 iOS run **51939222550 success**（自动 push run 51939194271 已取消）；IPA `Encore-unsigned.ipa` **38,946,479 B**，SHA-256 `B4A1D51C06407F232340E5CC8325BED41B85716FA118A41F912FD81F8E807658`（zip 38,946,933 B，`C97E6ABE…59DC`）；规则串检查 170/170；详见 `docs/R100_SALES_REALISM.md` 第 6 节。

