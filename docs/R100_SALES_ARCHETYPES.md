# r100.4 — 单曲原型生命周期（销量进修）

> 版本仍为 **1.100.0 (100)**，页脚 `r100`，Service Worker `encore-shell-v100`（同轮不升版本号）。
> 本轮针对「销量进修」需求：选几首大热单曲、逆袭单曲、大热歌手的普通单曲等，校准单曲从首周到长尾的**销量形状**；不改市场上限与自然饱和曲线本身（r100.2 的 `regionCapSaturation` 仍独立生效），不改 Hot 100 点数权重（r100.3 百点制保持）。

## 1. 问题诊断（r100.3 现状）

`scripts/salescal-archetypes.ts` 模拟 8 种单曲原型（成熟产能 mfgLevel=5、固定作品质量/抓耳），旧引擎（r100.3）结果 `archetypes-before2.json`：

| 原型 | 旧引擎问题 |
|---|---|
| `mega_2020` 超级大热单曲 | 累计等效 **23.04M**，超过美国 2020 名义上限 20M（自然饱和legs 过长）；W1 90.1 万 → 峰值 117 万 → W13 77.4 万 → W26 27.5 万 → W52 3.6 万，16 周热度几乎全 100 |
| `ordinary_star_2020` 顶流 + 65/65 普通单曲 | W1 24.9 万 → W2 22.7 万（仅 −9%）→ W8 16.7 万 → W13 11.2 万，累计 3.42M（mega 的 15%），**「永不退热」** |
| `sleeper_2020` 逆袭慢热（slowburn） | W1 23.3 万 → 峰值第 7 周 39.6 万 → W13 37.0 万，累计 10.0M；无慢热版 `sleeper_noTrait_2020` 峰值第 7 周 37.5 万、累计 8.25M，**特质几乎不改变形状** |
| `fanbase_spike_2020` 粉丝空降（死忠 35%） | W1 51.9 万 → **W2 62.2 万（反升）** → W4 61.2 万 → W8 62.3 万，累计 12.99M；热度 16 周全 100 |
| `viral_new_2020` 新人病毒爆款 | traits 误挂 `['slowburn']`，W1 7.2 万 → 峰值第 7 周 10.4 万 → W13 9.2 万 → W26 4.2 万，实际上是慢热形状而非「快起快落」 |
| `radio_slowburn_1995` 电台慢热（1995） | W1 32.1 万**即峰值**，W2 28.7 万、W4 28.4 万，累计 4.66M；电台 momentum 第 3 周即近满（0.36 上升速度对慢热型太快） |
| `ordinary_star_2008` 2008 顶流 + 65/65 | W1 60.8 万 → W2 51.0 万（仅 −16%）→ W8 32.1 万 → W13 22.9 万，累计 6.37M，数字下载时代普通单曲也不掉 |

**引擎根因**（`src/game/releases.ts`）：

1. 单曲 `decay = 0.975^wk × (slowburn ? 1.012^wk : 1)`——所有原型共用同一条每周仅 −2.5% 的平曲线，且 slowburn 只加 1.2%/周；
2. 流媒体 `tail = refs.streamsRaw × 1e6 × 0.008 × streamTailMult × …` 没有周龄衰减，成为恒定地板；
3. `singleLifecycle` 缺失：口碑/抓耳只影响量级（`appealIdx`）而不影响曲线长度；死忠占比（`diehardRatio`）不影响首周与次周的粉丝退潮；
4. `launchRelease` 的初始热度 `heat0 = 22 + fame×1.1 + heatGain×3.6 + …` 对多数原型直接 clamp 到 100，叠加 0.82 留存与热度增益后长期锁 100；
5. slowburn 只调整 `firstWeekMult 0.88`、`1.012^wk`、热度留存 +0.01，电台 momentum 上升速度 0.36 对所有歌一致，因此峰值仍在首周/第 3 周。

## 2. 引擎改造

### 2.1 新增 `src/game/singlelife.ts`

单一入口 `singleLifecycleInfo(opts)` / `singleLifecycleMult(opts)`：

```ts
export interface SingleLifecycleOpts {
  wk: number; year: number; appealIdx: number; slowburn: boolean;
  diehardRatio: number; hook: number; quality: number;
  viralPush: boolean; // 流媒体时代有 TikTok / 创作者推广
}
```

- **`singleEraRetention(year, appealIdx)`** 周留存 `r`（`a = clamp((appealIdx − 0.8)/0.85, 0, 1.2)`，口碑/抓耳越高越耐卖）：
  - 流媒体 2013+：`0.865 + 0.25a` → 上限 **0.96**（低 0.865 / 高 0.96）
  - 数字下载 2004–2012：`0.82 + 0.46a` → 上限 **0.98**（低 0.82；顶流大热可长跑，校准 2012 强艺人 5–8M）
  - 实体/电台 ≤2003：`0.828 + 0.26a` → 上限 **0.945**
- **`singleWeek2Factor(year, appealIdx)`** 次周相对首周回落 `w2`：
  - 流媒体：`0.78 + 0.26a` → 上限 0.95（低 0.78 / 高 0.95）
  - 数字下载：`0.60 + 0.70a` → 上限 0.95（**65/65 普通单曲低至 0.60**）
  - 实体/电台：`0.60 + 0.44a` → 上限 0.88
- **常规曲线**：`mult(0) = 1`；`mult(1) = w2`；`mult(wk≥2) = w2 × r^(wk−1)`（替换旧 `0.975^wk`）。
- **慢热曲线 `slowburnRamp(wk, r)`**：`wk 0 → 0.45`，每周 `+0.055`，**第 10 周 1.0 并维持到第 18 周**，之后按 `r+0.01`（上限 0.95）衰减。
- **粉丝空降**：`fanBurst = clamp((diehardRatio − 0.26)/0.12, 0, 1)`（死忠占比 26% 起触发，38% 满强度）：
  - `wk 0`：`mult ×= 1 + 0.45 × fanBurst`
  - `wk ≥ 1`：`mult ×= (1 − 0.45 × fanBurst) × (rFan / r)^(wk−1)`，其中 `rFan = clamp(r − 0.18 × fanBurst, 0.72, 0.95)`（不拖长尾）。
- **病毒爬坡 `viralStrength`**：`!slowburn && year ≥ 2013 && viralPush && hook ≥ 85` 时 `clamp((hook − 82)/10, 0, 1)`；
  `viralRamp`：W1 `1 − 0.35s`、W2 `1 − 0.1s`、W3 `1 + 0.05s`、W4 `1 + 0.15s`、W5 `1 + 0.1s`、W6 `1`，第 6 周起按 `clamp(r − 0.03s, 0.78, 0.95)` 回落。
- **目录长尾 `singleTailAgeMult(wk, slowburn)`**：`0.985^min(wk, 260)`；慢热型再乘 `min(1.2, 0.6 + 0.05 × wk)`（前期随发酵打开、上限 1.2×）。

### 2.2 `src/game/releases.ts`

- 单曲分支 `const lifeInfo = singleLifecycleInfo({ wk, year, appealIdx, slowburn, diehardRatio: retailCtx.diehardRatio, hook, quality, viralPush: tiktokPush > 0 || creatorPush > 0 })`；
- `decay = lifeInfo.mult × (countryFamily ? 1.0065^min(wk,90) : 1)`（单曲 core 流媒体与 rawSales 共用）；
- 流媒体 `tail` 乘 `singleTailAgeMult(wk, slowburn)`；
- `firstWeekMult = wk === 0 ? (countryFamily ? 0.88 : slowburn ? 1 : 1.06) : 1`（慢热型首周压低由爬坡曲线 0.45 负责，不再重复 ×0.88）；
- 电台 momentum：`if (slowburn) target += 0.06`；上升速度 `target > momentum ? (slowburn ? 0.16 : 0.36) : downSpeed`；
- 热度演化：慢热型热度留存 `+0.05`（原 +0.01），`ageHeatFade` 对慢热型减半（长尾磨榜）。

### 2.3 `src/game/global.ts`

- 1999–2004 电台时代海外实体单曲 2004 过渡年倍率上调（抵消生命周期对 2004 过渡年海外实体单曲量级的影响）：
  - 英 `3.0 → 4.2`、欧 `2.7 → 3.9`、日 `4.2 → 4.6`、拉美 `1.9 → 2.4`、澳新 `2.4 → 3.0`、韩 `1.4 → 1.8`（1999–2003 与 2005 回归 1 不变）。

### 2.4 原型脚本 `scripts/salescal-archetypes.ts`

- `viral_new_2020` traits 由 `['slowburn']` 改为 `[]`（原误挂慢热特质与「快起快落」定位矛盾）；其病毒爬坡由 `hook 93 + tiktok/creator 推广` 触发；
- 新增 heat / radio / streams 周序列记录与 `--assert` 硬断言（见 §4）。

## 3. 前后对照（美国累计等效 / 纯销；`archetypes-before2.json` → `archetypes-r1004-final.json`）

| 原型 | 版本 | 累计等效 | 纯销 | W1 | 峰值 | W2 | W4 | W13 | W26 | W52 |
|---|---|---:|---:|---:|---|---:|---:|---:|---:|---:|
| **mega_2020** 超级大热单曲 | 旧 | 23.04M（超 20M 上限） | 3.03M | 90.1 万 | W4 117 万 | 115 万 | 117 万 | 77.4 万 | 27.5 万 | 3.6 万 |
| | **新** | **17.35M（< 20M）** | 2.21M | 59.3 万 | **W4 142 万（2.39×）** | 106 万 | 142 万 | 65.7 万（峰值 46%） | 9.6 万 | 4k |
| **ordinary_star_2020** 大牌普通单曲 65/65 | 旧 | 3.42M | 约 58 万 | 24.9 万 | W1 24.9 万 | 22.7 万（−9%） | 20.2 万 | 11.2 万 | 2.5 万 | 4.7k |
| | **新** | **1.56M（mega 的 9.0%）** | 26.5 万 | 24.9 万 | **W1 24.9 万** | 18.4 万（−26%） | 13.1 万 | 3.1 万 | 6.3k | 1.4k |
| **sleeper_2020** 逆袭慢热 88/91 + slowburn | 旧 | 10.00M | 1.15M | 23.3 万 | W7 39.6 万 | 29.4 万 | 32.4 万 | 37.0 万 | 17.5 万 | 2.0 万 |
| | **新** | 9.93M | 1.14M | **10.8 万** | **W17 41.8 万（3.87×）** | 15.2 万 | 20.1 万 | 39.5 万 | 19.5 万 | 1.5 万 |
| **sleeper_noTrait_2020** 同条件无 slowburn | 旧 | 8.25M | 92.7 万 | 24.0 万 | W7 37.5 万 | 29.1 万 | 31.3 万 | 30.6 万 | 12.5 万 | 1.6 万 |
| | **新** | **6.36M** | 73.5 万 | 16.7 万 | W7 40.7 万（2.44×） | 27.2 万 | 35.6 万 | 26.97 万 | 5.7 万 | 3.4k |
| **fanbase_spike_2020** 粉丝空降 35% 死忠 | 旧 | 12.99M | 1.58M | 51.9 万 | W7 63.7 万 | **62.2 万（反升）** | 61.2 万 | 51.1 万 | 16.8 万 | 1.4 万 |
| | **新** | **2.99M（4.18×W1）** | 36.5 万 | **71.5 万** | **W1 71.5 万** | 36.5 万（−49%） | 22.8 万 | 3.9 万 | 1.14 万 | 2.6k |
| **viral_new_2020** 新人病毒爆款 | 旧 | 2.66M | 31.4 万 | 7.2 万 | W7 10.4 万 | 8.7 万 | 8.8 万 | 9.2 万 | 4.2 万 | 6.4k |
| | **新** | **1.69M** | 19.5 万 | 4.9 万 | **W5 10.6 万（2.16×）** | 8.0 万 | 10.5 万 | 6.5 万 | 1.38 万 | 1.1k |
| **radio_slowburn_1995** 电台慢热 | 旧 | 4.66M | 4.66M | 32.1 万 | **W1 32.1 万** | 28.7 万 | 28.4 万 | 17.2 万 | 4.3 万 | 0 |
| | **新** | **5.32M（< 6M 上限）** | 5.32M | **16.1 万** | **W11 32.7 万（2.03×）** | 15.0 万 | 19.0 万 | 27.7 万 | 6.4 万 | 0 |
| **ordinary_star_2008** 2008 顶流 65/65 | 旧 | 6.37M | 6.37M | 60.8 万 | W1 60.8 万 | 51.0 万（−16%） | 42.8 万 | 22.9 万 | 3.0 万 | 3.3k |
| | **新** | **1.85M** | 1.85M | 60.8 万 | **W1 60.8 万** | 31.7 万（−48%） | 15.3 万 | 1.7 万 | 382 | 0 |

**形状要点**（新）：

- `mega_2020`：W2/W1 1.79（连续三周爬升），峰值 W4，W13 仍为峰值的 46%，W26 9.6 万（峰值 6.8%），累计 17.35M 受自然饱和约束**不再超 20M 名义上限**；前 26 周最大单周跌幅 26%。
- `ordinary_star_2020`：W1 即峰值，W2 −26%，W4 −47%，W13 仅首周 12.5%，W26 6.3k，累计 1.56M；热度 89 → 40（16 周内正常退热，不再锁 100）。
- `sleeper_2020` vs `sleeper_noTrait_2020`：慢热型 W1 只有无慢热版的 65%，峰值晚到 **W17 vs W7**，W13 39.5 万 vs 27.0 万、W26 19.5 万 vs 5.7 万、W52 1.5 万 vs 3.4k，累计 9.93M vs 6.36M（1.56×）；电台 momentum 由 W1 0.33 逐周升至 W16 1.18。
- `fanbase_spike_2020`：W1 即峰值 71.5 万，W2 36.5 万（−49%），W4 22.8 万，W13 3.9 万（首周 5.5%），累计 2.99M = 4.18×W1；热度 16 周内 100 → 77。
- `viral_new_2020`：W1 4.9 万 → W2 8.0 万 → W5 峰值 10.6 万（2.16×W1）→ W8 9.4 万 → W13 6.5 万（峰值 61%）→ W26 1.4 万（峰值 13%），累计 1.69M；电台仅 0.34 → 0.89（新人弱电台底子）。
- `radio_slowburn_1995`：W1 16.1 万 → 逐周爬升至 W11 峰值 32.7 万（2.03×W1）→ W13 27.7 万 → W26 6.4 万，累计 5.32M（< 6M 上限）；电台 momentum 0.46 → W8 1.02 → W16 1.16。
- `ordinary_star_2008`：W1 60.8 万 → W2 31.7 万（−48%）→ W4 15.3 万 → W8 5.7 万 → W13 1.7 万，累计 1.85M（旧 6.37M 的 29%）。

**同期 `salescal` 强艺人默认基线（14 年 × 7 地区）保持全部约束**：美国单曲累计纯/等效：1955 1.66M、1964 2.85M、1972 2.35M、1984 1.75M、1995 2.40M、1999 856k、2002 265k、2004 386k、2008 4.19M、2012 **5.08M**（5.0–8.0 区间）、2016 1.14M/1.86M、2020 378k/2.37M、2025 174k/1.90M、2026 156k/2.00M；专辑序列未受影响（2020 464k/1.88M、2025 343k/1.90M、2026 339k/2.23M）。

## 4. 断言与测试

- `scripts/r1004test.ts`（新增 quicktest，18 项 PASS）：年代留存/次周回落顺序与有界、2008–2012 顶流长跑、大热单曲 W2/W4/W13/W26 长尾、普通单曲 65/65 快速走弱（26 周形状总和为大热单曲的 41%）、慢热型爬坡与峰值 2.2×、W26 长尾 2 倍于无慢热版、粉丝空降触发阈值与 W1 提升 1.34×/次周乘数 0.66/26 周不拖尾、病毒触发条件（1995 或无推广不触发）与峰谷比、目录长尾 `0.985^周`（W52 0.456、W104 0.208）。
- `salescal-archetypes --assert`（新增 8 原型硬断言）：
  - 所有原型：发行成功；前 26 周最大单周跌幅 ≤ 56%；
  - `mega_2020`：累计等效 ≤ 名义上限 20M；峰值 2–6 周；累计 ≥ 8M；W13 ≥ 30% 峰值且 W26 > 0；
  - `ordinary_star_2020`：峰值首周；W2 ≤ 0.80×W1；累计 0.8–3.5M 且 ≤ mega 的 25%；26 周形状总和 < 大热单曲 55%；
  - `sleeper_2020`：峰值 ≥ 第 8 周；峰值 ≥ 2.5×W1；W26 ≥ 30% 峰值；累计 ≥ 1.3× 无慢热版；
  - `sleeper_noTrait_2020`：峰值 4–10 周且早于慢热型；
  - `fanbase_spike_2020`：峰值首周；W2/W1 0.40–0.62；累计/W1 3.0–5.0×；W13 ≤ 12% W1；
  - `viral_new_2020`：峰值 3–6 周；峰值 ≥ 1.8×W1；W13 ≤ 75% 峰值且 W26 ≤ 20% 峰值；累计 1–3M；
  - `radio_slowburn_1995`：峰值 6–14 周；峰值 ≥ 1.5×W1；W1 ≤ 10% 累计；累计 ≤ 上限；W26 ≥ 10% 峰值；
  - `ordinary_star_2008`：峰值 ≤ 2 周；W2/W1 0.42–0.62；累计 1.2–2.5M。
- `salescal --assert`（14 年默认 + 全量）：**PASS**（量级、前 20 周单周跌幅 ≤ 56%、第 13 周 > 0、峰值前 4 周、累计 ≤ 2×上限、电台时代海外实体/2004 过渡/流媒体份额）。
- 全量快测：**82/82 PASS**（含新增 `r1004test` 18 项）。
- 长测三项全 PASS，Anomalies 均为 none：
  - `longtest 1990 40 390`（至 2030 年）：Coverage 195/195，无异常；电台 r42 覆盖 `releasesWithRadio 83 / totalVisits 1728 / activeStationsNow 103`；存档体积仍以 releases 14.21MB / charts 13.06MB 为主；
  - `longtest 1958 35 389 partial`（至 1993 年）：LONG TEST PASS，无异常；
  - `autolong 1995 15 395`（至 2010 年）：AUTO LONG PASS，15 年归档 / 12 张自动专辑 / 12 首自动预热单曲 / 12 首自动单曲 / 24 场巡演全完成，无异常。
- UI 审计（Electron 真机巡检，console errors 0）：主巡检 **42/42 PASS**（含 r100.4 规则条文案与 r100.3 百点制 / k/m 显示）、电台 **5/5 PASS**、流媒体 **4/4 PASS**。
- 构建：`tsc --noEmit` 通过；`vite build` 产物 `dist/index.html`（1.13 kB）、`dist/assets/index-DSezoZRZ.js` **3,256,380 B**（SHA-256 `3ABE6F2F7E2D2696DD6F5FBA08CBEE86481AB922245FD73F932557A5110F0027`，内含 r100.4 规则条与 `singlelife` 逻辑）、`dist/assets/index-8crnGPvh.css` **139,452 B**（SHA-256 `975FDB203A98D0B099EB5AB92BA9DE02C1A7344B4991667E7CFEA5104CD0CF95`）、`dist/sw.js` 不变（SHA-256 `FAFD64EAC21F5EC07DA484BF18B712C5B32AB751735546DBF90EE62415335A2F`，`encore-shell-v100`）；`index.html` SHA-256 `2E933E9EBAFDAEFD6746117EA64DB09D09421DEDB97FCBA029D43DE757E6D3A3`。`dist` 已同步 `ios/App/App/public/`（JS / CSS / index / sw 哈希逐一相同，删除旧 `index-hXLASuVc.js`）。Pages 在线校验与手动 iOS 未签名 IPA 记录见 §6。

## 5. 代码地图与兼容性

- `src/game/singlelife.ts`（新）：年代留存、次周回落、慢热爬坡、病毒爬坡、粉丝空降、目录长尾衰减。
- `src/game/releases.ts`：单曲 `decay` 改用 `lifeInfo.mult`；流媒体 `tail` 乘 `singleTailAgeMult`；慢热型电台 momentum 速度 0.36→0.16、`target +0.06`；慢热型首周不再重复 ×0.88；慢热型热度留存 +0.05 与听腻折减减半。
- `src/game/global.ts`：`SINGLE_RADIO_ERA_MULT` 2004 年海外倍率上调（英 4.2 / 欧 3.9 / 日 4.6 / 拉美 2.4 / 澳新 3.0 / 韩 1.8）。
- `scripts/salescal-archetypes.ts`：`viral_new_2020` 去除 `slowburn`；新增 heat/radio/streams 记录与 `--assert`。
- `scripts/r1004test.ts`（新）：18 项单元校验。
- `src/ui/Menu.tsx` / `README.md`：新增 r100.4 规则条与说明。
- **兼容性**：旧存档无需迁移——生命周期由周龄/作品/艺人与年代纯函数计算，不写入存档新字段；真实游戏中的歌曲会立即按新曲线演化（大热单曲峰值后移、普通单曲/粉丝向/普通顶流单曲更快回落、慢热型后置见顶）。市场上限、自然饱和、等效销量与 Hot 100 点数权重均未改；AI 对手单曲仍沿原有简化模型，不影响玩家发行与榜单规则。

## 6. 交付记录（r100.4）

- **版本**：保持 **1.100.0 (100)** / 页脚 `r100` / Service Worker `encore-shell-v100`（同轮不升版本号）。
- **本地验证**：`tsc --noEmit` 通过；`r1004test` **18/18 PASS**；`salescal-archetypes --assert` **PASS**；`salescal --assert` **PASS**；全量快测 **82/82 PASS**；长测三项（`longtest 1990 40 390` Coverage 195/195、`longtest 1958 35 389 partial`、`autolong 1995 15 395`）全 PASS，Anomalies none；Electron UI 审计主巡检 **42/42**、电台 **5/5**、流媒体 **4/4**（console errors 0）。
- **构建产物**：`dist/assets/index-DSezoZRZ.js` 3,256,380 B（SHA-256 `3ABE6F2F7E2D2696DD6F5FBA08CBEE86481AB922245FD73F932557A5110F0027`）+ `dist/assets/index-8crnGPvh.css` 139,452 B（SHA-256 `975FDB203A98D0B099EB5AB92BA9DE02C1A7344B4991667E7CFEA5104CD0CF95`），已同步 `ios/App/App/public/`（哈希一致）。
- **远端交付**：r100.4 代码已推送远端 `main` **`9146c41d8b98f78bbb27c11c0f60a8c0100470a8`**（tree `94cc373b831dd9b616f90da538b0f53c5a152cda`，本地 `84171ae` 同树）。
- **Pages 在线校验**：Deploy Pages run **51951921074** success；线上 `index.html` 引用 `assets/index-DSezoZRZ.js` + `assets/index-8crnGPvh.css`；`sw.js` 含 `encore-shell-v100` 且旧 `encore-shell-v99` 已移除；线上 JS 200 / **3,256,380 B**、CSS 200 / **139,452 B**，SHA-256 与本地 `dist` 完全一致；bundle 内 **188/188** 项 r100.4 + 既有规则文案检查全部 PASS（含 `r100.4 单曲原型生命周期`、`singlelife.ts`、`0.985^周`、`docs/R100_SALES_ARCHETYPES.md`）。
- **iOS 未签名 IPA**：push 自动触发的 `macos-26` run 51951921193 与一份重复 dispatch run 51951946914 已取消；手动 `workflow_dispatch`（`inputs: { runner: 'macos-15-intel' }`）run **51951944364** success：
  - 产物：`release/Encore-unsigned-ipa-r1004/Encore-unsigned.ipa` **38,948,634 B**，SHA-256 **`8E8998E4E57569CC051335E24E87F837CB5BDFE65423A31B80594FF67BCB168A`**；`release/Encore-unsigned-ipa-r1004.zip` **38,948,994 B**，SHA-256 **`05C61A0FC2209F7794943116FC997C1BCBBAF3596550B168C2C4200C9F2FCBEF`**（artifact `Encore-unsigned-ipa` id `17913970687`）。
  - 包体校验：IPA 58 条目 / 解压 42,527,846 B；`Payload/App.app/Info.plist` → `com.encore.labelgame`、`1.100.0` (100)、`MinimumOSVersion 16.0`；`public/index.html` 引用 `assets/index-DSezoZRZ.js` + `assets/index-8crnGPvh.css`，`public/sw.js` 为 `encore-shell-v100`；JS / CSS / `index.html` / `sw.js` 哈希与本地 `dist` 及 `ios/App/App/public` 完全一致；包内 bundle **188/188** 项 r100.4 + 既有规则文案检查 PASS。
- **收尾文档提交**：本交付记录回填后以 `[skip ci]` 推送文档提交。
