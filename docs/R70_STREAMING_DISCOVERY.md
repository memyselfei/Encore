# r70：流媒体发现与平台规则深度校准（编辑歌单 Pitch · 算法推荐 · Discovery Mode · 1,000 流门槛）

> 版本：1.70.0 (70) · 2026-12-23 · 回应「继续深度学习」

## 1. 深度学习：流媒体时代「歌是怎么被发现的」

流媒体在 2013 年计入 Hot 100 后，一首歌的走红路径从「电台打榜」逐步变成 **编辑歌单 → 算法推荐 → 短视频/粉丝传播** 的组合。真实行业规则（按年份粒度落进引擎，与 r67 RIAA 一致）：

### 1.1 编辑歌单投稿（Pitch，2017+）
- **Spotify for Artists** 开放编辑歌单投稿（2017）：免费、**每张作品只能投一首 / 一次**、必须在**发行前至少 7 天**提交，作品上线后不可再投；投稿时填写流派、情绪、文化标签、乐器、创作者与歌曲故事（建议提前 4–6 周）。
- 按时投稿的**实际回报**：作品上线时会进入关注者的 **Release Radar**（以及符合资格时的 This Is 置顶）；**投稿不保证入选编辑歌单**——编辑独立决定，平台从不因投稿收费。
- 真实信息：2017 年起投稿系统累计让大量独立艺人进入编辑歌单；Spotify 官方 2020 年披露截至当时已收录 72,000 位艺人、约 20% 投稿被采用。投稿的「不保证 + 一次机会 + 时间窗口」是本轮 r70 的核心机制约束。
- **现实边界**：编辑歌单不能花钱买。r61 时代的「买下推荐位与歌单」本轮校准为 **官方展示广告（Marquee / Showcase 式：按点击计费、预算 $100–$10,000、约 14 天）与首页展示位采买**——付费展示能拉新，但和编辑歌单是两套体系。

### 1.2 算法推荐时间线
- **2015-07 Discover Weekly**：每周一根据个人收听习惯生成 30 首推荐；触发取决于听众的收藏、反复收听与完播——游戏里用**收藏率**（由质量 + 抓耳决定）建模，发行第 2–9 周逐周衰减。
- **2016 Release Radar**：每周五推送关注艺人/艺人的新作；发行前 ≥7 天投稿可确保进入关注者 Release Radar，未投稿只有少量自然触达。
- **2016 Daily Mix / Radio / Autoplay**：长期陪伴型推荐（长尾），游戏里建模为第 4–27 周缓慢释放。
- 流媒体平台「算法推荐 ~30% 的播放来自个性化推荐」：在游戏里体现为周流媒体乘数，经由 `calcReleaseWeek` 进入每周播放、榜单点数、收入与认证。

### 1.3 Discovery Mode（2021+）
- 2021 年上线（最初 beta，随后在多个市场推出）：艺人/厂牌可在 Spotify for Artists **逐曲开启**，算法在 Radio、Autoplay、Mixes 等个性化语境优先推荐这些歌；**无任何预付费用**，代价是平台对**推荐语境产生的录音版税抽 30% 佣金**（其他语境播放照常结算）。
- 游戏建模：开启后推荐语境增量 = 5%–12%（取决于收藏率）；平台只对增量部分对应的录音版税抽 30%，整体流媒体收入净系数 = `1 − 0.30 × u / (1 + u)`（u = 增量占比，约 ×0.967–0.98）。不需要编辑歌单入选，也不能免 1,000 流门槛。

### 1.4 平台分账与门槛
- **Spotify 1,000 流年门槛（2024-04 起）**：曲目须在过去 12 个月达到 **1,000 次播放**才产生**录音版税**（publishing 出版版税不受影响）；Spotify 称约 99.5% 的播放来自满足门槛的曲目，门槛把不足 1,000 流曲目原本约 0.5% 的版税池重新分给专业艺人。2025 年 Spotify 向权利人付出 **$11B+** 版税（2014 年的 10 倍）；2025 年 81,000+ 艺人从 Spotify 获得 ≥$10,000，1,500+ 艺人获得 ≥$1M。
- **Deezer × UMG Artist-Centric（2023-09 宣布，法国 Q4 2023、2024 扩市）**：月播放 **≥1,000 且独立听众 ≥500** 的「专业艺人」获得双倍加权；听众**主动搜索/收藏/点播**的歌曲再双倍；非艺人噪音内容去变现；Deezer 2022 年约 **7%** 流量被识别为欺诈。游戏建模：2023 起专业艺人 ×1.06、主动收听（粉圈口碑 ≥0.5）×1.10，未达标 ×0.94。
- **SoundCloud Fan-Powered Royalties（2021-04-01）**：首个按听众实际收听的「用户中心 / fan-powered」分账模型——订阅与广告收入按每位听众的收听分配，而非全平台播放量均分；死忠盘厚的艺人更占优。游戏建模：2021 起死忠占比 0.22 为基准，向上 +0.18×差值（封顶 ×1.05），向下最低 ×0.97。
- **人工刷流处罚（2024-04 起）**：Spotify 明确人工刷流「不计版税、不计入公开播放数与榜单、不正向影响推荐算法」，可移出歌单；屡犯每首每月 **€10 罚金**（约 $10–11），情节严重可下架。2025–2026 AI 垃圾曲目泛滥：Spotify 一年移除 **7,500 万+** 垃圾曲目、2026 年再把 **5,000 万+** 移出推荐；上线 AI Credits（2026-04）、Verified by Spotify（30 万+ 艺人、70%+ 独立）、AI Persona 标记（2026-08）；疑似 AI 曲目掉到 1,000 流门槛以下的概率高 **10 倍**。游戏建模：2024 起 `stream_farm` 被抓追加 $10 罚金 + 26 周编辑歌单封禁 + 自动关闭 Discovery Mode；2025 起检测风险 +10pp。

### 1.5 研究来源
1. Spotify for Artists：Pitching music and videos to Spotify playlist editors（发行前 ≥7 天、一作一次、Release Radar、上线后不可投）https://support.spotify.com/us/artists/article/pitching-music-to-playlist-editors/
2. Spotify for Artists：Release Guide – Promotional & Engagement Best Practices https://artists.spotify.com/blog/release-guide-promotional-engagement-best-practices
3. Spotify for Artists：Using Discovery Mode in Spotify for Artists（30% 推荐语境录音版税佣金）https://support.spotify.com/us/artists/article/using-discovery-mode-in-spotify-for-artists/
4. Spotify for Artists：Royalties Guide（1,000 流门槛、人工刷流处罚、$11B+ 2025、81,000 艺人 ≥$10k）https://artists.spotify.com/en/royalties-guide
5. Spotify Newsroom：One Year In – Putting Human Artistry First on Spotify（2026-10-20；7,500 万 / 5,000 万 / AI Credits / AI Persona / 10 倍）https://newsroom.spotify.com/2026-10-20/prioritizing-human-artistry/
6. The Guardian：Spotify removes 75m spam tracks in past year as AI increases ability to make fake music（2025-09-25）https://www.theguardian.com/music/2025/sep/25/spotify-removes-75m-spam-tracks-past-year-ai-increases-ability-make-fake-music
7. Spotify for Artists：Artificial streaming（人工刷流定义与处罚）https://artists.spotify.com/en/artificial-streaming
8. Deezer Newsroom：UMG & Deezer launch the first comprehensive artist-centric music streaming model（2023-09-06；1,000 流 / 500 听众、双倍加权、7% 欺诈）https://newsroom-deezer.com/2023/09/universal-music-group-and-deezer-to-launch-the-first-comprehensive-artist-centric-music-streaming-model/
9. SoundCloud Help：Fan-Powered Royalties（2021-04-01 用户中心分账）https://help.soundcloud.com/hc/en-us/articles/1260801306810-Fan-Powered-Royalties
10. Spotify Support：Getting started with display campaigns（Marquee / Showcase 按点击计费、$100–$10,000、14 天）https://support.spotify.com/us/artists/article/getting-started-with-display-campaigns/

## 2. 实现

### 2.1 新增纯函数模块 `src/game/streaming.ts`
- 时间线常量：`DISCOVER_WEEKLY_FROM_YEAR=2015`、`RELEASE_RADAR_FROM_YEAR=2016`、`EDITORIAL_PITCH_FROM_YEAR=2017`、`DISCOVERY_MODE_FROM_YEAR=2021`、`FAN_POWERED_FROM_YEAR=2021`、`ARTIST_CENTRIC_FROM_YEAR=2023`、`STREAM_MONETIZATION_FROM_YEAR=2024`；`DISCOVERY_MODE_COMMISSION=0.30`、`STREAM_MONETIZATION_MIN_STREAMS=1000`、`FRAUD_FEE_USD=10`、`FRAUD_EDITORIAL_BAN_WEEKS=26`、`PITCH_MIN_DAYS=7`、`SAVE_RATE_DISCOVER_THRESHOLD=0.12`。
- 编辑歌单档位 `EDITORIAL_TIER_DEFS`：
  | 档位 | 名称 | 首周峰值 | 周期 | 说明 |
  |---|---|---|---|---|
  | `flagship` | 🔥 旗舰热单歌单 | +26% | 10 周 | Today's Top Hits 级；需高评估分 + 足够名气 |
  | `new_music_friday` | 🌟 新歌速递 | +30% | 4 周 | New Music Friday 级；首周冲榜、4 周速降 |
  | `genre` | 🎯 流派旗舰 | +16% | 6 周 | RapCaviar / Viva Latino / Hot Country / Rock This 级（按流派映射） |
  | `mood` | 🌙 场景 / 心情歌单 | +8% | 8 周 | Chill Hits / 深夜耳机 / 通勤路上级（按流派稳定映射） |
  | `none` | 未入选 | 0 | — | 仍可靠算法与粉丝传播 |
- 投稿评估：`editorialPitchScore` = 0.30 质量 + 0.26 抓耳 + 0.12 名气 + 0.07 话题 + 0.06 粉丝盘（log10）+ 0.05 死忠占比 + 0.08 流派语境（genreFit 0.62–1.15 归一）+ 0.06 编辑关系（推荐位协议 70 / 普通 30 + 历史入选×10）。`editorialTierChances(score, fame)` 输出五档概率（旗舰受 `fameF=(fame−35)/45` 门槛，概率总和最多 90%、至少 10% 未入选）；`rollEditorialPitch(score, fame, rng)` 确定性掷骰；`editorialStrength` 0.45–1；`editorialPlaylistFor(tier, genre)` 返回歌单名（流派旗舰按流派、场景按流派稳定分配）。
- 投稿窗口：`pitchTimingOk(launchAbs, now)` = 至少提前 1 周（≥7 天）；`editorialPitchBlocker(rel, year, absWeek)` 返回拦截原因（2016 前未开放 / 精选集·影像·特别版本不参与 / 已投稿只能一次 / 已上线不可投 / 距发行不足 7 天 / 处罚封禁剩余周数）。
- 算法与每周加成：`estimateSaveRate(quality, hook)` 0.02–0.42；`editorialWeekBoost(tier, wk, strength)` 线性衰减 `peak × strength × (1 − wk/(lifespan+1))`；`editorialWeeksLeft`；`weekDiscoveryBoost(input)` 返回 `{editorial, radar, discoverWeekly, dailyMix, discoveryMode, upliftShare, total, saveRate}`：
  - `radar`（2016+，wk 0–3）：发行前 ≥7 天投稿 `0.09 × fanF × (1−wk/5)`，未投稿 `0.035 × ...`；专辑 ×0.7；`fanF = clamp(log10(fans)/6.5, 0.35, 1.25)`。
  - `discoverWeekly`（2015+，wk 1–8，收藏率 ≥0.12）：`saveRate × 0.34 × (1 − (wk−1)/9)`。
  - `dailyMix`（2016+，wk 3–26）：`(0.012 + saveRate×0.10) × (1 − (wk−3)/26)`；专辑 ×0.7。
  - `discoveryMode`（2021+，开关开启、`launched`、wk ≤52）：`clamp(0.05 + saveRate×0.18, 0.05, 0.12)`；专辑 ×0.7。
  - 编辑歌单（2017+ 投稿入选）：`editorialWeekBoost`；专辑 ×0.7。
  - 总加成 `total` = 五项之和（相对基础播放的加法百分比）。
- 平台分账：
  - `discoveryModeNetMult(u) = 1 − 0.30 × u/(1+u)`（只对推荐语境增量录音版税抽佣）。
  - `streamMonetizationEligible(trailingStreams, year)` 2024 起 `≥1,000` 才产生录音版税；`monetizableStreamRevenue` 用于收入结算。
  - `artistCentricPayoutMult(year, monthlyStreams, monthlyListeners, activeEngagement)`：2023+ 专业艺人（≥1,000 月流且 ≥500 独立听众）1.06 / 主动收听 1.10，未达标 0.94。
  - `fanPoweredPayoutMult(year, diehardRatio)`：2021+ `clamp(1 + (r−0.22)×0.18, 0.97, 1.05)`。
  - `fraudPolicyFor(year)`：2024 起 `{active, feeUsd:10, banWeeks:26, detectBonus:0.05}`，2025+ `detectBonus:0.10`。
  - `adjustStreamRevenue(inputs)` 汇总以上系数并返回 `revenue/dmMult/artistCentric/fanPowered/monetized`。
  - 估算辅助：`estimateMonthlyListeners(fans, diehardFans)`、`activeEngagementOf(artist)`（粉圈口碑/100）、`releaseSongStats(proj, rel)`、`discoveryRuleSummary(year)`。

### 2.2 接入每周结算 `src/game/releases.ts`
- 单曲 `calcReleaseWeek`：在流媒体计算中调用 `weekDiscoveryBoost`，`streamsTotal = (core + tail) × viralMult × rng.range(0.94,1.06) × (1 + total)`（保留原 RNG 调用顺序）；分配合成后调用 `adjustStreamRevenue`（Discovery Mode 佣金 × artist-centric × fan-powered × 1,000 流门槛），结果写入 `streamRevenueFromPlatforms`。
- 专辑自然流媒体同样应用 `weekDiscoveryBoost(kind:'album')` 与 `adjustStreamRevenue`。
- 所有加成直接进入 `streamsTotal` → 榜单点数、认证、收入、粉丝/热度联动，无需额外状态；旧 Release 无 `discovery` 时仍自动获得自然 Release Radar / Discover Weekly / Daily Mix（符合现实：不投稿也受算法推荐）。

### 2.3 数据模型与操作
- `src/game/types.ts`：新增 `EditorialTier`、`ReleaseDiscovery`（`pitchedAbsWeek / pitchEarly / tier / playlist / strength / pitchScore / discoveryMode / discoveryModeOnAbsWeek / editorialBanUntilAbsWeek / fraudStrikes`），`Release.discovery?` 可选 → 旧存档完全兼容。
- 新文件 `src/game/streamingactions.ts`：
  - `pitchReleaseEditorial(d, rng, releaseId)`：校验 `editorialPitchBlocker` → 计算评估分 → `rollEditorialPitch` → 写入 `rel.discovery` → 根据档位给予热度/话题/粉圈口碑小脉冲并发布新闻（旗舰 +8 热/+4 话题/+0.6 粉圈口碑；NMF +5/+2/+0.3；流派 +3/+1；场景 +1；未入选仅提示已锁定 Release Radar）。
  - `toggleDiscoveryMode(d, releaseId, on?)`：校验年份（2021+）、品类、流媒体、已上线、未售曲库、处罚封禁；切换并记录开启周，开启时发布新闻。
- `src/game/actions.ts`：新增 `pitchReleaseEditorialAction`、`toggleDiscoveryModeAction` 包装（UI 通过 `perform` 调用）。
- `src/game/charttools.ts`：`stream_farm` 基础被抓概率追加 `fraudPolicyFor(year).detectBonus`（2024 +5pp、2025+ +10pp）；被抓时 2024+ 追加：罚金 `€10 × dollarScale(year)`（扣现金/总成本/作品成本）、`fraudStrikes+1`、`editorialBanUntilAbsWeek = absWeek + 26`、关闭 Discovery Mode，并在新闻与返回消息中说明。
- `src/game/eras.ts` / `specials.ts`：`streaming_buy` 名称与描述校准为「流媒体官方展示广告大推（Marquee / Showcase 式）」，明确按点击计费、约 14 天、$100–$10,000 预算区间，不能购买编辑歌单（机制数值保持兼容）。
- `src/game/marketplays.ts`：`MARKET_RESEARCH_SOURCES` 追加 11 条 r70 研究来源（Spotify 投稿/Discovery Mode/Royalties Guide/Artificial streaming/Newsroom 2026、The Guardian 2025、Deezer 2023、SoundCloud FPR、Spotify display campaigns 等）。

### 2.4 UI
- 新文件 `src/ui/StreamingPanel.tsx`（挂载于作品独立页新页签「🎧 歌单与发现」）：
  1. 顶部总览：年份、作品类型、当前编辑歌单 / 投稿状态 / Discovery Mode / 累计播放 / 本周或首周预览总加成。
  2. 编辑歌单投稿卡：2017 前说明；已投稿显示档位名称、歌单名、评估分、推荐力度、生效周期与当前周加成 / 剩余周数；未入选显示提示与收藏率；封禁显示剩余周数；未投稿且可投显示评估分、收藏率预估、编辑关系、五档概率条与「投稿编辑歌单（免费 · 每作一次）」按钮；已上线 / 不足 7 天显示拦截原因。
  3. 本周发现加成卡：五项来源（编辑歌单 / Release Radar / Discover Weekly / Daily Mix / Discovery Mode）逐项百分比 + 规则说明 + 收藏率；未上线按首周预览。
  4. Discovery Mode 卡：年份门槛、开启状态、已运行周数、预计推荐增量、净收入系数、说明与开关按钮（不可用时给出原因）。
  5. 平台分账与门槛卡：1,000 流年门槛（累计播放与是否达标）、Artist-Centric（专业艺人判定 / 主动收听 / 本周系数）、Fan-Powered（死忠占比与系数）、人工刷流与 AI 清库治理（罚金 / 封禁 / 被抓次数 / 剩余周数）、付费展示广告边界说明。
- `src/ui/pages/Work.tsx`：新增 `discovery` 页签（`🎧 歌单与发现`），作品概览头部新增入选歌单 / Discovery Mode chip。
- `src/ui/Menu.tsx`：帮助面板新增 r70 规则块（置于 r69 块之前）；`src/ui/StreamingPanel.tsx` 中所有数值动态展示当前年份 / 作品状态。

## 3. 旧存档与边界兼容
- `Release.discovery` 为可选字段；旧存档缺省 → `weekDiscoveryBoost` 视为未投稿 / 未开启（仍享受 2015+ 算法自然推荐，2017 前无编辑歌单加成），`editorialPitchBlocker` 正常允许新投稿（上线后 / 2016 前拦截），`toggleDiscoveryMode` 正常判断年份与上线状态。
- `findReleaseById` / `findArtistById` 对旧字段缺失安全；NaN / 负值在 `estimateSaveRate`、`editorialPitchScore`、`editorialTierChances`、`weekDiscoveryBoost`、`discoveryModeNetMult`、`artistCentricPayoutMult`、`fanPoweredPayoutMult`、`estimateMonthlyListeners` 中均钳制为有限值。
- `adjustStreamRevenue` 对总收入为 0 或负返回 0；1,000 流门槛只影响录音流媒体收入，不影响榜单点数 / 销量 / 出版分成（`pubPool` 仍按 `grossRecordRevenue` 计算）。
- 旧 `streaming_buy` 名称/描述更新不影响存档中 `specialsUsed`（按 id 记录）；`charttools.ts` 对无 `discovery` 的作品自动创建。

## 4. 验证

- 新增 `scripts/r70test.ts`：**46 项断言全过**——时间线常量与档位曲线；歌单命名；规则摘要年份变化；评估分权重（质量 +10 → +3.0、抓耳 +10 → +2.6、编辑关系 +2.4 / +1.2、NaN 安全）；档位概率与名气门槛；2000 次确定性掷骰分布（高分 5 档齐全、低分 >70% 未入选且无旗舰/新歌速递）；`releaseSongStats` 单曲 / 专辑；投稿窗口（≥1 周、当周/上线拦截、2016 未开放、精选集/影像/特别版本不参与、每作一次、封禁剩余周数）；编辑歌单 / 算法 / Discovery Mode 周加成（NMF 0.30×力度、旗舰 wk9 >0 / wk10=0；Radar wk0–3；Discover Weekly wk1–8 收藏率阈值；Daily Mix wk3–26；2014/2015/2016/2017 年代生效；DM 2021+ 5%–12%、wk53 归零；专辑 ×0.7）；平台分账与门槛（Discovery Mode 净系数、1,000 流年门槛 2023 vs 2024、artist-centric ×0.94/1.06/1.10、Fan-Powered ×0.97–1.05、fraudPolicy 2023/2024/2025/2026、`adjustStreamRevenue` 综合系数）；状态动作（投稿成功写入 / 重复被拒 / 2016 被拒 / 封禁期被拒 / 上线不可投 / DM 上线前不可开 / 2020 不可用 / 开关与幂等 / 售曲库被拒）；`stream_farm` 2023 vs 2024 vs 2025 被抓差异（2024+ 罚金 + 26 周封禁 + 关闭 DM + 新闻/消息）；实战集成（2020 真实创建单曲 → 发行前投稿 → 上线首周结算 → 2021 首年开启 Discovery Mode → 再推进一周无 NaN → JSON 往返）。
- 全套快测：**56 个测试全部 PASS**（55 个既有 + `r70test`）。
- 3 个长测全部 PASS / 异常 0：`longtest 1990 40 390`（2080 周，平均 13.77 ms/周，存档 JSON 42.46 MB，Coverage 195/195）、`longtest 1958 35 389 partial`、`autolong 1995 15 395`。
- `tsc --noEmit` 通过；`vite build`：`assets/index-Bba3bI_V.js`（2,515,486 B）+ `assets/index-C1eQz7zZ.css`（78,278 B）；同步 `ios/App/App/public`；Win 打包 `release/Encore-win32-x64`：209 个文件 ≈ 2,098.5 MB。
- r70 UI 巡检 **12/12 PASS**、console error 0：页脚 r70；规则百科含 r70 流媒体发现 / 歌单 / 门槛规则块与 r64–r69 全部规则；新增作品页「🎧 歌单与发现」面板检查（投稿结果 New Music Friday 新歌速递 / 评估分 78.4 / 推荐力度 82% / 本周发现加成明细 / Discovery Mode 年份说明 / 1,000 流门槛 / Artist-Centric / Fan-Powered / 防刷卡 / 累计播放 1.20M / 概览歌单 chip / 0 NaN）；r69 向导与 r64–r68 检查全部通过。
- iPad 适配巡检（触屏粗指针模拟）竖屏 744×1133 / 横屏 1133×744：11 个主页面全部打开、无横向溢出、独立窗口不超出视口、规则百科 / 创立子厂牌弹窗铺满视口且底部按钮可见、0 控制台错误。
- exe CDP 冒烟 PASS：加载 `resources/dist/index.html` 的 `./assets/index-Bba3bI_V.js`；页脚「更新版 · 2026-12-23 · r70」；SW `encore-shell-v70`；r52–r70 全部文案存在于 bundle；推进一周后 Electron IPC `saveMeta`/`saveRead` 字符串存档正常（`auto.json` 约 1.2MB、周次一致、`community.rates` 存在、自动存档开启）。

## 5. 提交、CI 与交付
- 提交：`aeac604 r70: streaming discovery (editorial pitch, discovery mode, thresholds, fraud penalties)`（19 files，+1497/−23）→ 经 Git Data API 推送至远端 main `8e1276d2ea96720d0e469d1ef84859c0b67cc370`（tree `b46b183106203a7dee04d505c43d4266ddcef941`，与本地 HEAD tree 一致；parent tree 校验通过）。
- CI：Pages run `51322625229` success；push 触发自动 iOS run `51322625506` 已取消；手动 `workflow_dispatch`（`runner=macos-15-intel`）run `51322697097` success。
- 线上校验：https://memyselfei.github.io/Encore/ 的 `index-Bba3bI_V.js` / `index-C1eQz7zZ.css` 哈希与本地 dist 一致，SW 为 `encore-shell-v70`，r70 文案在线可读。
- iOS IPA：`release/Encore-unsigned-ipa-r70/Encore-unsigned.ipa`（38,680,586 B；`1.70.0 (70)`、`com.encore.labelgame`、显示名「金曲年代」、iOS 16.0+、`index-Bba3bI_V.js`、SW v70、r70 + r69 文案齐备且 bundle 与本地 `ios/App/App/public` 一致）；`release/Encore-unsigned-ipa-r70.zip`（38,681,007 B）。
