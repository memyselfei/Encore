# r88 · 全新排版「TopDeck / Studio Dock」：横向主导航 + 全幅工作区 + 右侧工具坞

> 金曲年代 ENCORE 1.88.0 (88) · 2026-12-25  
> 用户反馈：「我的意思是完全换个排版」——r87 只换了视觉主题（配色 / 字体 / 卡片质感），本次 r88 直接重排整个应用骨架与页面容器：取消左侧固定导航栏，改成顶部全幅双层指挥栏 + 右侧工具坞 + 全幅工作区。**只改排版和容器，不改任何玩法数值、页面内容与功能。**

---

## 一、r87 与 r88 的区别

| | r87（UI 4.0 主题重设计） | r88（TopDeck / Studio Dock 全新排版） |
|---|---|---|
| 整体骨架 | 左侧 228px 固定导航栏 + 顶部单行工具栏 + 主体 | **顶部全幅双层指挥栏（横跨整屏）+ 主内容区 + 右侧 104px 竖向工具坞** |
| 页面导航位置 | 左侧栏竖排 12 个入口 | **顶部第一行：品牌 + 12 个入口横向主导航**（「音乐制作 / 市场与现场 / 经营」组用细竖线分隔） |
| 品牌区 | 深色侧栏顶部 | **顶栏左侧**（渐变换色唱片徽标 + 厂牌名 + ENCORE · 金曲年代 + 时代胶囊） |
| 日期 / 现金 / 声望 / 音乐 / 主题 / 待决 / 推进 | 顶栏单行混排 | **顶栏第二行独立状态操作条**（日期与时代 · 现金胶囊 · 声望胶囊 · 音乐胶囊 · 主题 · 待决事件 · 推进 1 周 / 连续推进 / 执行） |
| 工具（作弊 / 主题 / 存档 / 音乐 / 规则 / 返回主菜单） | 左侧栏底部 | **右侧竖向工具坞**（圆角图标块 + 顶部渐变标记 + 底部版本号） |
| 独立页面 / 窗口 | 悬浮在总览工作台上的弹窗（带遮罩、圆角、阴影） | **全幅工作区**：铺满顶栏下、工具坞左的整个区域（无遮罩、无圆角；保留标题栏、返回、面包屑、✕ 与 Esc 返回） |
| 总览首屏 | 年代画卷横幅在上、英雄区在下、KPI 单行 | **年代画卷卡片（左）与英雄区（右）并排双栏**，KPI 卡改为渐变光晕卡 |
| 内容区宽度 | 减去 228px 左侧栏 | **多出整个左侧栏的宽度**（单曲榜 14 列表格在常见宽度下无需横向滚动） |
| iPad / 平板 / 手机 | 左侧抽屉 + 底部标签栏（横屏固定侧栏） | **顶部品牌栏 + 右侧滑出抽屉（完整导航 + 工具）+ 底部悬浮胶囊标签栏**（横竖屏统一） |

---

## 二、布局实现（`src/theme-v88.css` + `App.tsx` / `Dashboard.tsx`）

### 1. 应用骨架（`App.tsx`）

```
┌──────────────────────────────────────────────────────────────────────┬──────┐
│ [◉ 厂牌名]  [时代] | 🏠总览 🎛制作 💿发行 🏆榜单 … 📥收件箱 🏢公司  │      │
│ ● 2020 年·第 1 周 时代…  [$现金] [声望]      ♫  ☀  [待决] ▶推进 ⏩执行 │ 工具 │
├──────────────────────────────────────────────────────────────────────┤ 坞   │
│                    全幅内容区 / 全幅工作区                           │      │
└──────────────────────────────────────────────────────────────────────┴──────┘
```

- 根节点新增 `app-v88` 布局类；`App.tsx` 渲染顺序改为 `<TopBar/> → <div.main>… → <Sidebar/> → 抽屉遮罩`。
- `TopBar` 吸收品牌区（`VinylIcon` + `.brand-name` + `.brand-sub` + `.brand-era`）与原本在 `Sidebar` 的全部 12 个导航按钮（`.top-nav`，复用 `.nav-item` / `.badge` / `.nav-sep` 类），新增第二行 `.topbar-status` 收纳日期、现金胶囊、声望胶囊、音乐胶囊、主题切换、待决事件与推进组（`adv-group`）。
- `Sidebar` 在桌面端渲染为右侧工具坞（`.sidebar-foot` 内 6 个 `.side-btn` + 版本号），在 ≤1140px 展开为右侧滑出抽屉：新增 `.drawer-head` 品牌抬头与 `.drawer-nav` 完整 12 项导航，工具按钮改双列网格。
- 所有按钮的 `onClick`、文案、角标数字、`title` 与键盘行为保持原样；仅给 6 个工具按钮补充了同名 `title` 提示。

### 2. 网格（`theme-v88.css`）

- 桌面（>1140px）：`display:grid; grid-template-columns: minmax(0,1fr) 104px; grid-template-rows: auto minmax(0,1fr); grid-template-areas: "top top" "main dock";`。
- `.topbar` 横跨两列（`grid-area: top`），`.main` 在左下（`grid-area: main`），`.sidebar` 在右下（`grid-area: dock`）。
- 顶栏为毛玻璃双层条：第一行品牌 + 横向导航（`overflow-x:auto` 仅作为极窄桌面宽度的兜底，1440px 下 12 项全部可见）；第二行状态操作条，窄桌面（≤1420px）自动隐藏胶囊副文案与时代胶囊、压紧导航字号。
- 右侧工具坞沿用深空极光深色（不随主题变浅），`side-btn` 为 88×52 圆角图标块（10px 标签换行显示完整文字），悬浮时紫青渐变高亮。
- 全幅工作区：`.standalone-layer { inset:0 }`、`.sw-backdrop { display:none }`、`.sw-window { inset:0; border-radius:0; box-shadow:none }`；标题栏（`.sw-chrome`）与工具栏（`.sw-toolbar`）保留，正文（`.sw-body`）四周留白加大，底部为移动标签栏留出内边距。
- 总览：`Dashboard.tsx` 根节点加 `dash-v88`，并把年代画卷与英雄区包进 `.dash-top`（`.dash-top { display:grid; grid-template-columns: minmax(230px,.74fr) minmax(0,1.55fr) }`，`≤900px` 堆叠为单列）。KPI 数据卡改为带径向光晕的渐变卡。
- 空态对比度修正：白色数据纸张内的 `.bb-table-wrap .empty` 改为浅灰底 + 深灰字。

### 3. 响应式（≤1140px）

- 网格变为单列 `"top" "main"`；隐藏横向导航，显示 `.menu-btn` 打开右侧抽屉。
- 顶栏：第一行品牌 + 菜单按钮；第二行日期 / 现金 / 声望 / 音乐 / 主题 / 待决 + 推进组（≥900px 单行，<900px 推进组自动换到下一行并三等分铺满）。
- `.sidebar` 固定右侧滑出（宽 328px / 最大 86vw），带 `.drawer-head` 与完整 `.drawer-nav`，底部工具双列；遮罩点击关闭。
- 原 `styles.css` 里 iPad 横屏（1000–1140 且高 ≤840）恢复固定左侧栏的旧规则已在 `theme-v88.css` 中以更高特异性覆盖为统一的新布局（品牌顶栏 + 右侧抽屉 + 悬浮胶囊标签栏）。
- `.mobile-tabbar` 改为左右各留 12px 的悬浮圆角胶囊，激活项紫青渐变。
- 模态弹窗（`.modal`）仍由既有 Portal 全屏渲染，不受影响。

---

## 三、变更文件

- 新增 `src/theme-v88.css`：全新骨架 / 顶栏 / 工具坞 / 全幅工作区 / 总览双栏 / 响应式覆盖层（在 `theme-v87.css` 之后引入）。
- `src/App.tsx`：重构 `TopBar`（品牌 + 横向主导航 + 状态操作条）、`Sidebar`（右侧工具坞 / 抽屉内含完整导航）、根节点 `app-v88` 与渲染顺序；页脚 r88。
- `src/ui/pages/Dashboard.tsx`：根节点 `dash-v88`，年代画卷与英雄区加 `.dash-top` 双栏包裹（不增删任何文字与按钮）。
- `src/ui/Menu.tsx`：规则百科新增 r88 排版说明。
- `src/main.tsx`：引入 `theme-v88.css`。
- `public/sw.js`：`encore-shell-v88`；`ios/.../project.pbxproj`：`1.88.0 (88)`。
- `README.md`、`docs/IPAD_SIDELOAD.md`、本文件。

**未改动**：`src/game/**` 全部玩法逻辑 / 数值 / 存档字段、页面业务内容与交互逻辑、`src/styles.css` 与 `src/theme-v87.css`。

---

## 四、验证记录

- 本地验证结果：
  - `tsc --noEmit` 通过；全部快测 **69 / 69 PASS**（玩法逻辑零改动全部通过）；三项长测全部 PASS（`longtest 1990 40 390`：Coverage 195/195、Anomalies none；`longtest 1958 35 389 partial` PASS；`autolong 1995 15 395` PASS）。
  - 构建 `vite build` 通过：`index-DhKPXsF5.js`（3,082,068 B）/ `index-BCmD2AvH.css`（136,548 B）；Windows 打包 `release/Encore-win32-x64`：**209 文件 / 2099.1 MB**。
  - UI 巡检 **38 / 38 PASS**、console 0 error。新增 r88 检查：1440×960 下顶栏宽 = 视口宽、品牌在顶栏、12 项横向主导航全部可见（`.topbar .top-nav .nav-item` 12/12）、右侧工具坞 104px 贴右缘含 6 个 `.side-btn`、左侧无固定导航（主区宽 1336px、内容从 x=0 开始）、总览「年代画卷 + 英雄区」同一行双栏、桌面隐藏抽屉导航与菜单按钮；打开榜单后 `.sw-window` 铺满「顶栏下 · 工具坞左」区域（left 0、top = 顶栏高、right = 视口 − 104、bottom = 视口底、`.sw-backdrop` 为 `display:none`），原 r87 单曲榜彩色数据纸张 / 双主题切换检查继续全部通过。
  - iPad 适配巡检 **ERRORS 0**：744×1133 竖屏与 1133×744 横屏下，全部 11 个主页面通过右侧抽屉打开成功、无横向溢出（`docOv:false`、`swOverX:false`、`swOut:false`，`swW = 744 / 1133` 全幅），顶栏高 151px（竖屏，推进组换行铺满）/ 101px（横屏），规则百科 / 创建子厂牌等弹窗全屏（0,0,744,1133 / 0,0,1133,744）、底部按钮可见、无横向溢出。
  - 打包 exe CDP 冒烟通过：页面引用 `./assets/index-DhKPXsF5.js`、`hasR87Copy=true`、`hasR88Copy=true`、`hasR86Copy..R52Copy=true`、`layoutR88={topNav:12, brandInTop:true, dockBtns:6, dockRight:true, twoCols:true}`、`swV88=true`、`versionOk=true`（页脚「更新版 · 2026-12-25 · r88」）、Electron IPC 字符串存档往返正常。
  - 人工视觉检查截图：`shot-r88-dashboard.png` / `shot-r88-dash-dark.png`（暗色总览新排版）、`shot-r88-dash-light.png`（浅色总览）、`shot-r88-single-chart.png`（暗色全幅工作区 + 单曲榜数据纸张）、`shot-r88-single-chart-light.png`（浅色）、`shot-r88-adapt-portrait-studio.png` / `shot-r88-adapt-landscape-studio.png`（iPad 竖 / 横屏全幅工作区 + 悬浮胶囊标签栏）。
  - GitHub Actions：Pages `51723412916` success；自动 iOS `51723412982` cancelled；手动 iOS `51723437910` success（`macos-15-intel`，步骤 5 Build web assets / 6 Sync Capacitor / 7 xcodebuild / 8 Package unsigned .ipa / 9 Upload artifact 全 success）。
  - 线上校验：https://memyselfei.github.io/Encore/ 引用 `assets/index-DhKPXsF5.js`（3,082,068 B）+ `assets/index-BCmD2AvH.css`（136,548 B），SW `encore-shell-v88`（旧 v87 已不存在）；线上 JS / CSS SHA256 与本地 `dist` 一致；`check-online-r88` **66 / 66 PASS**（含 r88 排版 7 项与 r87 单曲榜 / r86..r72 全部文案）。
  - IPA：`release/Encore-unsigned-ipa-r88/Encore-unsigned.ipa`（38,884,640 B，SHA256 `200DBD3206971A1839618BC2735C3597538819E6195A20BA677F8E28789B9CA1`），Bundle ID `com.encore.labelgame`、显示名「金曲年代」、版本 `1.88.0 (88)`、MinimumOSVersion 16.0；包内 `assets/index-DhKPXsF5.js` / `assets/index-BCmD2AvH.css` / `sw.js` 与本地 `dist`、`ios/App/App/public` 完全一致，r88 文案检查 **63 / 63 PASS**。
  - 提交：主体 `3affc0a` → 远端 `00700e7`（main）；文档 `[skip ci]` 回填不触发新 CI。
