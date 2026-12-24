# r80 · 超级粉丝经济与 D2C 直营写实

> 金曲年代 ENCORE 1.80.0 (80) · 2026-12-24
>
> 本轮跳过 r79，在 r78 之后直接发布 **r80**。流程与 r77/r78 一致：先完成四轨深度调研（超粉市场与平台 / D2C 与订阅运营 / VIP 体验与粉丝文化 / 区域市场与案例），再汇总为可计算规格并实装。
>
> 调研截止 **2026-12-24**；金额除注明外为美元。所有数据区分【公司披露】【研究机构估算】【媒体/第三方估算】【设计假设】。

---

## 一、调研摘要：超级粉丝为什么是下一个主战场

### 1. 规模与消费：20% / 2× 不是实测，而是投行模型

- **Goldman Sachs *Music in the Air*（2024-05）**：模型假设约 **20%** 的付费流媒体订阅者是超级粉丝（2025E 约 1.65 亿人 / 8.24 亿订阅者），其支出约为普通订阅者 **2 倍**；超级粉丝可寻址年收入机会约 **45 亿美元**（相当于 2025E 付费流媒体收入 +26%），若分层变现渗透率从 10% 升至 60%，2030 年可带来约 33 亿美元增量（付费流媒体收入 +13%）。【研究机构估算】[S1]
- **Goldman 2025（2025-06）**：维持 20% 假设，引用 Luminate：美国超级粉丝每月现场音乐花 **$113**（普通听众 $39）、实体音乐花 **$68**（普通 $19）；2026 年潜在年增量 **43 亿美元**、2035 年 **66 亿美元**（相当于付费流媒体收入 +21%）。【研究机构估算】[S2]
- **Goldman 2026（2026-10）**：称“超级粉丝支出 2 倍”的旧假设已**偏保守**；重点从“订阅分层”转向 **D2C（直接面向粉丝）**：D2C 数字收入从“数千万美元级”向“数亿美元级”增长，近 **50%** 粉丝在 pay-what-you-want 店面愿意支付高于最低价，Bandcamp 平均把约 **82%** 销售款给音乐人/厂牌；J. Cole 约 **60 万**网站注册对应 **80 万+** 巡演预售票。【研究机构估算/媒体报道】[S3]
- **Luminate 2025 年终**：美国音乐听众约 **20%** 是超级粉丝（至少 5 种参与方式），K-pop 听众中 **超过 1/3**；美国付费流媒体用户占总人口 **42%**，却贡献美国音乐总支出（实体、现场、周边）的 **76%**；2025 年美国黑胶销量 4,790 万张（+8.6%，连续 19 年增长），超级粉丝购买实体比例 **73%**（普通听众 26%）。[S4]
- **IFPI *Global Music Report 2026***：2025 年全球录制音乐收入 **317 亿美元（+6.4%）**；付费流媒体订阅账户 **8.37 亿**；实体收入 **53 亿美元（+8.0%）**，黑胶 **+13.7%**（连续第 19 年增长）；亚洲占全球实体收入 **45.1%**，日本市场 +8.9%。[S5]
- **Spotify 平台数据（2025-07）**：Spotify 定义的 “super listeners” 仅占艺人月听众约 **2%**，却贡献 **18%+** 月播放、Spotify 站内演唱会票销售 **50%**、分享概率 **9 倍**、播放量为 “programmed listeners” **20 倍**；超过 **50%** 6 个月后仍继续听；4,500 名美国听众调查过去 30 天为单一巡演艺人花费 **>$25**。【公司披露/平台口径】[S6]
- **意愿不等于付费**：MIDiA 2025-04（2,000 名美国消费者）：近 3/4 对“超级高级会员”有兴趣，但仅 **22%** 愿多付 **$1.99/月**、**10%** 愿多付 **$13.99/月**；Luminate 2024 显示 20% 超级粉丝中 73% 过去一年买过实体周边。[S7]

**设计结论**：超级粉丝不是“所有粉丝都愿意付高价”，而是**少数高黏性人群 + 低门槛多档 + 高上限体验/实体**；游戏用 `superfanPool = 死忠粉 × (10% + 粉圈口碑×0.09%)` 与 3 档会员（$4.99 / $9.99 / $19.99 基准）来表达，不把 20%/2× 当作保证收入。

### 2. 平台与费率：到手率决定商业模式

以粉丝付 **$10** 为例（不含税、标准美国卡、网页结账）：

| 平台 / 渠道 | 费率结构 | 创作者/权利方到手 | 备注 | 来源 |
| --- | --- | --- | --- | --- |
| Patreon | 平台 10% + 支付 2.9% + $0.30 | **约 $8.41（84.1%）** | 2025-08-04 后新创作者统一 10% 平台费；旧页面 5/8/11% | [S8] |
| YouTube 频道会员 / Super Chat | 创作者 **70%** | **$7.00** | YouTube 承担交易成本；iOS 内购先扣 App Store 费 | [S9] |
| Discord Server Subscriptions | 平台 10% + 支付约 6% | **约 $8.46** | 2026-04 更新订阅与创作者门户 | [S10] |
| Substack | 平台 10% + Stripe | **约 $8.34** | 第三方估算 | [S11] |
| Ko-fi | 5%（Standard）/ 支付处理 | 约 **$8.91–$9.50** | 另有免费档 | [S12] |
| TIDAL D2F 直接销售 | **0% 平台费**（2026-08-31 起）+ 支付处理 | **$10 − 支付费** | 卖数字/实体，不是 recurring 会员 | [S13] |
| Bandcamp | 15% 档 / 数字 10% 档 | 平均约 **82%**（$8.20） | 2025–2026 费率/支付迁移有变化 | [S3][S14] |
| Spotify Memberships | 创作者留 **90%**（含支付处理） | $9.00 | 2026-10 面向播客创作者，网页结账 | [S15] |
| App Store / Google Play 内购（如 DearU Bubble） | 商店抽成约 **30%** | 约 55%–65% | Bubble 2025 年 **97.34%** 销售走应用商店，月费仅 $4.49 → 公司实际确认净收入约 $2.45/月 | [S16] |

- **Spotify 的 2026 产品路线**：`Reserved by Spotify`（2026-06-18 美国上线，为最忠诚 Premium 订阅者预留最多 2 张巡演票、专属窗口约 1 天，Ticketmaster 结算，Spotify 不收费）与 `Memberships`（2026-10，播客创作者 90/10）；此前媒体报道的 “Music Pro / Superfan Club” 截至 2026-12-24 未见官方上线公告，不当作已发布事实。[S17][S15]
- **Weverse / Bubble**：HYBE Weverse 2026Q3 MAU **1,422 万**；DearU Bubble 2026Q2 平均付费订阅 **197 万**（726 位艺人，月费 KRW 5,000 ≈ $4.49），2024 年收入 ₩744.9 亿、营业利润率 33.9%；Weverse 数字会员抽成据报可高至 **60%** 引发争议。[S18][S19][S20]
- **头部集中**：Patreon 累计支付创作者 **130 亿美元**（2013 以来；2026-12）、**25M+ 付费会员**、**30 万+ 创作者**；第三方/学术研究显示收入分布呈幂律、向头部集中（平均 ARPU 约 $6.67/月，中位项目远低）。【公司披露 + 第三方估算】[S21][S22]

### 3. D2C、订阅运营、众筹与合规

- **D2C / 实体履约**：实体周边退货率线上约 15%–25%，单件退货处理成本可达商品价值 30%；$30 商品退货一次损失约 $12–$18；POD/实体定价至少应为落地成本 **2.2–2.5 倍**；黑胶/彩胶用 7–14 天限量预售再压盘。[S23][S24]
- **内容节奏**：Patreon 等平台经验显示取消主因是“预期未满足/内容断更”；设计建议每周 ≥1 会员内容、每月 ≥1 次实时互动、每季 ≥1 个大权益（不是公开保证）。（设计假设）
- **Churn**：Recurly 数字媒体/娱乐订阅月度 churn 中位 **4.14%/月**（自愿 2.55% + 非自愿 1.59%），年化约 39.8%；7%/月以上视为高风险；Patreon 年付会员留存约为月付 **2 倍**、年付折扣常见 16%–20%（10 个月价格当年费）。[S25][S26]
- **众筹**：Kickstarter 音乐类历史成功率 **50.5%**，**78.2%** 成功项目融资 **<$10k**，平均成功项目约 **$7,849**（2025 年前后统计）；Kickstarter 费用 5% + 支付 3% + $0.30（总费用约 8.3%–11%）；全有或全无——未达目标不扣款。[S27][S28]
- **未履约风险**：Mollick 研究称成功融资的 Kickstarter 项目约 **9%** 未按承诺交付（5%–14%）；PledgeMusic 清算时负债约 **$957 万**、资产约 **$2 万**，艺术家几乎收不回欠款 → 众筹款不能当公司运营现金，要留 10%–15% 准备金。[S29][S30]
- **自动续费/消费者保护**：FTC 2024 年 “click-to-cancel” 规则 2025-07-08 被撤销（程序问题），旧规则 2026-02-12 恢复；但 ROSCA/州法仍在执法：Amazon 2025-09 以 **$25 亿**和解、Adobe 拟 **$1.5 亿**、Uber 案待决；加州 AB 2863（2025-07-01 生效）要求清晰披露、同渠道便捷取消、保存同意记录；英国新订阅合同规则 2027-01-01 生效；欧盟 Digital Fairness Act 仍为 2026-11-11 提案。[S31][S32][S33][S34] → 游戏把“关闭俱乐部”做成无障碍操作（代价是会员流失/口碑 −0.5），不设计暗黑取消陷阱；提价 >40% 直接触发不满与流失。
- **个性化/数字商品**：Cameo 平台抽成 30%、粉丝平均支付约 $54/单，2024 年 CEO 称卖出 75.1 万条并盈利，但估值从 $10 亿+ 跌至不足 $1 亿；NFT 市场 2025 Q2 同比 −79%，Sound.xyz 2026-01 下线 → 数字收藏不能当主营，必须绑定持续权益。[S35][S36]

### 4. VIP 体验、官方会员与粉丝反噬

- **巡演 VIP 价格**：Taylor Swift Eras 英国 VIP 约 **£196–£662**；Sabrina Carpenter VIP 在票价与手续费之外加价 **$150–$350**；Olivia Rodrigo 官方票价 $49.50–$199.50，但 Charity Platinum 实际挂牌 $700–$1,000+；K-pop 首尔 VIP 约 19.8 万韩元 vs 普通票 15.4 万韩元；Aespa 圣保罗 VIP R$2,689（约 $527）因 send-off 过短、周边未交付引发退款诉求。[S37][S38][S39][S40][S41]
- **VIP 经济**：Live Nation 称 premium/VIP 目前仅占演出的 **2%–6%**、长期可到 20%；约 **5%** 观众买 premium 票；VIP 每 fan 支出年增约 20%（整体 8%）。[S42]
- **动态定价反弹**：Oasis 站票从 £148.50 涨至 £355.20，platinum 约标准票 2.5 倍；英国 91% 粉丝认为动态定价应违法；美国 53% 粉丝曾因价格过高放弃最爱的艺人 → 游戏不把动态定价放进 r80 常规体验，VIP 体验明码标价、限量、可预期。[S43][S44]
- **官方 FC / 会员价格**：STARTO 首年 ¥5,140（约 $34）、续费 ¥4,140（约 $27）；AKB48 “柱の会” ¥330/月（约 $2.2），握手券约 ¥1,200/CD、单轮最多申 500 枚；DearU Bubble 2024 收入 ₩744.9 亿、营业利润率 33.9%，Q4 平均付费订阅 190 万（较峰值 230 万 −17%）。[S45][S46][S47]
- **盲盒/小卡**：Pop Mart 2024 收入 RMB 130.38 亿（+106.9%）、毛利率 66.8%；美国盲盒 $18.99–$29.99；K-pop 专辑销量 1.158 亿（2023）→ 9,328 万（2024）→ 8,638 万（2025）；周边型专辑 2026 已占 Circle Chart 销量 **17.8%** → 小卡/礼盒毛利率高，但概率与保底必须公示，频繁掉落会被批“割韭菜”。[S48][S49]
- **反噬案例**：Weverse 员工被曝试图用私人粉丝数据操纵签售抽签；某粉丝 2025-12 跟踪到家附近 22 次被判 1 年缓刑 2 年；T.O.P 粉丝站展览预算 ₩900 万、仅约 20 人预约、预计亏损 ₩700 万后取消 → 体验成本要 upfront、空场/失约要扣口碑；隐私与数据滥用零容忍。[S50][S51][S52]
- **区域差异**：日本官方 FC/抽选/特典会与高摩擦高忠诚；韩国 Weverse / DearU Bubble 月费 1:1 消息 + 小卡；中国数字专辑 + 平台会员 + 2021 清朗/限购下的“合规应援”；美英 VIP / D2C / 黑胶 / 会员；拉美巡演驱动；东南亚低客单、本地钱包与社群众筹 → 游戏用“官方年费 FC 受日韩欢迎度加成”“签售会需求受日韩欢迎度加成”体现核心区域差异，其余渠道全球通用。[S53][S54]
- **区域关键数据（Track D）**：
  - **Weverse**：2024 用户 +19%；2025Q3 MAU 1,160 万（+20%），2026Q1 1,337 万（环比 +20%），2026Q3 约 1,422 万；2024 年 Shop 售出 2,060 万件（+13%）、数字商品 340 万件（+24%）；2024 年因“数字会员强制参与 / 平台抽成 30%–60%”引发 FTC 调查呼声，并曝出员工试图用私人粉丝数据操纵签售抽签 → 游戏把官方 FC 抽成设为 8% + 支付 3% + 权益 14%，并把频繁提价/数据滥用作为反噬风险。[S53][S55][S56][S57]
  - **DearU Bubble**：订阅 2023 年 223 万 → 2024 年 209 万 → 2025 年 207 万 → 2026Q3 约 197 万；2026Q3 营收 ₩228 亿、营业利润 ₩92 亿（约 40% 利润率）；97.3% 营收来自 Bubble，且 2025 年 97.34% 销售走 App Store/Google Play（30% 商店抽成）→ 游戏渠道对比把“第三方平台月付/web 结账”与“App 内购高抽成”作为设计依据，D2C 站主打高到手率。[S16][S54][S58]
  - **K-pop 实体**：Circle Chart 专辑销量 2023 年 1.1908 亿张 → 2024 年 9,837 万张 → 2025 年 9,289 万张 → 2026 年 1.0093 亿张；2026 年 LP 144 万张（为 2025 年 2.6 倍），周边型专辑已占 Circle 销量 17.8% → 小卡/礼盒掉落高毛利，但必须概率公示与防过度“割韭菜”。[S59][S60]
  - **巡演超级粉丝**：Taylor Swift Eras Tour 首个破 20 亿美元；Bad Bunny 首位巡演破 10 亿美元的拉美艺人；Karol G《Mañana Será Bonito》$3.07 亿；Stray Kids 2025 巡演 $1.859 亿 / 130 万张；Gracie Abrams《The Secret of Us》$5,000 万 / 62.3 万张 → 超级粉丝体验与 VIP 是巡演增量，但游戏将体验独立于巡演票房、明码标价且限量。[S61][S62][S63][S64][S65]
  - **英国 / 欧洲**：2025 英国黑胶 760 万张（+13.3%），Taylor Swift 单张黑胶销量 147,000+ 张；2024 英国录制音乐收入 £14.9 亿（+4.8%）；强消费者保护（CMA 对 Oasis 动态定价介入、2027 订阅新规）→ 官方 FC 年费与 D2C 实体 / 会员合规。[S66][S67][S43]
  - **日韩 / 中国监管**：日本景品表示法（抽选概率、奖品价值）、韩国 2025-02-14 起电子商法黑暗模式新规（续费提醒、一键取消、无预选）、中国 2021 清朗与数字专辑限购；游戏关闭会员无障碍、无预选、价格透明，作为全球合规底座。[S57][S68][S69][S70]

---

## 二、从调研到机制：设计原则

1. **只经营有经营权的艺人**：全约(360) / 经纪约才可开通会员、D2C 掉落、VIP 体验与众筹；唱片约/发行授权约由艺人团队自理（与周边 `merchShareFor` 口径一致）。
2. **先扣到手成本再分成**：平台费 + 支付处理 + 权益/履约成本先扣，再按 `bookingShare`（经纪约 15%）分成；不按标价做收入预测。
3. **会员是持续关系，不是一次性提款**：engagement 每周衰减，靠新作、巡演与固定节奏的专属内容维持；低 engagement → 目标会员下降、churn 上升；提价过快会掉粉。
4. **掉落/体验是脉冲，有冷却与疲劳**：D2C 掉落 4 周冷却、近 26 周最多 4 次、第 3 次起“割韭菜”；VIP 同类型 8 周冷却、耗体力/压力、空场反噬。
5. **众筹全有或全无**：不是纯收入，有平台/支付/履约成本，失败退款且伤粉圈信心；26 周冷却。
6. **合规默认友好**：可一键关闭会员（无隐藏取消陷阱），明码标价；不把动态定价/暗黑模式做成增长工具。
7. **旧存档安全**：`Artist.superfan` 可选懒初始化；`FinanceReport.fanRevenue` / `FinanceWeekLine.fan` 可选，缺省 0。

---

## 三、r80 实装内容与精确公式

### 1. 艺人资格与超级粉丝池（`src/game/superfans.ts`）

- `fanOperationBlocker(artist)`：必须 `contract.type ∈ {full360, management}` 且 `diehardFans ≥ 1,000`；否则返回中文原因。
- `fanShareFor(artist)`：全约取 `contract.bookingShare`（缺省 0.20，钳制 0–0.8）；经纪约 15%；其余 0。
- `superfanPool(s, artist)` = `round(diehardFans × clamp(0.10 + fandomRep × 0.0009, 0.08, 0.20))`（粉圈口碑 55 → 14.95%；450K 死忠 → 67,275 人）。

### 2. 付费会员俱乐部（3 档 × 3 渠道）

| 档位 | 基准月费(2020$) | 2026 定价（×CPI 取 .99） | 目标渗透 | 周流失基准 | 定位 |
| --- | --- | --- | --- | --- | --- |
| 💙 支持者 Supporter | $4.99 | $5.99 | 42% of 超粉池 | 1.05% | 低门槛、广覆盖、低流失 |
| 💎 超级粉丝 Superfan | $9.99 | $11.99 | 28% | 1.50% | 主力档，规模与 ARPU 平衡 |
| 👑 VIP 挚爱圈 Inner Circle | $19.99 | $23.99 | 14% | 2.40% | 高价、高流失、高服务成本 |

| 渠道 | 起始年 | 周期 | 平台费 | 支付费 | 权益/履约 | 开通/迁移费(2020$×CPI,$50 取整) | 触达系数 | 流失系数 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 🏯 官方年费 FC | 1995 | 年费（≈3 个月月费，约 9 个月免费；周结=年费/52） | 8% | 3% | 14% | $800 → 2026 $950 | 0.98 + max(JP,KR)/100 × 0.22（上限 1.20） | ×0.62 |
| 🛍️ 自建 D2C 会员站 | 2010 | 月付（×12/52 周结） | 0% | 2.9% | 6% | $2,500 → 2026 $3,050 | 0.96 | ×0.84 |
| 🌐 第三方订阅平台（Patreon / YouTube 会员式） | 2013 | 月付 | 10% | 3% | 8% | $0 | 1.14 | ×1.00 |

- `fanClubPreview(s, artist, tierId, channelId)`：
  - `price` = `fanPrice99(priceBase2020, year)` = `max(0.99, round(base × dollarScale(year)) − 0.01)`；
  - `cycleMult` = 官方 3/12，其他 1；
  - `engagementFactor(55)` = `0.72 + 0.55 × 0.48 = 0.984`（engagement 0→0.72，100→1.20）；
  - `targetMembers` = `round(pool × tier.takeRate × 渠道触达 × engagementFactor(mem.engagement))`；
  - `initialMembers` = `max(1, round(targetMembers × 0.42))`；
  - `weeklyGross` = `targetMembers × price × cycleMult × 12/52`；
  - `weeklyNet` = `weeklyGross × (1 − 平台 − 支付 − 权益) × companyShare`；
  - 资格：渠道年代、艺人资格、分成 >0、pool>0；失败给出中文原因。`
- `launchFanClub`：扣 `setupFee`（现金 + `label.totalCosts`）；写入 membership（engagement 55、价格、初始会员、累计 0）；发新闻。重复开通 / 现金不足 / 参数错误拦截。
- **会员周结算 `processMembershipWeek`**（由 `processSuperfanWeek` 调用）：
  1. `engagement = max(18, engagement × 0.968 − 0.5)`；若近 7 天有新作（按 `releaseAbsWeek`）且同一 release 未触发过 → `+12`；若正在巡演 → `+1.2`；上限 100。
  2. 目标会员按新 engagement 重算；`added = max(0, round(max(0, target − members) × 0.075 + target × 0.004))`。
  3. `engChurnMult = clamp(1.55 − engagement/100 × 0.85, 0.70, 1.50)`；`churnRate = clamp(tier.churnWeekly × channel.churnMult × engChurnMult, 0.002, 0.08)`；`churned = min(members, round(members × churnRate))`；`members = members + added − churned`。
  4. 收入 `gross = members × price × cycleMult × 12/52`；`net = gross × (1 − 平台 − 支付 − 权益) × companyShare`；写入 `report.fanRevenue / bookingRevenue / revenueTotal / divisions.management.revenue`，累计到 `membership.totalGross/totalRevenue`、`superfan.totalRevenue` 与 `artist.contract.totalEarned`。
  5. `engagement ≥ 65` 每周粉圈口碑 +0.03；`<35` 每周 −0.02；写 `weeklyLog`（最近 26 周）；里程碑 1,000 / 10,000 / 100,000 人与流失加快（单周净减 >7% 且流失>新增）发新闻。
- **方案切换 `changeFanClubPlan`**：8 周冷却；`retain = clamp((newPrice/oldPrice)^−0.55, 0.45, 1.12) × (渠道变化 ? 0.94 : 1)`；`newMembers = round(oldMembers × retain)`；渠道变化收新渠道 `setupFee`；`priceRatio > 1.4` → 粉圈口碑 −0.6 / 快乐 −1.2；同方案拦截。关闭 `closeFanClub`：active=false、members=0、粉圈口碑 −0.5 / 快乐 −1。

### 3. 会员专属内容

| 内容 | 成本（2020$×CPI） | engagement | 冷却 | 体力 |
| --- | --- | --- | --- | --- |
| 🎬 幕后 Vlog / 花絮 | $280 | +12 | 3 周 | −1 |
| 🎵 未公开 Demo / 小样 | $120 | +9 | 2 周 | 0 |
| 🎙️ 语音 Q&A / 会员来信 | $80 | +7 | 2 周 | −1 |
| 📡 会员专属直播 / 听歌会 | $750 | +16 | 4 周 | −3 |
| 🗳️ 投票 / 互动话题 | $30 | +4 | 1 周 | 0 |

每周最多 1 条（全局冷却 `content:any` = 当前周+1）；同类型另有冷却；需要会员 active、体力 ≥ 体力消耗+5、现金足够；发布成本直接扣现金/成本，engagement 增加、粉圈口碑 +0.08、快乐 +0.2，并写 `cooldowns` 与新闻。

### 4. D2C 粉丝限定掉落

| 商品 | 年代 | 名气门槛 | 单份成本(2020$) | 单价(2020$) | 上架费(2020$) | 需求渗透 | 普通粉丝系数 | 数量档 | 售罄口碑 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 🃏 会员限定随机小卡 | 2012 | 15 | $3.20 | $18 | $600 | 4.5% of pool | 0.00003 | 200/500/1000/2500 | +0.45 |
| 📸 签名拍立得套装 | 2005 | 10 | $4.50 | $22 | $500 | 2.8% | 0.00002 | 150/300/600/1200 | +0.35 |
| 🎁 D2C 签名典藏礼盒 | 2010 | 30 | $24 | $89 | $900 | 1.1% | 0.000008 | 100/250/500/1000 | +0.60 |
| 📱 数字典藏包 | 2008 | 5 | $0 | $9.99 | $200 | 16% | 0.00012 | 500/1500/5000/20000 | +0.15 |
| 📖 限定摄影集 / Zine | 2000 | 12 | $8.50 | $32 | $700 | 1.6% | 0.000012 | 150/400/800/1600 | +0.40 |

- 单价 = `fanPrice99(price2020, year)`；单份成本 = `unitCost2020 × dollarScale(year)`；总成本 = `round(qty × 单份成本 + setupFee)`（`setupFee` 四舍五入到 $50）；**立即扣现金 + totalCosts**。
- 预计需求 = `(pool × penetration + fans × fanPen) × fandomFactor × memberBoost × fatigueMult`，其中 `fandomFactor = 0.8 + fandomRep/250`、`memberBoost = membership.active ? 1.10 : 1`、`fatigueMult = [1, 0.82, 0.66, 0.50, 0.36][近 26 周掉落数]`。
- 冷却 4 周（`cooldowns.drop`）；近 26 周已有 **4 次** 时拦截；实际售出 = `min(qty, round(expectedDemand × rng(0.85,1.15)))`。
- 财务：`gross = sold × unitPrice`；`net = gross × 0.90`（D2C 平台 + 支付 + 履约约 10%）；`companyRevenue = net × companyShare`；`cash += companyRevenue; totalRevenue += companyRevenue; totalCosts += totalCost`；`profit = companyRevenue − totalCost`；计入 `artist.contract.totalEarned` 与 `superfan.totalRevenue/totalGross`。
- 粉丝情绪：近 26 周第 3 次起（此前已有 ≥2 次）→ `backlash=true`、粉圈口碑 −0.35 / 快乐 −0.3（售罄不再加口碑）；否则售罄 → 粉圈口碑 `+selloutRep × clamp(fatigue+0.35, 0.35, 1)`、话题 +2、快乐 +0.6；去化 <50% → 粉圈口碑 −0.3 / 快乐 −0.5。每次写 `dropWeeks` 与新闻（含“限量售罄 / 割韭菜 / 滞销”说明）。

### 5. VIP 粉丝体验

| 体验 | 年代 | 基础价(2020$) | 场次（名额） | 基础成本 / 人头成本(2020$) | 基础体力 / 每名额体力 | 需求渗透 | 口碑 / 快乐 / 话题 | 特殊规则 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 📹 线上 1v1 视频通话 | 2020 | $180 | 10/30/80 | $500 / $6 | 4 / 0.18 | 4.5% | +0.50 / +1.8 / +3 | 高情绪劳动、耗体力 |
| 💬 线上群聊 / 语音见面会 | 2018 | $35 | 100/300/800 | $400 / $1.2 | 3 / 0.012 | 14% | +0.35 / +1.2 / +2.5 | 低客单走量 |
| 🎤 Soundcheck 彩排观摩 | 1998 | $120 | 50/150/400 | $1,800 / $2.2 | 2 / 0.012 | 6.5% | +0.40 / +1.4 / +2 | 需正在巡演；巡演 +12% 需求 |
| ✍️ 线下签名 / Meet & Greet | 1995 | $95 | 80/250/600 | $1,600 / $5.5 | 5 / 0.025 | 7.5% | +0.45 / +1.5 / +2.5 | 场地安保/排队成本高 |
| 🤝 签售会 / 握手会（日韩式） | 1998 | $45 | 200/500/1200 | $900 / $2.2 | 4 / 0.016 | 16% | +0.35 / +1.2 / +2 | 需求 ×(1 + max(JP,KR)/100 × 0.9) |

- 资格：艺人可经营、年代、Soundcheck 需 `isArtistTouringNow`、无严重身心状况、体力 ≥ 能量消耗+10、同类型 8 周冷却、现金 ≥ 执行成本。
- 执行成本 = `round((opsBase + perSlotCost × slots) × dollarScale(year) / 50) × 50`；票价 = `fanPrice99(price2020, year)`；需求 = `pool × penetration × fandomFactor × memberBoost × tourBoost × regionFit`；实际售出 = `min(slots, round(expectedDemand × rng(0.85,1.15)))`；`fill = sold/slots`。
- 财务：`gross = sold × price`；`net = gross × 0.88`（票务/支付/平台约 12%）；`companyRevenue = net × companyShare`；成本立即扣；`profit = companyRevenue − cost`；计入现金/收支与 `superfan.totalRevenue`。
- 艺人效果：体力 − 能量消耗、压力 +2、快乐 `+happinessGain × clamp(fill+0.2, 0.2, 1)`；粉圈口碑 `+repGain × clamp(fill,0,1)`；若 `fill < 50%` 额外 −0.3 粉圈口碑 / −0.5 快乐（空场）；若 `fill ≥ 98%` 额外 +0.2 口碑；话题 `+buzzGain × clamp(fill,0.2,1)`；写记录与新闻，`cooldowns[exp:id] = absWeek + 8`。

### 6. 粉丝众筹 / 预购（全有或全无）

| 模板 | 年代 | 参与率 of pool | 平均客单(2020$) | 履约成本 | 企划成本(2020$) | 平台 / 支付 | 周期 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 💿 新专辑预购众筹 | 2009 | 2.2% | $45 | 22% | $1,200 | 5% / 3% | 4 周 |
| 🎨 限量彩胶压盘众筹 | 2009 | 1.6% | $55 | 36% | $900 | 5% / 3% | 4 周 |
| 🎫 巡演 / 粉丝专场众筹 | 2012 | 1.8% | $38 | 20% | $1,000 | 5% / 3% | 4 周 |
| 📔 写真集 / 纪念册众筹 | 2014 | 1.3% | $42 | 40% | $700 | 5% / 3% | 4 周 |

- 预计支持者 = `round(pool × participation × fandomFactor × memberBoost × recentReleaseBoost)`；`memberBoost = membership.active ? 1.08 : 1`，近 52 周有发行则 `recentReleaseBoost = 1.08`；预计募资 = `支持者 × avgPledge2020 × dollarScale(year) × 同一组系数`。
- 目标档：`safe ×0.72`、`standard ×0.90`、`stretch ×1.15`（按规模取整到 $50/$100/$500，最低 $300）；达成概率：`ratio ≤ 0.80 → 98%`，`ratio ≥ 1.22 → 2%`，其间线性 `(1.22 − ratio)/0.42`。
- 发起 `startFanCampaign`：扣 `setupCost`（`setupBase2020 × CPI /50` 取整）→ 写 active campaign（`expectedTotal`、`avgPledge`、`durationWeeks`、`goal`、`weeksLeft=4`、`endAbsWeek`）；同一艺人同时仅 1 场；26 周冷却；预计 <5 人或 <$300 拦截。
- 周结算 `processCampaignWeek`：前 3 周每周 `baseWeekly = expectedTotal/4` × `rng(0.68,1.32)`（累计上限 expected×1.24），累加 `pledged/backers`；末周将总额拉到 `expectedTotal × rng(0.80,1.22)`；`weeksLeft` 递减；末周结算：
  - 达标（`pledged ≥ goal`）：`feeFactor = (1 − platformFee − paymentFee) × (1 − fulfillmentRate)`；`net = pledged × feeFactor × companyShare`；计入 `report.fanRevenue / bookingRevenue / revenueTotal / divisions.management.revenue`、`artist.contract.totalEarned`、`superfan.totalRevenue/totalGross`；粉圈口碑 +0.6 / 快乐 +1.5 / 话题 +4；发 good 新闻。
  - 未达标：`status='failed'`、全额退款、公司无收入（企划成本已沉没）、粉圈口碑 −0.3 / 快乐 −1.5；发 bad 新闻。
  - 两种情况都设 `cooldown.campaign = absWeek + 26`。

### 7. 周结算顺序 / 财务细项 / UI

- `sim.ts` 周推进：`processMerch` → **`processSuperfanWeek(s, rng, report)`** → `processTours` → 发行周结算。会员 / 众筹收入写入 `FinanceReport.fanRevenue`（并计入 `bookingRevenue` / `revenueTotal` / `divisions.management.revenue`）；难度缩放加入 `fanRevenue`。
- `finreport.ts`：`FinanceWeekLine.fan?` 可选；`weekLineFromReport` 先取 `fan = round(fanRevenue ?? 0)`，`bookingFee = bookingFeeRevenue ?? max(0, bookingRevenue − merch − tour − fan)`；`sumKnown` 加入 fan，保持与总收入对平；`lineTotals` 新增「💎 超级粉丝 / 粉丝众筹分成」。
- UI：`FanEconomyPanel.tsx` 挂在「公司与财务 → 💎 粉丝经济 → 超级粉丝与直营」；顶部说明 + 现实规则 + 规则摘要 + 艺人选择 + 4 KPI；5 大区：会员俱乐部（档位 / 渠道 / 预览 / 开通或切换 / 关闭 / 专属内容 / 会员周账）、D2C 掉落（商品 / 数量 / 报价 / 执行 / 记录）、VIP 体验（类型 / 场次 / 报价 / 执行 / 记录）、粉丝众筹（模板 / 目标档 / 发起 / 进行中进度 / 记录）；底部口径与旧存档说明。
- 规则百科 `Menu.tsx` 在 r78 前插入 r80 规则块；`marketplays.ts` 增加 15 条超级粉丝 / D2C / 平台 / 合规研究来源；版本 `1.80.0 (80)`、页脚 `r80`、SW `encore-shell-v80`。

---

## 四、平衡说明（示例）

- **会员**：以 45 万死忠、粉圈口碑 55 的艺人为例（超粉池 67,275）：第三方平台「超级粉丝」$11.99/月 → 目标会员 21,131 人、目标周流水 $58,468、扣 21% + 公司 35% 后周净约 **$16,166**（年化约 $84 万）；D2C 站净留存更高（约 $15,698 周净，但先付 $3,050 搭建费）；官方年费 FC 年费约 $35.97（$11.99×3），会员价更低但受日韩欢迎度加成且 churn 最低。
- **会员流失/提价**：支持者 → VIP（$5.99 → $23.99，×4.0）留存仅约 46.6%、会员 13,312 → 6,206，且提价 >40% 粉圈口碑 −0.6 / 快乐 −1.2；8 周冷却防止反复横跳。
- **掉落**：200 份小卡对 45 万死忠售罄，但小批量单位成本 + 上架费使净收益可能为负（示例：成本 $1,528 / 公司分成 $1,385 → 净 −$143）；1,000 份以上才摊薄上架费。近 26 周第 3 次起被视为“割韭菜”，即使售罄也掉粉圈口碑。
- **众筹**：同一 45 万死忠艺人「新专辑预购」预计募资约 $84,280、1,510 位支持者；安全档 $60,500 达成概率 98%，标准 $76,000 约 76%，冲刺 $97,000 约 16%；达标后公司分成约 $19,100（募资 ×0.92×0.78×0.35），未达标不确认收入且掉粉圈口碑。

---

## 五、验证记录（交付时回填）

- `tsc --noEmit`：通过。
- `r80test`：**30 PASS / 0 FAIL**；全部快测：**65/65 PASS**。
- 长测：
  - `longtest 1990 40 390`：**LONG TEST PASS**，Coverage 195/195，异常 0，2080 周，平均 17.49ms/周（38.4s），状态 42.41MB。
  - `longtest 1958 35 389 partial`：**LONG TEST PASS**，1820 周，平均 19.30ms/周（37.6s），状态 40.75MB，异常 0。
  - `autolong 1995 15 395`：**AUTO LONG PASS**，异常 0。
- 构建：`dist/assets/index-CCLBzgev.js`（**2,847,401 B**）、CSS `index-C1eQz7zZ.css`（78,278 B）；版本 `1.80.0 (80)`、页脚 `r80`、Service Worker `encore-shell-v80`。
- UI 巡检：`audit-r80-ui.cjs` **23/23 PASS**、console errors **0**（含 r80 面板实际点击：开通超级粉丝会员、发布语音 Q&A、执行签名拍立得掉落 150 份、举办 Meet & Greet、发起新专辑预购众筹）。
- iPad 适配：`audit-r80-adapt.cjs` 竖屏 744×1133 / 横屏 1133×744 全部主页面无横向溢出、弹窗铺满视口、**ERRORS: 0**。
- Windows 包：209 文件 ≈ **2,098.8 MB**；exe CDP 冒烟通过（bundle `index-CCLBzgev.js`、页脚 `r80`、SW `encore-shell-v80`、r80 + r78..r52 文案均 true、IPC 字符串自动存档 1,291 KB 且 meta/state 周次一致）。
- GitHub：本地提交 `eb2081b`（r80 主体），API 推送远端 `3bd4005`（同 tree）；**Pages run 51552293564 success**；自动 iOS run 51552293523 取消；手动 iOS run **51552339117 success**（macos-15-intel）。
- 产物：`release/Encore-unsigned-ipa-r80/Encore-unsigned.ipa`（**38,794,660 B**，SHA256 `940C01664BA6CA23BF091203D5291CD39462668377E52E8F14620DB783754102`）、`release/Encore-unsigned-ipa-r80.zip`（**38,795,062 B**，SHA256 `F12D2472A1408A9A1A08E9CE8BCDA6E1A1777B911D73E9F8B516DBAA72106370`）；IPA 内 `CFBundleShortVersionString 1.80.0 / CFBundleVersion 80 / MinimumOSVersion 16.0`，`public/assets/index-CCLBzgev.js` 与本地 `ios/App/App/public` 逐字节一致，13/13 文案检查 true。
- 线上校验：https://memyselfei.github.io/Encore/ 首页引用 `index-CCLBzgev.js` + `index-C1eQz7zZ.css`，`sw.js` 含 `encore-shell-v80`，线上 JS/CSS SHA256 与本地 `dist` 一致；r80 / r78 / r77..r72 文案逐项 true。
- 文档补验提交：见交付汇报（[skip ci]，无新增 CI run）。

---

## 六、核心来源（精选）

1. Goldman Sachs Research, *Music in the Air* (2024-05) — https://www.goldmansachs.com/pdfs/insights/pages/music-in-the-air--focus-on-monetisation%2C-emerging-markets-and-ai--updating-global-music-industry-forecasts-f/music-redaction.pdf
2. Music Business Worldwide, *Emerging markets, superfans, and price rises: 7 takeaways from Goldman Sachs’ new ‘Music in the Air’ report* (2025-06-03) — https://musicbusinessworldwide.com/emerging-markets-superfans-and-price-rises-7-takeaways-from-goldman-sachs-new-music-in-the-air-report
3. Music Business Worldwide, *Goldman Sachs just told the music industry to sell to fans first* (2026-10-30) — https://www.musicbusinessworldwide.com/goldman-sachs-just-told-the-music-industry-to-sell-to-fans-first
4. Variety / Luminate, *Led by Taylor Swift, U.S. Vinyl Sales Rose for 19th Consecutive Year* (2026-01-14) — https://variety.com/2026/music/news/taylor-swift-vinyl-sales-rose-19th-consecutive-year-2025-luminate-year-end-report-1236630636
5. IFPI, *Global Music Report 2026* (2026-03) — https://www.ifpi.org/global-music-report-2026-global-recorded-music-revenues-grow-6-4-as-record-companies-drive-innovation/
6. Spotify for Artists, *Super Listeners: Your Guide for Developing Fans Who Go Deeper* (2025-07-22) — https://artists.spotify.com/blog/super-listeners-your-guide-for-developing-fans-who-go-deeper
7. Billboard, *Superfan Music Streaming: How Much Money Fans Will Pay* (MIDiA 2025) — https://www.billboard.com/pro/superfan-music-streaming-how-much-money
8. Patreon Help Center, *A standard platform fee for new creators* — https://support.patreon.com/hc/en-us/articles/36426991446797-A-standard-platform-fee-for-new-creators-effective-after-August-4-2025
9. YouTube Help, *YouTube partner earnings overview* — https://support.google.com/youtube/answer/72902
10. Discord, *Server and Creator Subscriptions* (2026-04-07) — https://discord.com/blog/server-and-creator-subscriptions
11. Substack Support, *How much does Substack cost?* — https://support.substack.com/hc/en-us/articles/360037607131-How-much-does-Substack-cost
12. Ko-fi, *Pricing* — https://ko-fi.com/pricing
13. TIDAL Magazine, *0% Platform Fee D2F Sales* (2026-08-31) — https://tidal.com/magazine/article/merch-music-0-percent-platform-fee/1-99179
14. Bandcamp Help Center, *What are Bandcamp’s fees?* — https://get.bandcamp.help/en/articles/15263193-what-are-bandcamp-s-fees
15. Spotify for Creators, *Introducing Memberships on Spotify* (2026-10-20) — https://creators.spotify.com/resources/memberships
16. DearU, *반기보고서* (2026-08-14) — https://www.dear-u.co/data/file/ir/20260814184722_87d881cbbfbbe3a341eb37e8bc473d88.pdf
17. Spotify Newsroom, *How Reserved by Spotify Works* (2026-06-18) — https://newsroom.spotify.com/2026-06-18/reserved-by-spotify-guide
18. HYBE, *HYBE Posts Record Quarterly Results* (2026-11-03) — https://hybecorp.com/en/newsroom/press?id=34575
19. Music Business Worldwide, *HYBE’s Weverse to launch new superfan subscription tiers and keep up to 60% of the money* — https://www.musicbusinessworldwide.com/hybes-weverse-to-launch-new-superfan-subscription-tiers-and-keep-up-to-60-of-the-money
20. Music Business Worldwide, *Why superfans will fuel the next decade of music* (2025) — https://www.musicbusinessworldwide.com/why-superfans-will-fuel-the-next-decade-of-music
21. Variety, *Patreon Touts $13 Billion Paid to Creators to Date* (2026-12-14) — https://variety.com/2026/digital/news/patreon-13-billion-paid-creators-jack-conte-1236972751/
22. Oxford Academic / ICC, *“Rich-get-richer”? Platform attention and earnings inequality using Patreon earnings data* (2026) — https://academic.oup.com/icc/advance-article/doi/10.1093/icc/dtag044/8740661
23. NRF, *2025 Retail Returns Landscape* — https://nrf.com/research/2025-retail-returns-landscape
24. Printify Help, *How much will I make per sale?* — https://help.printify.com/hc/en-us/articles/4483609656721-How-much-will-I-make-per-sale
25. Recurly, *Churn Rate Benchmarks* (2026-07) — https://recurly.com/research/churn-rate-benchmarks
26. Patreon Help Center, *Annual memberships creator overview* — https://support.patreon.com/hc/en-us/articles/360041721372-Annual-memberships-creator-overview
27. Kickstarter Help, *Fees: United States* — https://www.kickstarter.com/help/fees
28. Kickstarter, *Fulfillment Report (Ethan Mollick, Delivery Rates on Kickstarter)* — https://www.kickstarter.com/fulfillment
29. Variety, *It Is ‘Unlikely’ That PledgeMusic Artists and Creditors Will Be Paid* (2019-10-22) — https://variety.com/2019/biz/news/pledgemusic-artists-creditors-not-paid-1203379599/
30. Kickstarter, *Annual Benefit Statement 2025* — https://d3mlfyygrfdi2i.cloudfront.net/Annual_PBC_Report_2025_V2Final-6104f68.pdf
31. California Attorney General, *Consumer Alert on California’s Automatic Renewal Law* (2025-09-03) — https://oag.ca.gov/news/press-releases/attorney-general-bonta-issues-consumer-alert-california%E2%80%99s-automatic-renewal-law
32. UK Legislation, *The Consumer Subscription Contracts (Cancellation and Information) Regulations 2026* — https://www.legislation.gov.uk/uksi/2026/1275/made
33. European Commission, *Digital Fairness Act proposal* (2026-11-11) — https://ec.europa.eu/commission/presscorner/detail/en/ip_26_2407
34. FTC, *FTC Secures Historic $2.5 Billion Settlement Against Amazon* (2025-09-25) — https://www.ftc.gov/news-events/news/press-releases/2025/09/ftc-secures-historic-25-billion-settlement-against-amazon
35. The Guardian, *Hello, goodbye: the rise and decline of the celebrity video-greeting app Cameo* (2024-08-10) — https://www.theguardian.com/technology/article/2024/aug/10/cameo-celebrity-greeting-app-decline-nigel-farage
36. Bloomberg, *NFT Market Falls Fifth Straight Quarter* (2025-07-08) — https://www.bloomberg.com/news/articles/2025-07-08/nft-market-falls-fifth-straight-quarter-trading-volumes-plummet
37. The Guardian, *VIP Taylor Swift ticket view packages* (2024-07-06) — https://www.theguardian.com/money/article/2024/jul/06/vip-taylor-swift-ticket-view-packages
38. PinkNews, *Sabrina Carpenter ticket prices* (2024-06-24) — https://www.thepinknews.com/2024/06/24/sabrina-carpenter-ticket-prices-tour
39. Forbes, *Olivia Rodrigo fans blindsided by GUTS tour prices* (2023-09-25) — https://www.forbes.com/sites/monicamercuri/2023/09/25/some-olivia-rodrigo-fans-feel-blindsided-by-guts-tour-prices-i-was-just-shocked
40. Korea Times, *K-pop concert ticket prices hit new highs* (2026-02-05) — https://www.koreatimes.co.kr/entertainment/k-pop/20260205/k-pop-concert-ticket-prices-hit-new-highs-testing-fan-tolerance
41. Korea Herald, *Aespa São Paulo VIP controversy* — https://www.koreaherald.com/article/10964373
42. Billboard, *Concert Business VIP Strategy* — https://www.billboard.com/pro/concert-business-vip-strategy-expanding-streaming-vinyl
43. UK CMA, *CMA secures changes from Ticketmaster following Oasis tickets investigation* — https://www.gov.uk/government/news/cma-secures-changes-from-ticketmaster-following-oasis-tickets-investigation
44. The Ticketing Business, *Live music fans against dynamic pricing* (2025-04) — https://www.theticketingbusiness.com/2025/04/live-music-fans-against-the-use-of-dynamic-pricing-reveals-report
45. AKB48, *柱の会* — https://www.akb48.co.jp/hashiranokai/info
46. DearU, *2024 年度报告* — https://dear-u.co/data/file/ir/20250312162015_5fd6752158bdea750a3c6a465b6fafd0.pdf
47. Korea Herald, *Weverse fan data abuse controversy* — https://www.koreaherald.com/article/10648424
48. Pop Mart, *2024 Annual Results* — https://www1.hkexnews.hk/listedco/listconews/sehk/2025/0326/2025032600227.pdf
49. Korea Herald, *K-pop album sales / fan fandom* — https://www.koreaherald.com/article/10870821
50. Korea Herald, *T.O.P fan exhibition cancellation* — https://www.koreaherald.com/article/10898564
51. Spotify Newsroom, *Spotify Reports Third Quarter 2026 Earnings* (2026-10-22) — https://newsroom.spotify.com/2026-10-22/spotify-q3-2026-earnings
52. Spotify for Creators / Spotify Memberships — https://creators.spotify.com/resources/memberships
53. Billboard, *Weverse Users Up 19% in 2024 as Ariana Grande and Dua Lipa Joined the Superfan Platform* — https://www.billboard.com/pro/weverse-users-up-2024-ariana-grande-dua-lipa-joined/
54. Billboard, *HYBE's Weverse Is Pioneering a New Subscription Model for Superfans, But It's Not Without Controversy* — https://www.billboard.com/pro/hybe-weverse-pioneering-new-superfan-subscription-model/
55. Digital Daily, *‘위버스’는 분기 최대 MAU* (2025-11-10) — https://www.ddaily.co.kr/page/view/2025111016065108248
56. Newsis, *방탄소년단 컴백에 위버스 1분기 MAU 20%↑* (2026-05-11) — https://www.newsis.com/view/NISX20260511_0003624779
57. Korea Herald, *Weverse fan data abuse controversy* — https://www.koreaherald.com/article/10648424
58. DearU, *2025 半年度报告 / 2026 IR* — https://dear-u.co/data/file/ir/20250312162015_5fd6752158bdea750a3c6a465b6fafd0.pdf
59. Yonhap, *K팝 음반 판매량, 3년 만에 1억장 재돌파* (2026-12-18) — https://www.yna.co.kr/view/AKR20261218108700005
60. Pop Mart / K-pop 周边型专辑数据 — https://www1.hkexnews.hk/listedco/listconews/sehk/2025/0326/2025032600227.pdf
61. Billboard, *Taylor Swift's The Eras Tour Wraps as First Tour to Pass $2 Billion* — https://www.billboard.com/music/chart-beat/taylor-swift-eras-tour-earnings-2-billion-sales-1235847513/
62. Billboard, *Karol G's Mañana Será Bonito Tour Grossed $307 Million* — https://www.billboard.com/music/chart-beat/karol-g-manana-sera-bonito-tour-earnings-1235739088/
63. Billboard, *Bad Bunny Is the First-Ever Latin Artist to Gross $1 Billion in Touring* — https://www.billboard.com/pro/bad-bunny-first-latin-artist-billion-touring/
64. Billboard, *Stray Kids Dominate World Tour Boxscore Records* — https://www.billboard.com/pro/stray-kids-dominate-world-tour-k-pop-boxscore-records/
65. Billboard, *Gracie Abrams Wraps The Secret of Us Tour* — https://www.billboard.com/pro/gracie-abrams-secret-of-us-tour-four-times-bigger-than-start/
66. Billboard, *U.K. Recorded Music Revenue Hit Record High in 2024* — https://www.billboard.com/pro/u-k-recorded-music-revenue-record-high-2024-bpi-report/
67. Billboard, *U.K. Recorded Music Market Record Highs in 2025* — https://www.billboard.com/pro/uk-recorded-music-streaming-vinyl-sales-2025-bpi-report/
68. Billboard, *The Business of Fan Clubs in the Superfan Era* — https://www.billboard.com/pro/from-beatlemania-to-beliebers-the-business-of-fan-clubs-in-the-superfan-era/
69. Billboard, *Music Companies Are Asking Superfans to Spend More — But Can They Afford To?* — https://www.billboard.com/pro/record-labels-superfans-spend-more-consumer-debt/
70. MK, *다크패턴 규제, 이제는 설계의 문제다* — https://www.mk.co.kr/article/12219636
