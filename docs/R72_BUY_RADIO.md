# r72：直接买电台（现金买播 / Payola）——花费巨大、容易坏口碑

> 版本：1.72.0 (72) · 2026-12-24 · 回应「对了电台可以直接买，但是花费巨大而且容易坏口碑」

## 1. 现实背景与机制设计

### 1.1 法律与行业事实（研究来源）
- **联邦法律**：美国《通信法》**47 U.S.C. §317** 要求广播电台对任何直接或间接以金钱、服务或其他有价对价换取的播出内容作出赞助披露；**§507** 要求相关人员在播出前向执照持有人披露付款来源，故意违反可处刑事处罚（最高 $10,000 罚款与一年监禁）。FCC 规则 **47 CFR §73.1212** 将这套披露义务落到每个广播执照持有人。未披露的付费换播（payola）即违法。
- **历史执法**：1959–60 年美国众议院立法监督小组委员会举行 payola 听证，直接催生 1960 年《通信法》第 317 / 507 条修订；2005-07-25 纽约州总检察长 **Eliot Spitzer** 公布与 **Sony BMG** 的 payola 调查和解（禁止以礼物、旅行、赞助等换取 airplay），随后四大厂牌合计约 **$30M** 和解——说明「直接买电台」真实存在，但一旦被查，罚款、封杀与口碑代价极高。
- **当代仍在发生**：Billboard 2023-05-18 报道公开的独立 promoter 发票：每 spin 收数百至 **$1,500**，付款周与指定电台加播高度吻合（30 例中 28 例）；2024–25 年 **Drake × UMG / iHeart** 诉讼文件与报道（Music Business Worldwide / Forbes / Inside Radio）提及 2024-11 流传的 pop 电台播放价目表，据称达 **$350,000**；2025-02-06 FCC 执法局发布 **DA-25-104** 执法指引，提醒以免费/低价演出换取更有利 airplay、或以减播威胁艺人参加电台活动均违反 payola 规则，未报告可处最高 $10,000 罚款或一年监禁。

### 1.2 游戏化转译
- **可以真买**：作品页「📻 电台拍台」新增「💸 直接买电台（现金买播 / Payola）」，可三档打包买通，也可在逐台表展开任意电台单独「💸 直接买通此台」。
- **花费巨大**：单台 4 周 Power 价 = 台档基础价 × 听众规模系数 × CPI——2020 年旗舰台约 **$9–12 万**、主力台约 **$4–7 万**、区域台约 **$2–3 万**、校园/小众台约 **$0.9–1.8 万**；2020 年打包约 区域 **$12.4 万** / 重点 **$60.1 万** / 全国 **$96.1 万**，立即扣款、不可退，且计入厂牌成本与作品成本。
- **买通即强推**：被买电台 4 周内强制 Power 轮播（约 60–90 次/周），绕过节目总监口味、Callout 听众测试、Burn 听腻、降温与 Recurrent 规则；若买通前已转 Recurrent 低频轮换，会被重新拉回 Power。
- **容易坏口碑**：购买当周即按台档权重、歌曲质量、口味匹配、重复买播与年代风险掷「即时被查」（约 5%–92%，2020 三档约 21% / 56% / 86%）；即使当下没被抓，圈内「买榜」风声也会立即令公众、粉圈、电台口碑小幅下滑。未曝光会留下 **0–100 买播调查热度**，之后每周按热度概率泄露（最高 55%）。无论即时还是每周曝光：追加 **35%–60% 罚款**、公众口碑 **−8~−10** / 粉圈口碑 **−5~−6** / 电台口碑 **−10~−15**、艺人电台封杀 **8–14 周**、在播/买播台撤播、热度与 momentum 下滑、刷负面大新闻。
- **年代差异**：1959 及以前监管尚未成体系 ×0.85；1960–2004 基准 ×1.0；2005–2012 Spitzer 世纪调查期 ×1.25；2013–2020 ×1.1；2021+ 社媒时代 ×1.15。

## 2. 实现

### 2.1 数据模型与常量（`src/game/radiopromo.ts` / `src/game/types` 内联于 `radiopromo.ts`）
- `RADIO_BUY_WEEKS = 4`、`RADIO_BUY_FINE_RATE = 0.6`（即时被查罚款 = 本次购买款 ×60%）、`RADIO_BUY_LEAK_FINE_RATE = 0.35`（每周泄露罚款 = 累计买播花费 ×35%）。
- 台档权重 `RADIO_BUY_TIER_WEIGHT`：flagship 2.4、major 1.8、regional 1.0、college 0.65、niche 0.55；基础价 `RADIO_BUY_TIER_BASE`（2020 美元 / 4 周 Power）：flagship $85,000、major $52,000、regional $26,000、college $12,000、niche $10,000。
- 三档套餐 `RADIO_BUY_PACKAGES`：
  - 🕶️ **买通区域 / 校园台**（`regional`）：区域/校园/小众台 6 家；
  - 💼 **买通重点市场大台**（`major`）：旗舰/主力台 8 家；
  - 🏦 **全国集团级买播**（`national`）：旗舰/主力台 14 家。
- `UsRadioStationPerf` 新增可选 `boughtUntilAbs / boughtAtAbs`；`ReleaseUsRadio` 新增可选 `buyCount / buySpent / buyHeat / buyScandalAbsWeek`。`ensureUsRadio` 缺失时初始化 `buyCount/buySpent/buyHeat = 0`，旧 `stationPerfOf` 缺字段按默认空白安全处理。

### 2.2 报价与风险公式
- **单台价** `radioBuyStationCost(s, st) = max(1000, round100(base[tier] × (0.65 + clamp(audienceM / 35, 0, 1.4)) × dollarScale(year)))`。2020 测试态实值：旗舰 $106,300、主力 $50,100、区域 $21,700、校园 $8,700（随各台听众盘浮动）；1995 旗舰 $62,600（CPI 折算约 59%）。
- **目标选台** `radioBuyQuote(s, rel, pkg)`：在当年可用台（`usRadioStationUniverse`）中排除仍在买播期的台与不符合档位的台，按「口味加分（对口 +45 / 排斥 −25 / 中性 0）+ 台档权重 ×18 + 听众盘 M」排序取前 `count` 家；总价 = 各台单台价之和。
- **年代风险** `radioBuyEraRisk(year)`：`<1960 → 0.85`，`1960–2004 → 1.0`，`2005–2012 → 1.25`，`2013–2020 → 1.1`，`2021+ → 1.15`；非数值按 1。
- **买播风险** `buyRiskCalc`：
  - `weightSum = Σ tierWeight[tier] × (0.7 + clamp(audienceM / 30, 0, 0.9))`
  - `score = round1(0.45 × quality + 0.55 × hook)`（取单曲曲目，缺失按 65）
  - `weakRisk = clamp((66 − score)/100, 0, 0.16) + clamp((36 − fame)/120, 0, 0.08)`
  - `repeatPenalty = clamp(buyCount × 0.008, 0, 0.16)`；`offFit = 排斥该曲风的台数 × 0.012`
  - `riskNow = clamp(0.08 + weightSum × 0.022 × eraRisk + repeatPenalty + weakRisk + offFit, 0.05, 0.92)`
  - `heatAdd = clamp(weightSum × 4.2 × eraRisk + weakRisk × 30, 0, 100)`
  - 展示用每周泄露率 `leakPerWeek = clamp(heatAfter/100 × 0.22 + 0.03, 0.01, 0.55)`
- **2020 测试态报价实测**（注入单曲 score 70.9）：区域 $123,900 / 即时被查 21% / 每周泄露 8% / 热度 +24.1；重点 $600,800 / 56% / 23% / +91.9；全国 $961,200 / 86% / 25% / +100（clamp）。低质歌 48/46 时重点即时被查升至 72%；此前已买过 12 台次（repeat +0.096、热度 40）重点即时被查 66%、泄露 25%。
- **拦截**：专辑（仅单曲可打电台）、未上线、曲库已售、艺人电台封杀期（`radioBanWeeks > 0`）、现金不足、所选台均在买播期等均在报价 `blocked` 中明确标注，按钮禁用且动作层再次校验。

### 2.3 购买与即时曝光（`buyRadioStations` / `buyRadioPackage`）
- 立即扣除总价：`label.cash −= cost`、`label.totalCosts += cost`、`release.totalCost += cost`；`ur.buyCount += n`、`ur.buySpent += cost`；`buyCount` 增加未来 `repeatPenalty`。
- 掷一次即时曝光 `rng.chance(riskNow)`：
  - **被查（`caught=true`）**：买播款打水漂（不写入任何 `boughtUntilAbs`），追加 `fine = round(cost × 0.60)`（同样扣现金/进 totalCosts/作品成本）；`publicRep −10`、`fandomRep −6`、`buzz −5`、`bumpRadioRep(−15)`、`label.fame −2`、`radioBanWeeks = max(现有, n≥10?14 : n≥5?12 : 10)`、`radioBanReason = '买播丑闻'`；`release.heat −8`、`radioMomentum ×0.55`；所有在播台（status 2/3）撤播转 status 4 并清 `promoBoost`；`buyHeat = clamp(原 +15, 0, 100)`、`buyScandalAbsWeek = absWeek`；发 bad 新闻「💸 买播丑闻曝光！」。
  - **未即时被查**：仍立刻坏口碑（圈内风声）——`publicRep −clamp(0.3 + 0.06n, 0, 1.2)`、`fandomRep −clamp(0.7 + 0.12n, 0, 2.2)`、`bumpRadioRep(−clamp(1.2 + 0.2n, 0, 4.5))`；`radioMomentum + (0.09 + 0.01n)`（cap 1.25）、`release.heat + (3 + 0.4n)`；对每家目标台：`status = 3`（Power）、`boughtUntilAbs = max(原, abs + 3)`（覆盖 4 个周结算）、`boughtAtAbs = abs`、补 `firstAddAbsWeek`、清 `recurrent` / `recurrentAbsWeek`、`spinTier = 'power'`；`ur.buyHeat = clamp(原 + heatAdd, 0, 100)`；发 info 新闻「💸 …现金买通 n 家电台 4 周 Power」并写明即时被查率与当前调查热度。
- 动作层：`buyRadioStationsAction(d, releaseId, { packageId } | { stationId })`，立即返回消息或失败原因；被封杀时返回「艺人正处于电台封杀期（还剩 N 周），无人敢收钱」。

### 2.4 每周结算（`processUsRadioWeek` / `releases.ts`）
- **周初维护**：`boughtUntilAbs < absWeek` → 清 `boughtUntilAbs / boughtAtAbs`，若仍 status 3 则退回 status 2；非封杀且 `boughtUntilAbs ≥ absWeek` → 强制 `status = 3`（并清 Recurrent，防旧存档残留）并加入 `boughtActiveIds`。
- **跳过正常淘汰**：买播中台在降温/掉落循环里 `continue`（不因 momentum 低、Callout 差、Burn 高降档或掉榜）；不计入 `shouldMoveToRecurrent` 与自然升档判定。
- **播放与听众权重**：买播中台权重乘 **1.18**、口味系数固定 1.12（无视对口/排斥）、`calloutSpin = 1`、`burnSpin = 1`；正常获得 `status 3` 的 Power 权重 ×1.5，并享受档位封顶（旗舰 90 / 大台 78 / 区域 58 / 校园 42 / 小众 36 次/周）——因此不对口台也会获得真实的高 Power 播放与听众，单曲整体听众与逐台明细同步；下週自然计入格式电台榜（Pop/Country/…）。
- **自然发酵**：买播产生的加播/覆盖/正 Callout 照常计入 r71 电台发酵（`radioFermentStep`），与流媒体发酵反哺兼容。
- **每周泄露判定**（结算末尾、momentum 更新之后）：当 `buyHeat > 0` 且未封杀，`leakChance = clamp(buyHeat/100 × 0.22 + (boughtActiveIds.size > 0 ? 0.03 : 0), 0.01, 0.55)` 掷骰：
  - **泄露曝光**：追加 `fine = round(ur.buySpent × 0.35)`（`report.otherCosts / costTotal / divisions.label.costs` 或无报表时现金；同时 `release.totalCost += fine`）；所有带买播标记的台与买播在播台清标记、status 2/3 → 4（dropped）并清 `promoBoost`；`publicRep −8`、`fandomRep −5`、`buzz −4`、`bumpRadioRep(−10)`、`radioBanWeeks = max(现有, 8)`、`radioBanReason = '买播丑闻'`；`release.heat −6`、`radioMomentum ×0.65`；`ur.buyHeat = 0`、`ur.buyScandalAbsWeek = absWeek`；`buyScandal` 经 `releases.ts` 发布 bad 新闻「💸 买播黑幕被揭发：…遭电台与媒体联合封杀」。
  - **未泄露**：`buyHeat = round1(heat × (仍有买播在播 ? 0.93 : 0.80))`，低于 0.8 归零——买播到期后热度仍会残留并逐周衰减，直到泄露或清零。
- **题材/算法影响**：`radioMomentum` 被重创后正常参与 `releases.ts` 的 momentum 目标回归与后续 Hot 100 电台分衰减；坏口碑会通过电台口碑（拍台成功率 / 有机加播 / 电台听众）与公众口碑（粉丝与销量基本盘）持续拖累艺人。
- **清理**：`refundOrphanRadioPlans` 在曲库出售 / 艺人离队时清 `buyHeat` 与各台 `boughtUntilAbs / boughtAtAbs`，不再产生幽灵丑闻；旧 `payola` 特别企划（1950–2012 小额打点）保留，只更新描述指向新的「💸 直接买电台」。

### 2.5 UI（`src/ui/RadioPromoPanel.tsx` / `src/ui/Menu.tsx` / `marketplays.ts`）
- `RadioPromoPanel` 顶部新增「💸 买播热度 N/100」与「💸 买播已花 $…」chip（仅在热度 >0 / 花费 >0 时显示）；逐台表状态列新增「💸 买播中 · 剩 N 周」红色徽标，展开行新增「💸 直接买通此台 4 周 Power · $… · 被查 N%」按钮（即时被查 / 每周泄露 / 目标台 / 封杀风险在 title 与说明中列出，二次确认弹窗写明不可退与曝光后果）。
- 新增整卡「💸 直接买电台（现金买播 / Payola）」：现实规则提示（47 U.S.C. §317/§507、47 CFR §73.1212、1959–60 听证、2005 Spitzer 约 $30M 和解、2023 Billboard $1,500/spin 报道、2024–25 Drake × UMG/iHeart $350,000 传闻、2025-02 FCC DA-25-104）；汇总 chip（累计买播花费 / 累计买通台次 / 调查热度 / 上次曝光周 / 当前每周泄露风险）；3 档套餐卡（花费、台数、4 周 Power、即时被查、每周泄露、目标台示例、`confirm()` 二次确认按钮、拦截原因）；底部玩法说明（价格公式、跳过口味与 Callout、风险与罚款/口碑/封杀数值，并提示逐台表默认只显示活跃台、为空时先点「全部电台」）。
- 规则百科「经营与自动化」新增 r72 规则块（`Menu.tsx`）；`MARKET_RESEARCH_SOURCES` 新增 7 条来源（47 U.S.C. §317、FCC Sponsorship Identification Rules、NY AG Sony 2005 和解、FCC DA-25-104、Music Business Worldwide Drake/iHeart、Forbes Drake v. UMG、Billboard 2023-05-18 promoter 发票报道）。

## 3. 旧存档与边界
- 所有新字段（`boughtUntilAbs / boughtAtAbs / buyCount / buySpent / buyHeat / buyScandalAbsWeek`）可选；缺省按 0 / 未买播处理，`ensureUsRadio` 补齐 `buyCount/buySpent/buyHeat = 0`，旧存档首次推进后自动正常。
- `stationPerfOf` 对无记录台返回空白默认对象；`radioBuyQuote` / `radioBuyStationQuote` 对缺失 `usRadio`、`buyCount`、`buyHeat` 的旧作品无 NaN、报价正常。
- 旧 `payola` 特别企划与 `radio_deal` 不改数值，仅文案指向新玩法；旧存档已有 `ferment/callout/discovery` 等字段不受影响。
- 边界：买播仅限已上线美国单曲（专辑不走）；买入后同一台 4 周内不可重复购买（打包会自动排除并补足其它台）；`radioBanWeeks > 0` 时打包/单台/预约全部拒绝；曲库出售后不再买播；买播不存在于旧版本数据时周结算不产生任何额外扣款或新闻。

## 4. 验证（本地）
- **新增 `scripts/r72test.ts`：21 项断言全 PASS**——3 档套餐定义与台档价序；单台价公式（旗舰 $106,300 / 主力 $50,100 / 区域 $21,700 / 校园 $8,700；1995 旗舰 $62,600）；年代风险（0.85 / 1.0 / 1.25 / 1.1 / 1.15 / NaN→1）；打包报价（$123,900 / $600,800 / $961,200 与 6/8/14 台、即时被查 21% / 56% / 86%、每周泄露 8% / 23% / 25%）；低质歌风险上升（56%→72%）；重复买播风险（66%、泄露 25%、repeat +0.096）；拦截（专辑/未上线/曲库已售/封杀/现金不足）；单台报价与已买播期拦截；未曝光购买（扣款、成本入账、8 台 status 3 + `boughtUntilAbs = abs+3`、口碑立即下滑、热度/momentum 上升、info 新闻）；即时曝光（买播款 + 60% 罚款入账、公众 −10 / 粉圈 −6 / 电台口碑 −15 / 厂牌声望 −2 / 封杀 12 周 / 热度 momentum 下滑、无台写买播状态、heat +15 并记曝光周、bad 新闻、后续买播与报价被拦截）；买通 Recurrent 旧台（清 Recurrent、spinTier power、status 3）；实战单台不对口台买播（扣 $44,900、强制 Power、首周 spins 78 / 听众 1.13M、heat 9.7）；4 周到期自动清除（第 5 周 status 3→2、bought 清空、heat 6.2 残留）；调查热度 100 每周泄露（第 6 周曝光：纪录 buyScandalAbsWeek、heat 清零、公众 −8 / 粉圈 −5 / 电台口碑 −10（±容差含周常通告/漂移实测 6.84 / 4.90 / 9.8）、封杀 8 周、bad 黑幕新闻、无 NaN）；旧存档缺 buy* 字段安全；动作包装空目标失败。
- **全套快测：58 个测试全部 PASS**（57 个既有 + `r72test`）。
- **3 个长测全部 PASS / 异常 0**：`longtest 1990 40 390`（2080 周，平均 17.21 ms/周，总 37.8s，存档 JSON 42.38 MB，Coverage 195/195，Anomalies none，LONG TEST PASS）；`longtest 1958 35 389 partial`（PASS，Anomalies none）；`autolong 1995 15 395`（AUTO LONG PASS，Anomalies none）。
- `tsc --noEmit` 通过；`vite build`：`assets/index-CL35EPD3.js`（2,590,547 B）+ `assets/index-C1eQz7zZ.css`（78,278 B）；同步 `ios/App/App/public`；Win 打包 `release/Encore-win32-x64`：209 个文件 ≈ 2,098.5 MB（`resources/dist/assets/index-CL35EPD3.js` 与 dist / ios public SHA256 一致）。
- **r72 UI 巡检 15/15 PASS，console error 0**：页脚 `更新版 · 2026-12-24 · r72`；规则百科新增 r72 规则（直接买电台/3 档/即时被查/60% 与 35% 罚款/封杀 10–14 周/DA-25-104/Spitzer/买播热度）且 r71–r64 规则无缺；作品页「🎧 歌单与发现」r70+r71 无缺；作品页「📻 电台拍台」Callout/电台发酵/格式榜 + 💸 直接买电台卡（3 档套餐名、即时被查、每周泄露、调查热度、研究来源）；切「全部电台」并展开首家台出现「💸 直接买通此台 4 周 Power · $106,300 · 被查 21%」；点击区域套餐（$123,900）后显示「买播已花」「累计买通 6 台次」「买播热度」chip、无 NaN；格式电台榜 9 榜、颁奖礼、财务新成本行、论坛等全部通过。
- **iPad 适配巡检 0 错误**：触屏粗指针模拟，744×1133 竖屏 / 1133×744 横屏各 11 个主页面全部可打开、无横向溢出、独立窗口不超视口；规则百科 / 创立子厂牌弹窗均铺满视口且底部按钮可见、内容可纵向滚动；6 张截图留档（`shot-r72-adapt-*.png`）；empty 沙盒下制作向导弹窗显示 `NO_NEW_SONG_BTN` 为无艺人正常空态。
- **exe CDP 冒烟 PASS**：加载 `resources/dist/index.html` 的 `./assets/index-CL35EPD3.js`；页脚 `更新版 · 2026-12-24 · r72`；SW `encore-shell-v72`；bundle 含 r72 直接买电台全部文案（hasR72Copy=true）及 r71–r52 全部文案、r59 旧贴吧文案已移除；推进 1 周后 Electron IPC 字符串存档正常（`auto` 约 1,293 KB、`metaWeek=2` 与存档一致、`companyName=r72桌面冒烟`、`isString=true`、`hasCommunity=true`、自动存档开启）。

## 5. 提交、CI 与交付
- **提交**：`0832477 r72: direct radio buy (payola) - huge cost, high exposure and reputation damage`（14 files，+846/−25）→ 经 Git Data API 推送至远端 main `2d3f79e7e9d37e82c6a990cc425ef87168b80c35`（tree `3cfa69e3993b1b7d722e90f38ed0cbac05b4561a`，与本地 HEAD tree 一致；远端 parent `8f75ca08623ecd727cd74a9507f9c687723ad1aa` tree `1099da94dae0399c3da61c45a6b1da25e8facebf` 与本地 `HEAD~1^{tree}` 校验一致）。
- **CI**：Pages run `51387005657` success（build + deploy 均成功）；push 自动触发的 iOS run `51387005643` 已取消；手动 `workflow_dispatch`（`runner=macos-15-intel`）run `51387067241` success（Set up / Checkout / Node 22 / Install / Build web assets / Sync Capacitor iOS / xcodebuild / Package unsigned .ipa / Upload artifact 全部 success）。
- **线上校验**：https://memyselfei.github.io/Encore/ 的 index 引用 `assets/index-CL35EPD3.js` 与 `assets/index-C1eQz7zZ.css`；线上 JS 200 共 2,590,547 B、CSS 200 共 78,278 B，SHA256 与本地 dist 一致；SW 为 `encore-shell-v72`；线上 bundle 的 r72 直接买电台文案、r71 电台/发酵/价格写实文案全部存在。
- **iOS IPA**：`release/Encore-unsigned-ipa-r72/Encore-unsigned.ipa`（38,707,883 B；`1.72.0 (72)`、`com.encore.labelgame`、显示名「金曲年代」、最低 iOS 16.0、`Payload/App.app/public/assets/index-CL35EPD3.js` 2,590,547 B + `index-C1eQz7zZ.css` 78,278 B、SW `encore-shell-v72`、r72/r71/r70 文案检查 14/14 全 True，bundle 与本地 `ios/App/App/public` 哈希一致）；`release/Encore-unsigned-ipa-r72.zip`（38,708,301 B）；IPA SHA256 `C12320F3FB46CFBE46B5D5AD201B5841FB6344B479FB23940AB47E4B476119A8`。
