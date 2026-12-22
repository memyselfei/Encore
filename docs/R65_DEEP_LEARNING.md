# r65：继续深度学习 · Billboard 历史精修 + 格莱美长名单/年度制作 + ATRL Grammys 三栋楼 + 电台 callout

> 版本：1.65.0 (65) · 2026-12-23 · 在 r64 交付后继续按官方规则 / ATRL 实录深挖并落地

## 1. Billboard Hot 100 历史再校准（官方时间线 + Talk of the Charts）

- **点唱机（Jukebox）退出时间修正**：旧引擎把点唱机算到 1970 年。真实历史：Billboard 1957-06-17 停刊「Most Played in Jukeboxes」榜；1958-08-04 Hot 100 创刊时短期合并点唱机数据，1958–59 年被逐出 Hot 100。r65 起点：
  - `refsFor(year).jukebox`：1958 及以前有值，1959 起为 0；
  - `conversionRows(year)`：仅 1958 及以前生成 `jukebox` 行；
  - `refPointScale`：仅 1958 及以前计入点唱机参考量；
  - 单曲周结算 `metrics.jukebox`：仅 1958 及以前生成，1959 起恒 0；
  - 1958 时代说明文案更新为「点唱机仅创刊初期短暂计入，1959 年前后被逐出」。
- **Airplay-only / Album cuts 精确到 1998-12-05**：
  - 旧实现按年份粗略处理（1998 全年必须有商业单曲、1999 全年允许）。
  - 真实规则：Billboard 自 **1998-12-05（1998 年第 49 周）** 起允许无商业单曲的电台热播曲 / 专辑曲目进入 Hot 100，Hot 100 从「singles 榜」变成「songs 榜」。
  - `singleChartEligible(release, year, week?)`：≤1997 必须 `onSale`；1998 年第 48 周前必须 `onSale`、第 49 周起允许；1999+ 全年允许；周结算调用传入当前周。
- 其余时间线在规则百科 / 市场图鉴中同步核对：1958-08-04 创刊；1991-11-30 SoundScan + BDS；1998-12-05 airplay-only；2005-02-12 数字下载纳入；2013-03-02 YouTube 数据纳入（2013-01 Streaming Songs）；2018 分档权重；2025-10-25 四档 Recurrent；2026 付费 100/广告 250/被动 400 且 YouTube 暂停报送；2027-01-16 YouTube 回归、付费:广告 1:1.5（100/150/150/250）。
- 新增来源：Billboard 历史时间线、Wikipedia Hot 100 历史、ATRL 规则讨论帖均写入市场图鉴来源列表。

## 2. 格莱美 / ATRL Grammys 深度学习

### 2.1 新增「年度制作 Record of the Year」

- 格莱美一般类（General Field）自 1959 年起就有 Record of the Year，与 Song of the Year 分属「录音制作整体（歌手 / 制作人 / 工程师 / 混音师）」与「词曲创作」。
- r65 在格莱美 4 类基础上新增 **年度制作**（共 5 类）：
  - 资格：当年发行单曲，在榜 ≥1 周或年度榜成绩显著（pointsNorm ≥8）或学院口碑 ≥72，且口碑 ≥50；
  - 评分：`acclaim*0.40 + (年度榜/peak/在榜/人气综合)*0.52 + 格莱美公关`，更偏商业热度与制作质感；
  - 年度歌曲保留创作导向：`acclaim*0.66 + 商业*0.34 + 公关`；
  - 颁奖顺序：最佳流派艺人 → 最佳新人 → 年度歌曲 → 年度制作 → 年度专辑压轴；`isMajor` 与 recap 新闻 / 获奖效应均包含年度制作；
  - 文档与规则百科说明：2026/2027 格莱美新规——专辑「新录制内容」门槛由 75% 降至 66%、最佳新人同一艺人最多可报名 4 次、2027 新增 5 个类别（最佳亚洲流行表演、最佳 R&B 合作/组合表演等）。

### 2.2 两阶段「长名单 → 提名 → 终审」与遗珠（Snubs）

- 参考 ATRL Grammys 实录流程（投稿 → 长名单 → 会员投票选提名 → 终审 → 颁奖礼；资格期 Aug 31–Aug 30）：
  - **第 44 周公布长名单**：`ensureAwardsLonglists` 生成每类最多 **10 位** 长名单（`AwardsSeason.longlists`）；少于 5 件/位仍按规则空缺；`nominationsAnnounced=false`，此时最终 5 位提名已由长名单计算但尚未公布。
  - **第 49 周转入提名公布**：`ensureAwardsSeason` 不重建赛季，只把 `nominationsAnnounced` 翻为 true、`announcedWeek=49`；最终 5 位提名即长名单前 5，长名单第 6 位起进入 `snubs`（每类最多 3 条遗珠文案）。
  - 总览工作台在第 44–48 周显示「📜 长名单公布」卡片（长名单 10 位带序号、空缺说明、两阶段说明）；第 49 周起切换为「📜 提名公布」卡片并展示遗珠。
  - 年度总结 `YearAwards.skipped` 与 `AwardsCeremony` 继续展示空缺类别；旧存档 `awardsSeason` 缺 `longlists/snubs/nominationsAnnounced` 时安全兼容（缺省视作已公布提名）。
- **论坛三栋楼**：
  - 第 44 周：`postAwardsLonglistThread` 自动开「【ATRL Grammys YEAR】长名单公布楼」（每类 10 位候选、旗下长名单高亮、Base 先别半场开香槟）；
  - 第 49 周：`postAwardsNominationThread` 升级为「长名单投票结束」提名楼（列出 5 位提名、遗珠、空缺与旗下提名）；
  - 年末：`postAwardsCeremonyThread` 自动开「【颁奖礼 YEAR】ATRL Grammys 直播楼」（完整获奖名单、爆冷场次、旗下战绩与 Receipts 庆祝/陪跑吐槽）。
- 新闻同步：第 44 周发长名单新闻（旗下长名单数 + 各类 #1），第 49 周发提名新闻（含遗珠与空缺），年末发颁奖礼 recap。

## 3. 电台口碑 Callout 深化

- 从 `processReleaseWeek` 抽出纯函数 `releaseRadioRepDelta`（便于测试）：
  - 节目总监 / focus group 的 **callout 分数** = `0.55 × hook + 0.45 × quality`；
  - 单曲发行 16 周内且已获得电台曝光（momentum ≥0.22 或 heat ≥35）：
    - callout ≥66 且热度 ≥40 → **+0.07**（正 callout，继续加播）；
    - callout <52 → **−0.11**（负 callout，被移出 power rotation）；
    - callout <58 且 momentum <0.30 → **−0.05**；
  - 再叠加 momentum / 热度项（≥0.55 且热 ≥42 +0.16；冷场 momentum<0.16 且发行 ≥2 周 −0.12；momentum≥0.30 +0.05）；
  - 封杀固定 −0.35；专辑不做单曲 callout 评分。
- 含义：低质作品即使靠买量/渠道强推拿到电台时段，callout 负分也会把艺人电台口碑拖下去，影响后续拍台与有机加播；优质热单持续养口碑。

## 4. 测试与验证

- 新增 `scripts/r65test.ts`（17 项）：点唱机 1958/1959 折算与点数拆分、airplay-only 1998 第 48/49 周与 1999、callout 正/负/封杀/专辑、空世界新增年度制作依旧全空缺、第 44 周长名单（10 位）/ 第 49 周提名（5 位 + 遗珠 + 同季转换）、年度制作与年度歌曲分家及顺序、论坛长名单/提名/颁奖三栋楼、旧存档 awardsSeason 兼容、ensureAwardsLonglists 幂等、空世界长名单新闻/楼安全。
- `tsc --noEmit` 通过；快测全套通过（含 r64test 52 项适配 1998-12-05 新断言、r65test 17 项）。
- 3 个长测（1990 40 年、1958 35 年 partial、autolong 1995 15 年）PASS / 异常 0。
- 打包 / UI 巡检 / iPad 适配 / exe 冒烟 / CI 与 IPA 结果随发布记录：
  - `tsc --noEmit` 通过；`vite build` 产出 `assets/index-Bp1vXwEy.js` + `index-C1eQz7zZ.css`；`scripts/package.cjs` 打包 `release/Encore-win32-x64/Encore.exe`；
  - r65 UI 巡检 **9/9**、console error 0：规则百科 r65 文案、颁奖礼含「年度制作」/拆信封/空缺、总览「长名单公布」卡片（10 位长名单 + ATRL Grammys 两阶段）、论坛电台 Airplay 楼 / 爆料茶楼 / Survivor、榜单精简、财务年度视图；
  - iPad 竖屏 744×1133 与横屏 1133×744 全页面/弹窗适配巡检 **0 错误**；
  - exe CDP 冒烟：bundle `index-Bp1vXwEy.js`、页脚 r65、Service Worker `encore-shell-v65`、组合包、Electron IPC 字符串自动存档（`auto.json`）全部正常。
