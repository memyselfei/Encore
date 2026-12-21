# r54：后期性能优化、存档瘦身与确定性（周榜归档新编解码 + 热路径缓存 + 字符串存档）

> 版本：r54（iOS 工程 1.54.0 / build 54，`encore-shell-v54`，侧栏 `更新版 · 2026-12-21 · r54`）
> 目标：不加新玩法，专门优化长线游玩体验——40 年存档的推进速度、年末归档卡顿、存档体积与自动存档耗时，并修正模拟中的非确定性；**旧存档（lz-string 归档、旧 IndexedDB `{meta, state}` 对象格式、桌面版旧 JSON 文件）全部继续兼容**。

## 一、结果一览（同一 seed 390、1990→2030 40 年长测）

| 指标 | r53（优化前） | r54（优化后） | 变化 |
|---|---|---|---|
| 平均单周推进 `advanceWeek` | 34.54 ms | **19.97 ms** | **-42%** |
| 40 年长测总耗时 | 74.1 s | **44.6 s** | **-40%** |
| 全存档 JSON 体积 | 63.62 MB | **45.81 MB** | **-28%** |
| ├ `charts`（主要是美国周榜归档） | 22.16 MB | **11.34 MB** | **-49%** |
| └ `regionChartsArchive`（7 市场 18 榜周榜归档） | 13.10 MB | **8.61 MB** | **-34%** |
| 单年美国周榜归档体积 | 约 465–486 KB | **约 190–230 KB** | 约 **2.1–2.5 倍缩小** |
| 单年地区榜归档平均体积 | 约 15.2 KB × 18 榜 | **约 10.0 KB × 18 榜** | 约 **1.5 倍缩小** |
| 归档编码（微基准，51 周美国周榜） | 约 368 ms/年（剖析口径） | **约 32–35 ms/年** | 约 **10 倍提速** |
| 归档解码（微基准） | 78.5 ms/年 | **8–16 ms/年** | 约 **5–10 倍提速** |
| 长测覆盖 / 异常 | 196/196 / 无 | **196/196 / 无** | 一致 |
| 15 年一键托管长测平均单周耗时 | 21.44 ms | **9.03 ms** | **-58%** |

> 存档瘦身的另一层价值：网页 / iPad 版与桌面版此前都需要把几十 MB 的整份状态对象交给 IndexedDB 做结构化克隆（20 年状态实测 `structuredClone` 约 213 ms，40 年更大）或经 IPC 跨进程克隆；现在存档体积更小，且统一改为写入**一个 JSON 字符串**，克隆成本与内存峰值都明显下降。

## 二、周榜年度归档新编解码器（`src/game/archivecodec.ts` + `chartarchive.ts`）

此前每年年末用 `lz-string.compressToBase64(JSON.stringify(payload))` 打包 Hot 100 / Billboard 200 与地区榜周榜：40 年存档里归档占 35MB（全存档过半），每年年末压缩一次要卡 0.4 秒以上（美国 + 地区合计剖析口径约 0.54 秒/年），打开历史年榜解码一年也要约 78ms。

新格式 `1c:`（LZ 压缩） / `1r:`（原文 Base64），与旧格式（无前缀的 lz-string Base64）自动区分：

1. **实体表去重**：每首歌 / 每张专辑 / 每个地区榜条目的固定元数据（`id/title/artist/artistId/labelId/labelName/genre/isPlayer/cover/lookIdx/releaseId/rivalId` 或地区榜的 6 个元数据字段）按年去重成实体表；按 `id` 分桶逐字段比较（不再每行 `JSON.stringify` 整条元组）。封面打包为 12 位整数，立绘先按对象引用命中 `WeakMap`，首次遇到新对象再做 JSON 去重与清洗（与旧格式 `JSON.stringify` 落盘结果逐字段一致）。
2. **续榜差分**：每周每行只存「实体索引 + 续榜标志」；若该条目上周也在同一张榜、且 `lastPos === 上周名次`、`weeks === 上周在榜周数 + 1`、`peak === min(上周最高名次, 本周名次)`，则连 `lastPos / peak / weeks` 都省掉，由解码端用上一周数据递推（条件不满足则显式存 4 个字段，保证任意异常数据也逐字段还原）。
3. **实体索引差分 + 点数差分**：实体按首次出现顺序（≈ 首周名次顺序）编号，周内行与上一行实体索引的差分接近 0；续榜行的点数按「本周 − 上周」存 ZigZag 有符号变长整数（榜单走势平滑，多数只需 1–2 字节）。地区榜同理对 `units` 做周差分，`gross / attendance` 仍按周存（它们是周票房而非累计）。
4. **自研 LZ4 风格字节压缩**：32K 哈希表 + 4 字节匹配 + 255 分块长度 + 2 字节小端偏移；流头用变长整数记录原始长度。Base64 为手写查表编码/解码（无依赖、无栈溢出问题）。
5. **解码缓存键加固**：`chartarchive.ts` 的 LRU 缓存键此前只取归档字符串前 24 字符；新格式前缀相似，改为「全长 FNV-1a 哈希 + 长度 + 前 16 字符 + 前缀」，避免不同年份/榜单缓存键碰撞。

实测（`archivetest` + 8 年/12 年微基准）：美国周榜新归档解码与原始周榜**逐字段一致**（含立绘、封面、续榜递推、点数四舍五入口径）；地区榜 18 榜 × 3 年 54 个归档键逐字段一致；旧格式 lz-string 美国/地区归档走兼容分支解码正常。

## 三、热路径纯函数缓存与 O(n) 扫描消除

性能剖析显示周榜结算与发行周结算里有大量「纯年份函数」和「按 id 数组线性查找」被反复调用；r54 在不改变任何数值口径的前提下缓存/建索引：

- **`eras.ts`**：`refsFor` / `streamMixFor` / `conversionRows` / `refPointScale` 按年份缓存（只读返回）；`deriveMetricsFromPoints` 改为按年份预计算「权重基表」（`typPoints = refMetric × coefficient`）+ 定长局部数组循环，数值运算顺序与原实现一致。20 年剖析口径：`computeWeeklyCharts` 6.44s → **1.58s**（其中 `albumCands` 3.72s → **0.33s**、`singleCands` 1.44s → **0.23s**）。
- **`genres.ts`**：`genrePopularity(id, year)` 缓存（驱动 `genreFit`，被对手选曲、海外结算、榜单广泛调用）。
- **`global.ts`（`computeOverseas`）**：
  - 新增 `regionFanPools(artist, year)`：一次循环算出 7 个海外地区的当地粉丝盘（旧实现每个地区都调用 `regionFansOf` 再循环 7 个地区 → 每张作品每周多算约 49 次份额）；
  - 同企划单曲引流：`projectSingles` 先按「同企划 + 已发行 + 年龄 0–60 周 + 版本条件」筛一次，再按地区过滤（旧实现 7 个地区各自全量扫描 `s.releases`，后期 300+ 发行品时每张专辑每周扫描 2000+ 次）；
  - `OVERSEAS_GENRE_MULT` / 日本实体偏置曲线提为模块常量；`regionFormatPref` 按 `地区|类型|年份` 缓存。
- **`releases.ts` / `trackmeta.ts`**：`findProjectById` / `findReleaseById` 改为 `WeakMap` 按数组对象缓存 id → 项索引（数组被 `filter`/读档替换时自动失效；`push`/`splice` 导致长度变化时重建；项对象原地修改时引用仍有效）；`releaseTrackGenres` 按发行品 `WeakMap` 缓存曲风数组（工程对象或曲目数/`trackIds` 长度变化即失效，兼容开放式录制继续加歌后重算），工程查找走本地数组索引。
- **`rivals.ts` / `charts.ts`**：对手作品（`activeSingles/activeAlbums`）、艺人（`artists` 2000+）、厂牌（`labels`）数组建 `WeakMap` 索引：`findRivalRelease` / `rivalArtistName` / `rivalLabelOf` 变 O(1)，新增 `findRivalArtist`；`charts.ts` 对手候选构建与回写不再对 2000+ 艺人做 `Array.find`。`refreshRivals` 的 `labelPrestige` 改用缓存后的 `rivalLabelOf`。

## 四、存档写入路径与自动存档调度

- **`src/save.ts`**：`saveToSlot` 统一先 `serializeSave(slot, state)` 得到一个完整 JSON 字符串（`{meta, state}`）：
  - **网页 / iPad（IndexedDB）**：存 `{ meta, text }`（纯字符串），不再把整份状态对象交给浏览器做结构化克隆；读取时 `typeof rec.text === 'string'` → 一次 `JSON.parse`，仍兼容旧版 `{meta, state}` 对象记录与旧 localStorage 迁移。
  - **桌面版（Electron）**：`window.encore.saveWrite(slot, text, meta)` —— 渲染进程只通过 IPC 传字符串 + 轻量 meta 对象；`electron/preload.cjs` 与 `electron/main.cjs` 同步扩展（`encore:save-write` 接收第三个 `meta` 参数直接写 `.meta.json` 旁路缓存，不再靠正则从大文本前缀里抠 meta；同时仍兼容旧版传对象/不传 meta 的调用）。
- **`src/store.ts`**：新增 `scheduleAutosave(state, delay)` 与 `cancelPendingAutosave()`：
  - `advance()` / `advanceAuto()` 的自动存档从「同步发起」改为 **80ms 延迟**，让 React 先完成本周界面渲染再序列化写盘；连续点「推进一周」会合并为一次落盘（只保存最新状态）；`perform()` 维持 600ms 防抖；
  - 自动存档完成后若仍是最新序列（`autosaveSeq`）才 `refreshSaves()`，避免慢写回刷新旧元数据；
  - 新建 / 继续 / 读取存档位 / 导入 / 删除自动存档 / 返回主菜单前都会取消尚未触发的延迟存档，防止旧对局的延迟写入覆盖新对局或删掉的自动存档。

## 五、确定性修正

- `tours.ts` 的 `forecastTour` 每周巡演口碑掷骰此前使用 `Math.random()`（周结算与界面预测都会触发），导致同存档的预测/结算结果不可复现、测试长测每次跑出的榜单/现金有随机差异。现改为 `detTourRoll(artist.id, 巡演绝对周)` 确定性哈希（分布不变、同一存档同周预测结果恒定）。修复后同一 seed 的 40 年长测两次运行结果完全一致（周数、发行、`allTime`、冠军数、存档体积逐项相同）。

## 六、验证

- `tsc --noEmit` 通过（0 错误）。
- **回归脚本：38 个脚本全部 exit 0**（原 37 个 + 新增 `scripts/archivetest.ts`）。
  - 新增 `archivetest`（11 项全过）：19 个代表年份的纯年份函数缓存稳定性与 `deriveMetricsFromPoints` 反推加权可精确还原目标点数；3 年托管真实存档的 3 个美国年归档 + 54 个地区榜年归档逐字段一致；美国归档均值 204.4 KB < 280 KB 守门；解码耗时守门；LRU 缓存命中返回同一数组；旧 lz-string 美国/地区归档兼容解码；`findReleaseById/findProjectById` 索引命中与跨状态隔离；`forecastTour` 两次预测完全一致。
  - 既有 `r52test`（75 项）、`r46test`、`r48test`、`r42test`、`chartstest`、`rivaltest`、`regiontest`、`retentiontest`、`realismtest`、`simtest` 等全部在新代码与旧格式兼容分支下通过。
- **长测**：
  - `longtest 1990 40 390`：**Coverage 196/196、Anomalies none、LONG TEST PASS**；平均 19.97 ms/周、总 44.6 s；299 发行 / 269 企划 / 7,989 历史总榜 / 2,237 位对手艺人 / 20 轮巡演 / 60 奖项；全存档 45.81 MB；玩家 No.1 单曲 2 首；非节日单曲最长在榜 36 周。
  - `longtest 1958 35 389 partial`：**LONG TEST PASS、异常 0、Coverage 157/196**（仅年代未到内容）；平均 17.75 ms/周、总 35.6 s；全存档 43.13 MB。
  - `autolong 1995 15 395`：**AUTO LONG PASS、异常 0**；平均 9.03 ms/周；10 个自动企划全部完成、10 张专辑 + 10 首单曲、21 轮巡演全部完成、周边售罄 240 万件；现金 $1,417,721,457。
- **Electron UI 巡检**（均 0 控制台错误、0 死按钮、0 NaN）：
  - 新增 `audit-r54-ui.cjs`（网页 / IndexedDB 路径）：2020 新公司开局现金 $500,000；推进 1 周后自动存档记录键为 `["meta","text"]`（纯字符串、无 state 对象字段），`meta.week = state.date.week = 2`，meta 侧表一致；弹窗保存到存档位 1 后 slot1 也是 `["meta","text"]`；刷新页面后主菜单「▶ 继续游戏 r54巡检 · 2020 年第 2 周」可读字符串存档进入游戏；手动写入旧版 `{meta, state}` 对象记录（现金 777,777、2021 年第 7 周、「旧存档兼容」）→ 刷新 → 主菜单显示并能继续，顶栏现金显示 **$777,777**、年份 2021；全程无 NaN。
  - 复跑 `audit-r53-ui.cjs`（写实物价 / 电台收购价 / 自动化预算 / 签约预付 / +85% 对手文案 / 规则百科）：全部通过。
  - 复跑 `audit-r52-ui.cjs`（签约专辑张数滑杆 / 合约档案 / 录 8 首新歌 → 专辑合集上线计入交付 / 追加谈判 / 豁免解约）：全部通过。
- **打包与冒烟**：
  - `release/Encore-win32-x64`：209 文件 / 2,200,105,812 B（**2,098.2 MB**）；bundle `assets/index-Cbck-K4a.js`（**2,222,237 B**）+ `assets/index-tvWiSF5U.css`（**73,693 B**）；`resources/dist/sw.js` 为 `encore-shell-v54`。
  - 打包 exe 冒烟（`cdp-r54.mjs`）：加载 `./assets/index-Cbck-K4a.js`，侧栏 `更新版 · 2026-12-21 · r54`；r52/r53/r54 文案全部为 true；**在打包后的真实 Electron 环境里创建公司 → 推进 1 周 → `window.encore.saveMeta()/saveRead('auto')`**：`auto.json` 1,203 KB，meta 与记录内 meta/state 的周次、现金一致（验证 preload + main 新 IPC 字符串存档链路与 `.meta.json` 旁路缓存）。
  - iOS 工程 `App.xcodeproj`：`MARKETING_VERSION = 1.54.0`、`CURRENT_PROJECT_VERSION = 54`，`ios/App/App/public/` 已同步 `index-Cbck-K4a.js` + `index-tvWiSF5U.css` 并移除旧 `index-xK7GIzlZ.js`。
