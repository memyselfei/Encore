# r100.3 — Hot 100 点数百点制（Talk of the Charts 口径）与 K/M 紧凑单位

> 版本仍为 **1.100.0 (100)**，页脚 `r100`，Service Worker `encore-shell-v100`（同轮不升版本号）。
> 本轮只修正点数量级与显示单位，**不改变各分项相对权重、不改销量/电台/流媒体的历史折算除数本身**：所有分项按 Billboard 原始公式算出后再整体 × `1/150`。

## 1. 问题依据：@talkofthecharts 周榜截图

参考 @talkofthecharts 的 Hot 100 点数表（2026 年周榜）：

| 名次 | 点数 | Sales | Streams | Airplay | Units |
|---|---|---|---|---|---|
| #1 | 290 | 9.5k | 23.7m | 54.8m | 203.0k |
| #2 | 179 | … | … | … | … |

对照旧版游戏内点数（典型冠军周 3–5 万点、`35,420` 这类整数），量级相差约 150 倍。r100.3 将所有 Hot 100 点数整体归一至 **Talk of the Charts 百点制**：典型冠军约 **200–450 点**，2023 约 **306 点**、2026 约 **277 点**；同时引入小写 `k/m/b` 紧凑单位（`9.5k`、`23.7m`、`203.0k`）。

## 2. 换算规则（单一缩放因子）

`src/game/eras.ts`：

```ts
export const HOT100_POINT_SCALE = 1 / 150;
```

- `conversionRows(year)`：每个分项 `coefficient` 与 `refPoints` 整体乘 `HOT100_POINT_SCALE`（原始除数 `salesDiv` / `airDiv` / 流媒体权重除数保持不变）。
- `streamPointsFor(streamsWeighted, year)`：先求原始加权流媒体点数，再 × `HOT100_POINT_SCALE`。
- `buildPointsBreakdown(metrics, year)`：电台 `1e6 × scale / divisor`、点唱机 `1e6 × scale / jd`、TEA 等全部走已缩放后的 coefficient；分项 `points` 求和严格等于总分（误差 < 0.01）。
- `charts.ts`：专辑曲目自行入榜的 TEA 点数 `teaSales / salesDiv × HOT100_POINT_SCALE`；`metricsForRivalSingle` / `rivals.ts` 通过 `refPointScale` 自动使用缩放后的参考冠军点数。
- `refPointScale(year)`：由缩放后的 `conversionRows` 自动求和，无需单独维护。

### 参考冠军点数（`refPointScale`，缩放后）

| 年份 | 点数 | 年份 | 点数 | 年份 | 点数 |
|---|---|---|---|---|---|
| 1958 | ≈458 | 1964 | ≈578 | 1972 | ≈524 |
| 1984 | ≈424 | 1995 | ≈375 | 1999 | ≈190 |
| 2004 | ≈119 | 2008 | ≈517 | 2012 | ≈511 |
| 2016 | ≈587 | 2020 | ≈425 | 2023 | ≈306 |
| 2026 | ≈277 | | | | |

## 3. 补位与社区评分同步

- `src/game/chartfill.ts`：真实歌曲不足 100 首时的虚构补位单曲地板由旧 `Math.max(400, refPointScale × 0.22)` 改为 `Math.max(3, refPointScale(year) × 0.22)`（约 3–127 点，与真实尾部署名同一量级）；专辑榜仍按消费量张数（`Math.max(400, refs.album × 0.22)`，单位是张不是点数）。
- `src/game/community.ts`：社区官方榜评分公式 `log10(1 + points × 150)`，还原缩放前的对数自量级，保持社区榜排序与历史行为一致。

## 4. 格式化：`fmtCompact` 与 `fmtPoints`

`src/game/format.ts`：

```ts
export function fmtCompact(n: number, digits = 1): string {
  // ≥1e9 → b、≥1e6 → m、≥1e3 → k（小写、1 位小数）；<1,000 取整
}
export function fmtPoints(n: number): string {
  // <1,000 → 整数（290 → "290"）；≥1,000 → fmtCompact（1234.6 → "1.2k"）
}
```

示例：

| 原值 | 显示 |
|---|---|
| 290 | `290` |
| 999 | `999` |
| 1234.6 | `1.2k` |
| 9500 | `9.5k` |
| 23700000 | `23.7m` |
| 203000 | `203.0k` |
| 2912000 | `2.9m` |
| 0 / NaN | `0` |

`src/ui/components.tsx` 导出 `fmtCompact`，`fmtStreams` 改为 `fmtCompact(n, 1)`（不再使用万/亿）。周榜表格、条目详情、作品页周度明细、发行档案的本周指标、流媒体、海外销量与等效销量均改用小写 `k/m/b`；电台听众以 `54.8m` 形式显示。

## 5. 修改文件清单

- `src/game/eras.ts`：`HOT100_POINT_SCALE`、`conversionRows`、`streamPointsFor`、`buildPointsBreakdown`、`refPointScale`。
- `src/game/charts.ts`：TEA 自行入榜点数 × scale；热点/对手指标沿用参考点数。
- `src/game/chartfill.ts`：单曲补位地板按百点制。
- `src/game/community.ts`：社区评分 log10 还原 ×150。
- `src/game/format.ts`：`fmtCompact`、`fmtPoints`。
- `src/ui/components.tsx`：导出 `fmtCompact`、`fmtStreams` 改紧凑单位。
- `src/ui/pages/Charts.tsx`：周榜/详情/折算说明改用百点制与 `k/m`；表头标题、规则条、指标折算弹窗文案更新。
- `src/ui/pages/Work.tsx`：周度明细销量/等效/流媒体改紧凑单位；文案更新。
- `src/ui/ReleaseParts.tsx`：当前周指标、拆解、周度明细、海外地区明细的销量/流媒体/等效销量改紧凑单位。
- `src/ui/Menu.tsx`：新增 r100.3 规则条，更新 r100.1/r100.2 旧点数描述。

## 6. 兼容性与行为边界

- 旧存档无需迁移：数值仍为同一字段 `points`，只是量级整体 ÷150；旧版内存/展示层的 `fmtPoints` 自动按新规则输出。
- 点数门槛（`chartfill`、排行榜资格、年榜/历史榜、社区评分、奖项 `refPointScale` 归一）全部以 `refPointScale` 为比例基准；除显式修复的补位地板与社区 log10 外，其余相对判定保持原有比例。
- **未改动**：电台时代（1999–2004）折算/上限、流媒体权重分档、2026/2027 新规、自然饱和曲线、专辑销量口径。

## 7. 验证

- `tsc --noEmit` 通过。
- 快速测试 **81/81 PASS**（含 `r100pointstest` 25 项、`r100test` 22 项、`r1002test` 21 项；`r30test` / `r42test` / `r71test` / `r72test` 旧断言同步与测试前置状态修正）。
- `salescal --assert`：默认 14 年 + 额外 19 年全部 PASS。
- 长测：`longtest 1990 40 390`、`longtest 1958 35 389 partial`、`autolong 1995 15 395`。
- UI 审计：主巡检 42/42、电台 5/5、流媒体 4/4（console errors 0）。

## 8. 交付记录（r100.3）

- **提交**：本地 `f4238a0` → 远端 `main` `364283eac24680614a8dd40a3cf9f9efe638a7c1`（树 `93f03818f92642db5d93f0c2d654a4f71e7e9dfd`）。
- **构建产物**：`dist/assets/index-hXLASuVc.js` **3,252,460 B**，SHA-256 `CFC9E560EDA6233A78D4F228E538090771C7B80C492B9A29599A30FACA3A6766`；`dist/assets/index-8crnGPvh.css` 139,452 B（SHA-256 前缀 `975fdb203a98d0b0`）；已同步 `ios/App/App/public/`。
- **Web PWA（GitHub Pages）**：run **51947339771** success（push 触发，head `364283ea`）；在线校验 `check-online-r1003.cjs` **178/178 PASS** —— index 引用 `assets/index-hXLASuVc.js` + `assets/index-8crnGPvh.css`，sw.js 含 `encore-shell-v100` 且无 `encore-shell-v99`，在线 JS/CSS 与本地 `dist` SHA-256 完全一致。
- **iOS 未签名 IPA（workflow_dispatch）**：
  - 首次 `macos-26` run 51947494213 长时间排队后 canceled（macos-26 runner 不可用）；自动 push 触发的 run 51947339782 已取消。
  - 改用 `runner=macos-15-intel` 重跑：run **51949217534** **success**（head `364283ea`，全部 19 步成功，约 10 分钟）。
  - 产物：`release/Encore-unsigned-ipa-r1003/Encore-unsigned.ipa` **38,947,275 B**（58 个条目，解压后 42,523,926 B），SHA-256 **`CC97352DDB50719D278A7C2F81BAA1AF865E8E6E245C5DCDC719AD8C1F2B05AE`**；`release/Encore-unsigned-ipa-r1003.zip` 38,947,714 B，SHA-256 `0DED1F71548A3ECDEC60D155EEC4A6B1E86606BAF60B2C31285ABC0BCDA10815`。
  - 包内校验：`CFBundleIdentifier = com.encore.labelgame`、`CFBundleShortVersionString = 1.100.0`、`CFBundleVersion = 100`、`MinimumOSVersion = 16.0`；`Payload/App.app/public/index.html` 引用 `assets/index-hXLASuVc.js` + `assets/index-8crnGPvh.css`；sw.js `encore-shell-v100`；IPA 内 JS/CSS 与本地 `dist`、`ios/App/App/public` SHA-256 完全一致；bundle 内 r100.3 检查 **178/178 PASS**。
