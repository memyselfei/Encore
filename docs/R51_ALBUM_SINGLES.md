# r51：专辑发行后选曲打单（后续单曲）修复 + 全流程口径统一

> 起因：玩家反馈——「专辑发行后无法再选择专辑曲目打单」。r48–r50 改版后发行引擎仍支持后续打单（`createSingleRelease` 在专辑上线后生成 `singleRole='promo'`，自动后续单曲与市场打法都在用），但 UI 入口在改版中丢失，且候选曲目过滤不严谨、存在绕过守卫重复打单的路径。本轮把入口、判定口径与引擎守卫一起补齐。

## 一、玩家现在如何给已发行专辑打单

| 入口 | 位置 | 说明 |
| --- | --- | --- |
| 专辑卡片 | 制作企划 → 📀 已发行 → 专辑 / EP 卡片 | `🎵 选曲打单（后续单曲 · 剩 N 首）`（全部打完显示 `🎵 全部曲目已打单`） |
| 制作日志 | 专辑卡片「📖 制作日志与曲目」弹窗顶部 / 曲目行 | 顶部 `🎵 选曲打后续单曲（剩 N 首）`；未打单曲目行内 `🎵 以此曲打单` |
| 作品页 | 作品页头部 / 曲目列表 | 头部 `🎵 选曲打单（后续单曲 · 剩 N 首）`；曲目行 `🎵 以此曲打单` |
| 发行档案 | 发行档案 → 🎛️ 商业发售与概览 | 新增 `🎵 专辑曲目打单` 卡片：逐首列出曲目与状态（未打单 / 定档待上线 / 先行单曲 / 后续单曲 / 旧作新收），未打单曲目可点 `发后续单曲` |

- 仅**原始专辑 / EP 发行**（`rel.kind === 'album'`、`project.releaseId === rel.id`、无 `editionType` / `compilation` / `dvd` 类别）进入打单面板；现场专辑（`project.variant === 'live'`）明确提示不拆单曲打单。
- 专辑正式上线（`launched`）后才显示打单入口；已定档但尚未上线的专辑卡片不显示，发行向导此时提交后续单曲会被引擎拒绝（「专辑已定档但尚未正式上线：等专辑发行后才能从专辑曲目选曲打后续单曲」）。
- 点击入口直接打开 `releaseWizard` 单曲模式并预选第一首（或指定）未打单曲目。专辑已发行时，向导进入**后续打单模式**：标题「🎵 后续打单」、隐藏专辑 / EP 模式切换、显示「后续打单曲」说明与「每首歌只能打单一次」提示、提交按钮为「✓ 敲定后续单曲方案」；提交后生成 `singleRole='promo'` 的待上线单曲（默认下周上线），出现在「📅 已定档待上线企划」并标注 `⏳ 已定档 · 后续打单曲`，上线前可在发行档案调整方案或在卡片 `🗑️ 取消定档企划`。
- 上线效果不变：上线当周专辑热度 +6、专辑销量加成 3 周 ×1.12（`新单曲带动`），单曲活跃期继续按榜单名次、热度与电台为专辑引流（海外按当地发行与曲风口味计算）。

## 二、统一「已打单」判定口径（`src/game/projects.ts`）

新增并全站复用三个函数：

- `trackSingleRelease(s, project, track)`：曲目当前关联的单曲发行——依次查 `track.singleReleaseId`、旧作新收 `track.fromReleaseId`、同企划同曲目已有 `release`（兼顾历史存档缺 `singleReleaseId` 的情况）。
- `isTrackSingled(s, project, track)`：`singleReleaseId` / `fromReleaseId` / 同企划同曲目单曲发行任一存在即视为已占位（已上线或已定档都算）。
- `unsingledTracks(s, project)`：尚未打单的可选曲目（已排除旧作新收曲目、已定档单曲曲目与历史存档中仅有 Release 记录的曲目）。

接入位置：`ReleaseWizardModal` 候选列表与 `unsingled`、`ReleaseDetailModal` 专辑曲目打单卡、制作企划卡片 / 制作日志 / 制作档案 / 专辑曲目表、作品页曲目列表、市场打法 `global_album_cut`（专辑后追加单曲）的状态校验与选曲。

## 三、引擎守卫（`src/game/releases.ts` `createSingleRelease`）

1. 现场专辑（`project.type !== 'single' && project.variant === 'live'`）拒绝打单。
2. 旧作新收曲目（`track.fromReleaseId`）拒绝再次打单（不论 `singleReleaseId` 是否存在）。
3. 保留 `track.singleReleaseId` 与「同企划同曲目已有单曲 Release」双重拦截（重复打单 / 重复定档被拒）。
4. 专辑已定档未上线（`project.releaseId` 存在但对应 Release 未 `launched`）拒绝插队发单曲；上线后才允许，并据此判定 `singleRole`（`albumOut = project.type !== 'single' && albumRel?.launched`）：未定档专辑的曲目单曲为 `pre`（先行曲），已上线专辑的曲目单曲为 `promo`（后续打单曲）。

## 四、市场打法与测试夹具同步

- `marketplays.ts`：`global_album_cut`（专辑后追加单曲 / 粉丝呼声曲）的可用性校验与选曲改用 `unsingledTracks` / 现场专辑守卫——不再把旧作新收曲目当成可追加曲目，也不会对现场专辑反复失败；效果仍调用 `createSingleRelease`（上线专辑 → `promo`）。
- `scripts/status_test.ts`：按 r50 定档语义补「推进一周专辑正式上线」步骤后再发后续单曲（原脚本在 r50 改为定档制后已过时）。
- `scripts/longtest.ts`：`throttle` 支持强制重试；「专辑后追加单曲」在「英国专辑深度战」未覆盖前可重复触发，直到同一专辑企划攒够 2 首已上线单曲（修复测试夹具此前依赖现场专辑产单曲才能过覆盖项的问题）。

## 五、回归测试（新增 `scripts/r51test.ts`）

覆盖断言：

- 专辑发行前可发先行曲（`pre`）；专辑定档未上线时插队发单曲被拒且不占曲目、不新增 Release。
- 推进一周先行曲与专辑同日上线；可打单曲目排除先行曲；已打先行曲的曲目重复打单被拒。
- 已发行专辑的未打单曲目可正常跑 6 周预测与三种发行节奏对比，不修改真实存档。
- 专辑上线后选曲打单：`singleRole='promo'`、定档未上线、写入曲目占位、定价 / 版本配置生效、可打单数 -1。
- 已定档的后续单曲不可重复打单。
- 取消已定档未上线的后续单曲：撤回 Release、解除曲目占位、专辑保持已发行、曲目重新可打单。
- 取消后重新定档上线：`promo` 正式上线，专辑热度上升、销量加成 3 周 ×1.12（`新单曲带动`）。
- 历史存档缺 `singleReleaseId` 但仍有 Release 记录的曲目：`unsingledTracks` 不列出、引擎拒绝重复发单。
- 旧作新收曲目在 EP 发行后不可再打单；同 EP 未打单的新歌可正常打后续单曲。
- 现场专辑不能拆单曲打单。
- 所有曲目都打完后 `unsingledTracks` 为空、再发被拒。

运行：`node scripts/quicktest-run.mjs r51test` → **R51 ALL PASS**。
