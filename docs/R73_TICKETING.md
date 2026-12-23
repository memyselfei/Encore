# r73：巡演票务与现场经济写实——动态票价 / 粉丝预售 / 官方原价转售 / 全包透明价 / 费用、结算与黄牛漏损

> 版本：1.73.0 (73) · 2026-12-24 · 回应「继续深度学习」：把巡演售票的真实产业链（票价、费用、平台/主办/场馆结算、防黄牛与口碑反噬）做成可玩机制

## 1. 深度学习：现实票务产业到底怎么运转

### 1.1 费用与结算（钱从粉丝口袋到艺人手里要过几道手）
- **粉丝费用**：GAO-18-347《Event Ticket Sales》（2018-03）抽样显示：一级市场票务总费用平均为**票面价的 27%**（服务费单独平均 22%，区间 8%–37%）；二级市场总费用平均 31%。常见构成：服务费（service fee）+ 设施费（facility fee）+ 订单处理费（order processing，按订单而非按票）+ 税费。费用由粉丝在票面之外承担，通常不进入艺人分成。
- **结算扣费**：票房先进入主办/票务体系，扣掉票务平台费、信用卡/支付通道费、场馆租金与主办费用，再按合约结算给艺人。行业教科书的常见结构是「先扣成本、剩余按约 **85%（艺人）/ 15%（主办）** 分」，或 **保底 vs 分成（versus deal：$X 保底或净票房 Y% 取高）**。本作用统一的「平台/支付/主办/场馆结算扣费率」（按票面年代曲线）抽象这一整段。
- **周边抽成**：场馆对巡演周边销售抽成：俱乐部约 10%、剧院约 15%、体育馆 20%–25%、体育场/驻场 25%–30%（本作：俱乐部 10 / 剧院 15 / 体育馆 22 / 体育场 25 / 驻场 28%）。
- **平均票价**：Pollstar：2019 年 Top 100 巡演平均票价约 $96.17，2024 年升至约 $135.92，2025 年约 $132.62（2025 年中 $120.43）；说明大头巡演票价长期上行，但不同阵容/口径波动明显。

### 1.2 动态票价 / 阶梯票价与监管风暴
- Ticketmaster 的 **Official Platinum / 动态定价**（2010 年代逐步普及）：按实时需求把部分票涨价，官方说法是把钱留给艺人而不是黄牛。2022-07 **Bruce Springsteen** 2023 巡演全场票在 Ticketmaster 上被动态定价推到 $4,000–5,000，引发粉丝与监管对「官方黄牛」的强烈批评（NYT《The Case of the $5,000 Springsteen Tickets》）。
- 2024-08 **Oasis Live '25** 英国站开票：站席票被分成两档价格（£135 → 约 £355，涨幅最高接近 2.5 倍）、排队页面不提前告知、部分「platinum」票近标准票 2.5 倍却无额外权益；英国 **CMA** 2024-09 启动调查，**2025-09-25** 接受 Ticketmaster 承诺：提前 **24 小时**告知阶梯/动态票价、排队中展示价格区间并更新售罄情况、停止误导性 platinum 标签并定期报告（CMA 未发现算法实时调价的证据，但消费者透明度问题成立）。
- **FTC 垃圾费用规则**（Unfair or Deceptive Fees Rule，2024-12 定稿，**2025-05-12 生效**）：现场演出票必须**前置展示含全部强制费用的总价（全包价 / all-in pricing）**，禁止用低价票面 + 结账时才出现的服务费/设施费误导消费者。

### 1.3 黄牛、机器人与防黄牛工具
- **BOTS Act（2016）**：禁止用机器人绕过购票限制、大量囤票转售；但二级市场与抢票机器人仍长期存在（二级溢价常见 1.5–3 倍+）。
- **官方原价转售 / Face Value Exchange**（2019 起推广）：门票只能在官方平台按原价转售、限制私下转让，让去不了现场的粉丝按票面回流，压缩黄牛套利空间。
- **粉丝预售 / Verified Fan**（2017 起）：注册粉丝提前购票，实名/防机器人机制，提高核心粉丝购票率并减少黄牛票源；对艺人而言还能提升粉丝好感。

### 1.4 游戏化转译
- 玩家筹办巡演时选择 **定价模式（固定票面价 / 动态票价）**、**动态上限**、**粉丝预售**、**官方原价转售**、**全包透明价**；所有选择都实时体现在预测、逐周结算、逐场记录与收官台账中。
- 动态票价在**真正抢手**（原始上座潜力 >78%）时才触发，溢价不是白拿：会按倍数产生**粉圈/公众口碑反噬**（全包透明价 + 提前披露可减轻约一半）并可能上新闻；冷门巡演不会触发。
- 没有防黄牛措施时，热门场次的票源会以一定比例「漏」到二级市场（黄牛/机器人），推高二级溢价、令粉丝愤怒并扣口碑；粉丝预售/官方原价转售/动态票价都能压缩套利空间。
- 无论哪种策略，**粉丝费用**（不进艺人分成）与**平台/支付/主办/场馆结算扣费**、**场馆周边抽成**都会从公司分成基数里扣掉；2025 年起美国 FTC 强制全包价；旧存档巡演按旧规则继续结算不追溯。

## 2. 实现

### 2.1 纯函数单一事实来源：`src/game/ticketing.ts`
- 常量：`DYNAMIC_PRICING_FROM = 2012`、`VERIFIED_FAN_FROM = 2017`、`FACE_RESALE_FROM = 2019`、`ALL_IN_MANDATORY_FROM = 2025`、`BOTS_ACT_FROM = 2016`、`DYNAMIC_CAPS = [1.8, 2.5, 4]`（默认 2.5）、`TOUR_PRICE_ELASTICITY = 0.7`、`DYNAMIC_FILL_ELASTICITY = 0.22`。
- **粉丝费用率** `ticketingFanFeeRate(year)`：<1970 4%、1970s 7%、1990–2000 12%、2001–2010 18%、2011–2017 24%、2018–2020 **27%**（GAO-18-347 一级市场均值）、2021+ 29%；NaN→15%。
- **结算扣费率** `ticketingSettlementRate(year)`：<1980 4%、1980–1995 6%、1996–2005 8%、2006–2015 10%、2016+ **12%**；`ticketingMerchCutRate(tier)`：club 0.10 / theater 0.15 / arena 0.22 / stadium 0.25 / residency 0.28。
- **解锁与校验**：`dynamicPricingUnlock`（2012+）、`faceResaleUnlock`（2019+）、`fanPresaleUnlock`（≥1.5 万死忠或 ≥15 万粉丝或名气 ≥35）、`ticketingAllInForced(year)`（≥2025）；`resolveTicketingConfig(params, artist, year)` 归一化默认值与上限钳制（1.3–5），2025+ 未显式全包时自动置 true 并输出 FTC 提示；非法组合返回明确中文错误。
- **反黄牛保护** `scalpProtection(year, fanPresale, faceResale)`：2016+ BOTS Act 基线 0.12 + 粉丝预售（2017+ 0.62 / 以前 0.40）+ 官方原价转售 0.55，封顶 0.92。
- **每周票务计划** `planTicketingWeek(input)`（`input.rawFill` 为未动态调整、未 clamp 的原始上座潜力）：
  - 动态压力 `pressure = clamp((rawFill − 0.78) / 0.45, 0, 1)`；`dynamicMult = 1 + pressure × (cap − 1)`（cold ≤0.78 → ×1）；`effectivePrice = round2(basePrice × mult)`；`fillMult = mult^−0.22 × (粉丝预售 1.035/1.025) × (官方原价转售 1.02)`。
  - 黄牛：`scalpPressure = clamp((rawFill − 0.86) / 0.35, 0, 1)`；`scalpLeakRate = clamp(scalpPressure × (动态溢价 ? 0.17 : 0.22) × (1 − protection), 0, 0.22)`；`scalpMarkup = 1 + clamp(scalpPressure × (2.2 − protection) × (动态溢价 ? 0.7 : 1), 0, 2.6)`（标准热场最高约 ×3.2，全保护下显著降低）。
  - 口碑反噬：
    - 动态：`push = (mult − 1.15) × 0.95`（mult ≤1.15 为 0）；全包时粉圈 `−push×0.55`、公众 `−push×0.175`，未全包为 `−push` / `−push×0.35`；
    - 隐藏费用：未全包且费用率 ≥18% 时 `shock = clamp((feeRate − 0.12)/0.15, 0, 1) × 0.22` → 粉圈 −0.22（27% 时）、公众 −0.11；
    - 黄牛：`leak > 0.02` 时粉圈 `−leak×3.2`、公众 `−leak×1.5`；
    - 2025+ 英国/欧洲动态溢价且未全包透明披露：额外粉圈/公众 −0.35（CMA 2025-09 透明度承诺）。
- **结算** `settleTourWeek({ticketFaceGross, merchGross, year, tier})` → `fanFees = 票面 × feeRate`、`settlementFee = 票面 × settlementRate`、`merchCut = 周边 × merchCutRate`、`ticketNet = 票面 − settlementFee`、`merchNet = 周边 − merchCut`、`netSettlement = ticketNet + merchNet`；NaN 安全为 0。

### 2.2 巡演预测与结算（`tours.ts`）
- `TourParams` / `Tour` 新增可选字段：`pricingMode、dynamicCap、fanPresale、faceResale、allInPricing`；`Tour` 新增 `ticketingVersion = 1` 及累计台账 `ticketFaceGross、fanFeesTotal、settlementFeesTotal、merchCommissionTotal、dynamicWeeks、dynamicExtraRevenue、avgDynamicMult、scalpLeakTickets、scalpMarkupWeighted、scalpMarkupAvg、backlashFandomLoss、backlashPublicLoss、pricingNewsSent、scalpNewsSent`；`TourWeekLog` 新增可选 `avgPrice、allInPrice、dynamicMult、fanFees、settlementFee、merchCommission、scalperRate、scalperMarkup`；`TourShowLog` 新增 `allInPrice、dynamicMult`。
- `defaultTourParams` 默认：固定票面价、上限 2.5、无预售、无原价转售、`allInPricing = year ≥ 2025`。
- `forecastTour`：先 `resolveTicketingConfig`（不合法直接报错，如 2011 动态票价、2015 原价转售、弱粉盘粉丝预售）；逐周以 `rawFill` 走 `planTicketingWeek` 与 `settleTourWeek`，计算新的 `companyRevenue = netSettlement × bookingShare`；预测新增 `fanFees / settlementFees / merchCommission / ticketingNet / fanFeeRate / settlementRate / avgTicketPrice / avgFanPrice / avgDynamicMult / scalpLeakPct / scalperMarkup / backlashFandom / backlashPublic` 与票务提示/警告。**注意：`companyRevenue` 现在是扣完费用与抽成的净结算 × 分成，`gross` 仍为票面+周边毛额（标注「未扣费用」）。**
- `createTour`：校验并写入 `ticketingVersion = 1` 及全部策略/台账字段；公告新闻展示策略标签（固定票面价 / 动态票价（上限 ×N）/ Verified Fan 实名预售 / 官方原价转售 / 全包透明价）；2025+ 自动全包时额外播报「🎫 票务新规：美国 FTC 全包透明价强制生效」。
- `processTours`：
  - 新巡演（`ticketingVersion === 1`）每周按 `planTicketingWeek` 调整 `fill`（`clamp(rawFill × fillMult, 0.03, 1.05)`）、`ticketRev = attendance × effectivePrice × (1 − tourDiscPct)`、`settled = settleTourWeek(...)`、`companyRevenue = settled.netSettlement × bookingShare`；逐场 `ticketPrice` 写有效票面价、`allInPrice = 票面 × (1 + fanFeeRate)`、`dynamicMult`；逐周写票务日志；累计台账；口碑按 `backlashFandom / backlashPublic` 每周扣减；首次动态溢价 >1.15 触发「动态票价引发争议」新闻，首次漏损 >8% 触发「黄牛 / 抢票机器人猖獗」新闻；收官新闻追加票务汇总。
  - **旧存档兼容**：`ticketingVersion !== 1` 的旧巡演完全走旧公式（`fill = clamp(rawFill)`、`ticketRev = attendance × price × (1 − disc)`、`companyRevenue = gross × bookingShare`、不扣结算费/周边抽成、不写新日志字段），不会中途改变旧存档在途巡演的收支。

### 2.3 UI（`src/ui/pages/Tours.tsx`）
- 「＋ 筹办新巡演」弹窗新增 **🎫 票务策略（r73 写实）** 区：定价模式（固定票面价 / 📈 动态票价（2012+））、上限 ×1.8 / ×2.5 / ×4、🛡️ 粉丝预售（2017+ 显示「Verified Fan 实名预售」）、🔁 官方原价转售（2019+）、🏷️ 全包透明价（2025+ 显示「（强制）」并禁用关闭），每项带禁用原因/年代/粉丝门槛 title 与当年费率/结算/周边抽成说明；不满足条件时禁用并说明。
- 预测卡：KPI 总票房注明「未扣费用」，副行显示可分成净额 × 分成；新增「票务结算预测」：票面均价（动态倍数）→ 粉丝全包均价（费用率）、粉丝费用合计、平台/主办/场馆结算扣费 + 周边抽成 → 可分成净额、黄牛漏损率/溢价、口碑代价；警告区展示 ticketing 生成的动态/全包/隐藏费用/粉丝预售/原价转售/黄牛提示。
- 进行中巡演卡片与历史条目：新增策略 chip（动态票价 ×均价（上限）/固定票面价/粉丝预售/官方原价转售/全包透明价）与票务台账行（粉丝费用、结算扣费、周边抽成、黄牛漏损与二级溢价、口碑代价）；逐周表新增「票务」列（有效票面价 / 粉丝全包价 / 动态倍数 / 黄牛漏损，悬停显示明细）。
- 实时操盘：原「动态票价」改名「票价调整（基础票面价）」，说明动态溢价由需求自动计算。

### 2.4 研究来源（`marketplays.ts` 新增 8 条）
1. FTC：Rule on Unfair or Deceptive Fees Takes Effect on May 12, 2025（全包价垃圾费用规则）https://www.ftc.gov/news-events/news/press-releases/2025/05/ftc-rule-unfair-or-deceptive-fees-take-effect-may-12-2025
2. GAO-18-347：Event Ticket Sales: Market Characteristics and Consumer Protection Issues（2018，费用 27%/22%/31%）https://www.gao.gov/products/gao-18-347
3. CMA：Ticketmaster consumer protection case（Oasis 阶梯票价调查）https://www.gov.uk/cma-cases/ticketmaster-consumer-protection-case
4. GOV.UK/CMA：CMA secures changes from Ticketmaster following Oasis tickets investigation（2025-09-25）https://www.gov.uk/government/news/cma-secures-changes-from-ticketmaster-following-oasis-tickets-investigation
5. Pollstar：Mid-Year Business Analysis 2025（2024 Top 100 平均 $135.92 / 2025 年中 $120.43 / 2019 $96.17）https://news.pollstar.com/2025/06/13/mid-year-business-analysis-average-gross-revenue-ticket-sales-up-significantly-overall-numbers-down-coldplay-shakira-kendrick-sza-have-top-tours/
6. Ticketmaster：Face Value Exchange https://business.ticketmaster.com/face-value-exchange
7. NYT：The Case of the $5,000 Springsteen Tickets（2022-07-26，Official Platinum 动态定价争议）https://www.nytimes.com/2022/07/26/your-money/bruce-springsteen-tickets.html
8. The Guardian：Where concert ticket money goes（2017-01-30，85/15 分成与主办结算）https://www.theguardian.com/music/2017/jan/30/where-does-concert-ticket-money-go

## 3. 旧存档与边界
- `TourParams / Tour / TourWeekLog / TourShowLog` 所有 r73 字段均可选；旧存档巡演 `ticketingVersion` 缺省 → 完整走旧规则，无新扣费、无新日志字段、无 NaN。
- 新建巡演（`startTourAction` / `createTour` / 自动巡演经 `defaultTourParams`）都会写入完整票务字段；旧存档在途巡演不受影响。
- 动态票价上限钳制 1.3–5；`planTicketingWeek` / `settleTourWeek` 对 NaN、负值、极端 `rawFill`（5.0）安全（dynamicMult ≤ cap、无 NaN）；粉丝预售弱粉盘/早于 2012 动态/早于 2019 原价转售在预测阶段即报错。
- 折扣（`storeDiscounts` scope 'tour'）仍作用于票面收入与上座；动态票价按折前基础票面计算，最终有效票面与日志按折后口径记录；预测未计商店折扣（沿用旧行为）。

## 4. 验证（本地）
- **`scripts/r73test.ts`：24 项断言全 PASS**——费用率曲线（4%/7%/12%/18%/24%/27%/29%）与结算率（4%/6%/8%/10%/12%）、周边抽成 10/15/22/25/28%、解锁与配置归一化（2012/2019/1.5 万死忠/2025 FTC 强制/上限钳制/缺省）、反黄牛保护（0/0.12/0.40/0.62/0.55/0.92）、动态票价（冷门 ×1；raw=1.0 时 ×1.73、上座 ×0.886；上限 4 触顶 ×4）、反噬（全包 ×0.55/×0.5；27% 隐藏费用冷场 −0.22/−0.11；英国 2025 未披露额外 −0.35）、黄牛漏损（无保护 7.7% → 预售 2.3% / 原价转售 2.9% / 叠加 0.7%；动态溢价 ×0.17/0.22 并压缩溢价）、结算公式（$1M 票面+$100K 周边→粉丝费用 $270K / 结算 $120K / 周边抽成 $22K / 净额 $958K；NaN→0）、策略标签；预测（标准热门俱乐部：费用 $112,776、结算 $50,123、周边抽成 $16,194、净额 $513,309、公司收入 $179,658；动态 ×2.5 全包：收入 $372,631、反噬粉圈 4.3 / 公众 1.7、隐藏费用时 7.1；预售+原价转售：黄牛漏损 3.2%→0.3%、上座与收入上升）；预测边界（2011 动态/2015 原价转售/弱粉盘预售报错、2025 自动全包 + FTC 提示、defaultTourParams）；实战（动态×2.5+全包+预售+原价转售俱乐部 12 场：票面 $1,044,225、粉丝费用 $281,941、结算扣费 $125,307、周边抽成 $16,194、公司收入 $372,631、动态均价 ×2.5；逐周台账对平；逐场动态票价 $97.5 / 全包 $123.83；「动态票价引发争议」新闻恰好 1 次；动态 vs 同保护标准：收入 +107% 而粉圈口碑更低（反噬 −2.82）；无保护标准 12 场黄牛新闻 1 次、黄牛漏损 2,078 张 vs 动态+预售+转售 150 张；体育馆 14 场预售+转售黄牛 53 张 vs 无保护 554 张、观众 +5.6%、口碑反噬 0 vs 0.07；旧存档巡演缺字段走旧规则收入 = 总票房 × 35%；2025 `startTourAction` 自动全包并播报 FTC 新规；边界 NaN/上限安全）。
- **全套快测：59 个测试全部 PASS**（58 个既有 + `r73test`，含 r56 现场之王 +25% 上座、预测确定性）。
- **3 个长测全部 PASS / 异常 0**：`longtest 1990 40 390`（2080 周，平均 16.55 ms/周，总 36.4s，存档 JSON 42.41 MB，Coverage 195/195，Anomalies none）；`longtest 1958 35 389 partial`（1820 周，平均 18.93 ms/周，40.75 MB，Coverage 156/195，PASS）；`autolong 1995 15 395`（780 周，9.46 ms/周，现金 $137.37M，22 轮巡演全部完成，PASS）。
- `tsc --noEmit` 通过；`vite build`：`assets/index-De5Z_RM-.js`（2,616,554 B）+ `assets/index-C1eQz7zZ.css`（78,278 B）；同步 `ios/App/App/public`；Win 打包 `release/Encore-win32-x64`：209 个文件 ≈ 2,098.6 MB（三处 `index-De5Z_RM-.js` SHA256 一致）。
- **r73 UI 巡检 16/16 PASS，console error 0**：页脚 `更新版 · 2026-12-24 · r73`；规则百科含 r73 巡演票务 + r72–r64 全部规则；作品页 r70+r71+r72 检查保持通过；**r73 巡演票务 UI**：打开「＋ 筹办新巡演」看到票务策略区（固定票面价 / 动态票价（2012+）/ Verified Fan 实名预售 / 官方原价转售（2019+）/ 全包透明价 / 票务结算预测 / 粉丝费用 / 平台·主办·场馆结算扣费 / 场馆周边抽成），切换动态票价显示上限 ×1.8/×2.5/×4，点选 ×4 + Verified Fan 预售 + 原价转售 + 全包后预测显示「动态 ×…」、全包均价、黄牛漏损与「粉丝另付服务费/设施费/手续费」说明，0 NaN，弹窗可关闭。
- **iPad 适配巡检 0 错误**：触屏粗指针模拟，744×1133 竖屏 / 1133×744 横屏各 11 个主页面全部可打开、无横向溢出、独立窗口不超视口；规则百科 / 创立子厂牌弹窗铺满视口且底部按钮可见；6 张 `shot-r73-adapt-*.png` 截图留档；empty 沙盒制作向导弹窗 `NO_NEW_SONG_BTN` 为正常空态。
- **exe CDP 冒烟 PASS**：加载 `resources/dist/index.html` 的 `./assets/index-De5Z_RM-.js`；页脚 `更新版 · 2026-12-24 · r73`；SW `encore-shell-v73`；hasR73Copy=true（巡演票务/票务结算预测/动态票价（2012+）/官方原价转售/全包透明价/黄牛漏损/GAO-18-347/Verified Fan/FTC）且 r72–r52 文案与 r59 旧贴吧文案清理保持通过；推进 1 周后 Electron IPC 字符串存档正常（`auto` 约 1,287 KB、`metaWeek=2` 与存档一致、`companyName=r73桌面冒烟`、`isString=true`、`hasCommunity=true`、自动存档开启）。

## 5. 提交、CI 与交付
- **提交**：`67a0fc7 r73: tour ticketing realism - dynamic pricing, presales, face-value resale, all-in fees, settlement and scalping`（13 files，+960/−27）→ 经 Git Data API 推送至远端 main `db21798a2ec0b7ee2fa6c25ce9436fd37b78f41f`（tree `e32c8465af5a7dd62855ad6f1fe5ba70c7b39dc1`，与本地 HEAD tree 一致；远端 parent `1dcc4c80d7ca814e1dc13ebb6663a04d0a826ba8` tree `79591f2e4e25afc084062e9aa2fb4095f1c6da3f` 与本地 `HEAD~1^{tree}` 一致）。
- **CI**：Pages run `51413090231` success（build + deploy 均成功）；push 自动触发的 iOS run `51413090255` 已取消；手动 `workflow_dispatch`（`runner=macos-15-intel`）run `51413152271` success（Set up / Checkout / Node 22 / Install / Build web assets / Sync Capacitor iOS / xcodebuild / Package unsigned .ipa / Upload artifact 全部 success）。
- **线上校验**：https://memyselfei.github.io/Encore/ 的 index 引用 `assets/index-De5Z_RM-.js` 与 `assets/index-C1eQz7zZ.css`；线上 JS 200 共 2,616,554 B、CSS 200 共 78,278 B，SHA256 与本地 dist 一致；SW 为 `encore-shell-v73`；线上 bundle 的 r73 巡演票务文案（票务结算预测 / 动态票价（2012+）/ Verified Fan 实名预售 / 官方原价转售 / 全包透明价 / 黄牛漏损 / GAO-18-347 / FTC / 2025-05-12）与 r72、r71 文案全部存在。
- **iOS IPA**：`release/Encore-unsigned-ipa-r73/Encore-unsigned.ipa`（38,717,524 B；`1.73.0 (73)`、`com.encore.labelgame`、显示名「金曲年代」、最低 iOS 16.0、`Payload/App.app/public/assets/index-De5Z_RM-.js` 2,616,554 B + `index-C1eQz7zZ.css` 78,278 B、SW `encore-shell-v73`、r73/r72/r71/r70 文案检查 14/14 全 True，bundle 与本地 `ios/App/App/public` 哈希一致）；`release/Encore-unsigned-ipa-r73.zip`（38,717,867 B）；IPA SHA256 `375D1A79DB2B4A08D8762EDAE9812E34BD5347E05C002B18D6F0B46FB95A617E`，zip SHA256 `F373672DB178204A11F5970A9E904C9A8FFC5F1CAA8555313C6B5283845D18D5`。
