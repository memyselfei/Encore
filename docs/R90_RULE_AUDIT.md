# r90 · 规则审计与校准：Recurrent 周次级时间线 · Top 50 回榜 · 格莱美中奖率回归现实

> 金曲年代 ENCORE 1.90.0 (90) · 2026-12-25  
> 用户要求：「好，你再研究研究规则看看有什么纰漏或者需要优化的地方」「这个格莱美中率有点高了，我觉得不太现实」。

---

## 一、审计发现与修复

### 1. Billboard Recurrent：从「按整年」改为「按年内周次」精确切换

对照 Billboard 官方 Chart Legend、2025-10-22 Billboard 公告 / NPR / Talk of the Charts 规则史，发现旧实现 `recurrentRuleFor(year)` 有 4 处时间线纰漏：

| 年代 | 旧实现（整年一刀切） | r90 周次级精确规则 |
|---|---|---|
| 1991 全年 | 全年 20 周 / 低于 #20 | **第 1–47 周：无 Recurrent**；第 48 周（1991-11-30 榜期）起 20 周 / #20 |
| 1992 全年 | 全年 20 周 / 低于 #50 | 第 1–13 周：20 周 / **#40**（1992 年 1 月改）；第 14 周（春）起 20 周 / #50 |
| 2015 全年 | 旧两档（无 52 周条款） | 第 1–48 周旧两档；**第 49 周（2015-12-05 榜期）起**加入 52 周 / #25 |
| 2025 全年 | 第 1 周就启用四档新规 | 第 1–44 周仍旧两档；**第 45 周（2025-10-25 · 2026 榜期首周）起**才启用四档（20/#50、26/#25、52/#10、78/#5） |

实现：
- `recurrentRuleFor(year, week?)` 新增可选周次（省略时按第 52 周处理）；`computeWeeklyCharts`、`fillChartRows`（`fillerRecurrentBlocked(year, week, ...)`）、规则弹窗、详情页全部传具体周次。
- 仅「下滑中」歌曲触发（`points < prevPoints * 0.995`）；乡村 / Americana / 蓝草 / 洛卡比里慢磨 +10/+12 周（游戏特色）；节日单曲豁免；同年代档位全部按周次级口径统一。
- 榜单转出 / 专辑目录规则迭代循环上限从 8 轮提升至 16 轮，避免极端情况下（多首 Recurrent 同时转出 / 回榜 / 目录专辑剔除）一轮循环后残留未处理行。

### 2. Recurrent 歌曲永久禁赛 → 重新打进 Top 50 可回榜

**纰漏**：旧实现 `computeWeeklyCharts` 在候选阶段直接 `if (rel.recurrent && !rel.isHoliday) return false`，玩家单曲一旦转出就永远不能再进榜；对手单曲也 `ended=true` 永久停止。真实 Billboard（尤其 2025 新规）允许 Recurrent 歌曲在重新获得足够热度、**重新打进 Top 50** 时回榜，之后若再次下滑仍按同档位转出（Talk of the Charts / Weverse / Billboard 2025-10 说明）。

**修复**：
- 候选阶段不再排除 Recurrent 玩家单曲；在排名迭代中：Recurrent 非节日单曲若本周位列 **#51–100**（`posNow > 50`）→ 立即移出候选并保持 Recurrent；若打进 **Top 50** → 允许入榜，回写时清除 `rel.recurrent = false` / `recurrentAbsWeek = undefined`（恢复正常在榜状态）。
- 回榜周 `lastPos = null`（NEW 入场）、`weeksOnChart` 继续累计、`peak` 取历史最高。
- 对手单曲被 Recurrent 转出后仍走 `ended=true`（对手世界不再回流）；补位虚构单曲在 `fillChartRows` 中按周次级规则跳过，不再回流。

### 3. 格莱美中奖率过高：5 处写实化校准

**问题定位**：
1. `finalizeAwardsSeason` 的 `playerCampaign` 是**全厂牌布尔值**：只要玩家当年给任意一张作品做过格莱美公关，**旗下所有提名**在终审都 +1.5 分（错误）。
2. 公关在提名阶段同时给学院口碑 +6 与提名分 campaign ×0.8（= +4.8），几乎直接买下一个提名名额。
3. 对手候选学院口碑只取 `rivalRel.acclaim`（均值约 66），未体现老牌厂牌 / 资深热单艺人的学院资历；玩家精修作品口碑常年 80+，形成碾压。
4. 终审 `seed × 0.72 + acclaim × 0.28 + rng.range(-2.4, 2.4)`：首轮领跑者几乎必胜（噪声最大只 ±2.4），爆冷形同虚设；且提名分本身已含学院口碑，等于口碑被重复加权。
5. 玩家同一届可包揽 5 个格莱美类别，没有「分票 / 审美疲劳」。

**r90 修复**：
- **公关只作用于真正被公关的那首歌 / 那位艺人**：终审 `isPushedNominee(n)` 按 `nom.releaseId` 对应发行的 `awardsPushYear` 判定；艺人奖按 `artistId` 下是否存在当年被公关的发行判定。不再出现「公关一首歌，全厂牌提名一起加分」。
- **公关加成回调**：`playerReleaseAcclaim` 公关口碑 +6 → **+3**；提名分 campaign 系数 ×0.8 → **×0.5**（campaign 字段 6 → 3，总分加成 +4.8 → +1.5）；终审公关加成 +1.5 → **+0.8**。
- **对手学院资历**：`collectCandidates` 给对手候选 +0–10 学院口碑：`min(10, 厂牌档位×2 + min(4, 历史热单数×0.4) + 厂牌声望×0.025)`，让巨无霸 / 大厂资深艺人具备真实学院竞争力。
- **终审更贴近学院投票不确定性**：
  - 权重：`seed × 0.60 + acclaim × 0.40`（原 0.72 / 0.28 → 学院口碑说话）；
  - 噪声：`rng.gauss() × 2.8`（原均匀 ±2.4，标准差约 1.39 → 2.8），爆冷成为常态；
  - **同届分票 / 疲劳**：同一届已获得格莱美奖的旗下提名者，后续类别终审扣 `min(4.5, 已获旗下格莱美数 × 1.4)`，避免一家横扫全部通类。
- **实测**（`r90test` 合成 2025 五项通类全提名、玩家 75/75 对四位对手 72–74/74）：80 个种子下玩家平均获奖 **1.58 项**，全横扫 **0 次**，颗粒无收 **8 次**（10%）。
- VMA / AMA 规则不变（粉丝 / 商业人气向）；提名门槛（口碑 ≥64 / 60 / 62 等 r83 规则）不变，仅校准「提名后中奖率」。

### 4. 其它同步修正

- 规则百科 r84 代言条目注明「r89 起已取消资格 / 份数 / 品类冲突限制，详见 r89 条」，避免旧条目与新规则看起来矛盾。
- 规则弹窗与详情页 Recurrent 说明补充「被转出歌曲重新打进 Top 50 可回榜；回榜后再次下滑仍按同档位转出」。
- 补位虚构单曲 `fillerRecurrentBlocked` 与主榜同周次级口径（1991 W48 / 1992 W14 / 2015 W49 / 2025 W45）。

---

## 二、变更文件

- `src/game/charts.ts`：`recurrentRuleFor(year, week?)` 周次级时间线；Recurrent 玩家单曲 Top 50 回榜 / #51–100 拦截 / 回榜清标记；迭代上限 16；未进榜对手 lastPos 清理（r89 已加）。
- `src/game/chartfill.ts`：`fillerRecurrentBlocked(year, week, ...)` 周次级。
- `src/game/awards.ts`：公关精准作用、公关加成下调、对手学院资历、终审权重 / 高斯噪声 / 同届分票疲劳。
- `src/ui/pages/Charts.tsx`：规则弹窗与详情页传周次并更新 Recurrent 说明。
- `src/ui/Menu.tsx`、`README.md`、`docs/IPAD_SIDELOAD.md`、本文件；`public/sw.js` v90；`ios/.../project.pbxproj` 1.90.0 (90)；`src/App.tsx` 页脚 r90。
- 测试：新增 `scripts/r90test.ts`（5 项）；更新 `scripts/r89test.ts` 周次级断言。

---

## 三、验证记录

- 本地验证结果：
  - `tsc --noEmit` 通过；全部快测 **72 / 72 PASS**（新增 `r90test` 5 项：周次级 Recurrent 时间线、Top 50 回榜 / #61 拦截、格莱美五项全提名强 player 80 个种子下平均 1.58 项 / 0 横扫 / 8 次颗粒无收；`r89test` 更新周次级断言 30 项通过；`r64test` 颁奖/Recurrent 历史、`r65test` 格莱美等全部通过）。三项长测全部 PASS（`longtest 1990 40 390`：Coverage 195/195、Anomalies none；`longtest 1958 35 389 partial` PASS；`autolong 1995 15 395` PASS）。
  - 构建 `vite build` 通过：`index-vFoAeJ3A.js`（3,098,859 B）/ `index-8crnGPvh.css`（139,452 B）；Windows 打包 `release/Encore-win32-x64`：**209 文件 / 2099.1 MB**。
  - UI 巡检 **40 / 40 PASS**、console 0 error（含 r90 规则百科新增条目；r89 真实 1960 流程走势 / 对手详情 / 出榜规则继续全部通过）；iPad 适配巡检 **ERRORS 0**。
  - exe CDP 冒烟通过：`./assets/index-vFoAeJ3A.js`、`hasR90Copy=true`、`hasR89Copy=true`、`hasR87Copy..R52Copy=true`、`swV90=true`、`versionOk=true`（页脚 r90）、Electron IPC 存档正常。
- 上线与 CI：
  - 主体提交 `0c62930`（r90：Recurrent 周次级时间线 + Top 50 回榜 + 格莱美写实化），`main` 已同步。
  - GitHub Actions：Pages `51739046816` **success**；推送触发的自动 iOS `51739046781` 已取消；手动 iOS（`workflow_dispatch`）`51739088150` **success**。
  - 线上校验 `check-online-r90.cjs` **79 / 79 PASS**：线上 `assets/index-vFoAeJ3A.js` 3,098,859 B / `assets/index-8crnGPvh.css` 139,452 B 与本地逐字节一致；`sw.js` 为 `encore-shell-v90`（旧 v89 已清除）。
  - IPA：`release/Encore-unsigned-ipa-r90/Encore-unsigned.ipa`，**38,891,924 B**，SHA256 `09AD63563BA6495A664A417BDE581C26B27521AED13904EE35DDF500F7763814`；`1.90.0 (90)`，包内 r90 文案检查 **76 / 76 PASS**，包内 assets 与本地 `dist` / `ios/App/App/public` 逐字节一致。
