# r81 · 作品全成本 P&L 与利润率校准：为什么不是 70%？

> 金曲年代 ENCORE 1.81.0 (81) · 2026-12-24
>
> 起因：玩家反馈「每张作品的利润率都是 70% 左右，现实中是这样吗？」  
> 结论先说：**现实中不是。** 70% 是游戏里作品页旧口径漏算**版税**与**前期录制成本**造成的会计假象；把全部成本计入后，诊断中的热门作品全成本利润率约 **20%–37%**（单张爆款贡献利润），而三大唱片公司整体营业利润率只有 **10%–21%**。r81 已修正口径并把真实行业数据写进规则百科。

---

## 一、游戏里 70% 是从哪里来的？（代码诊断）

### 1. 旧口径公式

作品页（`Work.tsx`）与发行档案（`ReleaseParts.tsx`）此前都用：

```
显示利润 = release.totalRevenue − release.totalCost
显示利润率 = 显示利润 ÷ release.totalRevenue
```

但 `release.totalCost` 每周只累加：

```
metrics.manufacturingCost + metrics.promoCost + metrics.distributionCost + metrics.overheadCost
（部分版本还加上 totalRoyalties 字段但从不显示在累计成本里）
```

它**没有**包含：

1. **版税（royalties）**：`totalRoyalties` 是独立字段。版税成本每周在 `processReleaseWeek` 计算：
   - 艺人版税 = 唱片收入 × 合约 royalty（典型 15%–20%）；
   - 词曲池 = 唱片收入 × 14%（公司留存部分外的 writer share / publisher 外部份额）；
   - 制作人点数（0–8 点）+ 词曲作者分成；
   - 在实际热门单曲里，版税合计可占收入 **35%–39%**。
2. **前期录制 / 制作 / 母带成本**：`project.totalCost`（制作人预付 + 周录制费 + 母带 + AI 接入 / 外包等）一直留在企划上，从未进入 `release.totalCost`。
3. **recoupment 的二次虚增**：`processReleaseWeek` 中，艺人版税先被预付金（advance）抵扣（`royaltyOwed -= applied`），导致 `metrics.royaltyCost` 与 `release.totalRoyalties` 只记录**现金实付**部分；预付越多，现金版税越少，作品利润越虚高。真正的全成本 P&L 应按**全额应计版税**计提（预付只是提前支付/可回收资产，不是让版税费用消失）。
4. 此外，旧「单作品盈亏排行」的期间成本列只加制造 + 版税 + 宣传，没加发行/履约与厂牌分摊，而利润列 `byRelease.profit` 却包含它们，造成「收入 − 成本 ≠ 利润」。
5. 旧周度表「利润率」是**单周运营利润 ÷ 单周收入**，不含前期录制成本摊销与 recoup 追补，与头部「累计利润率」混用同名，也让玩家困惑。

### 2. 诊断实测（同一批模拟发行，修复前口径 vs 全成本口径）

诊断设定：沙盒，艺人名气 72 / 粉丝 250 万 / 死忠 50 万、全约 bookingShare 25% / royalty 18%、制作人预付制（0 点）、标准方式、40 周表现（2026-12 诊断脚本）：

| 年代 | 类型 | 发行期运营成本（旧 `totalCost`） | 应计版税（旧口径漏算） | 录制成本 | 旧显示利润率 | 全成本利润率 |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1995 | 单曲 | $1,911,398 | $2,286,857 | $19,786 | **67.4%** | **28.1%** |
| 1995 | 专辑 | $6,160,698 | $8,269,857 | $114,461 | **70.9%** | **31.4%** |
| 2005 | 单曲 | $503,530 | $732,973 | $22,668 | **73.2%** | **33.0%** |
| 2005 | 专辑 | $3,516,357 | $4,935,304 | $130,638 | **72.2%** | **32.2%** |
| 2015 | 单曲 | $54,874 | $121,654 | $22,822 | **82.4%** | **36.1%** |
| 2015 | 专辑 | $873,035 | $1,606,645 | $129,297 | **78.8%** | **36.7%** |
| 2020 | 单曲 | $270,750 | $331,912 | $23,970 | **68.2%** | **26.4%** |
| 2020 | 专辑 | $3,702,141 | $3,892,733 | $134,700 | **62.9%** | **22.6%** |
| 2026 | 单曲 | $359,984 | $448,694 | $27,705 | **68.7%** | **27.3%** |
| 2026 | 专辑 | $4,331,438 | $4,299,148 | $158,850 | **60.7%** | **20.3%** |

> 表中都是**热门作品**（40 周内表现良好的发行）。把旧 `totalCost` 加上「应计版税 + 录制成本」后，70% 立即回到 20%–37%；而现实中大量失败作品是负利润。旧周度运营利润率（`history.profit / revenue`）约 22%–43%，也因为按现金版税（recoup 后）与不含前期录制摊销而偏高约 1–7pp。
>
> 修复后模拟验证（`r81test`）：2020 单曲旧口径 69.0% → 全成本 25.5%；1995 单曲旧口径 66.1% → 全成本 26.6%，应计版税占收入 39%；预付 500 万美元时现金版税仅 $61,658，但应计版税 $114,508（差额 $52,850 为 recoup 抵扣），全成本口径仍按 $114,508 计提、利润率 22.0%。

---

## 二、现实中唱片业/单张作品的利润率是多少？

### 1. 三大唱片公司 2025–2026 最新财报（公司整体 + 分部口径）

| 公司 | 财年 | 收入 | 营业成本 / 收入 | SG&A / 收入 | 营业利润 / 利润率 | 调整后口径 |
| --- | --- | --- | --- | --- | --- | --- |
| **Universal Music Group** | FY2025（截至 2025-12-31） | €12,507M | €7,196M / **57.5%**（艺人成本 €5,836M = 46.7%；产品成本 €1,360M = 10.9%） | €2,982M / **23.8%** | €1,998M / **16.0%** | EBITDA €2,538M / 20.3%；调整后 EBITDA €2,810M / **22.5%** |
| **Warner Music Group** | FY2026（截至 2026-09-30） | $7,437M | $3,997M / **53.7%** | $1,912M / **25.7%**（另重组减值 $65M、摊销 $283M） | $1,177M / **15.8%** | 调整后 OIBDA $1,770M / **23.8%** |
| **Sony Music** | FY2026（截至 2026-03-31） | ¥2,120.1B | — | — | ¥447.0B / **约 21.1%**（含 Peanuts 追加收购一次性重估收益 ¥34.7B；剔除后约 412.3B / **19.4%**） | 未单独披露 |

- **公司整体**：三大厂牌最近财年营业利润率约 **10%–21%**（FY2025–FY2026：UMG 16.0% / WMG 15.8% / Sony Music 21.1%，其中 WMG FY2025 因 $234M 重组减值仅 10.3%，Sony 剔除一次性收益后 19.4%），调整后 EBITDA/OIBDA 约 **20%–24%**；净利润率更低（UMG 归母净利 €1,533M ≈ 12.3%；WMG 归母净利 $741M ≈ 10.0%）。
- **分部也到不了 70%**：UMG FY2025 录制音乐 adjusted EBITDA 利润率 **25.6%**、音乐出版 24.3%、周边/其他仅 **2.0%**（€16M / €811M）；WMG FY2026 录制音乐营业利润率 **21.8%** / 调整后 OIBDA **25.9%**，音乐出版 18.0% / 28.9%（出版 A&R/词曲成本占收入 62.4%）。表现最好的录制/出版分部也在 18%–29% 区间，且未分摊总部费用。
- 这些还是拥有庞大目录曲库、出版业务和头部艺人的规模化厂牌；新签约艺人/新发行往往更差，要靠目录和少数爆款跨作品补贴（cross-collateralization）。来源：[S1] UMG；[S2] WMG FY2026 8-K/10-K；[S3] Sony FY2026 20-F。

### 2. 单张唱片 / 单曲的 P&L 行业拆解

- **艺人版税**：传统唱片约常见 13%–18% of PPD（批发价），新人 13%–16%、中坚 15%–18%、一线 18%+；部分零售口径 10%–20%；producer 2–5 点；出版/机械版税另计。英国 CMA 调查 2021 年主流厂牌录音艺人平均毛分成率约 **26.3%**（按净收入口径），扣制作人分点后约占英国流媒体总收入 16%，词曲作者约 12%。→ 版税与词曲/制作人分账通常吃掉厂牌实收的 25%–40%。[S4][S5][S13]
- **录制成本**：Soundcharts 模拟主流单曲录制/混音/母带 $8K、MV $50K、封面 $1K/首；A2IM 2025 独立厂牌会员平均专辑制作成本近 **$33K**、单曲近 **$3.1K**；Business Insider 采访的主流全长专辑录制（仅制作/混音/母带）常见 **$250K–$300K**，整张专辑制作 + 营销 + 推广投入常达数十万至数百万美元。[S6][S12][S14]
- **营销 / 推广**：Soundcharts 行业模拟费率：营销约为收入 14%、推广约 10%（且多数合约要求最低投入承诺，marketing commitment 可达 $150K、promotion $80K）；WMG FY2026 销售与营销占录制音乐收入约 10.5%，UMG SG&A 占公司收入 23.8%（含人员/总部）[S2][S6]。

- **分成**：传统唱片约 15/85（艺人 15%、厂牌 85% 录音收入）；独立发行/D2C 到手 80%–90% 但需自付制作、营销、履约、退货；net profit deal 净利 40%–50% 给艺人（先扣全部成本）。[S6][S7]
- **盈亏平衡**：Soundcharts 按 15/85、$150K 营销、$80K 推广、$8K/首录制、$50K MV 等模拟，一个中等主流发行周期需约 **1.74 亿次流媒体**才回本；多数新发行到不了。Sound on Sound 独立厂牌经验：每张专辑约 £4 收入中，营销约 25%、制造约 25%，剩下 50% 才留给艺人版税、出版版税与厂牌利润——净利率个位数到 10%+，不是 70%。[S6][S8]
- **成本结构（UMG 2025）**：艺人成本 46.7% + 产品成本 10.9% = 营业成本 57.5%；SG&A 23.8%；营业利润率 16.0%。即每 €100 收入，扣除艺人/产品/管理后只剩 €16 营业利润。这是全公司混合口径（含目录高毛利），新发行只会更低。
- **典型“爆款单张”**：在最好的情况下，一张超级热单（2 亿–3 亿次播放、录制/营销 $150K+$150K 级别）的厂牌全成本贡献利润率约 **7%–26%**（未计预付利息、税费与总部固定费）；若只扣制造/发行、不看录制营销，边际贡献可达 45%–70%。这是热门作品的**全成本贡献利润**，不是行业平均，也不是 70%；中腰部/亏损发行会把组合拉回 10%–20%。超级爆款需要 1.79 亿次流媒体才回本（按厂牌实收 $0.00267/次、all-in 版税 27%、管理分摊 10% 估算）。[S6][设计估算]
- **流媒体分账链（每 $100 美国订阅收入，DiMA 2025 口径）**：DSP 约 **$26.30**、唱片公司 **$43.28**、录音艺人 **$9.23**、制作/录音协作者 **$2.34**、词曲作者 **$8.24**、出版商 **$3.66**（未计预付款 recoupment）；Spotify 2024 年支付权利方约 **$100 亿**、2025 年 **>$110 亿**，约一半流向独立艺人/厂牌；Spotify FY2025 收入 €17.186B、营业成本占收入 68.0%、营业利润率 12.8%。→ 消费者每 $100 中平台拿走约 $26–30，厂牌实收约 $47–55；唱片公司那部分还要覆盖艺人预付、制作、营销、发行、人员与租金。[S9][S10]
- **每千次播放（权利方）**：Duetti 2024 混合均值约 **$3.41**（Spotify $3.00 / Apple $6.20 / Amazon $8.80 / YouTube $4.80）；Dynamoi 2025–26 Spotify 全球典型约 **$3.68**、美国约 **$4.41**；独立发行平台 Spotify 约 $3–$4/千次，百万播放只产生约 $3,000–$4,400 毛收入，扣除制作/营销后所剩更少。Spotify 官方不承诺固定每次播放费率；这些是结算样本均值。[S10][S11]
- **制作与发行成本**：A2IM 2025 调查：独立专辑制作平均近 **$33,000**、单曲近 **$3,100**；主流厂牌专辑录制常见 **$250K–$300K**；黑胶 300 张压盘约 **$8.99/张**（$2.7K–$3.2K）；D2C 黑胶 $30 售价在扣制造 $9、平台/支付/履约约 $10 后贡献约 $11（37%），尚未计录制/营销/库存。发行：DistroKid $24.99/年起、100% 到手；TuneCore $22.99/年起、100%（社交平台另抽 20%）；CD Baby $9.99/单曲、$14.99/专辑 + 流媒体抽 9%；Bandcamp 平均约 82% 到艺人/厂牌。[S12][S14]
- **三层口径**：① **边际贡献**（只扣制造/发行/平台/版税等直接变动成本，不含录制与固定管理费）可到 **45%–70%**，数字商品甚至 75%–90%；② **成功项目全成本 P&L**（扣录制、营销、版税、分摊后）约 **10%–25%**（超级爆款 20%–40%）；③ **规模化厂牌营业利润率** **10%–21%**（最新 UMG 16.0% / WMG FY2026 15.8% / Sony Music 21.1%，剔除一次性后 19.4%），调整后 EBITDA/OIBDA 20%–24%，录制/出版分部营业利润率约 18%–22%、调整后 24%–29%。**70% 只接近口径①的上限，且在爆款上才成立**；旧游戏恰好把口径①当成了“累计利润率”。[S1][S2][S3][S6][S10]
- **例外（唯一可能接近 70% 的现实角落）**：自持母带 + 词曲版权、极低营销/管理成本的 DIY 爆款（约 2 亿次流媒体、分销抽 10%–15%、录制+营销 $150K–$200K 时净利率约 70%–79%）；这是极端个例，不是厂牌平均。三大与上市音乐公司均不披露逐张作品 P&L。[设计估算]

### 3. 那 70% 在什么情况下可能出现？

- **单品毛利（gross margin）**：数字下载/流媒体（扣平台分成后）或 D2C 实体/数字商品，在**未计**艺人版税、词曲、制作、营销、人员、租金、预付坏账时，可能看起来 60%–85%；但这不是厂牌/作品净利。
- **超级爆款的“简化贡献利润”**：只扣制造/发行、把录制与营销视作已沉没，忽略版税和 overhead 时可能接近 60%–70%。
- **D2C/周边/收藏品（r80 的掉落/会员）**：直营毛利高（如 D2C 商品/数字包 60%+），但规模小、且需扣平台/支付/履约/退货；Patreon 平台费+支付后创作者$10 到手 $8.41 也只是**平台后、税前、未扣制作成本**的净额，不是净利率。
- **错误口径**：游戏旧版正是这种错误口径——漏版税 + 漏录制成本 + recoup 抵扣。现实中没有任何主流唱片公司长期以 70% 营业利润率经营。

---

## 三、r81 实装内容

### 1. 新增全成本口径纯函数（`src/game/releases.ts`）

```ts
export interface ReleaseFullPL {
  revenue: number;
  releaseOpsCost: number;  // release.totalCost：制造 + 宣传 + 发行/履约 + 8% 厂牌运营分摊 + 直接附加
  royaltyCost: number;     // release.totalRoyaltyAccrued（旧存档回退 totalRoyalties）
  productionCost: number;  // 企划 totalCost 按同企划已上线作品均摊
  totalCost: number;       // 三项之和
  profit: number;          // revenue − totalCost
  margin: number;          // profit / revenue（0–1）
}
export function releaseAllocatedProductionCost(s, rel): number
export function releaseFullyLoadedPL(s, rel): ReleaseFullPL
```

- `WeekMetrics.royaltyAccrued` / `Release.totalRoyaltyAccrued` 新增（可选字段，旧存档回退 `totalRoyalties`）：
  ```
  royaltyAccrued = 唱片收入 × 合约 royaltyRate（全额，不扣 recoup）
                 + (词曲池 14% − 公司留存词曲份额)
                 + 制作人点数 + 词曲作者分成
  ```
  实际现金流 `royaltyCost` 仍保持原样，仅用于周报现金/运营利润；**作品全成本 P&L 使用 royaltyAccrued**。
- **录制分摊**：`project.totalCost`（制作人预付 / 周录制 / 母带 / AI 制作接入等）按同企划**已上线作品数**均摊：单曲企划 100%；专辑/EP 企划由先行单曲、后续单曲与专辑均分；合计恰好等于企划成本，不重复、不遗漏。旧存档无项目成本则按 0 安全回退。
- **不含**公司总部固定管理费（员工薪资、租金、未回收预付坏账）——这些属于公司级周报；因此单张热门作品全成本利润率（20%–37%）高于公司整体营业利润率（10%–21%）是合理的。

### 2. UI 修正

- **作品页 `Work.tsx`**：
  - 顶部 KPI：「累计收入 / 全成本 / 盈利」= 全成本（运营 + 应计版税 + 录制分摊）与全成本利润；
  - 「💰 财务与荣誉」卡：标题改「成本 / 收入 / 盈利（全成本口径 r81）」，KPI 改为「累计收入 / 累计全成本 / 累计盈利（全成本）/ 累计应计版税」；显示全成本利润率、累计应计版税（含现金已付）、全成本回本进度；增加口径说明；
  - 周度表头改为「周运营利润 / 周运营利润率」，tooltip 与说明明确不含前期录制成本摊销与 recoup 追补。
- **发行档案 `ReleaseParts.tsx`**：财务总览同步改为全成本口径（累计全成本、累计利润（全成本）、累计应计版税、全成本利润率与口径提示）。
- **详细财报 `FinancePanel.tsx`**：
  - 期间「单作品盈亏排行」成本列修正为 `收入 − 期间贡献利润`（含制造/版税/宣传/发行/分摊，不再漏发行与厂牌分摊），并标明「期间口径」；
  - 新增「💎 作品终身全成本盈亏（r81）」表：收入、全成本（运营 + 版税 + 录制）、终身利润、全成本利润率、分项拆分，默认按终身利润排序；
  - 注释引用三大唱片 FY2025–FY2026 营业利润率 10%–21% / 调整后 EBITDA/OIBDA 20%–24%，解释热门单张 > 公司整体是正常现象。
- **规则百科 / 研究来源**：`Menu.tsx` 在 r80 前新增 r81 规则块（问题定位、行业数据、全成本公式、UI 同步）；`marketplays.ts` 追加 11 条来源（UMG / WMG FY2026 / Sony FY2026 / Soundcharts / Arts Law / Sound on Sound / DiMA / Spotify / UK CMA / A2IM / Business Insider）。
- 版本：`1.81.0 (81)`、页脚 `r81`、SW `encore-shell-v81`、iOS `81 / 1.81.0`。

---

## 四、验证记录

- `r81test`：**6 PASS / 0 FAIL**——① 全成本公式（收入 100K − 运营 30K − 应计版税 20K − 录制分摊 40K = 利润 10K / 10.0%）与专辑企划 120K 按 3 首已上线作品均摊 40K/首；② 旧存档缺 `totalRoyaltyAccrued` 回退 `totalRoyalties`、无企划/零收入/负数边界；③ 2020 单曲真实发行：应计版税写入 + 全成本利润率 25.5%（旧口径 69.0%）；④ 预付 500 万美元 recoupment：现金版税 $61,658 vs 应计版税 $114,508，全成本利润率仍按 22.0% 计；⑤ 1995 CD 单曲：旧口径 66.1% → 全成本 26.6%，应计版税占收入 39.0%；⑥ 8 首共享专辑企划先发 2 首单曲各摊 1/2（$67,350/首），专辑上线后三作各摊 1/3（$44,900/作），合计恒等于 $134,700。
- `tsc --noEmit`：通过。
- 全部快测：**66 / 66 PASS**（原 65 + `r81test`；含 `r80test` 30 PASS）。
- 长测：`longtest 1990 40 390` **PASS**（Coverage 195/195、Anomalies none、2080 周、平均 18.27ms/周、40.1s、状态 42.43MB）；`longtest 1958 35 389 partial` **PASS**（Anomalies none）；`autolong 1995 15 395` **PASS**（15 年自动托管、Anomalies none、24 发行、22 巡演、40 周边线、15 年归档）。
- 构建：`dist/assets/index-BhgHVknR.js` **2,862,981 B**（SHA256 `50105CFEEB6AC0F1FF20E05794355797A96E9536B944EFB25C6B6660E42A6D80`）、CSS `index-C1eQz7zZ.css` 78,278 B（SHA256 `BDC6E2D63BD7462EC44CED246DB946F4C3F9C32487F57AF7A2F5148088CC5A5E`）；版本 `1.81.0 (81)`、页脚 `r81`、SW `encore-shell-v81`；`dist` 已同步到 `ios/App/App/public/`。
- UI 巡检 `audit-r81-ui.cjs`：**24 / 24 PASS**，console errors **0**（规则百科 r81 文案、作品页顶部「累计收入 / 全成本 / 盈利」、财务与荣誉全成本卡、详细财报终身全成本盈亏表、全部历史回归）。
- iPad 适配 `audit-r81-adapt.cjs`：竖屏 744×1133 / 横屏 1133×744 全部页面与独立弹窗 **ERRORS: 0**。
- Windows 打包：`release/Encore-win32-x64/` **209 文件 / 2,200,751,193 B（2,098.8 MB）**。
- exe CDP 冒烟：**PASS**——加载 `assets/index-BhgHVknR.js`、页脚 `r81`、SW `encore-shell-v81`、`hasR81Copy: true`（r81 + r80 + r78 + r77..r52 历史文案全部 true、r59 旧文案已移除）、IPC 字符串自动存档 1,293 KB 且 meta/save 周次匹配。
- **CI / 产物**：本地提交 `8787650`（远端主体 `390732e`）；Pages run [`51577595760`](https://github.com/memyselfei/Encore/actions/runs/51577595760) **success**；自动 iOS run `51577595706` 已取消；手动 iOS run [`51577654164`](https://github.com/memyselfei/Encore/actions/runs/51577654164)（`macos-15-intel`）**success**。IPA：`release/Encore-unsigned-ipa-r81/Encore-unsigned.ipa` **38,800,729 B**，SHA256 `455795AC20C7FA814C24A18559E2F321D02D25D6775DEC5BB9C6CC99B0904C1E`；下载 zip **38,801,093 B**，SHA256 `31C7A7BD19B940C41BEBE2D524D9B43710E4EEF9D2ED051D423D3CCBDC4A9946`。解包校验：`CFBundleIdentifier=com.encore.labelgame`、`CFBundleDisplayName=金曲年代`、`CFBundleShortVersionString=1.81.0`、`CFBundleVersion=81`、`MinimumOSVersion=16.0`；`index.html` 引用 `assets/index-BhgHVknR.js` + CSS，SW `encore-shell-v81`；r81 / r80 / r78 / r77 / r72 等 20/20 文案 true；IPA 内 bundle 与本地 `dist`、`ios/App/App/public/` SHA256 完全一致。
- **线上校验**（https://memyselfei.github.io/Encore/ ）：首页引用 `assets/index-BhgHVknR.js` + `assets/index-C1eQz7zZ.css`；`sw.js` 含 `encore-shell-v81` 且旧 `encore-shell-v80` 已替换；线上 JS 2,862,981 B / CSS 78,278 B 的 SHA256 与本地 `dist` 完全一致；r81 全成本 P&L、UMG FY2025 16.0%、WMG FY2026 15.8%、Sony FY2026 21.1%、DiMA 2025 $43.28 及 r80 / r78 / r77 / r76 / r72 等文案 **23/23 true**。

---

## 五、参考来源

1. Universal Music Group, *Annual Report 2025 / Q4 & FY2025 Results*（2026-03） — https://www.universalmusic.com/universal-music-group-n-v-reports-financial-results-for-the-fourth-quarter-and-full-year-ended-december-31-2025/ ; https://assets.ctfassets.net/e66ejtqbaazg/1udUsEw4KyDsBdqhT4r0B6/d953d514b1cc208068aac7e18a517b85/UMG_2025_Annual_Report.pdf
2. Warner Music Group, *FY2026 Q4 & Full Year Results 8-K / 10-K*（2026-11-19） — https://www.sec.gov/Archives/edgar/data/1319161/000131916126000040/q42026ex991.htm ; https://www.sec.gov/Archives/edgar/data/1319161/000131916126000042/wmg-20260930.htm
3. Sony Group, *FY2026 20-F / Consolidated Financial Results*（2026-05/06） — https://www.sec.gov/Archives/edgar/data/313838/000119312526274893/d28719d20f.htm ; https://www.sony.com/en/SonyInfo/IR/library/presen/er/pdf/25q4_sonypre.pdf
4. Arts Law Centre of Australia, *Recording Agreement Factsheet*（2024-06） — https://www.artslaw.com.au/wp-content/uploads/2024/06/09_Recording_Agreement_Factsheet.pdf
5. Bart Day Law, *Net Profit Deals* — https://bartdaylaw.com/net_profit_deals/
6. Soundcharts, *How Do Record Labels Make Money? Inside the Release Cycle*（2019-12-31） — https://soundcharts.com/en/blog/splits-and-profits-record-deals-analysis
7. Dickinson Law, *Royalties & Recording Contracts* — https://sites.psu.edu/entrepreneurshiplaw/2018/09/10/royalties-recording-contracts-how-to-make-money-and-keep-artists-happy/
8. Sound on Sound, *Running Your Own Record Label: Part 4* — https://www.soundonsound.com/music-business/running-your-own-record-label-part-4
9. DiMA, *2025 Streaming Report*（每 $100 美国订阅收入分账：$26.30 / $43.28 / $9.23 / $2.34 / $8.24 / $3.66） — https://dima.org/wp-content/uploads/dlm_uploads/2025/06/dima-2025-streaming-report.pdf
10. Spotify, *FY2025 20-F* 与 *Loud & Clear FAQ*（FY2025 收入 €17.186B、营业成本 68.0%、营业利润率 12.8%；2025 年支付权利方 >$11B） — https://www.sec.gov/Archives/edgar/data/1639920/000162828026006874/R3.htm ; https://loudandclear.byspotify.com/faq/
11. Duetti / Dynamoi：每千次播放权利方收入（2024 混合 $3.41；2025–26 Spotify 全球 $3.68 / 美国 $4.41） — https://report.duetti.co/ ; https://dynamoi.com/data/streaming-royalties-comparison
12. A2IM 2025 独立厂牌制作成本调查（Billboard 转引：专辑均值近 $33K、单曲近 $3.1K；300 张黑胶 $8.99/张）与 DistroKid / TuneCore / CD Baby / Bandcamp 公开费率 — https://www.billboard.com/pro/new-law-indie-musicians-more-financial-freedom-guest-column ; https://distrokid.com/pricing/ ; https://www.tunecore.com/pricing ; https://cdbaby.com/pricing/ ; https://bandcamp.com/artists
13. UK Competition and Markets Authority, *Music and Streaming Market Study Final Report*（2022-11；2021 年平均艺人毛分成 26.3%） — https://www.gov.uk/government/publications/music-and-streaming-market-study-final-report/executive-summary
14. Business Insider, *Why Recording an Album Is So Expensive*（主流全长专辑录制 $250K–$300K） — https://www.businessinsider.com/how-much-money-record-album-independent-vs-label
15. Recording Industry Association of America / IFPI（全球录制音乐收入与流媒体占比背景，r80 文档已列） — https://www.ifpi.org/global-music-report/
