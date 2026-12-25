# r96 · 嗓音状况（倒嗓）+ 全市场按年代变化销量上限 + 专辑曲目榜表明细

> 金曲年代 ENCORE 1.96.0 (96) · 2026-12-25  
> 用户要求：嗓音纳入艺人档案栏，巡演密集 / 吸毒 / 烟酒 / 作息不规律导致倒嗓，并联动演唱会与现场专辑（Whitney / Mariah 倒嗓影响卖票，Celine / Madonna 半开麦或不开麦保嗓，Britney / Beyoncé 强舞蹈下预录或半开麦）；每个市场都设销量上限、且按年代变化（不是只限日本；日本最高约 700–860 万、2000s 后半衰退）；无需电台自行入榜的专辑收录曲不列入「发行」栏，但在专辑里可以看每首在榜 / peak / 在榜情况；并自行排查稳定性问题优化。

## 一、研究来源与数值

### 1. 各市场历史销量上限与年代变化

- **美国**：Eagles《Their Greatest Hits》38–40M 认证、Michael Jackson《Thriller》34M（RIAA / Guinness / Visual Capitalist 2026）；1980–90s 为实体峰值，2000 后逐年回落 → 游戏上限曲线：2000 年 40M → 2010 22M → 2025 8M；单曲 2000 20M → 2025 12M。
- **英国**：Queen《Greatest Hits》约 7.0–7.8M（Guinness 2022 / Official Charts / Wikipedia 2026）；上限 2000 6.2M → 2025 7.8M（长期累积），单曲 2000 4M → 5M。
- **日本**：宇多田ヒカル《First Love》国内 8.6–8.7M（Oricon / RIAJ 8× Million；日本记录协会称含海外 9.91M；BestSellingAlbums 8.6M），为 1999 CD 黄金期峰值；2000s 后实体腰斩 → 游戏上限 1998 8.6M → 2001 6M → 2005 4.5M → 2008 3.2M → 2012 2.2M → 2020 2M；单曲 1998 4.5M → 2015 2.2M。市场系数 1998 .34 → 2008 .20 → 2015 .155。
- **韩国**：SEVENTEEN《FML》2023 约 6.2–6.4M（Circle / Wikipedia），实体专辑复兴；上限 2012 0.8M → 2023 6.5M；单曲 2012 3.5M → 5M。市场系数 2000 .018（2000s 低迷）→ 2023 .15。
- **欧洲（合并市场）**：上限 2000 15M → 2008 12M → 2025 8M；单曲 8M → 5M；系数 2000 .58 → 2004 .50 → 2008 .43 → 2012 .39（2010s 流媒体回稳 .40）。
- **拉丁美洲**：上限 2000 8M → 2008 5M → 2025 6M；单曲 2000 4M → 2020 5M；系数 2000 .095 → 2008 .07（实体崩）→ 2015 .11 → 2020 .14（流媒体爆发）。
- **澳新**：上限 2000 3M → 2025 2.2M；单曲 2.5M → 2M；系数 2000 .072 → 2008 .055 → 2020 .058。
- **2000s 后半整体衰退**（IFPI / Billboard 2010 / Reuters / OECD）：2004–2009 全球录制音乐销售下滑约 30%，2009 单年 −10%，美日两大市场领跌；游戏在英 / 欧 / 日 / 拉美 / 澳新 / 韩 market scale 曲线与上限曲线中体现（美国另由销量上限与原有年代折算承担）。
- 实现：`global.ts` `regionSalesCap(regionId, kind, year)`（7 市场 × 专辑 / 单曲 × 年代曲线 `evalCurve`）；`computeOverseas` 对每个地区按 `regionCumUnits` 计算剩余上限，超出部分削减 `units` 与 `streamRev`；`releases.ts` 对美国本土单曲 `rawSales` 与专辑 `pureSalesBase` 按 US 当年上限截流。

### 2. 嗓音状况（倒嗓）与保嗓

- 现实案例：Whitney Houston / Mariah Carey 后期倒嗓（高音吃力、现场与票房受损）；Celine Dion / Madonna 通过半开麦或不开麦延长生涯；Britney Spears 后期高难度舞蹈下预录 / 对口型；Beyoncé 半开麦 + 预录垫音。诱因：年龄、密集巡演、药物成瘾 / 酗酒 / 失眠 / 过劳与作息不规律。
- 实现（`src/game/vocal.ts`）：
  - `Artist.vocalCondition`（0–100，旧存档缺省按年龄 / 压力初始化）；`vocalStateInfo` 五档文案（≥80 嗓音清亮 / ≥62 状态良好 / ≥45 略有疲劳 / ≥30 倒嗓边缘 / <30 严重倒嗓）。
  - `weeklyVocalDrift`（`sim.ts` 每周调用）：年龄自然退化；巡演中全开麦 −0.42、半开麦 −0.12、对口型 −0.02、划水 0，随演出场次密度与通告叠加放大；成瘾 −0.28、酗酒 −0.20、失眠 −0.10、抑郁 / 过劳 −0.07；戒断 / 新生 +0.12；非巡演时休息 +0.28 / 长假 +0.42；<32 自动添加 `vocal_damage` 并提供手术 / 休养治疗（沿用 conditions.ts）。
  - `vocalLiveModifier`：健康全开麦 +2 分、需求 ×1.04；倒嗓全开麦 −11 分、需求 ×0.76；半开麦只扣 3 分、需求 ≥0.93（保嗓但少一点现场口碑）；预录需求 ≥0.95。已接入 `tours.ts` 预测 / 现场评分与 `livealbum.ts` 现场专辑质量（倒嗓硬唱扣 5–10 分；现场专辑标签显示「倒嗓硬唱」）。
  - 档案 UI：`ArtistModal.tsx` 增加「嗓音状况」一行（状态 / 分数 / 说明）。

### 3. 自行入榜收录曲不列入发行栏 + 专辑页每首歌在榜明细

- 自行入榜（r95）的专辑收录曲只存于 `Release.albumCutChart` 与 Hot 100 虚拟行，不创建 `Release`，因此天然不出现在「发行与打单」列表、不占正式单曲 / 打单名额。
- 新增 `era.ts` `albumTrackChartRows(s, rel)` + `Work.tsx` 专辑页「🎵 专辑曲目 Hot 100 成绩」表：每首曲目显示身份（正式单曲 / 📈 自行入榜 / 未入榜）、本周在榜（#X / Recurrent / —）、最高名次、在榜周数、近期走势（#9 → #8）与单曲页入口。

### 4. 稳定性 / 卡死排查优化

- 用户反馈安装后打开卡死：虽照片为 3DS 界面、暂不能确认与 Windows 包有关，但已对 Electron 主进程做加固（`electron/main.cjs`）：`app.disableHardwareAcceleration()` + `disable-gpu-compositing` 规避显卡驱动 / 远程桌面白屏卡死；`requestSingleInstanceLock` 防止多开抢存档；`ready-to-show` 5 秒兜底强制显示；`unresponsive` / `render-process-gone` / `did-fail-load` 自动重载（最多 3 次，成功后清零）。打包后 CDP 冒烟验证启动与存档正常。

## 二、测试与文件

- `scripts/r96test.ts`（11 项）：七大市场专辑 / 单曲上限存在且随年代变化；日本 1998 8.6M→2005 4.5M→2015 2.1M；美国 / 英国 / 韩国 / 欧洲代表值；2000s 衰退与拉美 / 韩国回弹（market scale）；嗓音缺省初始化；倒嗓诱因（全开麦 > 半开麦 > 预录；成瘾 + 酗酒 + 失眠加速；休息恢复）；<32 自动声带受损；现场评分 / 需求修正；状态文案；专辑曲目榜表明细；自行入榜不产生 Release。
- 变更：`src/game/vocal.ts`（新）、`src/game/global.ts`、`src/game/releases.ts`、`src/game/sim.ts`、`src/game/tours.ts`、`src/game/livealbum.ts`、`src/game/types.ts`、`src/game/era.ts`、`src/ui/pages/Work.tsx`、`src/ui/ArtistModal.tsx`、`src/ui/Menu.tsx`、`electron/main.cjs`、`README.md`、`docs/IPAD_SIDELOAD.md`、`public/sw.js` v96、`src/App.tsx` 页脚 r96、`ios/.../project.pbxproj` 1.96.0 (96)。

## 三、验证记录

- 本地验证：
  - `tsc --noEmit` 通过；全部快测 **78 / 78 PASS**（新增 `r96test` 11 项；r52–r95 全部回归通过）。
  - 三项长测全部 PASS（`longtest 1990 40 390` Coverage 195/195、Anomalies none；`longtest 1958 35 389 partial` PASS；`autolong 1995 15 395` AUTO LONG PASS）。
  - 构建 `vite build` 通过：`index-CWzvXcHL.js`（3,170,483 B）/ `index-8crnGPvh.css`（139,452 B）；Windows 打包 `release/Encore-win32-x64`：**209 文件 / 2099.2 MB**（含 Electron 稳定性加固）。
  - UI 巡检（`audit-r96-ui.cjs`）：**40 / 40 PASS**、console 0 error（规则百科含 r96 嗓音 / 全市场年代上限 / 专辑曲目成绩 + r95 / r94 等全部历史检查；页脚 r96）。iPad 适配巡检（`audit-r96-adapt.cjs`）：**ERRORS 0**。
  - exe CDP 冒烟通过：`./assets/index-CWzvXcHL.js`、`hasR96Copy=true`、`hasR95Copy=true`、`hasR94Copy=true`、`swV96=true`、`versionOk=true`（页脚 r96）、Electron IPC 存档正常；Electron 单实例 / 关闭硬件加速 / 自动恢复已启用。
- 上线与 CI：
  - 主体提交 `65db026`（r96 嗓音 / 全市场年代上限 / 专辑曲目成绩 / Electron 稳定性；API 推送 `77209d4`，`main` 已同步）。
  - GitHub Actions：Pages `51796532673` **success**；推送触发的自动 iOS `51796532938` 已取消；手动 iOS（`workflow_dispatch`，`macos-15-intel`）`51796571813` **success**。
  - 线上校验 `check-online-r96.cjs` **132 / 132 PASS**：线上 `assets/index-CWzvXcHL.js` 3,170,483 B / `assets/index-8crnGPvh.css` 139,452 B 与本地逐字节一致；`sw.js` 为 `encore-shell-v96`。
  - IPA：`release/Encore-unsigned-ipa-r96/Encore-unsigned.ipa`，**38,918,458 B**，SHA256 `440776EF4E1EFF2BC98081D69886E9EDB7F172CBAB7AE8F4FF691C7A598A53D8`；`1.96.0 (96)`，包内 r96 文案检查 **132 / 132 PASS**，包内 assets 与本地 `dist` / `ios/App/App/public` 逐字节一致。
