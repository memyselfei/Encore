# r84 · 品牌代言与商务经纪写实：广告战役 / 品牌大使 / 联名合作 · 品类独家与道德条款

> 金曲年代 ENCORE 1.84.0 (84) · 2026-12-24  
> 本轮主题：把原本只有“商务通告里一个每周发钱的代言随机事件”的商务经纪，扩展成一套有真实合约结构的品牌代言系统——品牌档位与年代门槛、流派契合度、三种合约结构（广告战役 / 品牌大使 / 联名销售分成）、品类独家、道德条款审查与解约追偿、谈判加价、提前买断、到期续约与历史成交。

---

## 一、现实依据：代言合约到底怎么签？

### 1. 代言不是“每周给一笔钱”，而是多种合约结构

- **广告战役（campaign）**：品牌为一次广告片 / 平面 / 社媒投放签短期项目，通常 1 个 campaign 周期（数周），以固定项目费（flat fee）为主；可以非独家，但同样带道德条款与素材审批。
- **品牌大使（ambassador / spokesperson）**：多年或年度关系，包含品牌活动出席、广告拍摄、社媒应援等交付物，报酬往往是 **年度保底 + 签约金 / 分期 + 绩效奖金**，并伴随**品类独家**（contract category exclusivity）与道德条款。
- **联名 / 签名产品（collaboration / licensing）**：艺人名字或设计出现在产品上，按销售额收取 **版税 / 分成**（行业常见 3%–15% 的批发或净销售额），有时叠加保底预付款（advance）。
- **经纪 / 管理佣金**：Talent Agency 常见佣金 **10%–20%**；本作沿用已有艺人合约的 `bookingShare`（商务分成 10%–40%）作为公司从代言费中分得的比例，不再叠加第二层抽成。
- **独家条款**是最值钱的让步：一般按**品类**（如“运动服饰”“碳酸饮料”）划定，可延续至合约结束后（post-termination）；签得越宽，报价越高。
- **道德条款（morals clause）**：品牌方在代言人出现丑闻、刑事指控、公开言论引发抵制时，可暂停或立即终止合约、停付后续款项，并追回已支付但未履行部分的费用。2026 年实务已出现双向道德条款（品牌丑闻时艺人也可退出）。

### 2. 真实案例（游戏机制映射）

| 案例 | 现实结果 | 游戏映射 |
|---|---|---|
| **Adidas × Ye / Yeezy（2022-10）** | 反犹言论后 Adidas **立即终止**合作、停止生产与全部付款；预计冲击 2022 年净利约 **$250M** | 道德条款：连续 2 周审查即解约、停付，并追偿已付签约金 25% |
| **Tiger Woods 丑闻（2009-12）** | Accenture **立即解约**；Gillette 缩减投放；Nike 选择继续 | 不同品牌道德条款执行尺度不同；奢侈 / 金融品牌对口碑门槛最高 |
| **Kendall Jenner × Pepsi（2017-04）** | 广告上线不到 24 小时因舆论反噬被撤下并道歉 | 短期广告战役同样可能因公众口碑下降损失；品牌不会只看流量 |
| **Dua Lipa × Puma / YSL / Porsche（2023–2025）** | 多品类代言并行，但同品类只能签一家竞品 | 同艺人最多 2 份活跃代言、同时只能 1 份独家、同品类独家冲突 |
| **代言结构（Venable 2026 / 实务指南）** | initial term / usage term / option 续约 / takedown / 品类独家 / 付费使用 / 绩效分成 | 三种合约结构、到期续约 +12%、提前终止违约金 |

### 3. 品牌为什么选这个艺人？

- 品牌选人不是只看粉丝量：**知名度（fame）+ 公众口碑（publicRep）+ 粉丝基本盘（fans / diehard）+ 话题度（buzz）+ 流派与气质契合** 共同决定。
- 奢侈品 / 高定 / 全球旗舰（手机、社交平台、珠宝腕表、电动车）门槛最高：要求高知名度与干净口碑；**正处媒体冷遇或丑闻风波的艺人拿不到邀约**。
- 抗拒曝光的艺人（`prefs.mediaShy > 60`）签代言会掉快乐与粉圈口碑；创作型艺人（`prefs.artistic` 偏高）更享受联名，但对大众快消广告战役兴趣低。

---

## 二、r84 实装内容

### 1. 新模块与状态

- `src/game/endorsements.ts`（纯函数为主 + 周结算）、`src/ui/EndorsementPanel.tsx`（面板）。
- `GameState.endorsements?: EndorsementState`（懒初始化，旧存档兼容）：
  - `offers: EndorseOffer[]`（待答复邀约，最多 6 份，过期清理）
  - `active: ActiveEndorsement[]`（进行中合约，每位艺人最多 2 份，其中独家最多 1 份）
  - `history: EndorsementHistoryItem[]`（历史成交，保留最近 80 笔）
  - `nextOfferAbsWeek` / `lastRefreshAbsWeek` / `totalEarned`
- `ensureEndorsementState(s)` 在 `newGame`、`store.ts` 读档 / 导入、`advanceWeek` 中调用；旧存档无字段时自动补空结构。
- **独立派生 RNG**：所有邀约生成、谈判成败、续约判断使用 `endorseRng(s, salt)`（基于 `seed + 日期 + salt` 的 FNV/LCG 派生），**不读写主 `s.rngState`**，因此 r84 不会改变旧存档 / 旧种子的随机序列与既有系统回放结果。

### 2. 20 个按年代解锁的品牌（2020 美元基准，再乘当年 CPI）

| 品牌 | 品类 | 档位 | 起始年 | 门槛（知名度 / 口碑） | 年度大使基准 | 联名 |
|---|---|---|---|---:|---:|---|
| 🥤 FizzCola 汽水 | 碳酸饮料 | 大众 | 1950 | 28 / 40 | $380K | — |
| 🍿 Crunch 零食 | 零食快消 | 大众 | 1950 | 25 / 38 | $300K | ✅ |
| 🏬 国民百货 | 连锁百货 | 大众 | 1950 | 30 / 42 | $340K | — |
| 🚗 Veloce 汽车 | 汽车 | 高端 | 1955 | 52 / 50 | $1.60M | ✅ |
| 💄 Lumière 美妆 | 美妆 | 高端 | 1955 | 46 / 52 | $1.40M | ✅ |
| 👑 Maison Éclat 高定 | 高定时装 | 奢侈 | 1960 | 64 / 60 | $3.80M | ✅ |
| 👟 AeroRun 运动 | 运动服饰 | 高端 | 1970 | 48 / 48 | $1.80M | ✅ |
| 👖 Denim Republic 牛仔 | 牛仔服饰 | 大众 | 1970 | 34 / 42 | $650K | ✅ |
| 💳 NovaCard 信用卡 | 金融支付 | 高端 | 1975 | 50 / 55 | $1.30M | — |
| 💻 ByteTech 电脑 | 消费电子 | 高端 | 1982 | 46 / 48 | $1.90M | ✅ |
| 💎 Aurum 珠宝腕表 | 奢侈珠宝腕表 | 奢侈 | 1985 | 66 / 62 | $4.50M | ✅ |
| 🏀 Stride 球鞋 | 运动球鞋 | 高端 | 1985 | 54 / 45 | $2.20M | ✅ |
| ⚡ Pulse 能量饮料 | 能量饮料 | 大众 | 1995 | 35 / 38 | $900K | ✅ |
| 🍹 Brisa 饮料 | 拉美饮料 | 大众 | 2005 | 36 / 42 | $800K | — |
| 📱 NovaPhone 智能手机 | 智能手机 | 奢侈 | 2007 | 60 / 55 | $4.20M | ✅ |
| 🎧 EchoStream 流媒体 | 流媒体平台 | 高端 | 2010 | 46 / 50 | $2.00M | ✅ |
| 🌸 HanStyle 韩妆 | 韩系美妆 | 大众 | 2010 | 36 / 48 | $950K | ✅ |
| 📲 Loop 社交平台 | 社交平台 | 奢侈 | 2013 | 60 / 45 | $3.20M | — |
| 🧴 GlowLab D2C 美妆 | D2C 美妆 | 大众 | 2015 | 36 / 45 | $1.10M | ✅ |
| 🔋 Volta 电动车 | 电动车 | 奢侈 | 2018 | 62 / 58 | $4.00M | ✅ |

- **契合度（0–98）** = 44 + 流派对口 12 + 知名度超门槛（最高 18）+ 口碑超门槛（最高 16）+ 粉圈口碑（−8..+10）+ 话题度（最高 10）+ 创作型对高端时尚 / 美妆加成 4 − 大众品牌对高艺术倾向艺人 −4。
- **资格**：仅全约(360) / 经纪约且 `bookingShare > 0`；合约未到期；非休养；非媒体冷遇；知名度与公众口碑达到品牌门槛；联名还需要品牌开放联名。

### 3. 三种合约结构

| 合约 | 期限 | 保底 / 支付结构 | 品类独家 | 每周艺人效果 | 备注 |
|---|---|---|---|---|---|
| 📣 **广告战役** | 4–8 周 | 保底 = 品牌 campaignFee × 契合 / 名气 / 粉丝 / 商务经纪倍率；60% 签约金当场入账 + 40% 按周付 | 非独家 | 体力 −2.2、压力 +1.0、知名度 +0.06、话题 +0.8、粉丝 +0.25%/周、口碑 +0.03/周 | 疲劳 +0.25/周 |
| 🌟 **品牌大使** | 52 周 | 保底 = 品牌 baseAnnual × 倍率；25% 签约金 + 75% 按 52 周付 | 品牌品类独家 | 体力 −1.3、压力 +0.6、知名度 +0.035、话题 +0.25、粉丝 +0.12%/周、口碑 +0.06/周 | 抗拒曝光艺人掉快乐 / 粉圈口碑；疲劳 +0.05/周 |
| 🤝 **联名合作** | 26–39 周 | 保底 = 品牌 baseAnnual × 0.35 × 倍率；15% 签约金 + 85% 按周付；另按联名销售额 **3%–7%** 分成 | 品牌品类独家 | 体力 −2.0、压力 +0.9、知名度 +0.03、话题 +0.45、粉丝 +0.15%/周、口碑 +0.02/周 | 粉丝越多分成越高；创作型艺人快乐 +0.2/周 |

- **联名周分成** =（`fans × 0.012 + diehardFans × 0.22`）× 品牌动销力（0.95–1.35）× 契合度倍率（0.6–1.4）× 话题度倍率（1.0–1.3）× CPI × 分成率；再乘公司商务分成入账。
- **签约金**在点击接受时立刻按商务分成计入公司现金与累计收入（沿用 r64 周前操作台账机制，在下一份周报中作为周前一次性收入兑现）；**周付与联名分成**在 `processEndorsements` 中按周计入 `report.bookingRevenue / bookingFeeRevenue / divisions.management.revenue`（财报显示为「商务通告 / 代言分成」）。
- **安排**：`refreshEndorsementOffers` 每 3 周尝试刷新一批（最多 6 份待答复；没有合格艺人时不发；新人期由 `nextOfferAbsWeek=0` 首次推进即尝试；若当前 0 份且合格艺人存在至少发 1 份）；`autoAcceptEndorsements` 在开启商务经纪自动化时按门槛 / 风险 / 艺人偏好自动接单。

### 4. 品类独家、道德条款、谈判与退出

- **品类独家**：品牌大使 / 联名合约带 `exclusivityCategory = brand.category`；同一时间只能 1 份独家（大使或联名）；同品类独家期间，任何广告战役也不得签约竞品；每位艺人最多同时 2 份活跃代言。
- **道德条款**（所有品牌合约默认含）：
  - 触发条件（任一）：`mediaPenaltyWeeks > 0`（媒体冷遇） / 带原因的 `radioBanWeeks > 0`（电台封杀）/ `publicRep < 28` / `fandomRep < 20`。
  - 第 1 周触发：`suspended = 1`，**本周暂停周付与联名分成**，发新闻「启动道德条款审查」。
  - 连续第 2 周仍触发：品牌方**解约**，写入历史 `endReason = 'morality'`，**追偿已付签约金（按公司分成口径）的 25%**，计入 `report.otherCosts` / `costTotal` / `divisions.management.costs`；之后不再付款。
  - 期间风波解除：`suspended` 清零，恢复正常付款。
- **艺人原因终止**：艺人离队 / 被解约 → 自动终止（`artist_left`）；艺人进入休养 / 治疗 → 中止（`artist_rehab`）。均不支付后续款项，历史保留已入账金额。
- **谈判加价**：每份邀约限 1 次；成功率 = `clamp(0.30 + 契合度/250 + 知名度/400 + 商务经纪星级×0.04 − (档位−1)×0.06, 0.15, 0.82)`；成功提高保底 8% + 星级×2% + 0–5%（约 8%–19%），签约金与周付同步重算；失败维持原价但本邀约不可再谈。
- **提前终止**：玩家主动买断，支付「剩余周数 × 周付 × 商务分成 × 20%」违约金（立即扣现金 / 累计成本），写入历史 `buyout`，释放品类独家。
- **到期与续约**：到期写入历史 `completed`；若契合度 ≥ 55、口碑仍达门槛、无独家冲突且品牌仍有名额，品牌方有 60% 概率发出**加价 12% 的续约邀约**（标题带「续约 ·」，4 周内有效）。
- **历史成交**记录：品牌 / 艺人 / 类型 / 年限 / 周数 / 累计公司入账 / 联名分成 / 契合度 / 结束原因。

### 5. UI（公司与财务 → 商务与代言）

- `Company.tsx` 新增第 8 组「💼 商务与代言」→「品牌代言与商务」页签，复用 `EndorsementPanel.tsx`：
  - KPI：待答复邀约、进行中合约、累计代言入账、可签艺人与本年品牌数（含下次刷新倒计时）。
  - 规则说明卡 + 子页签：📨 待答复邀约（接受 / 谈判加价 / 谢绝；显示签约金与公司分成、周付、联名预计分成、独家、道德条款、契合度与艺人偏好提醒；不可签时显示原因）/ 📝 进行中合约（进度条、已入账、审查状态、提前终止违约金）/ 📚 历史成交 / 🏷️ 品牌名录（门槛、基准保底、偏好流派、定位）。
- Dashboard 待办新增「N 份品牌代言邀约待答复（公司与财务 → 商务与代言）」。
- 规则百科「💼 经营与自动化」新增 r84 规则块；`marketplays.ts` 新增 8 条代言合约 / 佣金 / 道德条款 / 真实违约案例来源。

---

## 三、测试与验证

- 新增 `scripts/r84test.ts`：**25 PASS / 0 FAIL**（品牌时代门槛与旧存档、资格 / 契合度、三种合约结构与签约金、邀约刷新确定性 / 冷却 / 不消耗主 rngState、签约金入账、品类独家与活跃上限、周结算与艺人状态、谈判加价成功 / 失败 / 限一次、道德条款暂停→解约→追偿 25% 与风波解除恢复、联名分成与粉丝规模单调性、提前买断、离队 / 休养终止、到期 completed 与 +12% 续约、自动接洽与抗拒曝光不自动签、advanceWeek 集成旧存档）。
- 全量验证结果：
  - `tsc --noEmit` 通过；全部快测 **67 / 67 PASS**（含 `r84test` 25 PASS）；三项长测全部 PASS（`longtest 1990 40 390`：2080 周、Coverage 195/195、Anomalies none；`longtest 1958 35 389 partial` PASS；`autolong 1995 15 395` PASS）。
  - 构建 `vite build` 通过（`index-BYW-a0ZZ.js` / `index-C1eQz7zZ.css`）；UI 巡检 **30 / 30 PASS**、console 0 error（含 R84 品牌代言 UI 实战：接受签约 → 进行中合约 → 提前终止 → 历史成交「主动买断」→ 品牌名录）；iPad 适配巡检 **ERRORS 0**；Windows 打包 `release/Encore-win32-x64` **209 文件 / 2098.9 MB**；打包 exe CDP 冒烟通过（`hasR84Copy=true`、`hasR83Copy..R52Copy=true`、`swV84=true`、`versionOk=true`、Electron IPC 字符串存档往返正常）。
  - 集成修复记录：自动接洽在 `advanceWeek` 内签下代言时，签约金曾直接改现金 / 累计收入导致 r47 财务恒等失败（该路径在周报生成前运行）；已改为带 `report` 时把签约金计入当周 `report.bookingRevenue / bookingFeeRevenue / revenueTotal / divisions.management.revenue`，由周终统一结算，仅周间手动签约才走 r64 周前操作台账。`r47test` 与 `r84test` 均回归通过。
  - GitHub Actions：Pages `51623084243` success；自动 iOS `51623084228` cancelled；手动 iOS 最终成功 `51626547535`（`macos-15-intel`，步骤 5 Build web assets / 6 Sync Capacitor / 7 xcodebuild / 8 Package unsigned .ipa / 9 Upload artifact 全 success，16:42:04 完成）。期间 `macos-26` 运行器 `51623961355` 与首次 `macos-15-intel` 排队 `51623130734` 因调度排队未分配被取消 / 自动失败（均未执行任何构建步骤），未影响最终产物。
  - 线上校验：https://memyselfei.github.io/Encore/ 引用 `assets/index-BYW-a0ZZ.js` + `assets/index-C1eQz7zZ.css`，SW `encore-shell-v84`（旧 v83 已不存在）；线上 JS（2,989,041 B）/ CSS（78,278 B）SHA256 与本地 `dist` 一致；`check-online-r84` **39 / 39 PASS**。
  - IPA：`release/Encore-unsigned-ipa-r84/Encore-unsigned.ipa`（38,844,824 B，SHA256 `544C1458EF4E52F66786379D6FE30BBA0131E0F22B051EED0DEE46FB8AD64E3F`），Bundle ID `com.encore.labelgame`、显示名「金曲年代」、版本 `1.84.0 (84)`、MinimumOSVersion 16.0；包内 `assets/index-BYW-a0ZZ.js` / `sw.js` 与本地 `dist`、`ios/App/App/public` 一致，r84 文案检查 36/36 通过。
  - 提交：主体 `e4edcf5` → 远端 `a4d5ea8`（main）；文档 `[skip ci]` 回填不触发新 CI。

---

## 四、参考来源

1. Simkins：Talent Agency Agreements — key provisions（2024-02） — https://www.simkins.com/news/talent-agency-agreements-key-provisions-for-talent-and-agency
2. Venable：From Deal to Deliverables — Navigating Celebrity Endorsement and Influencer Agreements（2026-12） — https://www.venable.com/-/media/files/events/2026/12/navigating-celebrity-endorsement-and-influencer-agreements.pdf
3. adidas：adidas terminates partnership with Ye immediately（2022-10-25） — https://www.adidas-group.com/en/media/press-releases/adidas-terminates-partnership-with-ye-immediately/
4. Reuters：Adidas ends Ye deal over hate speech, costing rapper his billionaire status（2022-10-25） — https://www.reuters.com/business/adidas-plans-end-kanye-west-partnership-after-controversies-bloomberg-news-2022-10-25
5. Reuters：Pepsi pulls Kendall Jenner ad after social media backlash（2017-04-06） — https://www.reuters.com/article/business/pepsi-pulls-kendall-jenner-ad-after-social-media-backlash-idUSKBN17809A
6. NPR：Accenture Dumps Tiger Woods（2009-12-13） — https://www.npr.org/sections/thetwo-way/2009/12/accenture_dumps_tiger_woods.html
7. NYT：How Much Do Celebrities Make From Fashion Deals?（2025-06-26） — https://www.nytimes.com/2025/06/26/t-magazine/fashion-brands-celebrity-endorsement-pay.html
8. Bloomberg Law：Influencer Marketing Agreements — commercial drafting guide — https://www.bloomberglaw.com/external/document/X2FS84VO000000/commercial-drafting-guide-influencer-marketing-agreements
9. Venable / Practical Law 等：Celebrity Endorsement Agreement 条款清单（term / usage / exclusivity / morals clause / takedown） — https://content.next.westlaw.com/practical-law/document/I2f71e9d7b4db11e598dc8b09b4f043e0/Celebrity-Endorsement-Agreement
