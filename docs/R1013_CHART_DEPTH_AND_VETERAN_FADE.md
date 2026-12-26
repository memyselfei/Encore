# r1013 榜单纵深补底部 · 老将黄昏与老来俏

用户给的三张现实数据（talkofthecharts 截图）——

- **2024-09-14 期 Hot 100 第 76–100 名**：76 Crazy 49 / 77 Lie To Girls 48 / 78 Wind Up Missin' You 48 / 79 Love You, Miss You, Mean It 48 / 80 Lunch 47 / 81 Casual 46 / 82 NEL 46 / 83 Si No Quieres No 45 / 84 Tailor Swif 44 / 85 Am I Okay? 43 / 86 Belong Together 43 / 87 U My Everything 41 / 88 Chihiro 40 / 89 Femininomenon 39 / 90 Devil Is A Lie 39 / 91 Wrong Ones 38 / 92 Pretty Slowly 38 / 93 Young Love & Saturday Nights 38 / 94 Love You Again 38 / 95 Nasty 38 / 96 Close To You 37 / 97 Prove It 36 / 98 Parking Lot 36 / 99 Sorry Not Sorry 36 / 100 California Sober 35
  → **#76=49 → #100=35，#76/#100 ≈ 1.4**，整段几乎是平线（榜尾 25 首全在 35–49 分之间，约当周冠军的 10–14%）。
- **2026 年榜即时榜（第 51 周）**：top 25 头部 #1 Choosin' Texas 12089 … #25 Earrings 2711；76–100 段 1348 → 1093。
  → #25/#1 = 0.224、#76/#1 = 0.112、#100/#1 = 0.090、#76/#100 = 1.23，整段同样是平线。

---

## 一、周榜底部纵深（r100.7 遗留的 task #14）

### 改前（FLOOR=0，2026 近 24 周平均）

| 名次 | #1 | #10 | #25 | #50 | #76 | #100 | #76/#100 |
|---|---|---|---|---|---|---|---|
| 点数 | 381 | 148 (0.388) | 90 (0.236) | 47 (0.124) | 16 (0.041) | 3 (0.008) | **6.1×** |
| 现实 | — | ≈0.5 | ≈0.33 | ≈0.2 | **0.14** | **0.10** | **1.4×** |

年榜比例改前是好的：2024 归档 0.303 / 0.144 / 0.114；2025 归档 0.247 / 0.137 / 0.107（对照现实 0.224 / 0.112 / 0.090）。
**问题只在周榜 #60 名之后**：幂律 `x^2.5` 尾部衰减太快，第 100 名只剩 3 分（冠军的 0.8%）。

### 走过的弯路（都实测过）

- `RIVAL_SINGLE_PYRAMID_FLOOR` 0.30 / 0.45（旧的低次项开关，r100.7 留的）：周榜腰部撑起来了（#10 0.48–0.55、#25 0.35–0.37、#50 0.21），但**整条曲线一起抬高**，年榜被压扁（2025 年榜 #100/#1 0.107 → 0.24），不可取。
- FLOOR 0.20 + 低次项幂 0.4：周榜 #76 0.139 到位，但年榜 0.29 崩。
- 池子 140 → 200/220：周榜底部改善明显（#100 0.063–0.068、#76/#100 1.7–1.9），但 #1 点数被顶到参考冠军 1.63×，`r1005test` 的「对手 #1 = 参考 0.75–1.3×」断言挂了 → 回退到 140。

### 最终方案（两件事，都只作用于对手常规单曲）

1. **榜尾“存在感”地板** `RIVAL_SINGLE_PYRAMID_SHELF = 0.12`（单位=TOP 倍数）：
   `rivalSinglePyramid = max(curve, TOP × 0.12)`——能进前 100 的歌本身就有最低限度的体量（现实 35 分 ≈ 冠军的 10%），不是被幂律压成 0。
2. **榜尾小歌慢热磨榜**：踩到地板的对手单曲 `retention = max(retention, 0.945)`——现实 Hot 100 第 76–100 名是长驻低位磨榜的慢歌，不是一周快闪。

### 改后（同一探针，2026 近 24 周平均）

| 名次 | #1 | #10 | #25 | #50 | #76 | #100 | #76/#100 |
|---|---|---|---|---|---|---|---|
| 点数 | 379 | 160 (0.423) | 104 (0.275) | 58 (0.153) | 38 (0.100) | 19 (0.049) | **2.62×** |

- #100 从 3 → 19 分（**6 倍**），#76 从 16 → 38 分（2.4 倍），#76/#100 从 6.1× 压到 2.62×（现实 1.4×）。
- 年榜：2024 归档 0.372/0.195/0.146、2025 归档 0.304/0.162/0.132、2026 实时 0.270/0.116/0.094（对照现实 0.224/0.112/0.090）——**尾部略偏厚**，是这次补底板的副作用，记录待后续再压。
- 回归：tsc 通过；r1005test 19/0、r100test 22/0、r1002test 21/0、r1004test 18/0、r1008test 16 checks PASS、r74/r83/r92/r94/r40/r50 全 PASS；**longtest（1990+40 年）LONG TEST PASS，Anomalies: none**。

---

## 二、老将黄昏（为什么“有地位”的歌手越卖越差）

### 现实证据

- **Madonna**：美国专辑首周——MDNA（2012）35.9 万 → 次周约 4.6 万（−87%）；Rebel Heart（2015）12.1 万；Madame X（2019）9.5 万 → 很快出榜；Finally Enough Love（2022）约 3 万。最后 Top 10 单曲停在 2012 年《Give Me All Your Luvin'》（#10），最后冠单是 2000 年《Music》。
- **Mariah Carey**：2005《We Belong Together》14 周冠、2008《Touch My Body》#1；之后 Caution（2018）首周 4.3 万，新单不进榜——只有《All I Want for Christmas Is You》每年 12 月回来（2019 年拿到 #1）。
- **Katy Perry**：Witness（2017）18 万 → 次周 −80%；Smile（2020）4.8 万；143（2024）约 5 万。
- **Janet Jackson** Unbreakable（2015）11.6 万 #1 → 次周 −75%；**Backstreet Boys** DNA（2019）22.7 万 #1 → 次周 −83%；**Justin Timberlake** Man of the Woods（2018）29.3 万 → 次周 −63%。

### 原因（游戏里落到哪条规则）

1. **主流电台（Hot 100 约一半点数）按 18–34 岁口味编排**：40+ 歌手拿不到 Top 40 的播歌位 → 单曲首先死。
2. **流媒体编辑/算法不推老面孔**：老将的播放集中在旧目录（catalog），新单进不了 Today's Top Hits 这类歌单。
3. **粉丝盘老化 + 购买习惯退化**：老将首周靠死忠“冲”出来，之后路人盘不来 → 次周 −80~−90%（首周型艺人）。存量粉丝每年缩水 → 每一个发行周期的首周越来越小。
4. **专辑变成巡演周边**：唱片收入占比极小，厂牌不再投电台公关/歌单预算，宣发只保首周。
5. **文化话语权转移**：老将的曝光是“传奇人物”而不是“音乐事件”，除非踩中时代风向（复古/舞曲回潮）或有 Younger 的合作者。

### 游戏规则：`rivalArtistVeteranFactor`

```ts
RIVAL_VETERAN_GRACE_YEARS = 12;   // 出道 12 年内算当打之年
RIVAL_VETERAN_DECAY_RATE  = 0.87; // 之后每年新作强度 ×0.87
RIVAL_VETERAN_FLOOR       = 0.16; // 再糊也留个传奇底
```
`rivalArtistVeteranFactor = max(0.16, 0.87^(年数−12))`：15 年 0.77、20 年 0.55、25 年 0.37、30 年 0.23、35 年 0.16。

配套（都在 `makeRivalRelease`）：
- `strength *= veteranFactor`（紫微星 / 圣诞经典 / 节日不参与）；
- **老将新作没有长尾**：`legs *= veteranFactor`；
- **次周雪崩**：`decayTau *= (0.45 + 0.55×veteranFactor)`，单曲周留存封顶 `0.65 + 0.31×veteranFactor`。

### 老来俏（回春）：不是所有老将都一路下坠

- **Tina Turner**：44 岁《Private Dancer》（1984），《What's Love Got to Do with It》登顶 Hot 100；此前被 Ike 婚变与低谷写死。
- **Cher**：52 岁《Believe》（1998–99）成为生涯最大单曲/专辑，靠 Eurodance + Auto-Tune 踩中舞曲风潮。
- **Mariah** 2005 回春、《All I Want for Christmas Is You》25 年后登顶；**Santana** 52 岁《Supernatural》；**Elton John** 74 岁《Cold Heart》；**Kate Bush** 64 岁《Running Up That Hill》。

共同点：**换班底踩中当红曲风 + 拿到一首大歌**。

规则（`RIVAL_RESURGENCE_*`）：
- 触发：出道 >12 年（`veteranFactor<1`）、生涯有冠军（`hits ≥ 1`）、当年曲风正红（`genreFit ≥ 1.02`）→ 每次发片按确定哈希（`rivalHash01(artistId:year:comeback)`）掷 **8%**；
- 效果：这一张 **不吃老将折扣**（`veteranFactor = 1`），进入 **6 年回春期**（期间老将折扣保底 **0.70**），并出一条「🌱 老来俏」新闻；
- 紫微星 / 圣诞经典不参与；用哈希而非 rng，不打乱既有随机序列。

### 巡演是另一套账（不砍）

麦当娜、Cher、Tina 这类老将**唱片糊但演唱会场场爆满**：观众买的是「目录 + 情怀 + 现场口碑」，不是新专辑。
因此 **老将折扣只作用于「新作唱片」的号召力**（单曲/专辑榜点数），不作用于艺人 `tier` / `hits` / 厂牌 `prestige` / 历史地位；巡演与现场口碑不进这张折扣表。

### 探针（1990 起 30 年，seed 390）

- 老将（出道 >12 年）占周榜行数 **18.8%**（到 2005 年约 31%）；
- 老将拿 #1：**0 / 6** 个抽样周（老将靠新作夺 #1 极罕见，符合现实）；
- 回春艺人累计 **6 位**（15 年）。

---

## 三、改动的文件

- `src/game/rivals.ts`：`RIVAL_SINGLE_PYRAMID_SHELF` + 榜尾慢热留存；`rivalArtistVeteranFactor` + 老将折扣 / 断尾 / 快闪；`RIVAL_RESURGENCE_*` + `rivalHash01` + 回春新闻。
- `src/game/types.ts`：`RivalArtist.resurgenceUntilYear?: number`。
- `scripts/probe1013.ts` / `probe1013b.ts` / `probe1013c.ts`：纵深探针、尾部明细、老将/回春统计。
- `README.md`：r1013 bullet。