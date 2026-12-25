# r92 · 规则精度再校准：Billboard 2027 专辑 SEA 原文精确值 · 格莱美 8 位通类提名与资格口径

> 金曲年代 ENCORE 1.92.0 (92) · 2026-12-25  
> 用户要求：「再完成深度学习和完整优化一遍」。

---

## 一、深度学习来源（2026-12-25 检索）

- Billboard（2026-11-09）*Billboard Charts to Update Methodology in 2027…* / Music Business Worldwide / The New York Times / Complex：2027-01-16 榜期起，**1 专辑消费单位 = 1,000 付费订阅点播流 或 1,500 广告支持 / 官方视频流**（此前为 1,000 / 2,500）；付费:广告流权重由 1:2.5 收窄为 **1:1.5**；YouTube 恢复报送；TEA 仍 10 首数字单曲 = 1 张。
- Recording Academy **69th GRAMMY Awards Rulebook**（2026-06-11）与 *5 Reasons… / What's The Difference? GRAMMY Album Vs. Record Of The Year*、Grammy FAQ、Billboard 2026-06-16 规则更新报道：
  - 专辑定义：**至少 5 首不同曲目且总时长 ≥15 分钟，或总时长 ≥30 分钟（不限曲目数）**；
  - **最佳新人**：最低作品量 **五首单曲 / 曲目或一张专辑**；同一艺人最多可报名 **4 次**（2027 起由 3 次提高）；此前未获格莱美提名 / 未在前一资格年完成突破；
  - 格莱美通类提名数：自 **第 61 届（2019）** 起由 5 位扩至 **8 位**（年度专辑 / 年度制作 / 年度歌曲 / 最佳新人；此前资料见 Recording Academy 61st GRAMMYs 公告与 Britannica 条目）；
  - 2027 起专辑「新录制内容」门槛由 75% 降至 **66%**（游戏文本说明保留，玩法不追踪录制日期，不强制过滤）；2027 新增 5 个类别已在 r93 实装（见 `docs/R93_GRAMMY_2027_CATEGORIES.md`）。
- Spotify / CRB / Billboard 2025–2026 复核：Spotify 1,000 流年门槛、CRB Phonorecords IV 机械权池（2027 15.35%）、Hot 100 2026/2027 折算已在 r70/r74/r64/r67 实现，本轮复核无口径漂移。

---

## 二、发现的问题与修复

### 1. Billboard 2027 专辑 SEA 错用约数 1,100 / 1,650

**问题**：r67 在实现 2027 规则时写成 `paid / 1100 + (ad + video) / 1650`（源码注释称「约付费 1100 / 广告与视频 1650」，`marketplays.ts` 研究资料也写「约 1,100 / 1,650」）。但 Billboard 2026-11-09 公告原文明确：**1,000 paid / 1,500 ad-supported**——约数把专辑 SEA 门槛抬高了 10%，导致 2027+ 专辑榜消费量与排名系统性偏低。

**修复**（`src/game/eras.ts`）：
- `albumSeaUnits(year >= 2027)`：`s.paid / 1000 + (s.ad + s.video) / 1500`（官方视频与广告支持流同权，YouTube 2027 回归）。
- `albumRuleNoteFor(2027+)` 与 `sim.ts` 年度规则文案：改为「付费流 1000 次 / 广告与视频流 1500 次 = 1 张」。
- 同步更新 `marketplays.ts` 规则百科 / 研究资料、`Charts.tsx` 历年 SEA 速查、`Menu.tsx` 规则百科、`docs/R64_REALISM_AWARDS_RADIO.md`、`docs/R67_CHART_RULES_RIAA.md`、`README.md`。
- Hot 100 2027 折算（付费 100 / 广告 150 / 视频 150 / 程序化被动 250）复核无误，不改；2026 规则（1000/2500、不计视频）不改。

### 2. 格莱美四大通类提名仍固定 5 位（真实为 2019 起 8 位）

**修复**（`src/game/awards.ts`）：
- 新增 `grammyGeneralNomineeCount(year)`：`year >= 2019 ? 8 : 5`（第 61 届 2019 起四大通类扩至 8 位）。
- 年度专辑 / 年度制作 / 年度歌曲 / 最佳新人调用 `rankAndNominate(..., gNomN)`；流派艺人、VMA、AMA 仍 5 位。
- 长名单仍每类最多 10 位：2019+ 通类提名取前 8，第 9–10 名为遗珠 snubs。
- 工作台提名卡片由 `slice(0, 5)` 改为 `slice(0, 8)`；长名单 / 提名卡片、论坛长名单楼 / 提名楼、颁奖礼提示、规则百科文案改为「5 位（格莱美四大通类自 2019 起 8 位）」。

### 3. 年度专辑「至少 6 首曲目」与官方格式规则不符

**问题**：r83 为学院派苛刻化，把年度专辑资格写成 `trackCount >= 6`。真实规则不是曲目数一刀切，而是 **5 首 + 15 分钟，或 30 分钟不限曲目**——5 首长 EP 与 3 首长篇专辑都可能是合法专辑，6 首短曲反而可能不足 15 分钟。

**修复**：
- 新增 `grammyAlbumFormatOk(trackCount?, durationSec?)`：`(n >= 5 && dur >= 900) || dur >= 1800`；缺失时长按每首约 200 秒估算；旧存档 / 对手无曲目元数据时按合格标准专辑处理（兼容）。
- `Cand` 新增 `durationSec`：玩家专辑从企划曲目真实 `durationSec` 求和（无企划时退回 `release.totalDurationSec` / 曲目数估算）；候选采集（年榜累计与当年未上榜作品）两处都写入。
- 年度专辑过滤条件改用 `grammyAlbumFormatOk(c.trackCount, c.durationSec)`；资格说明同步更新。

### 4. 最佳新人「必须当年首次发行」过严

**问题**：旧逻辑 `firstReleaseYear === year` 会排除「前两年先发了几首单曲、今年才凭新作突破」的艺人——现实里这是最佳新人最常见路径（规则只限制同一艺人最多报名 4 次、此前未获提名、最低 5 首单曲/tracks 或 1 张专辑）。

**修复**：
- 新增 `grammyBnaWindowOk(debutYear, year)`（`year − debutYear ∈ [0, 3]`，对应 4 个资格年）与 `grammyBnaBodyOk(albumCount, singleCount, trackCount)`（≥1 张合格专辑或累计 ≥5 首单曲 / 曲目）。
- `collectCandidates` 新增按艺人的作品量统计：累计已发行单曲数、专辑曲目数、合格专辑数（按 `grammyAlbumFormatOk`）；玩家艺人满足「近 4 年首次发行 + 此前未获格莱美提名 + 最低作品量」即可进入最佳新人候选；对手艺人按 `debutYear` 近 4 年判定。
- 资格说明更新为「当年有正式发行、此前未获提名；首次发行在近 4 个资格年内（对应最多可报名 4 次）；至少 1 张合格专辑或累计 5 首单曲 / 曲目」。
- 旧存档艺人无 `history` 缺失字段时按 0 次提名安全处理；`debutYear` 仍由 `s.releases` 计算（不含特别版 / DVD）。

---

## 三、变更文件

- `src/game/eras.ts`：`albumSeaUnits` 2027+ 1000/1500；`albumRuleNoteFor` 2027 文案。
- `src/game/awards.ts`：`grammyGeneralNomineeCount` / `grammyAlbumFormatOk` / `grammyBnaWindowOk` / `grammyBnaBodyOk` / `releaseAlbumDurationSec`；`Cand.durationSec`；年度专辑格式过滤；最佳新人资格重写；通类提名数；资格说明与长名单新闻。
- `src/game/sim.ts`、`src/game/marketplays.ts`、`src/game/community.ts`、`src/game/types.ts`、`src/game/releases.ts`：2027 SEA 文案、研究资料、提名 5/8 位文案与注释。
- `src/ui/Menu.tsx`、`src/ui/pages/Charts.tsx`、`src/ui/pages/Dashboard.tsx`、`src/App.tsx`：规则百科 r92 块、SEA 速查、提名展示（最多 8 位）与文案。
- `README.md`、`docs/IPAD_SIDELOAD.md`、`docs/R64_REALISM_AWARDS_RADIO.md`、`docs/R67_CHART_RULES_RIAA.md`、本文件；`public/sw.js` v92；`ios/.../project.pbxproj` 1.92.0 (92)；`src/App.tsx` 页脚 r92。
- 测试：新增 `scripts/r92test.ts`（9 项）；更新 `scripts/r64test.ts`、`scripts/r65test.ts`、`scripts/r67test.ts` 预期（2027 SEA 精确值、2020 年通类 8 位提名）。

---

## 四、验证记录

- 本地验证：
  - `tsc --noEmit` 通过；全部快测 **74 / 74 PASS**（新增 `r92test` 9 项：2027 SEA 精确值 / 2027 说明文案、通类 5→8、年度专辑格式纯函数与动态提名、最佳新人资格纯函数与动态提名；`r64test` 52 项、`r65test` 17 项、`r67test` 26 项按新规更新后全部通过；其余 r52–r91 全部回归）。
  - 三项长测全部 PASS（`longtest 1990 40 390`：Coverage 195/195、Anomalies none；`longtest 1958 35 389 partial` PASS；`autolong 1995 15 395` PASS）。
  - 构建 `vite build` 通过：`index-CPOH8yG7.js`（3,112,742 B）/ `index-8crnGPvh.css`（139,452 B）；Windows 打包 `release/Encore-win32-x64`：**209 文件 / 2099.1 MB**。
  - UI 巡检（`audit-r92-ui.cjs`）：**40 / 40 PASS**、console 0 error（规则百科含 r92 条目，榜单规则弹窗 2027 付费 1000 / 广告与视频 1500 已校验；r89–r91 全部检查保持通过）。iPad 适配巡检（`audit-r92-adapt.cjs`）：**ERRORS 0**。
  - exe CDP 冒烟通过：`./assets/index-CPOH8yG7.js`、`hasR92Copy=true`、`hasR91Copy=true`、`hasR90Copy=true`、`hasR89Copy..R52Copy=true`、`swV92=true`、`versionOk=true`（页脚 r92）、Electron IPC 存档正常。
- 上线与 CI：
  - 主体提交 `b13517d`（r92：2027 专辑 SEA 精确校准 + 格莱美 8 位通类提名 + 年度专辑格式 / 最佳新人资格），`main` 已同步。
  - GitHub Actions：Pages `51751647742` **success**；推送触发的自动 iOS `51751647802` 已取消；手动 iOS（`workflow_dispatch`，`macos-15-intel`）`51751682603` **success**。
  - 线上校验 `check-online-r92.cjs` **95 / 95 PASS**：线上 `assets/index-CPOH8yG7.js` 3,112,742 B / `assets/index-8crnGPvh.css` 139,452 B 与本地逐字节一致；`sw.js` 为 `encore-shell-v92`（旧 v91 已清除）。
  - IPA：`release/Encore-unsigned-ipa-r92/Encore-unsigned.ipa`，**38,897,013 B**，SHA256 `7385938B2AE3F98204A43D6D1D649DBF1073795A5FE162D4E5D2067F7100485D`；`1.92.0 (92)`，包内 r92 文案检查 **92 / 92 PASS**，包内 assets 与本地 `dist` / `ios/App/App/public` 逐字节一致。
