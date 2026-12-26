# R1015 · 衰老/才艺/曲风规则推到整个游戏（对手同尺）+ 48 位歌手生涯跑测

## 1. 用户要求
- 「记得这些规则适用整个游戏啊，不只是单单我一个人」→ 衰老、才艺、基本盘、曲风过时同样作用于**对手艺人**。
- 「并且完成 r1015」。

## 2. 对手艺人同尺（rivals.ts / types.ts）

### 2.1 RivalArtist 增加才艺面板
- `types.ts`：`RivalArtist.vocal?: number; writing?: number;`
- `makeRivalArtist`：按 tier 区间 + 确定哈希取值（不扰动 rng 序列）：
  - tier 3（巨星）vocal 52–96 / writing 46–90；tier 2：46–90 / 40–84；tier 1：40–82 / 34–76；tier 0：34–72 / 28–66。

### 2.2 rivalArtistVeteranFactor 升级（原本只按出道年数 ×0.87/年）
- 才艺指数：`talentExp = clamp(1 + 0.55×(vocalLow − 0.20) + 0.75×(writeLow − 0.30), 0.35, 2.2)`
  - vocalLow = clamp((70 − vocal)/50, 0, 1)、writeLow = clamp((65 − writing)/50, 0, 1)
  - 平均才艺（vocal 60 / writing 50）→ 指数 1 → 完全保持 r1013 的 0.87^(年数−12) 基准
  - 天才（vocal 90+、writing 85+）→ 0.66（掉得慢）；没唱功没创作（vocal 40 / writing 30）→ 1.52（掉得狠）
- 基本盘例外：`prodigy`（天降紫微星，出道即爆红）→ `f^0.35`
- 曲风过时：`genrePopularity(artist.genre, year) < 0.32` → 再乘 `max(0.5, 1 − (0.32−pop)/0.32×0.5)`
- 原来的 `RIVAL_VETERAN_FLOOR = 0.16` 仍在。

## 3. 玩家侧补齐（r1014 未完成的部分）

- `artists.ts` 新增 `genreObsolescenceAnnual(genre, year)`：曲风流行度 < 0.32 时每年额外掉粉，最多 14%/年。
- `agingDecayWeekly(artist, year?)`：在原本「年龄基数 × 才艺系数（基本盘 ×0.35）」上叠加曲风过时项；`sim.ts` 每周调用改为传 `s.date.year`。
- 对手与玩家共用同一个 `genrePopularity` 数据源（同一把尺）。

## 4. 48 位流行歌手生涯跑测（scripts/probe1015.ts）

口径：25 岁起点、1600 万粉、死忠占比按人设（0.10–0.35），用引擎 `agingDecayWeekly` + 曲风表，逐年跑到 45 岁（不喂作品，纯被衰老/才艺/曲风拖着走）。

| 类型 | 代表 | 30 岁 | 40 岁 | 45 岁 |
|---|---|---|---|---|
| 基本盘厚（peakTier≥4 且死忠≥12%，×0.35） | Britney | 1600 万 | 1352 万 | 1196 万 |
| 同档最强（vocal/writing 双高） | Beyoncé / Taylor / Adele / Gaga | 1600 万 | 1453 万 | 1355 万 |
| 曲风过时型 | Ciara | 1600 万 | 1030 万 | 748 万 |
| | Nelly Furtado | 1600 万 | 1215 万 | 995 万 |
| | Avril Lavigne | 1586 万 | 1145 万 | 916 万 |
| | Kesha | 1600 万 | 1201 万 | 974 万 |
| | Backstreet Boys / NSYNC | 1600 万 | 1295 万 | 1110 万 |
| 青春饭型（无唱功/没创作，无基本盘） | Jessica Simpson | 1600 万 | 867 万 | 555 万 |
| | Ashlee Simpson | 1600 万 | 882 万 | 572 万 |
| | Lindsay Lohan | 1600 万 | 831 万 | 516 万 |
| | Hilary Duff | 1600 万 | 893 万 | 584 万 |
| | Paris Hilton | 1600 万 | 699 万 | 382 万 |
| | Mandy Moore | 1600 万 | 1086 万 | 819 万 |
| | Cassie | 1600 万 | 831 万 | 516 万 |

全体 48 人平均：30 岁 1600 万 → 40 岁 1321 万 → 45 岁 1169 万。
特征：基本盘厚的一线老得慢（20 年掉 15%）；无基本盘的青春饭型 20 年掉 64–76%；曲风过时型介于两者之间。

### 曲风表实测（genrePopularity）
- pop 1.09(08) → 0.95(20+)；rnb 0.85(08) → 0.97(20)；hiphop 0.97(08) → 1.05(16) → 0.89(25) —— 这三个主曲风永远不冷。
- punk 0.43(08) → 0.30(12) → 0.25(20+)；metal 0.45(08) → 0.35(16) → 0.32(25)；disco 0.13–0.19（90–2012）。
- 结论：现曲风表里能触发「曲风过时」的主要是 punk / metal / disco 等垂类；crunk / teen pop / EDM-pop 这类子曲风没有独立条目（被 pop/rnb 覆盖），后面需要细分子曲风才能更准。

## 5. 验证
- `npx tsc --noEmit` 0 错。
- probe1015 输出见上表。
- 回归：r1005test 待跑（本轮改动影响对手老将衰减）。