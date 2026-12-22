# r66：艺人粉丝热度 · 销量基本盘 · 电台联动 · 走势 OUT 去重

> 版本：1.66.0 (66) · 2026-12-23 · 在 r65 后继续改进「艺人粉丝热度」「销量」「电台」，并去掉走势里无意义的重复 OUT

## 1. 艺人粉丝热度：真实听众触达 + 热作托底话题度

### 1.1 涨粉不再只看宣传与榜单，而是看「真的有多少人听到」
- 新增 `audienceSignalFor(year, streams, airplayM, units)`（0–1.6）：
  - 2013+ 流媒体：`streams / refs.streamsRaw` × 0.5；
  - 电台听众：`airplayM / refs.airplay` × 0.35；
  - 销量：`units / refs.sales`（2013+ 以数字单曲量级缩放）× 0.25；
  - 旧年代（1995 等）流媒体为 0，只算电台+销量；空触达 = 0，有上限 1.6。
- `releaseWeeklyFanRate` 新增真实听众触达项：
  - `growth += audience × 0.0065 × (0.65 + 0.35 × growthMod)`；
  - 保持 r64 规则：冷门低热（heat < 36 且未上榜）仍直接掉粉；节日季 ×0.7；单周上限 3%；不传 `year/streams/airplay/units` 的旧调用签名行为完全不变（r58/r63 兼容）。
- 单曲/专辑周结算把 `metrics.streamsTotal / metrics.airplay / metrics.units` 传入涨粉与死忠转化：
  - 死忠直接增幅 `inCycle ? 0.0025 : 0 + audience × 0.004`；
  - 路人→死忠转化率额外 `+ audience × 0.0035`；
  - 例子：一首真实触达 0.3 的优质单曲，同热度下涨粉约为 0 触达时的 1.3 倍以上；一首大热单曲单周涨粉可达 0.7%+（仍受名气×地位软天花板约束）。

### 1.2 艺人「话题度（Buzz）」不再只靠偶发新闻
- 新增纯函数 `nextArtistBuzz(buzz, topActiveHeat, luckyRoll)`：
  - 每周自然衰减 16%（0.84）；
  - 若近 30 周有在宣作品且最高热度 > 38：`(topActiveHeat − 36) × 0.085` 托底；
  - 4% 小概率话题事件 +1.2。
- 实例：持续 heat 88 的在宣热作会把艺人话题度稳态托在约 27–28；无热作（heat 25）时旧话题度衰减到接近 0；热作退热后不会锁死。
- 话题度实际用途加深：
  - 电台 momentum 目标权重 `buzz × 0.0012`（原 0.0007）；
  - 未拍台时的**有机加播**概率新增 `clamp(buzz − 30, 0, 70) × 0.0006`（话题高的艺人更容易被电台主动发现）；
  - 销量基本盘 `fanBuzzMult` 权重：新鲜度 0.10 + 话题度 0.12（原 0.14 / 0.08），让「人在话题中心」真正转化为卖气。

### 1.3 UI 展示
- 艺人档案「粉丝盘 · 粉丝热度与三口碑」卡片：
  - 说明涨粉来自真实听众触达（流媒体 / 电台听众 / 销量）+ 宣传曝光；
  - 新增「本周粉丝 ±」「本周死忠 ±」chip（对比周初 `prevFans / prevDiehard`）；
  - 话题度说明改为「由在宣热作热度支撑、新闻曝光与话题事件推动；无热作自然衰减」。

## 2. 销量：粉丝预售基本盘（首周更有意义）

- 新增纯函数 `fanPresaleBoost(artist, year, wk, isAlbum)`：
  - 粉丝盘强度 = `clamp((死忠 × 0.5 + 总粉丝 × 0.04) / 150000, 0, 1)`；
  - **首周**：实体时代专辑最高 ×1.34、单曲 ×1.24；流媒体时代专辑 ×1.20、单曲 ×1.14；
  - **普通周**：专辑最高 ×1.05、单曲 ×1.025（避免无脑膨胀）。
- 接入单曲 `rawSales` 与专辑 `pureSalesBase`：死忠越多/粉丝盘越大，首周冲榜越有底；小粉丝盘（6 万粉/8 千死忠）首周仅 +1.5% 左右，仍要凭作品与宣传。
- 专辑/单曲周结算中，有真实听众触达的作品会同时积累更多死忠（见 1.1），形成「热单 → 听众 → 死忠 → 下一张首周基本盘」的飞轮。

## 3. 电台：callout 真正影响加播、下架与播放频次

- 电台 callout 分数 `calloutScore = 抓耳 55% + 质量 45%` 在周结算开头统一计算，供电台系统与电台口碑共用。
- `processUsRadioWeek` 新增 `calloutScore` 输入：
  - **拍台加播概率**：电台口碑权重 `+ (radioRep − 50) × 0.0032`（原 0.0022），并加 `(calloutScore − 60) × 0.0012`；
  - **有机加播概率**：电台口碑权重 `+ (radioRep − 50) × 0.0012`（原 0.0006）+ `(calloutScore − 58) × 0.0011` + 艺人话题度加成；
  - **降档/下架**：callout < 48 的重点轮播（Power Rotation）降为普通加播；发行 > 3 周且 callout < 45 的加播台直接掉出（即使 momentum 尚未跌破阈值）；
  - **播放频次**：在播台 spins 乘 `calloutSpin = clamp(0.84 + (callout − 55) × 0.005, 0.72, 1.12)`——优质歌在同量听众下获得更高播放频次，低质歌被减播。
- 单曲/专辑电台 momentum 目标同时提高 buzz 与 radioRep 权重（`buzz×0.0012 / radioRep 0.0022`，原 0.0007 / 0.0018），并把电台口碑演化（r65 callout 机制）沿用。

## 4. 走势 OUT 不再刷屏

- 反馈「没必要重复出现 OUT」：走势中出现连续未上榜不再逐周打印 OUT：
  - `SequenceLine` 与 `TrendChart` 右侧数列把连续未上榜折叠成单个 **`OUT×N`**（单周仍为 `OUT`；非名次序列用 `—`）；
  - `TrendChart` 悬停 tooltip 未上榜显示 `—`；
  - 周度数据表（作品页 ReleaseParts 与「每周点数与情况」弹窗）名次列未上榜改显示 `—`（悬停提示「当周未上榜」），不再每行 OUT；
  - 顶部 chip 改为「未上榜 N 周」；说明文字只在图例/注释提一次 OUT×N；
  - 竞争对手近期在宣列表未上榜显示 `—`，`ReleaseStatus` 返回 `—`。

## 5. 验证

- 新增 `scripts/r66test.ts`（13 项）：audienceSignalFor 零触达/单调/流媒体时代差异/上限、releaseWeeklyFanRate 听众触达增量/冷门仍掉粉/旧签名兼容/3% 上限、fanPresaleBoost 大小粉丝盘/首周 vs 普通周/实体 vs 流媒体、nextArtistBuzz 热作托底与退热衰减、r65 callout 连续性、`collapseRankTokens` 连续未上榜合并 OUT×N。
- 验证结果：`tsc --noEmit` 通过；`vite build` 产出 `assets/index-CRnMNs0-.js` + `index-C1eQz7zZ.css`；52 个快测全过（含 r66test 13 项）；3 个长测 PASS / 异常 0（1990 40 年、1958 35 年 partial、autolong 1995 15 年）；`scripts/package.cjs` 打包 `release/Encore-win32-x64/Encore.exe`。
- r66 UI 巡检 **9/9**、console error 0（规则百科 r66 粉丝热度/销量基本盘/电台联动/OUT×N、颁奖礼、长名单卡片、论坛、榜单精简、财务年度视图）；iPad 竖屏 744×1133 / 横屏 1133×744 适配巡检 **0 错误**；exe CDP 冒烟 bundle `index-CRnMNs0-.js`、页脚 r66、SW `encore-shell-v66`、组合包、Electron IPC 字符串自动存档（`auto.json`）全部正常。
