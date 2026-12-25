# r87 · UI 4.0 完全重设计：Midnight Studio / Daylight Studio + Chart Data 彩色单曲榜

> 金曲年代 ENCORE 1.87.0 (87) · 2026-12-25  
> 用户要求：「整个 UI，包括左边上面那个栏，全部重做；但是内容不能动；单曲榜要有这个界面（@talkofthecharts / ATRL Chart Data 风格彩色周榜表）」。

---

## 一、设计目标

- **完全告别 r52–r86 的复古羊皮纸 / 印刷卡片 / 深棕侧栏风**，改为面向流媒体时代的现代音乐科技控制台：
  - 默认主题 **Midnight Studio**：深空蓝黑底 + 极光渐变（紫 `#7c5cff` → 青 `#22d3ee`）+ 玻璃质感面板 + 霓虹高亮。
  - 可切换主题 **Daylight Studio**：清爽冷白底 + 白色浮起卡片 + 同款紫青强调色。
  - 侧栏始终深空极光导航（不随主题变浅），与内容区形成清晰层次。
- **内容、玩法、数值、文案、存档完全不变**：本轮只修改样式层、主题默认值、侧栏品牌徽标 SVG 与单曲榜表格的视觉呈现/百分比强度 class；没有改动任何经营数值、按钮行为或文本内容。
- **单曲榜（及周榜）** 改为与参考图一致的 Chart Data 彩色数据表。

---

## 二、全局视觉系统（`src/theme-v87.css`）

### 1. 设计令牌

| 令牌 | Midnight Studio（默认） | Daylight Studio |
|---|---|---|
| 背景 `--paper` / `--paper-2` | `#070a12` / `#0b1020` | `#eef2f8` / `#e5eaf4` |
| 卡片 `--card` / `--card-2` | `#101625` / `#161e32` | `#ffffff` / `#f3f5fa` |
| 文字 `--ink` / `--ink-2` / `--ink-3` | `#eef2ff` / `#c3cce4` / `#8491b0` | `#0f172a` / `#334155` / `#64748b` |
| 强调色 `--accent` / `--accent-2` | `#7c5cff` / `#22d3ee` | `#6d4aff` / `#0891b2` |
| 语义色 | good `#34d399` · bad `#fb7185` · gold `#fbbf24` · info `#60a5fa` | good `#059669` · bad `#e11d48` · gold `#d97706` · info `#2563eb` |
| 圆角 `--radius` | 18px（卡片 / 窗口）；按钮 12px；弹窗 22px | 同左 |
| 字体 | `Segoe UI Variable Display/Text` / 系统 UI / 微软雅黑 UI（标题与正文现代无衬线，取代 Georgia 衬线）；数字 `Cascadia Code / Bahnschrift / mono` | 同左 |

- 主题默认改为 **暗色**，存储键改为 `encore-ui-theme`（旧 `encore-theme` 不迁移，确保所有玩家看到全新的默认视觉；主题切换按钮仍可切到浅色）。
- `App.tsx` 不再用年代色覆盖全局 `--accent / --accent-2 / --gold`，改为 `--era-accent / --era-accent-2 / --era-gold`；全站交互强调色统一为品牌紫青，年代色只用于英雄区渐变光晕（`--hero-a / --hero-b`）。

### 2. 重新设计的范围

- **左侧栏（深空极光）**：极光径向背景 + 渐变唱片徽标（新 SVG，紫→蓝→青渐变圆角方块 + 唱片环）、品牌名 / 副标、渐变时代胶囊；导航项改为圆角玻璃按钮，激活态渐变高亮 + 左侧发光竖条 + 徽章渐变；底部工具按钮玻璃胶囊、悬浮位移与紫色描边。
- **顶栏**：磨砂玻璃 + 紫青细边；日期 / 现金 / 声望改为半透明 pill；音乐胶囊、主题切换、待决事件胶囊、`▶ 推进 1 周` 紫色霓虹渐变按钮、`⏩ 执行` 青色渐变按钮、连续推进下拉统一 12px 圆角。
- **主内容**：极光径向背景；卡片为带顶部高光的渐变玻璃面；KPI 卡、分区标签、卡片标题现代排版；所有旧羊皮纸硬编码背景（`#fbf6ea / #f4ead4 / #fdf8ee / #fffaf0` 等）通过高优先级覆盖层统一替换。
- **按钮 / 输入 / 分段**：`.btn.primary` 紫→品红渐变 + 外发光；`.btn.teal` 青→天蓝；`.btn.dark` / `.tab.active` / `.seg button.on` 紫青渐变；输入框深色内凹阴影 + 紫色聚焦环；分段控件滑动胶囊感。
- **弹窗 / 独立窗口**：弹窗 22px 圆角 + 深空遮罩模糊；独立页面窗口标题栏改为深空渐层 + 紫青流光（保留 `.sw-chrome` 结构与英文栏目 / 中文名 / ✕ 关闭），工具栏面包屑 / 返回按钮玻璃化；正文保留功能页全部内容。
- **主菜单 / 启动屏 / Toast**：主菜单极光深空背景 + 渐变文字标题 + 玻璃面板；启动屏深空遮罩；Toast 深色玻璃 + 左侧语义色条。
- **响应式与 iPad**：保留抽屉式侧栏、全屏弹窗、底部标签栏；在覆盖层补齐深色抽屉遮罩、全屏圆角修正与移动端玻璃标签栏（适配巡检 ERRORS 0）。

---

## 三、单曲榜 / 周榜：@talkofthecharts 式彩色数据面板

### 1. 结构（`Charts.tsx`）

- 单曲 / 专辑周榜表格外层新增 `.bb-table-wrap`（白色数据纸张），表格新增 `.bb-table-single` / `.bb-table-album`。
- 列与参考图一致：**Rank（名次）· ±（涨跌）· Song（封面 + 歌名 + 艺人 / 厂牌）· Points（点数）· % · Peak（最高）· WoC（在榜周数）· Sales（销量）· % · Streams（流媒体）· % · Airplay（电台）· % · Units（折算单位）**。
- 表头歌曲列内嵌圆形徽标 + `@encorecharts` 品牌位（模仿参考图 `@talkofthecharts` 标识）；保留「歌曲」小标题。
- 百分比组件升级：`pctOf` 返回方向 + 幅度 `mag`；`PctTd` 按方向与幅度添加 `bb-pct-hi`（≥30%）、`bb-pct-mid`（≥10%）与指标 tone class；单曲数字使用 `fmtSheet`（小写 `k / m / b` 紧凑格式，如 `9.5k`、`23.7m`、`203.0k`）。
- Peak / WoC / 行方向增加 class：`bb-peak-cell` / `bb-peak-new`（本周刷新最高名次）/ `bb-peak-debut`（新进榜）/ `bb-woc-cell`。

### 2. 配色（固定浅色数据纸张，暗色主题下也保持白底可读）

- **行**：上升浅绿 `#e7f7dc`；持平浅绿 `#eef9e8`；下降粉红 `#fde2e4`；新进榜浅蓝 `#dbeeff`；旗下作品首列左侧 3px 紫色条 + 紫色「旗下」标签。
- **指标列**：销量淡黄 `#fff0b3`；流媒体淡绿 `#e3f6d7`；电台淡蓝 `#d6eaff`；折算单位淡紫 `#eadfff`；旗下作品对应列略加深。
- **% 单元格**：上升绿（普通 `#b4ec9f` / ≥10% `#93e781` / ≥30% `#71e06c`，深绿字）；下降粉红（`#ffb7c2` / `#ffa0af` / `#ff8597`，深红字）；持平浅绿；无数据浅灰；所有 % 格带 6px 圆角与白色内描边。
- **Peak / WoC**：Peak `#fff3bf`，刷新个人最高更亮 `#ffe066`，新进榜浅蓝 `#bfe3ff`；WoC `#fff0b3`。
- **涨跌符号**：`+N` 深绿粗体、`-N` 深红粗体、`=` 灰黑、`NEW` 亮蓝粗体。
- **表头**：白底 + 2px 黑底边，指标列淡色呼应，粘性吸顶；`@encorecharts` 圆形蓝黑徽标。
- **数字排版**：点数 15.5px 粗体；指标数字 12.5px；歌名 13.5px 粗体、艺人 11.5px 灰；封面 42px 圆角 6px，行高 50px。

---

## 四、变更文件

- 新增 `src/theme-v87.css`：完整 UI 4.0 覆盖层（设计令牌、侧栏、顶栏、按钮、卡片、弹窗、独立窗口、主菜单、单曲榜数据纸张等）。
- `src/main.tsx`：引入 `theme-v87.css`；默认主题读取 `encore-ui-theme`，默认 dark。
- `src/App.tsx`：默认主题 dark（新存储键）；年代色变量改名不再覆盖全局强调色；新渐变品牌徽标 `VinylIcon`；顶栏待决事件按钮改为 `.pending-pill`；页脚 r87（2026-12-25）。
- `src/ui/pages/Dashboard.tsx`：英雄区不再内联旧渐变，改由 CSS `--hero-a/b` 渲染极光深空渐变。
- `src/ui/pages/Charts.tsx`：周榜数据纸张结构、`@encorecharts` 表头、百分比幅度分级、Peak / WoC / 行 class、小写 k/m/b 紧凑数字。
- `src/ui/Menu.tsx`：规则百科新增 r87 UI 4.0 说明。
- `public/sw.js`：缓存 `encore-shell-v87`；`ios/.../project.pbxproj`：`1.87.0 (87)`。
- `README.md`、`docs/IPAD_SIDELOAD.md`、本文件。

**未改动**：`src/game/**` 全部玩法逻辑 / 数值 / 存档字段、`src/ui` 页面文案与交互行为（仅 Charts 增加视觉 class 与百分比强度计算）、所有测试断言与 UI 文案。

---

## 五、验证记录

- 本轮为视觉重设计，全部既有玩法快测 / 长测保持通过；UI 巡检（34+ 项）与 iPad 适配巡检全部重跑；并通过截图人工检查新默认暗色主题、浅色主题与单曲榜彩色数据面板。
- 全量验证结果：
  - `tsc --noEmit` 通过；全部快测 **69 / 69 PASS**（玩法逻辑零改动全部通过）；三项长测全部 PASS（`longtest 1990 40 390`：2080 周、Coverage 195/195、Anomalies none；`longtest 1958 35 389 partial` PASS；`autolong 1995 15 395` PASS）。
  - 构建 `vite build` 通过（`index-DLxC5AvB.js` / `index-C5fLlc7W.css`，CSS 114,043 B）；UI 巡检 **37 / 37 PASS**、console 0 error（新增 r87 检查：默认暗色 Midnight Studio；单曲榜白色数据纸张 + `@encorecharts` 表头 + 14 列；6 行上升 / 下降 / 持平 / 新进榜着色与旗下紫边；% 高涨幅 / 高跌幅 / 中涨幅 class；销量 / 流媒体 / 电台 / 单位四列背景色互不相同；NEW / 新峰值 / k-m 紧凑数字；Daylight Studio 浅色切换正常）；iPad 适配巡检 **ERRORS 0**（横竖屏全部页面无横向溢出、弹窗全屏正常）；Windows 打包 `release/Encore-win32-x64` **209 文件 / 2099.0 MB**；打包 exe CDP 冒烟通过（`hasR87Copy=true`、`hasR86Copy..R52Copy=true`、`swV87=true`、`versionOk=true`、Electron IPC 字符串存档往返正常）。
  - 人工视觉检查截图：`shot-r87-dashboard.png`（暗色总览）、`shot-r87-single-chart.png`（暗色单曲榜数据纸张）、`shot-r87-single-chart-light.png`（浅色主题）、`shot-r87-adapt-landscape-studio.png`（iPad 横屏）。
  - GitHub Actions：Pages `51715505494` success；自动 iOS `51715505554` cancelled；手动 iOS `51715537631` success（`macos-15-intel`，步骤 5 Build web assets / 6 Sync Capacitor / 7 xcodebuild / 8 Package unsigned .ipa / 9 Upload artifact 全 success）。
  - 线上校验：https://memyselfei.github.io/Encore/ 引用 `assets/index-DLxC5AvB.js` + `assets/index-C5fLlc7W.css`，SW `encore-shell-v87`（旧 v86 已不存在）；线上 JS（3,078,514 B）/ CSS（114,043 B）SHA256 与本地 `dist` 一致；`check-online-r87` **59 / 59 PASS**。
  - IPA：`release/Encore-unsigned-ipa-r87/Encore-unsigned.ipa`（38,879,966 B，SHA256 `6226464F3E4F4903FD9BF122B49435FFDAEE33A1866E9D8B0F18BBD1C8B6BDC1`），Bundle ID `com.encore.labelgame`、显示名「金曲年代」、版本 `1.87.0 (87)`、MinimumOSVersion 16.0；包内 `assets/index-DLxC5AvB.js` / `assets/index-C5fLlc7W.css` / `sw.js` 与本地 `dist`、`ios/App/App/public` 一致，r87 文案检查 56/56 通过。
  - 提交：主体 `e2d90e4` → 远端 `529f726`（main）；文档 `[skip ci]` 回填不触发新 CI。
