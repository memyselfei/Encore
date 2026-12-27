# r1020：歌手榜 / 大牌预警日期表 / 其他歌手也会过气 / 荣誉只留历史总榜前 100 / 年度财务大会 / 员工自动运营 + 司龄涨星

## 0. 触发（本轮用户点名要的几件事）
1. 「做一个歌手人气销量综合排名榜（可以看他们的状态和历代作品）」+「大牌发片预警可以做成一张日期表」
2. 「游戏里的其他歌手也会过气（对手 + 本地乐坛），你仔细研究研究再实装」
3. 「专辑单曲荣誉那一块，进了历史总榜前 100 的才显示，其他就没必要显示了」
4. 「每年的财务大会要给旗下歌手的每个作品分析（包括离开了的歌手作品）」
5. 「公司有公关部就不要让我来点公关」「粉丝经济也交给员工」「员工负责规划执行，最后我来拍板修改」
6. 「员工星级不同能力不同，星级随着年限会增加」
7. 「我之前给你说的要求你都要落实」——把上一轮 r1019 的校准遗留（本地乐坛衰老系数写反）一并修掉

---

## 1. 逐条落实对照表

| 需求 | 实装位置 | 玩家看到什么 |
|---|---|---|
| 歌手人气销量综合排名榜 | `src/game/singerrank.ts` + `src/ui/pages/SingerRank.tsx`（导航「🎙️ 歌手榜」） | 旗下 / 对手 / 本地 三阵营 + 四大市场筛选，前 50 行：综合分（0.55×人气 + 0.45×销量）、人气、销量、走势箭头、状态标签；点行进详情：综合/人气/销量 KPI + 历代专辑 / 单曲表（可点「档案」跳作品页）+ 荣誉栏（只列进历史总榜前 100 的作品） |
| 综合排名榜覆盖范围 | `singerPowerRanking()` | 玩家（含 `alumni` 离队歌手）、对手厂牌艺人、海外本地乐坛艺人，同一把尺 |
| 状态标签 | `rivalStatus() / localStatus()` | 新人 / 当红顶流 / 当红 / 在役 / 走下坡 / 过气 / 老来俏·回春 / 已离队 / 已退隐 |
| 大牌发片预警日期表 | `rivals.ts` `planRivalUpcoming()` + `refreshRivals()` + `singerrank.ts` `releaseCalendar()` + SingerRank 第二 tab | 日期 / 星期 / 距今几周 / 单曲还是专辑 / 艺人 / 厂牌 / 作品名 / 量级★ / 期待度 / 备注；**旗下已排期作品用浅红底标出，撞档行标 ⚠️**；按周升序，可跨年看 |
| 对手提前官宣 | `refreshRivals` 3.4 节 | 只有 tier≥2 的厂牌、tier≥2 且热度 ≥35 的艺人才会提前 **3–10 周**放进 `rivals.upcoming`，到点强制用该艺人 + 该标题落地（不再被 `fitArtists` 换人），并吃当周 quota |
| 预告排期不污染主随机流 | `makeRng(hash(absWeek, seq))` 独立流 `upRng` | 只影响预告，不改变榜单/销量的随机序列 |
| 其他歌手也会过气 —— 对手 | `rivals.ts` `fitArtists()` 选人权 ×(0.22 + 0.78×vitality) | 过气大牌越来越难被厂牌排到发片；`vitality` 还控制能否被排进预告 |
| 其他歌手也会过气 —— 本地乐坛 | `localscene.ts` `simulateLocalScene()` 年度衰老环 | 出道满 4 年后按 `artistAgingAnnualRate(21+careerYrs, vocal, writing, hasBasePlate, genre, year)` 每年从热度里扣；唱功/创作差、无基本盘、曲风过时的掉得更快 |
| 对手生涯数据 | `RivalArtist.careerPoints / careerAlbumPoints / careerNo1Weeks / works[]`，`charts.ts` 回写，`archiveRivalWork()` 在作品结束时归档 | 歌手榜里的「销量分」与「历代作品」不是临时凑的，是每周回写的 |
| 荣誉只显示历史总榜前 100 | `singerDetail().honors` 只取 `allTimeTop100()`；`Work.tsx` L820 历史总榜 chip 仅 `rank <= 100` 才显示 | 歌手详情荣誉栏只列真进了前 100 的作品；作品页历史总榜条 100 名开外只留一行说明不再展示；1958 年前单曲不计入历史总榜 |
| 年度财务大会 | `src/game/financemeeting.ts` + `sim.ts` 年末自动生成 + `App.tsx` 年终总结新增「🧾 财务大会（待拍板）」tab | 每年给**在役 + 已离队**歌手的**每个作品**出一行：本年销量 / 营收 / 利润、生涯累计、部门点评（自动带财务总监姓名与星级）、部门建议（加码 / 维持 / 收缩）、老板三按钮改判、一键拍板 |
| 拍板才生效 | `setFinanceVerdict()` / `signFinanceMeeting()` | 没拍板前可改判；拍板后锁定并生效：加码 → 作品热度 +6，收缩 → 作品热度 −6（已售曲库跳过）；发 🧾 财务大会新闻；旧年份缺记录可一键「让财务部补做」 |
| 公关 / 粉丝经济不劳老板动手 | `src/game/staffautopilot.ts` `staffFanEconomyPass()`，每周在 `processCommunityWeek` 后自动跑 | 有宣传总监在岗时：① 路人缘 <48 或近 3 周有带艺人名的负面 → 自动反黑；② 没开会员俱乐部 → 自动挑「每周净收入最高且开得起」的方案开通；③ 每周内容（engagement ≥92 就停手不烧钱）；④ D2C 限定掉落（只做正期望利润、成本 ≤ 预算 45%）；⑤ 新作 8 周内、榜位 ≤40、粉圈口碑 ≥55 → 应援冲榜一次；⑥ 合规档（safe）打投战役，疲劳度 35/55 门槛卡住不乱榨；每周只发一条 🗂️ 员工周报，不刷屏 |
| 预算约束 | 同上 | `cap = min(安全现金×30%, max(1500×通胀系数, 工资×3) × (0.6 + 0.12×技能))`；无 promo 在岗 / 该部门关闭 → 直接返回 `null`，不会替老板花钱 |
| 员工星级随年限增长 | `applyStaffStarGrowth(s, finishedYear)`，`sim.ts` 年末调用；`Company.tsx` 员工行加「司龄 N 年」chip | 入职满 1 年起，每年结算一次：概率 = `clamp(0.08 + 0.05×司龄 + (低星加成 0.08/0.03/0), 0, 0.55)`，一年最多升一星，5★ 封顶；升星发 ⭐ 新闻 |

---

## 2. 关键设计细节

### 2.1 综合排名榜怎么算（`src/game/singerrank.ts`）
- `power = 0.55 × 人气分 + 0.45 × 销量分`（0–100）
- 人气分：玩家/对手取当前 `heat`（玩家另参考 `fame`），本地艺人取本地热度 `heat`
- 销量分：`salesScoreFromEq()` 用「周榜等效累计周数」做对数曲线 `log(1+eqWeeks)`，不直接拿钱堆，避免大厂牌永远霸榜
- 对手 `careerPoints` 在 `charts.ts` 周结算时累加；本地艺人 `careerUnits` 在 `simulateLocalScene` 里累加每次本地发行销量
- 市场筛选：US / UK / 欧洲大陆 / 日本；阵营筛选：全部 / 旗下 / 对手 / 本地

### 2.2 大牌发片预警
- 数据结构 `RivalUpcoming { id, kind, artistId, artistName, labelId, title, dueAbsWeek, announcedAbsWeek, starTier, hype }`
- 只有「大厂牌 + 大牌艺人」提前 3–10 周官宣（`📅 发片预警` 新闻），到点 `dueSingles / dueAlbums` 用强制艺人 + 标题落地，并扣当周 quota
- 日历合并两类来源：对手 `upcoming` + 玩家未发行但已排期（`scheduledLaunchAbsWeek`）的作品；撞同一周 → `⚠️` 提示
- 玩家旗下条目用浅红底高亮，方便决定要不要避档

### 2.3 本地乐坛过气（本轮顺带修掉 r1019 的笔误）
- **问题**：r1019 里写成 `dh -= ((1 - annual) * 78) / 52`，方向写反 → 衰老率越高掉得越少、正常歌手每年掉 70+ 热度（probe1019cal 读数崩塌）
- **修正**：`dh -= (annual * 78) / 52`（`annual` 是 0–0.75 的年衰减率，78 是满热到冷却的标尺）
- 修正后 `probe1019cal` 11 个年代 × 3 地区比值 **0.72–1.49**、多数 ≈ 1.0（与 r1019 同量级），且 r1020test 里实跑仍能看到本地乐坛「走下坡 9 / 过气 46 / 已退隐 21」、对手「过气 39」
- 增补：LocalArtist 新增 `vocal / writing / careerUnits`（`hash01` 确定性生成，与对手/玩家同一把尺）

### 2.4 年度财务大会（`src/game/financemeeting.ts`）
- 年末 `processYearEnd` 自动 `buildFinanceMeeting(s, finishedYear)`，按年份去重、上限 60 份，存档留痕
- 遍历 `s.releases`，歌手用 `s.artists` 或 `s.alumni` 匹配 → **离队歌手的作品也会被复盘**，行上带 🚪 已离队 chip
- 每行字段：`releaseId / artistId / artistName / active / title / kind / yearUnits / yearRevenue / yearProfit / lifeUnits / lifeRevenue / lifeProfit / peakSingle / peakAlbum / staffNote / suggestion / verdict`
- 部门建议规则：未发行 → boost；盈利且增长 margin ≥ 0.18 → boost；盈利小 → hold；亏损且是今年新作 → hold；亏损老作 → cut；连续 3 年零出货 → cut
- 老板拍板：`setFinanceVerdict()`（未签可改）→ `signFinanceMeeting()`（未单独拍板的按部门建议执行）；生效 `boost: heat +6 / cut: heat −6`，`soldCatalog` 跳过
- UI：年终总结窗口加「🧾 财务大会（待拍板）」按钮；KPI（复盘作品数 / 在役·离队 / 本年营收 / 本年利润 / 拍板进度）、筛选（全部 / 在役 / 已离队 / 建议加码 / 建议收缩）、逐行改判 + 一键拍板；已拍板行按钮禁用并提示「已改：部门建议 X」

### 2.5 员工自动运营（`src/game/staffautopilot.ts`）
- 挂在 **宣传与电台总监（promo）** 这个岗位上（本作没有独立的「公关部」角色，公关 + 电台在同一个部门；因此本轮把「公关维护 + 粉丝经济」都交给该部门自动规划执行），尊重 `roleEnabled(s,'promo')`
- 预算：`cap = min(安全现金×30%, max(1500×通胀系数, 总工资×3) × (0.6+0.12×技能))`，`safe = 现金 − 工资×6 − 3000×通胀系数`
- 每周执行明细写进一条 `🗂️ xxx（宣传与电台总监 N★）自动完成本周公关与粉丝运营` 新闻：分项 + 合计支出 + 预算上限
- 无 promo 在岗 → 返回 `null`（不会凭空花钱，已有测试覆盖）

### 2.6 司龄涨星（`applyStaffStarGrowth`）
- 条件：部门启用、`skill < 5`、司龄 `floor((absWeek − hiredAbsWeek)/52) ≥ 1`、`lastStarUpYear < finishedYear`
- 概率：`0.08 + 0.05×司龄 + (skill ≤ 2 ? 0.08 : skill === 3 ? 0.03 : 0)`，clamp 0–0.55；`hash01(st.id|year|skill)` 判定（不用主随机流）
- 升星写 `lastStarUpYear` 并发 ⭐ 新闻；`Company.tsx` 员工行显示「司龄 N 年 / 入职未满 1 年」

---

## 3. 验证

### 3.1 新增与回归测试
- `npx tsc --noEmit`：0 错
- `scripts/r1020test.ts`：**ALL PASS**（约 30 项：upcoming 提前 3–10 周、日历字段/排序、三阵营榜单与综合分公式、对手/本地过气、本地 careerUnits、生涯榜分回写、works 归档、honors 只列前 100、allTimeTop100、财务大会自动生成 + 合成数据验算（在役 + 离队、字段、改判、拍板锁定、热度 ±6、补做旧年份）、无 promo 返回 null、有 promo 生成报告、司龄涨星 3★→5★ 与未满一年不升）
- 回归：`rivaltest` ALL PASS、`r100test` 22/0、`r100pointstest` 25/0、`r1002test` 21/0、`r1004test` 18/0、`r1005test` **19/0**、`r1008test` 16✔、`r66test` 13✔、`r68test` 24✔、`r74test` 10/0

### 3.2 r1005test 断言口径调整（唯一一处测试改动）
- r1020 加入「员工自动运营」后每周会推进一次共享随机流，下游随机流整体平移
- 旧断言：1995 / 2008 / 2012 / 2020 各用**单个 seed 777** 跑 30 周，要求 Hot 100 #1 点数 ÷ 参考冠军 ∈ 0.75–1.3
- 平移后 seed 777 的 1995 单样本读数掉到 0.70（其余年份 0.85 / 0.92 / 1.19），是单样本噪声：`scripts/probe1020.ts` 8 个种子中位稳定在 **0.92–0.94**
- 改为「3 个种子（777 / 1019 / 2020）取中位」后读数：1995 1.08、2008 0.79、2012 0.91、2020 0.93，阈值仍是 0.75–1.3，判定逻辑没有放水

### 3.3 探针
- `probe1019cal`（修本地衰老系数后）：11 年代 × 3 地区，比值 **0.72–1.49**（r1019 文档记录为 0.60–1.35），量级一致
- 26 周自动运营实测（2004 开局：只开会员俱乐部 + 每周内容；2013 开局：D2C 会员 26 周累计营收约 $16.5 万、自动掉落 4 场、合规打投 OPINION_OPS 每 5 周一次且被疲劳度门槛卡住、周报每周一条）

---

## 4. 已知 / 口径说明
- **「公关部」**：本作岗位表里没有独立的公关角色，公关归在「宣传与电台总监（promo）」；自动化挂在这个岗位上，部门关闭 / 无人则完全不动
- **荣誉口径**：历史总榜只有单曲榜（1958 年起、跨年代加权）；专辑没有历史总榜，因此专辑页的「专辑荣誉」（全专入榜 / 一专 N 冠）保留原样；单曲页历史总榜条 100 名开外不再显示任何历史总榜荣誉，10 年榜与年榜属于另一套体系仍照常显示
- 员工自动运营每周会推进一次共享随机流（`stateRng`），属于可接受的流平移，但会让早期单种子断言出现 ±1 个档位的抖动，故 3.2 改为多种子中位
- 财务大会目前只对「旗下 + 离队」歌手作品行拍板（对手/本地不在财务复盘范围）