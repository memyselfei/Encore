# r42–r43 美国单曲拍台系统 & 逐台表现

> 目标：美国单曲不再只有一个聚合的「电台 momentum / 本周听众」数字，而是像真实唱片公司打单一样**跑电台（拍台）**：
> 付费预约扫台行程 → 节目总监会面 / DJ 访谈 / 宣传碟投递 → 争取电台 **Add（加播）** 与 **Power Rotation（重点轮播）**；
> 每一家电台都有独立的播放次数、听众、涨跌、拍台记录与状态，并在歌曲详细页清晰展示**本周榜单排名**与**逐台具体表现**。
>
> **r43 核心修正——打单没有免费午餐**：所有拍台行程都必须先付费预约（立即从现金扣费并计入公司/作品成本），
> 彻底移除 r42 中「渠道电台档位 + 宣传主管自动附赠的免费常规扫台」。渠道投放（含「电台推广」档位等）按档位每周照常收取宣传费（`promoCost`），
> 只影响电台 momentum 与自然加播概率，**绝不产生免费拍台行程**；未付费就不派台。电台自然发现好歌的「有机加播」不是派台，界面单独标注为自然传播。

## 一、电台版图（`src/game/radiopromo.ts`）

- **51 家虚构呼号美国电台**：按现实美国电台市场格局设计（纽约 / 洛杉矶 / 芝加哥 / 达拉斯 / 纳什维尔 / 亚特兰大 / 休斯敦 / 迈阿密 / 西雅图 / 波士顿 / 旧金山 / 费城 / 底特律 / 奥斯汀 / 新奥尔良 / 孟菲斯 / 圣安东尼奥 / 圣胡安 / 波特兰 / 丹佛 / 拉斯维加斯 / 诺克斯维尔 / 北安普顿等），覆盖 `RADIO_FORMAT_PROFILES` 全部 **34 种电台格式**（Top 40、AC、Hot AC、经典流行、Oldies、经典摇滚、主动摇滚、另类摇滚、独立/校园、高校、金属、朋克、垃圾摇滚、乡村、经典乡村、Americana、蓝草、Urban、R&B/灵魂、放克、嘻哈、福音、雷鬼、拉丁流行、Regional Mexican、热带拉丁、Dance、EDM、Synth-Pop、Smooth Jazz、AAA、公共广播、大乐队/经典爵士、Christian AC）。
- **年代可用性**：复用 `radioFormatAvailable()` / `availableRadioProfiles(year)`，电台随格式出现/消失（例：大乐队 1950–1962，EDM 1990+，嘻哈 1986+，垃圾摇滚 1991+，1955 年仅 14 家、1965 年 20 家、1995/2020 年 50 家）。退出当前年代池的旧格式台自动停播清零（status 4），不会残留「在播」。
- **玩家自有电台集团并入联播台**：`GameState.radioMarket.owned` 每家自动生成 `owned_<id>` 联播台（tier 0/1/2 → 区域 / 主力 / 全国旗舰），口味沿用自有台设置或格式档案，更易配合加播并拥有额外听众权重。
- **口味判定**：`stationFit(station, genre)` 返回 `+1` 对口（本台 likes 该曲风）/ `-1` 排斥（dislikes）/ `0` 中性；用于排台优先、加播率、播放次数与听众权重。

## 二、三档拍台套餐（每周每首单曲可预约 1 档；全部需付费）

| 档位 | 基础费用 | 基础走访 | 下周电台 momentum | DJ 主动加播余温 | 定位 |
|---|---|---|---|---|---|
| 🚐 区域扫台 `regional` | $1,800 × 年代通胀 | 4 家 | +4.0% | 0 周 | 区域 / 校园 / 小众台试水与持续维护 |
| 🎙️ 重点市场拍台 `major` | $5,500 × 年代通胀 | 8 家 | +7.5% | 2 周 | 核心市场主力/区域台：节目总监会面 + 直播访谈 + 现场清唱 |
| 📡 全国电台周 `national` | $13,000 × 年代通胀 | 14 家 | +11.5% | 3 周 | 全美旗舰/主力台：早间秀连线 + 卫星联播 + 全国通稿 |

- 费用按 `dollarScale(year)` 缩放并取整到 $100；现金不足会明确显示还差多少。
- **宣传主管**：每星费用 -6%（上限 -30%）；每 2 星额外多跑 1 家（`ceil(skill/2)`）；提示栏显示当前折扣与多跑台数。
- **即时扣费**：预约时立即扣除现金并计入公司 `totalCosts` 与作品 `totalCost`；推进一周时结算行程（`usRadio.currentWeek` 行程 + 逐台结果 + 新闻「拍台周报」）。拍台按钮文案为「付费预约拍台（$X）」。
- **拦截条件**（UI 禁用按钮并写明原因，动作层同样校验）：非单曲 / 曲库已出售 / 未上线（含 radio_first 预热期：上线后未开卖即可付费拍台）/ 艺人电台封杀期（显示剩余周数）/ 本周已预约 / 现金不足。缺少作品或未知套餐 ID 返回明确错误。
- **预约后突发封杀**：自动退款（现金、公司 totalCosts、作品 totalCost 一并冲回）并取消预约。
- **r43 付费修正（移除免费自动扫台）**：`autoRadioVisitCount` 与 `autoTrip` 已删除；`processUsRadioWeek` 只消费本周已付费预约的 `plan`，未预约时 `trips=[] / visits=0 / cost=0`，不存在任何 `source='auto'` 的新行程或「费用已含在渠道投放」的免费拍台。渠道投放 `campaign.levels.radio` 等档位仍按档位每周收取宣传费（`promoCost`，UI 顶部会显示当前全部渠道每周宣传费金额），只在 paid 前提下提高拍台加播概率（每档 +2%）与自然加播概率（每档 +0.8%），不附带免费行程。若读取 r42 旧存档中遗留的旧 `auto` 行程记录，UI 会标注为「旧版自动扫台记录（不再产生）」。
- **r43 收益重平衡**：由于取消免费 auto 行程，`momentumBoost` 只来自付费套餐（+4.0% / +7.5% / +11.5%）；加播率不再有「无宣传主管自动扫台」的免费来源，拍台套餐与宣传主管成为加速加播的核心付费手段。

## 三、周结算（`processUsRadioWeek`，在 `processReleaseWeek` 内调用）

对每首仍活跃的美国单曲（`isActiveRelease` 额外把「本周已预约拍台」的老歌视为活跃，允许老歌重新付费拍台上电台回温）：

1. **快照**：逐台记录 `spinsPrev = spins`、`audiencePrev = audienceM` 作为周环比基准；重置 `addsWeek`；退出年代池的旧格式台清零。
2. **付费拍台行程**（仅当本周有已付费预约 `plan` 时执行）：按「口味对口(+50) / 中性(+10) / 排斥(-36) + 档位偏好 + 未接触/已降温优先 + 自有台 +8 + 随机」打分选台，逐台判定结果：
   - 尚未在播：`added`（✅ 本周加播 Add，状态→已加播）/ `no_add`（❌ 暂未加播，状态→已投递）；加播率取决于对口、知名度、当前 momentum、宣传主管星级、是否自有台、渠道电台档位、套餐基础加播率与随机；自有台还有 +16% 配合度。
   - 已在播：`heavy`（🔥 升重点轮播 Power Rotation，播放权重 ×1.75、分配权重 ×1.5）/ `increased`（📈 播放频次上调）/ `kept`（🤝 维持档位）。
   - 每条行程记录：电台名/呼叫频率城市、format、tier、结果、中文说明、该台本周播放次数与本周听众（晚些计算完后回写）。
3. **自然有机加播（不是派台）**：未拜访的台按口味（+8.5% 对口 / +2% 中性）、momentum、热度、DJ 余温、自有台、viral、渠道档位（已付费）决定是否主动发现好歌（`organic`）；已投递台概率 ×1.15，已降温台 ×0.7。界面以「✨ 电台主动发现」与「自然加播」单独标注，避免与付费拍台混淆。
4. **降温停播**：非拜访台在 momentum < 0.18 时重点轮播降回普通加播；momentum < 0.09 且发行 > 3 周时在播台→已降温（`dropped`，organicDrops++）；**封杀周所有在播台直接停播转已降温**；封杀周 airplay 归零（电台播放彻底停止）。
5. **兜底**：非封杀且本周 airplay > 0 却无任何在播台时，选口味最对口/自有/旗舰/听众盘最大的台有机加播至少 1 家，保证「有电台听众就有逐台来源」。
6. **逐台播放次数 & 听众拆分**：在播台（已加播 / 重点轮播）按 `潜在听众盘 × 口味 × 重播档位 × 拍台临时加成 × 自有 × momentum × 随机` 分配权重；`audienceM = 本周 airplay × share`，**逐台听众合计严格等于 `metrics.airplay`**（单曲本周电台听众，直接进入 Hot 100 电台分）；`spins` 按知名度/热度/momentum/层级/口味/重点轮播/自有/拍台加成计算，记录本周、峰值、`weeksOn`；口碑 momentum 足够（≥0.5）时对口在播台可自然升格重点轮播；拍台短期加成随后逐周衰减；不在播台清零播放/听众/share。
7. **奖励**：付费行程增加下周 `radioMomentum`（按套餐：+4.0% / +7.5% / +11.5%）并写入 `djSupportWeeks`（重点 2 周 / 全国 3 周）；`radioMomentum` 上限 1.25。注意：加成在本周结算末尾写入，影响**下周**电台分。
8. **日志与累计**：`currentWeek = UsRadioWeekLog`（trips / organicAdds / organicDrops / visits / adds / spins / audienceM / activeStations / totalStations / momentumBoost / planLabel / cost）；`history` 追加最近 16 周汇总（超过 16 条滚动裁剪）；`totalVisits`、`totalAdds`、`lastProcessedAbs` 累积；清空 `plan`。新日志保证：所有 trip 均为 `source='manual'` 且 `cost>0`；`visits>0 ⇔ cost>0`。

### 持久数据结构（`Release.usRadio?: ReleaseUsRadio`）

- `stations: Record<stationId, UsRadioStationPerf>`：`status (0 未接触 / 1 已投递 / 2 已加播 / 3 重点轮播 / 4 已降温)`、`spins / spinsPrev`、`audienceM / audiencePrev`、`share`、`addsWeek`、`weeksOn`、`visits`、`lastVisitAbsWeek`、`firstAddAbsWeek`、`peakSpins`、`promoBoost`、`lastOutcome / lastOutcomeWeek`。
- `plan`：本周预约（tier/label/icon/cost/visitsTarget/bookedWeekAbs/bookedYear/bookedWeek）。
- `currentWeek`：本周完整行程日志；`history`：最近 16 周汇总；`totalVisits / totalAdds / lastProcessedAbs`。
- **旧存档兼容**：字段可选；读取函数 `stationPerfOf` / `activeRadioStationCount` 对缺失安全；`ensureUsRadio` 与新发行在首次周结算自然懒初始化；中途缺失也会在下一周自动重建。旧版含 `auto` 行程的日志仍可安全显示（标注为不再产生的历史记录）。

## 四、UI 呈现

- **作品独立页（单曲模板）`src/ui/pages/Work.tsx`**：
  - KPI 第一格标题为「本周 Hot 100 排名」（1958 年前为畅销单曲榜），显示大号名次 + 上周名次 / 涨跌 / 最高 / 在榜周数 / 冠军周数。
  - 首屏「📊 本周单曲战报」卡片：本周排名（含上周、涨跌、最高、本周点数）、本周电台听众 / 在播台数、本周拍台情况（已付费预约 / 最近行程 / 未付费未拍台）、「📻 点开电台：拍台情况 & 逐台表现 →」按钮。
  - 页签栏「📻 电台拍台」；「📣 收听与媒体」里的电台卡片也显示在播台/拍台/加播摘要与跳转按钮。
- **`src/ui/RadioPromoPanel.tsx`（独立页 & 发行档案共用）**：
  - 顶部总览：本周排名、结算周、艺人、封杀提示、宣传主管折扣；4 个 KPI（本周排名 / 本周电台听众 / 本周拍台加播 / momentum 与 DJ 余温）；「怎么算」说明中明确显示当前全部渠道投放的每周宣传费（`campaignWeeklyCost`）并声明没有免费/自动拍台。
  - 「🎙️ 预约本周拍台」：首行醒目的「💰 打单没有免费午餐」notice；3 档套餐卡片（走访数、下周 momentum、DJ 余温、主管折扣、说明）、「付费预约拍台（$X）」按钮与禁用原因；已付费预约横幅与 radio_first 说明。
  - 「🗺️ 本周拍台情况」：本周汇总 chips（走访/新增加播/有机/在播/播放/拍台花费/降温/momentum）、付费拍台行程卡片（已付费预约拍台标签、已支付金额、逐条电台结果/说明/本周该台播放与听众、结果颜色条）；无行程时说明「未付费预约不会产生拍台行程」及渠道宣传费照常扣除；最近 8 周历史表格折叠展开。
  - 「📡 逐台表现」：可按格式组筛选（chips）、看「已加播/已拍台」或「全部电台」、按本周听众/播放/拍台次数排序；每行显示电台品牌/频率/呼号/城市/格式/层级、自有台标识、口味判定与潜在听众盘、状态 chips、本周加播标记、本周播放与环比及峰值、本周听众与占比、拍台次数与最近拍台、最近结果；**点击任意电台行展开详情**（首次加播、累计在播周数 / 峰值、拍台次数 / 最近拍台、上周播放/听众、本台说明与玩法提示）。
- **发行档案 `ReleaseDetailModal`（`src/ui/ReleaseParts.tsx`）**：单曲新增「📻 电台拍台」页签（复用同一面板）；「商业发售与概览 → 当前状态」显示本周榜单排名（较上周涨跌/新上榜）、上周名次、最高/在榜/冠军与本周点数。
- **规则百科（`src/ui/Menu.tsx`）**：新增「🎙️ 美国单曲拍台与逐台表现（r42 新增，r43 付费修正）」完整说明，明确所有拍台行程付费预约。

## 五、统计口径与不变量（测试覆盖）

`scripts/r42test.ts`（**221 项断言全部通过**）覆盖：
- 电台库：51 家 / ID 与呼号唯一 / 34 格式全覆盖 / 旗舰市场覆盖 / 字段完整 / 年代过滤（1955 = 14 家、1965 = 20 家、1995/2020 = 50 家）/ 口味 likes-dislikes / 自有集团并入；
- 套餐：3 档结构、年代通胀与 $100 取整、宣传主管折扣（-24%、封顶 -30%）与多跑台（14→16、4→7）；
- 拦截：未上线、非单曲、曲库出售、现金不足（差额提示且不扣款）、封杀（剩余周数）、重复预约、未知作品/套餐；
- **r43 付费原则**：只开付费电台渠道 2 档 + 宣传主管且不预约拍台 → `promoCost>0` 照收每周宣传费，但 `trips=0 / visits=0 / cost=0 / momentumBoost=0`（无免费自动扫台）；渠道投放 + 同周付费预约重点拍台 → 仅 1 条已付费 `manual` 行程（10 家）、无任何 `auto` 行程、渠道宣传费另计 `promoCost>0`；仅渠道投放周 → 宣传费照收但 0 行程；旧存档重建后渠道费 `promoCost>0` 且 0 行程；
- 核心周结：即时扣费与成本记账、预约计划、行程（manual 10 家 / 区域 6 家）、付费行程 `source=manual && cost>0`、逐台 visits/lastVisit/状态与结果自洽、行程回写播放/听众、momentum +7.5% 与 DJ 余温 2 周、新闻周报、累计字段、周环比快照（spinsPrev/audiencePrev）、自然演化周、跨周重复付费预约、旧存档懒初始化、JSON 存读档往返与克隆继续推进；
- 2020 乡村单曲全国拍台：17 家中对口台 ≥6、自有联播台被访问且说明含「自有电台」、加播 ≥10 家、先加播后听众/口味集中度 ≥50%、连续 4 周自然演化、逐步出现重点轮播（status 3）、本周排名数据链路（`lastSinglePos` 与 `history` 末条一致）；
- 封杀：预约后突发封杀退款取消、全部在播台转已降温、逐台播放/听众归零、airplay=0（与逐台合计一致）、解除封杀后恢复拍台与不变量、至少 1 家有机加播兜底；
- radio_first 预热期拍台；1960 年年代池（18 家）拍台与 10 周长线 + 封杀穿插；历史 16 条滚动裁剪；NaN airplay 防御；退出年代池旧台清零。
- **r44 审查修复**：沉睡 500 周老歌（热度 0、无投放、无预约）不再每周活跃结算（历史/当前周冻结）；付费区域扫台当周被重新激活并完成 `manual` 行程、写入 `promotedUntilAbs = 结算周 + 3`；随后 3 周保持活跃结算（历史逐周 +1、无未付费行程、airplay 10.21M→12.80M）；窗口结束后未再付费预约则重新休眠；预约重点拍台后出售曲库自动退回等额拍台费、总成本冲回、plan 清空、`promotedUntilAbs` 清零，已售曲库不再活跃/不可再预约。
- **r45 继续修复**：1955 年仅 14 家可用电台时，全国拍台（14 家）+ ★5 主管（+3 家）报价封顶 14 家（区域 4+3=7 不变，`radioPromoStatus` 同步返回 14）；过期预约被 `processUsRadioWeek` 发现时原路退款（现金/totalCosts/作品 totalCost 全额冲回）；覆盖异常过期预约前先退旧费 $300 再扣新套餐费；`refundOrphanRadioPlans` 清理预约后艺人离队的孤儿预约并退款；`activeRadioStationCount(rel, universeIds)` 按当年电台池过滤，不把退出年代池旧台残留状态计入在播。

`scripts/longtest.ts` 长线不变量新增（每次巡检）：单曲 `usRadio` 历史 ≤16 条、累计非负；对最近一周结算过的单曲精确校验「逐台听众合计 = metrics.airplay」「逐台播放合计 = log.spins」「在播家数 = log.activeStations = activeRadioStationCount」「trips 走访/加播合计与日志一致」「currentWeek 与 history/lastProcessedAbs 同步」「所有 trip 均为 `source='manual'` 且 `cost>0`」「`visits>0 ⇔ cost>0`」「无 0 走访行程」；并新增 `radioPromo:regional/major/national` 三个真实付费预约覆盖键，长线脚本每 13 周三档轮换真实付费预约拍台（40 年长测累计 1,728 次付费走访，全部行程通过付费不变量校验）。

## 六、平衡与体验说明

- 拍台费用在 1995 约 $1,900 / $5,700 / $11,500（无主管；主管折扣更便宜），2020 约 $2,300 / $7,000 / $16,600；相对于一首单曲的周收入与 Hot 100 电台分权重，属于「中后期冲榜加速器」：所有主动拍台都需真金白银付费预约，不预约也能靠付费渠道投放/热度/momentum 获得自然加播，但主动付费拍台能显著加快 Add 与重点轮播形成。渠道投放与拍台是两笔各自明码标价的费用，没有免费附赠行程。
- 电台封杀由原先「airplay ×0.08 残余」改为**封杀周正式电台全部停播（逐台停播、airplay=0）**，与逐台数据严格一致，也让「封杀」名副其实：解封后 momentum 从低位重新累积，至少 1 家对口台会先恢复播放。
- 每个单曲的 `usRadio` 只保留 16 周汇总历史，40 年长测（302 发行 / 88 首有拍台记录）状态体积 63.97MB（r41 为 62.28MB，增量约 1.7MB），可接受。

## 七、r44 审查修复与优化明细

1. **沉睡老歌付费拍台后 4 周活跃窗口（`promotedUntilAbs`）**：此前 `isActiveRelease` 只对「本周已预约 plan」的单曲开例外，一根沉睡 300 周以上的老歌付费拍台只在预约当周结算一次——momentum 加成（结算末尾才写入）、DJ 余温与新增播台在下一周不会被单曲周结算消费，而且下周就重新休眠。r44 在 `ReleaseUsRadio` 增加可选字段 `promotedUntilAbs`：`processUsRadioWeek` 在已付费 `manualTrip` 结算后写入 `absWeek + 3`，`sim.ts` 的 `isActiveRelease` 对未售曲库且 `promotedUntilAbs >= absWeek` 的单曲保持活跃结算（预约当周由 `plan` 守卫 + 随后 3 周跟进，共 4 周）。窗口结束且没有新的付费预约就重新休眠，不付费不会延续。`r42test` 新增第 10 节断言验证老歌冻结→预约激活→3 周跟进（airplay 10.21M→12.80M）→窗口结束重新休眠。
2. **出售曲库退还未结算拍台费**：此前 `sellCatalog` 只清空 `campaign.levels`，若玩家预约拍台后、推进前卖掉曲库，soldCatalog 会使 `processReleaseWeek` 跳过拍台结算，预约费打水漂且 plan 残留。r44 在 `extras.ts` 的 `sellCatalog` 中对每张作品检查 `usRadio.plan`：退回 plan.cost 到现金、冲回公司 totalCosts 与作品 totalCost、清空 plan 与 `promotedUntilAbs`；同时在 `isActiveRelease` 中禁止已售曲库因拍台窗口被激活。`r42test` 第 11 节验证现金 = 预约前现金 + 曲库售价、成本归零、再次预约提示「曲库已出售」。
3. **本周点数口径修复**：Work 页本周单曲战报、`RadioPromoPanel` 顶部与 `ReleaseDetailModal` 当前状态原先直接累加 `metrics.breakdown[].points`，在未开卖/无上榜资格年份可能显示非零点数；改为直接使用 `metrics.points`（与 Hot 100 资格口径一致，无资格时为 0）。
4. **电台库热路径优化**：`usRadioStationUniverse` 此前每次调用对 51 家固定台执行 `radioProfile(st.format)`（34 种格式线性查找）并重建全部对象；40 个活跃单曲 × 每周 × 多次调用下是明显热点。r44 模块加载时预计算 `FORMAT_PROFILE_BY_NAME` / `STATION_FORMAT_PROFILE`，固定 51 家台的 `ResolvedRadioStation` 按年份缓存于 `FIXED_UNIVERSE_CACHE`（`fixed.slice()` 返回防外部改动缓存），自有联播台仍按当前 `radioMarket.owned` 动态追加；行为与年代过滤结果保持不变（r42test 电台库/年代断言全部通过）。
5. **r44 最终验证**：`r42test` 217 项全过；`r40test`、`r41test` 全过；40 年长测（1990→2030 seed 390）覆盖 196/196、0 异常、平均 `advanceWeek` 44.01ms、状态 63.97MB、累计 1,728 次付费走访；35 年早期长测（1958→1993 seed 389 partial）覆盖 157/196、0 异常、平均 34.17ms、状态 53.92MB、累计 1,501 次付费走访；15 年一键托管长测（1995→2010 seed 395）98 个自动企划全部完成、0 异常、平均 38.57ms、AUTO LONG PASS；Electron UI 端到端巡检 0 控制台错误 / 0 NaN / 0 页面异常，打包 exe 冒烟通过（bundle `index-DCaOvGZW.js`，2,034,804 B）。

## 八、r45 继续修复与优化明细

1. **早期年代拍台走访家数封顶当年可用电台总数**：`radioVisitPackageQuote` 增加 `universeCap = usRadioStationUniverse(s).length`，`visits = Math.min(universeCap, baseVisits + ceil(skill/2))`。1955 年可用电台仅 14 家，全国拍台 14 家 + ★5 主管 3 家此前会显示「走访 17 家 / 17 家」却因只有 14 家台最多只能跑 14 家；现统一封顶 14 家，区域扫台 4+3=7 家不受影响；`radioPromoStatus` 与 UI 按钮/报价同步正确。`r42test` 第 2 节新增断言验证（pool 14 / national 14 / regional 7 / status 14）。
2. **过期、覆盖、孤儿拍台预约一律原路退款**：新增 `refundRadioPlan(s, release, plan)` 统一冲回现金、公司 `totalCosts` 与作品 `totalCost`。
   - `processUsRadioWeek` 发现 `bookedWeekAbs < absWeek` 的过期未结算预约时不再只清空 plan，而是先退款（第 9 节测试：模拟已扣 $100 的过期预约 → 现金/totalCosts/totalCost 全额冲回、plan 清空，同时保留 NaN airplay 防御）；
   - `scheduleUsRadioVisit` 覆盖异常残留的过期预约前先退旧费 $300 再扣新套餐费（第 12 节测试：现金增量 = +300 - 新套餐费、成本增量 = -300 + 新套餐费）；
   - 新增 `refundOrphanRadioPlans(s)` 并在 `sim.advanceWeek` 处理活跃作品前调用：若预约后艺人已离队/被解约，退回拍台费、清空 plan 与活跃窗口（第 12 节测试：移出艺人 → cleaned=1、现金 +250、成本 -250、plan null）；出售曲库路径仍由 `sellCatalog` 即时退款并清窗口。
3. **在播家数按当年电台池过滤**：`activeRadioStationCount(rel, onlyStationIds?)` 增加可选电台 ID 集合参数；`RadioPromoPanel` 与 Work 页「本周单曲战报」传入当年 `usRadioStationUniverse` 的 ID 集合，避免早年退出年代池的旧格式台（如 1962 年停播的大乐队台）残留的 status 2/3 被算进当前在播家数。`r42test` 第 12 节验证：手动放入 `st_bigband_ny`（非 2020 电台池）与 `st_top40_ny`（在池）→ 全量 3 家（含其他自然在播） vs 过滤后 2 家，差异恰为 1 家旧台。
4. **UI 性能：面板重渲染缓存**：`RadioPromoPanel` 中 `weeklyPromoCost = campaignWeeklyCost(s, rel)`（内部会 `collectWorld` 汇总世界状态）与 `universe = usRadioStationUniverse(s)` 改为 `useMemo(..., [s, rel])` / `useMemo(..., [s])`，切换格式筛选、排序、展开电台行等本地 state 变化不再重复计算；在游戏状态（周推进/操作）变化时正常刷新。
5. **文案澄清付费口径**：KPI「本周付费拍台 / 加播」、汇总 chips「付费拍台新增加播 / 自然加播」、Work 战报「本周付费拍台 / 本周共新增加播」以及「付费拍台结算后还会保持随后 3 周活跃跟进结算（老歌会被重新激活 4 周）」说明；规则百科同步「r42 新增，r43 付费修正，r44/r45 优化」，补上走访家数上限、孤儿/过期预约退款、在播台数只统计当年可用电台等说明。
6. **r45 验证结果**：`r42test` **221 项断言全部通过**；`r40test`、`r41test` 全过；40 年长测（1990→2030 seed 390）覆盖 **196/196**、0 异常、平均 `advanceWeek` 47.46ms、状态 63.97MB（stringify 373ms）、88 首拍台档案、累计 1,728 次付费走访；35 年早期长测（1958→1993 seed 389 partial）覆盖 157/196、0 异常、平均 36.18ms、状态 53.92MB（stringify 357ms）、累计 1,501 次付费走访；15 年一键托管长测（1995→2010 seed 395）101 个自动企划中 99 个完成/已发行（66 张专辑/EP、99 首单曲含 66 自动先行曲）、26 轮巡演全部完成、0 异常、平均 35.08ms、AUTO LONG PASS；Electron UI 端到端巡检 0 控制台错误 / 0 NaN / 0 页面异常（确认 3 档「付费预约拍台」、付费提示、follow-up 文案、`本周付费拍台 / 加播` KPI、规则百科 r44/r45 文案）；打包 exe 冒烟通过（bundle `index-DYuZ1kAe.js`，2,035,871 B，`hasR45Copy: true`）；Windows 包 2,098.0 MB，iOS 1.45.0 (45)，`sw.js` `encore-shell-v45`。
