# r85 · 正式音乐同步授权写实：影视 / 全国广告 / AAA 游戏 / 预告片 · 授权期与地域 · 品类独家 · 买断 vs 后端版税

> 金曲年代 ENCORE 1.85.0 (85) · 2026-12-24  
> 本轮主题：把旧版只收一次性买断费的「快速同步许可」升级出一套正式的音乐同步授权（Major Sync Licensing）系统——按年代解锁的 11 类同步媒体、真实 Brief 条款（使用方式 / 地域 / 授权期 / 品类或媒体独家 / hero 重头戏）、买断 vs 低首付 + 后端表演版税、排他冲突、曲库出售终止后端、谈判加价、自动接洽与历史成交。

---

## 一、现实依据：音乐同步授权到底怎么赚钱？

### 1. 同步授权是“两个版权、两笔钱”

- **两份许可**：把音乐与影视 / 广告 / 游戏 / 预告片 / 综艺画面结合，通常需要 **master use license（录音母带权，由唱片公司 / 母带所有者授予）** 与 **sync license（词曲同步权，由词曲作者 / 出版商授予）**；独立音乐人若同时拥有母带与词曲则称为 **one-stop**，音乐监制最容易一次谈成。
- **首付授权费（upfront sync fee）**：签约 / 交付时一次或分期支付。行业公开费率区间（2026 多方估算）：
  - 独立 / 中小成本电影：约 **$1K–$15K**；大片厂院线电影：约 **$20K–$500K+**；
  - 电视网单集：约 **$3K–$45K**；流媒体剧集：约 **$10K–$75K+**；
  - 全国电视广告：约 **$50K–$800K+**（全球大牌可达 $100K–$250K+ 每侧）；区域 / 本地广告：约 **$2.5K–$40K**；
  - AAA 游戏：约 **$15K–$150K+**；独立游戏：约 **$500–$15K**；
  - 大片厂电影预告片：约 **$100K–$1.5M+**（常要求定制剪辑 / 媒体独家）。
- **后端表演版税（backend performance royalties）**：播出 / 公开表演产生的版权收入，由 ASCAP / BMI / SESAC / GMR 等 PRO 按 **cue sheet（音乐提示单）** 向电视网、流媒体、广播与场馆收取后分给词曲作者与出版商。后端与首付是**两笔独立的钱**：热门剧集重播、全国广告反复投放时，后端可能远超首付；但并非每个 placement 都会产生显著后端（流媒体 / 预告片 / 独立游戏较低）。
- **授权三轴：期限、地域、媒体 / 使用方式**：
  - **授权期（term）**：广告常为 6–12 个月（26 / 52 周），超期需续约；影视与游戏通常为长期 / 永久（5–10 年或版权寿命）。
  - **地域（territory）**：美国 / 北美 / 全球；全球范围显著更贵。
  - **使用方式（usage）**：背景插曲 < 重头戏 / 画面演唱 < 主题曲 / 片头；hero / featured 使用比背景贵得多。
- **品类 / 媒体独家（exclusivity）**：品牌广告常要求品类独家（如饮料品牌买下授权期，不允许同曲再用于竞品汽车 / 饮料广告）；预告片或大片常要求媒体独家；独家越宽、期限越长，报价越高。
- **真实案例**：
  - **Kate Bush《Running Up That Hill》×《怪奇物语》S4（2022）**：37 年后翻红；Billboard 估算两周美国目录收入约 **$41.5 万**（超过前 21 周合计 $24.8 万），Luminate 估算一个月流媒体版税约 **$230 万**。
  - **Metallica《Master of Puppets》×《怪奇物语》S4 终集（2022）**：1986 年旧作首次进入 Hot 100（最高 #35），7 月单周 **4,190 万点播流 + 2.06 万下载**。
  - **Sophie Ellis-Bextor《Murder on the Dancefloor》×《Saltburn》（2023/24）**：2001 年单曲重回英国 Official Singles Chart Top 10（#8 → #2），迎来 22 年来最大流媒体周。
- **经纪 / 代理抽成**：同步代理或版权管理方常见抽成 15%–30%（本作旧快速同步与正式同步均按公司全额入账简化，不再额外扣代理费）。

---

## 二、r85 实装内容

### 1. 两个系统并存

- **旧「快速同步许可」**（`s.syncOffers`，`extras.ts`）保持原样：收件箱里的小额一次性买断随机邀约，用于兼容旧存档与既有测试（r56 偶像魅力报价加成继续通过）。
- **新「正式音乐同步授权」**（`src/game/sync.ts` + `src/ui/SyncPanel.tsx`，状态 `GameState.syncBusiness?: SyncBusinessState`）：
  - 位于「公司与财务」第 9 组「🎬 影视与同步 → 音乐同步授权」。
  - 状态字段：`briefs`（待答复 Brief，最多 4）、`licenses`（进行中授权）、`history`（历史成交）、`totalUpfront`、`totalBackend`、`nextBriefAbsWeek`、`lastBriefAbsWeek`。
  - 懒初始化：`ensureSyncBusiness(s)` 在 `newGame`、`store.ts` 读档 / 导入、`advanceWeek` 调用；旧存档无字段自动补空结构。
  - **独立派生 RNG**（`syncRng`）：Brief 刷新、谈判、自动接单全部使用独立 RNG，**不读写主 `s.rngState`**，r85 不改变旧存档 / 旧种子的随机序列与既有系统回放。

### 2. 11 类同步媒体（按年代解锁）

| 媒体 | 起始年 | 买断基准倍率 | 后端倍数 | 常用授权期 | 常见独家 | 现实参照 |
|---|---:|---:|---:|---|---|---|
| 🎞️ 院线电影 | 1950 | ×2.8 | ×0.5 | 260 / 520 周 | 5% | 大片厂 $20K–$500K+，常永久 / 全球 |
| 📺 电视网剧集 | 1950 | ×1.3 | **×1.5** | 156 / 260 周 | 5% | 单集 $3K–$45K；重播带来长期后端 |
| 🎬 电影预告片 | 1950 | **×3.3** | ×0.3 | 156 / 260 周 | 60% | 大片厂 $100K–$1.5M+；常媒体独家 |
| 📺 全国电视广告 | 1950 | ×3.0 | **×1.6** | 26 / 52 / 104 周 | 62% | $50K–$800K+；6–12 个月，品类独家 |
| 📻 区域广告 | 1950 | ×0.7 | ×0.35 | 13 / 26 / 52 周 | 30% | $2.5K–$40K；期限短、后端低 |
| 📺 综艺节目 | 1950 | ×0.9 | ×0.8 | 52 / 104 周 | 15% | 主题曲 / 插曲；重播稳定 |
| 🏆 体育赛事转播 | 1960 | ×1.9 | ×1.1 | 52 / 104 / 260 周 | 45% | 片头 / 宣传片；赛事周复播 |
| 🕹️ 独立游戏 | 1980 | ×0.55 | ×0.25 | 156 / 260 周 | 5% | $500–$15K，低门槛 |
| 🤝 品牌联名 | 1980 | ×1.6 | ×0.5 | 26 / 52 周 | 85% | 26–52 周，通常带品类独家 |
| 🎮 AAA 游戏 | 1995 | ×2.3 | ×0.35 | 260 / 520 周 | 20% | $15K–$150K+，长期 |
| 📺 流媒体剧集 | 2013 | ×2.5 | ×0.9 | 260 / 520 周 | 8% | $10K–$75K+，长期全球 |

### 3. 报价公式（均为 2020 美元基准 × 当年 CPI）

```
核心 = (6500 + 知名度^1.35 × 210 + 歌曲热度 × 600 + 偶像特质 2200)
       × CPI × 作品新鲜度(0.65–1.0) × 流派同步系数(0.9–1.15)
       × 粉丝基本盘倍率(1–1.35) × 话题度倍率(1–1.25)
       × (1 + 商务经纪星级 × 2.5%) × 随机 0.84–1.24

买断价 = 核心 × 媒体基准倍率 × 使用方式倍率 × 地域倍率 × 授权期倍率 × 独家倍率 × (hero ? 1.12 : 0.93)
```

- **使用方式**：背景 0.65 / 游戏内 0.88 / 重头戏 1.0 / 预告片 1.08 / 主题曲 1.25。
- **地域**：美国 0.72 / 北美 0.85 / 全球 1.0。
- **授权期**：13 周 0.70 → 26 周 0.76 → 52 周 0.83 → 104 周 0.91 → 260 周 1.02 → 520 周 1.12（对数插值）。
- **独家**：非独家 1.0 / 品类独家 1.32 / 媒体独家 1.55。
- **后端方案**：首付 = 买断价 × 55%；后端周版税 = 买断价 × 媒体后端倍数 × 随机(0.86–1.14) ÷ 后端周数；**后端周数 ≤ 授权期**。买断 = 立即拿全部；后端方案 = 少拿首付换持续版税（全国广告 / 电视网后端倍数最高，预告片 / 游戏较低）。
- **曝光**：接受后立即提升歌曲热度（`heatBoost`）、艺人话题度（`buzzBoost`）与公众口碑，并施加 3 周流媒体二次曝光（`applyStreamBoost`）；`national_ad` 且艺术倾向 > 68 的创作型艺人快乐 −1.5。

### 4. 规则与边界

- **资格**：仅已发行、未卖断曲库、非特别版本（豪华 / 纪念等）的作品；艺人可现役或离队（母带仍归公司即可授权）。
- **刷新**：每 2 周尝试一波，最多 4 份待答复；每份 Brief 4–6 周过期；没有合格作品时不发；使用独立派生 RNG，结果完全确定。
- **独家冲突**（`syncConflict`）：
  - 同一作品已有 **媒体独家** → 任何其他正式同步 Brief 不可接；
  - 同一作品已有活跃授权时不能新签媒体独家；
  - **品类独家**（汽车 / 碳酸饮料 / 美容 / 运动服饰 / 智能手机 / 信用卡 / 能量饮料 / 零售百货 / 快餐）→ 同品类竞品用途（无论独家还是非独家）被阻断；
  - 同一作品最多同时 **2 份**活跃正式授权。
- **后端版税入账**：`processSyncLicenses` 每周把 `weeklyRoyalty` 计入 `report.revenueTotal` 与 `divisions.management.revenue`（财报细项落到「其他收入（同步授权等）」`otherRev`，不进 `bookingRevenue`）；同时累计 `deal.totalRoyaltyPaid / totalPaid`、`syncBusiness.totalBackend` 与艺人 `contract.totalEarned`。
- **授权期到期**：`weeksLeft` 归零 → 移入历史成交 `endReason='completed'`，记录首付、累计后端、总入账、授权年数与独家类型。
- **曲库出售终止**：已签后端授权的作品若 `soldCatalog=true`（出售曲库）→ 后端版税立即停止、移入历史 `endReason='sold_catalog'`，当周不支付后端。
- **谈判加价**：每份 Brief 限 1 次；成功率 = `clamp(0.28 + 知名度/350 + 热度/400 + 商务经纪星级×0.04 + hero 0.05 − 品类独家 0.04, 0.15, 0.80)`；成功时买断价 / 后端首付 / 周版税同比例提高 **10%–21%**，失败维持原价但不可再谈。
- **自动接洽**：开启商务经纪自动化后，自动接 `fee ≥ 约 $2K×CPI` 且无冲突的 Brief，选择买断方案并把首付计入当周 `report`；创作型艺人（艺术倾向 > 72）不会被自动接单签下商业 Brief。
- **手动签约**（周间操作）：全额 / 低首付立即加现金与累计收入，按 r64 周前操作台账在下一份周报兑现；自动接单（周内）直接写入当周 `report` 由周终统一结算（避免直接改现金被报告覆盖——沿用 r84 修复教训）。

### 5. UI（公司与财务 → 影视与同步 → 音乐同步授权）

`SyncPanel.tsx`：
- KPI：待答复 Brief / 进行中授权 / 累计正式同步入账（首付 + 后端）/ 可授权作品与本年媒体数。
- 规则说明卡（含现实参照）。
- 四个子页签：
  - **📨 待答复 Brief**：媒体 / 使用方式 / 地域 / 授权期 / 独家 / hero / 曝光强度 chips；买断与后端方案对比；按钮「接受买断」「后端方案」「谈判加价」「谢绝」；不可签时显示原因；已谈价标记。
  - **📝 进行中授权**：进度条、方案、首付、后端周版税与剩余周数、累计后端、累计入账、曲库出售警示。
  - **📚 历史成交**：作品 / 客户 / 媒体 / 方案 / 独家 / 年限 / 首付 / 累计后端 / 总入账 / 结束原因。
  - **🎚️ 媒体需求与基准**：11 类媒体的起始年、买断基准、后端倍数、常用授权期、常见独家、现实说明（未解锁灰显）。
- Dashboard 待办新增「N 份正式音乐同步 Brief 待答复（公司与财务 → 影视与同步）」；收件箱同步页签补充说明「正式大片请到影视与同步」。
- 规则百科「💼 经营与自动化」新增 r85 规则块；`marketplays.ts` 追加 10 条同步费率 / 条款 / 真实案例来源。

---

## 三、测试与验证

- 新增 `scripts/r85test.ts`：**29 PASS / 0 FAIL**（旧存档懒初始化、1960 / 1990 / 1995 / 2013 / 2020 媒体年代门槛、报价倍率单调性、11 类媒体标签与 Brief 字段、刷新确定性 / 独立 RNG 不改主 rngState / 冷却 / 过滤已售与特别版、买断签约入账与曝光、品类独家 / 媒体独家冲突与同作品最多 2 份上限、后端方案低首付 + 13 周后端版税逐周入账 / 到期归档 / 之后不再产生收入、买断到期归档、曲库出售终止后端、谈判加价成功 / 失败 / 限一次、自动接单写入 report 不直接改现金、创作型艺人跳过、过期与谢绝、旧快速同步兼容、advanceWeek 集成旧存档）。
- 全量验证结果：
  - `tsc --noEmit` 通过；全部快测 **68 / 68 PASS**（含 `r85test` 29 PASS）；三项长测全部 PASS（`longtest 1990 40 390`：2080 周、Coverage 195/195、Anomalies none；`longtest 1958 35 389 partial` PASS；`autolong 1995 15 395` PASS）。
  - 构建 `vite build` 通过（`index-CaH5_if7.js` / `index-C1eQz7zZ.css`）；UI 巡检 **32 / 32 PASS**、console 0 error（含 R85 正式同步 UI 实战：买断 Brief 接受 → 后端 Brief 接受 → 进行中授权显示后端周版税与剩余周数 → 历史成交「授权到期」→ 媒体基准 11/11 类）；iPad 适配巡检 **ERRORS 0**；Windows 打包 `release/Encore-win32-x64` **209 文件 / 2099.0 MB**；打包 exe CDP 冒烟通过（`hasR85Copy=true`、`hasR84Copy..R52Copy=true`、`swV85=true`、`versionOk=true`、Electron IPC 字符串存档往返正常）。
  - 兼容性加固：`Company.tsx` 办公室财务简报对旧存档缺 `report.divisions` 做可选链兜底，避免旧 `finance.lastWeek` 结构触发页面崩溃。
  - GitHub Actions：Pages `51636210903` success；自动 iOS `51636210918` cancelled；手动 iOS `51636248420` success（`macos-15-intel`，步骤 5 Build web assets / 6 Sync Capacitor / 7 xcodebuild / 8 Package unsigned .ipa / 9 Upload artifact 全 success）。
  - 线上校验：https://memyselfei.github.io/Encore/ 引用 `assets/index-CaH5_if7.js` + `assets/index-C1eQz7zZ.css`，SW `encore-shell-v85`（旧 v84 已不存在）；线上 JS（3,029,865 B）/ CSS（78,278 B）SHA256 与本地 `dist` 一致；`check-online-r85` **46 / 46 PASS**。
  - IPA：`release/Encore-unsigned-ipa-r85/Encore-unsigned.ipa`（38,857,603 B，SHA256 `3D35522147070225BA74212F73526322B15C02B7CDEDBE5D97F499AB508A817E`），Bundle ID `com.encore.labelgame`、显示名「金曲年代」、版本 `1.85.0 (85)`、MinimumOSVersion 16.0；包内 `assets/index-CaH5_if7.js` / `sw.js` 与本地 `dist`、`ios/App/App/public` 一致，r85 文案检查 43/43 通过。
  - 提交：主体 `2daa0d6` → 远端 `0f611d0`（main）；文档 `[skip ci]` 回填不触发新 CI。

---

## 四、参考来源

1. Smart Music Business：Sync Licensing for Independent Artists（2026-12） — https://smartmusicbusiness.com/sync-licensing-indie-artists
2. Chartlex：Sync Licensing Rate Calculator 2026 — http://www.chartlex.com/tools/sync-rate-calculator
3. Dynamoi：Sync Licensing Fee Benchmarks（2026-01） — https://dynamoi.com/learn/music-distribution/sync-licensing-fee-benchmarks
4. keysig：Sync License Agreement — Fees, Terms, and MFN（2026-07） — https://keysig.co/learn/sync-licensing
5. Heard：How Sync Royalties Work — Fees and Backend（2026-07） — https://getheard.fm/guides/how-sync-royalties-work
6. Billboard：Here’s What Kate Bush’s ‘Stranger Things’ Boost Is Worth（2022-06-14） — https://www.billboard.com/pro/kate-bush-revenue-stranger-things-running-up-that-hill
7. Billboard：Metallica’s ‘Master of Puppets’ & Stranger Things — https://www.billboard.com/music/chart-beat/stranger-things-number-one-top-tv-songs-chart-metallica-1235128315
8. Billboard：How Metallica Got Back ‘Master of Puppets’ — Sync Masters Ownership（2022-07-07） — https://www.billboard.com/pro/metallica-master-of-puppets-stranger-things-synch-masters-ownership
9. BBC News：Saltburn sends Murder on the Dancefloor back into top 10（2024-01-05） — https://www.bbc.co.uk/news/newsbeat-67881277
10. ASCAP：Royalties and Payment — https://www.ascap.com/help/royalties-and-payment
