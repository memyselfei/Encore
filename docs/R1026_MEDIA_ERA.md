# r1026：年代媒介写实门禁（MV / 流媒体 / 脏标）

> 对应反馈：50 年代没有 MV、也没有流媒体；有些歌录制时是洁净版，发行阶段才出脏标/双版本。所有门禁对玩家、对手、本地乐坛同一份口径。

---

## 一、真实时间线锚点（年份粒度）

### MV / 宣传短片
- **1958–1964**：电视综艺、剧场表演、点唱机画面为主，没有商业宣传短片（MV）概念。
- **1965–1974**：Beatles / Monkees 式低预算宣传短片萌芽，只能拍 1 档 DIY 式 clip。
- **1975–1980**：Bohemian Rhapsody 式标准 promo clip（1–2 档）。
- **1981 MTV 开播**：完整 MV 时代，1–4 档全部解锁。
- **2005**：YouTube 时代，歌词版先导（lyric video）才成为常规打法。

### 流媒体
- **2013**：流媒体播放计入 Hot 100；此前没有音频/视频流媒体结算。MV 点击在 2013 前只按电视/影院放映曝光给小量级代理值，不计入视频流媒体总量。

### 脏标 / 版本
- **1985**：PMRC 听证后 RIAA 启用脏标雏形；此前没有「脏标版」商业概念，一律按洁净版。
- **1985–1989**：只能洁净 / 脏标单版本，无双版本。
- **1990**：黑白 Parental Advisory 贴纸标准化，双版本开放。
- 录制阶段选洁净版、发行阶段再出脏标/双版本是允许的（电台剪辑版 / 双版本发行），但仍受上面年代门禁约束。

---

## 二、改动落点

### 1. 新增统一门禁模块 `src/game/mediaera.ts`
- 常量：`STREAMING_FROM_YEAR=2013`、`MV_CLIP_FROM_YEAR=1965`、`MV_STANDARD_FROM_YEAR=1975`、`MTV_MV_FROM_YEAR=1981`、`LYRIC_VIDEO_FROM_YEAR=2005`、`EXPLICIT_STICKER_FROM_YEAR=1985`、`EXPLICIT_STANDARD_YEAR=1990`。
- 导出函数：`streamingAvailable(year)`、`mvAvailableTiers(year)`、`clampMvTier(year, tier)`、`mvBlocker(year, kind)`、`explicitAllowedLevels(year)`、`normalizeExplicitLevel(level, year)`。
- 被年代门禁排除的脏标级别一律回落 `clean`；超档 MV 档位压到当年允许的最高档；无 MV 年代返回 `null`。

### 2. 发行结算与衍生作品（`releases.ts` / `releaseextras.ts`）
- 单曲、专辑、特别版本、豪华版衍生混音单曲、精选集、厂牌合集、混音专辑：流媒体开关按 `streamingAvailable(year)` 强制门禁；发行阶段脏标级别经 `normalizeExplicitLevel` 归一化。
- 预拍 MV 计划在无 MV 年代整体丢弃；有 MV 年代按当年档位裁剪。
- 单曲歌词版先导 / 正式 MV / 曲目补拍在门禁年代直接返回拦截错误；超档档位被裁剪。
- 2013 前 MV 点击按电视/影院放映曝光给小量级代理值，不再套用 25 万流媒体地板；2013 前 MV 播放不计入 `totalVideoStreams`（视频流媒体总量）。
- 混音专辑流媒体开关与脏标级别同步走年代门禁。

### 3. 界面（`ReleaseParts.tsx` / `WorkExtras.tsx` / `wizards.tsx`）
- 发行向导：流媒体勾选框在 2013 前禁用并标注；歌词尺度 Seg 只保留当年允许的级别，附年代说明；MV 预拍区按当年档位过滤，无 MV 年代只显示年代说明。
- 作品运营面板：歌词版先导、正式 MV、专辑曲目补拍按钮在门禁年代禁用并显示拦截原因；档位选项按当年可用档位过滤。
- 制作企划向导：录制阶段脏标选项按年代门禁过滤，提交时再次归一化。

### 4. 既有年代门禁保持不变
- MV 渠道（`mv` 频道）仍由 `eras.ts` 的 `from: 1981` 控制；YouTube 买播放、流媒体套利等冲榜工具仍由各自 `fromYear` 门禁。
- 数字单曲/数字专辑、官网 D2C、特典商法等既有年代口径未改动。

---

## 三、验证

- 类型检查：`npx tsc --noEmit` 通过。
- 新增测试：`scripts/r1026test.ts`（33 PASS / 0 FAIL），覆盖流媒体、MV 档位、档位裁剪、拦截原因、脏标级别时间线与归一化回落。
- 回归通过：`r1025test`（18/0）、`r1024test`、`r1023test`、`r1022test`、`r1021test`、`r1020test`、`r96test`、`realismtest`、`palatetest`。
- 本地 Web 构建：`npm run build:ipad` 成功。

## 四、已知边界

- 1965–1974 的「宣传短片」与 1975–1980 的「标准 promo clip」在游戏内用档位 1 / 1–2 区分，不还原具体影像风格；歌词版先导的视觉差异仍由档位 1–3 表达。
- 脏标在 1985 前一律按洁净版处理，不区分「歌词冒犯但无贴纸」的历史个案；电台剪辑版作为双版本里的洁净侧处理。
