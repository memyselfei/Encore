# r97 · 专辑曲目成绩表：RYM 式 5 分制用户评分 + 曲目时长随年代变化

> 金曲年代 ENCORE 1.97.0 (97) · 2026-12-25  
> 用户要求：曲目表的「近期走势」列删掉，换成 RYM 标法的用户评分（满分 5 分、两位小数，如 3.06）；曲目时长根据时代变化。

## 一、改动

### 1. 专辑曲目表：近期走势 → RYM 式 5 分制用户评分
- `era.ts` `albumTrackChartRows` 新增 `userScore5`；`Work.tsx` 表头删除「近期走势」，新增右对齐「用户评分（5 分制）」列，显示 `★ 3.73 / 5`（两位小数，满分 5.00）。
- 计算：以专辑用户评分 `review.userScore`（1–9.9 换算 0.50–4.95）为基准，按每首歌综合质量（`quality × 0.55 + hook × 0.45`）相对专辑均值的差值 ±2.2 分换算；无专辑评分时用 `0.7 + 综合/100 × 3.8` 映射；范围钳制 0.50–5.00，四舍五入两位小数。仅展示，不影响榜单点数。
- 保留列：曲目、身份（正式单曲 / 📈 自行入榜 / 未入榜）、本周在榜、最高名次、在榜周数、用户评分（5 分制）。

### 2. 曲目时长随年代变化
- 现实规律：1950s 45 转单曲通常 2:00–2:30；1960s 流行单曲 ~2:30；1970s 专辑曲目走向 3:30–4:00；1980s 12" 混音与专辑曲目 4:00+；1990s CD 时代单曲平均最长（约 4:00–4:30，CD 容量可放 60–75 分钟）；2000s 数字下载略回落；2010s 流媒体稳定在 ~3:30；2020s 短视频 / 流媒体时代单曲明显缩短到约 2:30–3:10。
- 实现：`eras.ts` `TRACK_DURATION_ERA`（1950 138s → 1970 190s → 1980 225s → 1990 250s → 2000 235s → 2010 225s → 2015 208s → 2020 185s → 2040 180s）与 `rollTrackDuration(rng, year, genre, { single, filler })`：流行 / 嘻哈 / R&B / K-Pop ×0.94，摇滚 / 金属 / 古典 / 爵士 / 电子 ×1.10，filler ×0.82，单曲 ×0.94，随机 ×0.76–1.24，单曲钳制 90–420s、专辑曲目 90–600s。
- 接入：`projects.ts` 录歌 `rollProjectTrack`、filler 量产、`actions.ts` AI 单曲、`units.ts` 小分队单曲、`livealbum.ts` 现场新歌；影响专辑总时长、多碟认证（>80 分钟 2CD 等）与格莱美年度专辑格式门槛（≥5 首且 ≥15 分钟，或 ≥30 分钟），以及格莱美 2027 年新录制内容时长门槛的底层数据。

### 3. 名气≠专辑销量校准
- 现实：Britney Spears 后期（Blackout / Femme Fatale / Britney Jean / Glory）知名度仍高，但死忠购专盘萎缩、专辑销量明显下滑；名气（大众认知）与买专辑的粉丝盘不是一回事。
- 实现：专辑实销公式中知名度指数 `compFameIdx` 0.82 → **0.58**、死忠盘指数 `diehardIdx` 0.30 → **0.45**，并新增 `albumLegacyFadeMult(artist)`：30/34/42 岁以上且死忠占比低于 22%/18%/14% 的后期大牌专辑实销分别 ×0.88 / ×0.80 / ×0.70；年轻新星或死忠占比高的大牌不折减。

## 二、测试与文件

- `scripts/r97test.ts`（5 项）：RYM 5 分制两位小数 / 范围 / 排序（3.73 / 3.40 / 3.07）；无专辑评分回退；曲目时长年代均值（1955 < 1975 < 1995 且 2020 < 1995，2020 约 3:00）；1955/2020 单曲上限、曲风长短与 filler 更短；名气≠专辑销量折减（后期低死忠 ×0.80 / ×0.70，强死忠 / 新星不折减）。
- 文件：`src/game/era.ts`、`src/game/eras.ts`、`src/game/projects.ts`、`src/game/actions.ts`、`src/game/units.ts`、`src/game/livealbum.ts`、`src/game/releases.ts`、`src/ui/pages/Work.tsx`、`src/ui/Menu.tsx`、`README.md`、`docs/IPAD_SIDELOAD.md`、`public/sw.js` v97、`src/App.tsx` 页脚 r97、`ios/.../project.pbxproj` 1.97.0 (97)。

## 三、验证记录

- 本地验证：
  - `tsc --noEmit` 通过；快测 **79 / 79 PASS**（新增 `r97test` 5 项；r52–r96 全部回归通过）。
  - 三项长测全部 PASS（`longtest 1990 40 390` PASS、`longtest 1958 35 389 partial` PASS、`autolong 1995 15 395` AUTO LONG PASS）。
  - 构建 `vite build` 通过：`index-CPycR1dx.js`（3,173,350 B）/ `index-8crnGPvh.css`（139,452 B）；Windows 打包 `release/Encore-win32-x64`：**209 文件 / 2099.2 MB**。
  - UI 巡检（`audit-r97-ui.cjs`）：**40 / 40 PASS**、console 0 error（规则百科含 r97 RYM 评分 / 曲目时长年代变化 / 名气≠专辑销量）；iPad 适配巡检（`audit-r97-adapt.cjs`）：**ERRORS 0**。
  - exe CDP 冒烟通过：`./assets/index-CPycR1dx.js`、`hasR97Copy=true`、`swV97=true`、`versionOk=true`（页脚 r97）、Electron IPC 存档正常。
- 上线与 CI：待发布后回填。
