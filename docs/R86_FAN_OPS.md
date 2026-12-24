# r86 · 流媒体时代粉圈打投作战室：从论坛深度学习听歌派对 / 短视频加速版 / 多版本矩阵 / 论坛控评

> 金曲年代 ENCORE 1.86.0 (86) · 2026-12-24  
> 本轮主题：用户要求「流媒体时代的玩法从论坛深度学习」。我们查阅 ATRL Base、Reddit r/popheads、r/kpopthoughts、r/musicmarketing 与 Stan Twitter 长期讨论的流媒体时代玩法与平台反制，把粉圈组织层面的战术做成一套带组织度 / 疲劳度 / 平台监控 / 前科 / 真实罚则的「粉圈打投作战室」。

---

## 一、论坛里到底在聊什么？——调研摘要

### 1. 集体听歌派对 / Stationhead（2013+，2018 后普及）

- Reddit r/kpopthoughts（2023-06）讨论：Stationhead 让粉丝绑定付费 Spotify 账号同步听歌，「4000 听众 = 4000 次播放」，粉圈用它 24/7 集体刷播；也有人指出其效果被高估，且不同团/歌手差距极大。
- ATRL / popheads 常讽刺「stans 的 chart 魔法」：多设备、多账号、24 小时循环歌单（一首目标曲 + 一首过场曲 + 再目标曲）——论坛原话被大量引用为平台判定 artificial streaming 的典型样本。
- 真实反制：Spotify 人工刷流「不计版税、不计榜单、不影响推荐」；2024-04 起对屡犯每首每月罚款 **€10**（约 $10–11）并可移出编辑歌单；2025+ AI 垃圾曲目泛滥后检测再 +10pp、编辑歌单封禁 26 周。2024-03 IFPI 与 Music Canada / 三大唱片投诉后，加拿大 **9 个刷流操纵网站**被下线（ATRL 热帖）。
- 2024-04 起 Spotify 还要求曲目**过去 12 个月至少 1,000 流 + 最低独立听众门槛**才进入版税池——集中刷流未必算版税。

### 2. 短视频加速版（sped-up）与 UGC 二创挑战（2019+）

- 2019 年后 sped-up / nightcore / 舞蹈挑战成为流媒体时代最大变量：旧作借影视或 TikTok 翻红的案例屡见不鲜（Kate Bush《Running Up That Hill》借《怪奇物语》S4、Sophie Ellis-Bextor《Murder on the Dancefloor》借《Saltburn》）。
- 论坛（popheads / ATRL）对版本泛滥又爱又恨：加速版能救活一首歌，但原版 / 加速版 / 混音版同曲分流、刷虚假 UGC 与播放会被平台限流清理；付费投创作者属于正常加热，但未披露广告或机器人点赞会被清理。

### 3. 多版本矩阵与 2025 Billboard D2C 新规

- ATRL「Worst charts/sales/stats manipulations」帖长期盘点：Tidal 假播放、粉丝集资团购、多封面 / 多版本、捆绑、渠道压货等；2025-08 的「Do you consider streaming units to be as valid as real sales?」与 2026-06「What really is the solution to chart manipulation?」讨论流媒体单位是否被动、歌单 / 自动播放 / 多版本变体如何被操纵，并呼吁「同一首歌的不同版本是否应合并计数、限制变体」。
- **2023-05 Billboard Fan Pack 规则**：周边捆绑只含 merch、必须含实体专辑，不能含门票 / 见面会 / 虚拟物品；数字 + 周边组合不计榜；须提前报备。
- **2025-02-28 Billboard D2C 新规**（American Songwriter / chart data 总结）：
  - D2C 数字专辑必须**兑换（redeem）**才算榜，并要求 **hCaptcha** 验证防机器人；
  - 同一专辑 **D2C 独占数字版本最多 4 个**（含 deluxe），不得首周中途上架（须预售或后周上架）；
  - D2C 独占数字专辑最低 **$7.99**；实体最低价 CD $7.99、卡带 $15.99、黑胶 $15.99；
  - 任一 D2C 店铺 12 个月内 3 次提交非法数据，可被 **暂停报送 90 天**；异常实体订单需提供地理定位 / VPN 等信息。
- **2026-01 Billboard 流媒体权重**：付费 / 广告流比由 1:3 收窄至 **1:2.5**；专辑消费单位改为 1,000 付费流 / 2,500 广告流 = 1 张（2024 年底已公布，见 r67/r70）。

### 4. 论坛控评 / 反黑与「水军」反噬

- ATRL / popheads / Base 对「公关稿式发言」「复制粘贴控评」「水军味」极度敏感；数据组整理实绩图、举报黑帖、发布澄清属常规操作，但雇佣水军刷好评、反串黑对家一旦被扒出账号注册时间 / 话术重合，会引发群嘲并把黑帖越滚越大。
- 2026-12 媒体也讨论粉丝无偿劳动被厂牌利用（Guardian：fan pages、宣传账号被招安）——粉圈组织度本身是长期资产，但压榨会让疲劳累积。

---

## 二、r86 实装内容

### 1. 新模块与状态

- `src/game/fanops.ts`（纯函数为主 + 周结算）、`src/ui/FanOpsPanel.tsx`。
- `GameState.fanOps?: FanOpsState`（懒初始化，旧存档兼容）：
  - `orgs: Record<artistId, FanOpsOrg>`：`orgLevel`（组织度 0–100，初始由死忠粉对数 + 粉圈口碑派生：`10 + log10(1 + diehardFans)×3 + fandomRep×0.3`，夹在 5–80）、`fatigue`（疲劳 0–100）、`watch`（平台监控 0–100）、`strikes`（被抓次数）、`totalSpent`。
  - `campaigns`（进行中战役）、`history`（最近 80 笔）、`cooldowns`（`artistId:tacticId` → 可再次发动周）、`totalSpent`。
- `ensureFanOpsState(s)` 在 `newGame`、`store.ts` 读档 / 导入 / `advanceWeek` 调用；旧存档无字段自动建立档案。
- **独立派生 RNG**（`fanOpsRng`）：发起加成取值、每周审计判定全部使用独立 RNG，**不读写主 `s.rngState`**，不改变旧存档 / 旧种子回放与其他系统随机序列。

### 2. 四类战术 × 三档强度

| 战术 | 起始年 | 需要作品 | 合规 | 激进 | 机器 |
|---|---|---|---|---|---|
| 🎧 集体听歌派对（Stationhead 式） | 2013（2018+ 效率 ×1.25） | ✅ ≤26 周原版 | 2 周 / $1,200 基准 / 流媒体 ×1.05–1.09 / 风险 1.5% | 2 周 / $4,500 / ×1.09–1.16 / 6% | 2 周 / $15,000 / ×1.18–1.30 / 22% |
| 📱 短视频加速版二创挑战 | 2019 | ✅ | 3 周 / $12,000 / 流媒体 ×1.06–1.12 + 销量 ×1.02–1.05 / 2% | 3 周 / $45,000 / ×1.14–1.24 + 销量 ×1.03–1.08 / 7% | 2 周 / $30,000 / ×1.20–1.32 / 24% |
| 💽 多版本矩阵 | 2018（2025 D2C 新规） | ✅ | 2 周 / $6,000 / 流媒体 ×1.05–1.09 + 销量 ×1.04–1.08 / 2% | 2 周 / $20,000 / ×1.08–1.14 + 销量 ×1.08–1.16 / 7%（2025+ 风险 +4pp） | 2 周 / $10,000 / ×1.12–1.20 + 销量 ×1.14–1.22 / 26%（2025+ 撤销超限 D2C 计数） |
| 🛡️ 论坛控评与反黑 | 2010 | ❌ | 2 周 / $1,500 / 粉圈口碑 +0.5·周 + 公众口碑 +0.25·周 / 1.5% | 2 周 / $7,000 / +0.4 / +0.15 / 7% | 2 周 / $18,000 / +0.05 / +0.3 / 28%，被抓公众口碑 −4.5 / 粉圈口碑 −3.2 / 话题 +12 |

- **组织效率**：实际加成只放大基础加成部分：`power = clamp(0.55 + orgLevel/100×0.35 + fandomRep/100×0.25 − fatigue/200, 0.35, 1.25) × (集体听歌派对且年份 ≥ 2018 ? 1.25 : 1)`；实际周倍率在 `1 + (基础下限 − 1)×power … 1 + (基础上限 − 1)×power` 间独立 RNG 取值。因此高组织度 / 低疲劳加成显著，疲劳高 / 组织度低时效果衰减。
- **资格**：艺人必须在现役名单；同一艺人同时只能打一场；同战术冷却 = 战役周数 + 3 周；组织度需达到强度门槛（合规 5 / 激进 30 / 机器 55）；疲劳 ≥ 80 禁止发动；目标作品须已发行、未卖断曲库、非特别版（豪华 / 纪念等）、非影像（DVD）、发行 ≤ 26 周；论坛控评无需作品。
- **费用**：基准 2020 美元 × `dollarScale(year)`；发起时立即扣现金 / 累计成本（周间操作，按 r64 台账在下一份周报兑现）。

### 3. 平台 / 论坛审计与惩罚

- **每周被抓概率**：`clamp(风险基础 + watch/500 + fatigue/600 + strikes×0.035 − orgLevel/1000 + 平台加严, 0.01, 0.90)`。
  - 平台加严：`fraudPolicyFor(year).detectBonus`（2024 = 0.05、2025+ = 0.10）×（机器 1.0 / 激进 0.5 / 合规 0），适用于前三类平台风险战术；2025+ 多版本激进 / 机器额外 +0.04；2024+ 短视频机器额外 +0.03。
  - 每周用独立派生 RNG 判定；被抓则：
    - 战役立即终止并记入历史 `caught`（含罚款与说明）。
    - 清除该作品上带「粉圈」标签的流媒体 / 销量加成，扣热度 / 公众口碑 / 粉圈口碑（按强度查表，如机器多版本：公众 −2.8 / 粉圈 −2.6 / 热度 −7）；控评机器被抓公众 −4.5 / 粉圈 −3.2 / 话题 +12。
    - `org.watch`、`fatigue`、`strikes` 上升，推高后续战役风险；之后每周监控自然 −0.6、疲劳自然 −0.25。
    - **平台罚款**（仅前三类平台风险战术且 `fraudPolicyFor(year).active`，即 2024+）：罚款 = `feeUsd(€10≈$10) × CPI × (机器 ? 2 : 1) × (1 + 新前科×0.35)` 计入 `report.otherCosts / costTotal / divisions.corporate.costs` 并计入作品 `totalCost`；同时 `discovery.fraudStrikes++`、`editorialBanUntilAbsWeek = max(…, absWeek + banWeeks(26))`、自动关闭 Discovery Mode（与 r70 人工刷流处罚一致）。
    - **2025+ 多版本新规**：激进 / 机器被判违规时额外撤销作品销量加成并再扣热度，说明中注明 Billboard / Luminate 2025 D2C 新规；2025+ 机器多版本即使没被平台罚款也同样走该逻辑（平台风险始终 true）。
    - 新闻与历史摘要写明具体原因、罚款与平台封禁；论坛控评水军被扒新闻点名 ATRL / Reddit / Base 群嘲。
- **未被抓的每周**：对目标作品 `applyStreamBoost(..., { weeks: 1, mult: weeklyStreamMult, heatBoost: 0.4, label: '粉圈:'+tactic })`；多版本 / 短视频有销量加成时同样 `applySalesBoost`；热度 +`heatPerWeek`；艺人话题 / 知名度（随名气递减）/ 粉圈口碑 / 公众口碑按周变化；按 `fansPct` 小幅涨粉；组织度 +`orgGain`；疲劳 +`fatigue`；监控 +`watch`。战役到期移入历史 `completed`，发布收官新闻。
- **终止 / 中断**：玩家可随时「叫停战役」（无退款，历史 `stopped`，疲劳 +2）；艺人离队或目标作品曲库出售 / 下架 → 自动中止并记 `cancelled`（当周不生效、不罚款）。
- **历史成交**：记录艺人 / 作品 / 战术 / 强度 / 年限 / 周数 / 花费 / 结果（顺利收官 / 被抓翻车 / 中止 / 主动叫停）/ 罚款 / 摘要。

### 4. UI（公司与财务 → 粉丝经济 → 粉圈打投作战室）

- `Company.tsx`「粉丝经济」组新增第 2 个页签「粉圈打投作战室」，复用 `FanOpsPanel.tsx`：
  - KPI：进行中战役 / 累计粉圈投入 / 可出战艺人 / 累计被抓处罚次数。
  - 规则说明卡（含论坛学习点与实际规则）。
  - 四个子页签：
    - **🎯 发起打投**：选择艺人（显示组织度 / 疲劳）与目标作品；组织度 / 疲劳 / 监控三条进度条；四张战术卡 × 三档强度，显示花费、周数、有效流媒体 / 销量加成区间、每周被抓概率、组织度门槛、疲劳增量；「发动」按钮不可用时显示具体原因。
    - **⚔️ 进行中**：进度条、当前被抓概率、加成 / 口碑 / 疲劳每周期、叫停按钮。
    - **📚 历史**：历史表格（结果 chip、罚款、摘要）。
    - **🧭 战术手册与粉圈档案**：所有艺人组织档案表 + 平台 / 榜单反制时间线（2013+、2018+、2019+、2024-04、2025-02-28、2025+、粉圈代价）。
- Dashboard 待办新增进行中战役提示；规则百科「💼 经营与自动化」新增 r86 规则块；`marketplays.ts` 追加 10 条 ATRL / Reddit / Billboard / Spotify / Guardian 来源。

---

## 三、测试与验证

- 新增 `scripts/r86test.ts`：**20 PASS / 0 FAIL**（旧存档懒初始化、组织度派生、战术年代门槛、CPI 成本折算、资格与组织度 / 疲劳 / 现金 / 冷却 / 双开、投资扣费与独立 RNG、每周加成（流媒体 + 销量）、Stationhead 2018+ ×1.25、2025 D2C 新规风险、检测概率因子与 clamp、2025 机器多版本被抓 + 平台罚款 + 编辑歌单封禁 + 历史、论坛控评水军被扒、2015 被抓无罚款、控评正常完成、主动叫停、离队 / 曲库出售中止、advanceWeek 集成）。
- 全量验证结果：
  - `tsc --noEmit` 通过；全部快测 **69 / 69 PASS**（含 `r86test` 20 PASS）；三项长测全部 PASS（`longtest 1990 40 390`：2080 周、Coverage 195/195、Anomalies none；`longtest 1958 35 389 partial` PASS；`autolong 1995 15 395` PASS）。
  - 构建 `vite build` 通过（`index-CSrkwMKr.js` / `index-C1eQz7zZ.css`）；UI 巡检 **34 / 34 PASS**、console 0 error（含 R86 粉圈打投 UI 实战：公司与财务 → 粉丝经济 → 粉圈打投作战室渲染 4 战术 × 3 强度与 2025 D2C 规则 → 切换测试艺人 → 发动「合规派对」→ 进行中显示被抓概率 / 加成 / 疲劳 → 叫停 → 历史「主动叫停」→ 战术手册反制时间线）；iPad 适配巡检 **ERRORS 0**；Windows 打包 `release/Encore-win32-x64` **209 文件 / 2099.0 MB**；打包 exe CDP 冒烟通过（`hasR86Copy=true`、`hasR85Copy..R52Copy=true`、`swV86=true`、`versionOk=true`、Electron IPC 字符串存档往返正常）。
  - GitHub Actions：Pages `51644451472` success；自动 iOS `51644451589` cancelled；手动 iOS `51644480791` success（`macos-15-intel`，步骤 5 Build web assets / 6 Sync Capacitor / 7 xcodebuild / 8 Package unsigned .ipa / 9 Upload artifact 全 success）。
  - 线上校验：https://memyselfei.github.io/Encore/ 引用 `assets/index-CSrkwMKr.js` + `assets/index-C1eQz7zZ.css`，SW `encore-shell-v86`（旧 v85 已不存在）；线上 JS（3,075,736 B）/ CSS（78,278 B）SHA256 与本地 `dist` 一致；`check-online-r86` **54 / 54 PASS**。
  - IPA：`release/Encore-unsigned-ipa-r86/Encore-unsigned.ipa`（38,872,305 B，SHA256 `C11F6AD0BD12EECC30BE1CA7AB094D1492E8FCBC1DBAD02C5689AF0CFADC3E35`），Bundle ID `com.encore.labelgame`、显示名「金曲年代」、版本 `1.86.0 (86)`、MinimumOSVersion 16.0；包内 `assets/index-CSrkwMKr.js` / `sw.js` 与本地 `dist`、`ios/App/App/public` 一致，r86 文案检查 51/51 通过。
  - 提交：主体 `5bf92ca` → 远端 `0bfd2df`（main）；文档 `[skip ci]` 回填不触发新 CI。

---

## 四、参考来源

1. ATRL Base：Worst charts/sales/stats manipulations（2022-04-21） — https://atrl.net/forums/topic/397540-worst-chartssalesstats-manipulations
2. ATRL Base：What really is the solution to chart manipulation?（2026-06-15） — https://atrl.net/forums/topic/536347-what-really-is-the-solution-to-chart-manipulation
3. ATRL Base：IFPI, Sony, Universal and Warner get streaming manipulation sites shut down in Canada（2024-03-16） — https://atrl.net/forums/topic/469848-ifpi-sony-universal-and-warner-get-streaming-manipulation-sites-shut-down-in-canada
4. Reddit r/kpopthoughts：Streaming experience before and after Stationhead became widespread（2023-06-25） — https://www.reddit.com/r/kpopthoughts/comments/14ikcl0/streaming_experience_before_and_after_stationhead
5. Billboard：Billboard Introduces ‘Fan Packs’ to Album Charts（2023-05-04） — https://www.billboard.com/pro/billboard-fan-packs-album-charts
6. American Songwriter：How Billboard Aims To Stop Chart Manipulation With New Rules（2025-03-18） — https://americansongwriter.com/how-billboard-aims-to-stop-chart-manipulation-with-new-rules
7. Spotify Support：Artificial streaming and paid 3rd-party services that guarantee streams — https://support.spotify.com/us/artists/article/third-party-services-that-guarantee-streams
8. Spotify for Artists：Track monetization eligibility — https://support.spotify.com/us/artists/article/track-monetization-eligibility
9. Reddit r/popheads：Desmitifying Payola（2018-11-11） — https://www.reddit.com/r/popheads/comments/9w3wbu/desmitifying_payola_or_why_a_bad_song_is
10. The Guardian：The music industry is engineering artist popularity（2024-07-29） — https://www.theguardian.com/music/article/2024/jul/29/the-music-industry-is-engineering-artist-popularity-and-listeners-are-right-to-be-angry
