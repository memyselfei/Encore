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
