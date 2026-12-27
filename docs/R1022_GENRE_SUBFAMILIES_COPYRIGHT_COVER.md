# r1022：流派细化（大类 + 子流派）· 同曲风重复疲劳 · 版权口径统一 14% · 专辑/企划封面可改

> 基线：r1021（commit `da4807e`）。本轮四项需求全部是**全游戏通用规则**（玩家、对手、本地乐坛、电台、奖项、地区市场同一套），旧存档读档自动兼容，不需要重开。

## 0. 本轮用户需求

1. 「把流派再细化一下吧，要不然我一个歌手一直做流行，迟早会爆红。」
2. 「版权这个事。」
3. 「还有就是专辑封面为什么不能改？」
4. 「规则适用整个游戏啊，不只是单单我一个人。」

---

## 1. 流派细化：5 大类 → 30 个新子流派（总计 64 个）

### 1.1 为什么以前「一直做流行迟早爆红」
旧版 `pop` 是一条从 1950 到 2030 都维持 0.70–0.78 的平滑长青曲线，玩家只要盯着 `pop` 发片，永远能吃到「当红流派」适配加成，也不存在听众腻味。新版把五大主流拆成**大类占位 + 具体子流派**：大类（`pop / rock / rnb / hiphop / country`）标 `parentOnly`，只用于旧存档兼容与展示，**不再出现在任何新企划、对手新作、本地乐坛新作、电台口味排行、地区推荐的可选列表里**。

### 1.2 流派结构（`src/game/genres.ts` 重写）
- 9 个大分组（`GENRE_GROUPS`）：流行 / 摇滚·金属 / R&B·灵魂·放克 / 嘻哈·说唱 / 乡村·根源 / 拉丁·世界 / 电子·舞曲 / 独立·另类 / 爵士·古典·传统。
- 新增 30 个子流派，每个都有**独立年代兴衰曲线、可用年代窗口、moods、颜色、说明文案**：
  - 流行（6）：`dancepop 舞曲流行`、`teenpop 青少年流行`、`electropop 电子流行`、`poprock 流行摇滚`、`adultpop 成人抒情`、`altpop 另类流行`
  - 摇滚（5）：`classicrock 经典摇滚`、`hardrock 硬摇滚`、`glammetal 华丽金属`、`poppunk 流行朋克`、`postgrunge 后垃圾摇滚`
  - R&B（4）：`contemporaryrnb 当代 R&B`、`newjackswing 新杰克摇摆`、`neosoul 新灵魂乐`、`altrnb 另类 R&B`
  - 嘻哈（5）：`boombap 老派说唱`、`gangstarap 匪帮说唱`、`crunk 旷克说唱`、`drill 钻头说唱`、`poprap 流行说唱`
  - 乡村（5）：`classiccountry 传统乡村`、`neotraditional 新传统乡村`、`brocountry 哥们乡村`、`outlawcountry 亡命乡村`、`countrypop 乡村流行`
  - 电子/拉丁补充（5）：`latinpop 拉丁流行`、`eurodance 欧陆舞曲`、`trance 迷幻舞曲`、`dubstep 回响贝斯`、`tropicalhouse 热带浩室`
- 每个流派有 `GENRE_AVAILABILITY` 年份窗口：例如 `teenpop` 1987–2012、`glammetal` 1982–1994、`newjackswing` 1986–1999、`postgrunge` 1992–2012、`drill` 2010s 后、`altpop` 2006 后，过期就不会在向导里出现。
- 家族工具函数：`genreFamilyOf`（子流派 → 大类，独立流派 → 自己）、`genreKinOf`（家族+亲缘去重）、`genreAffinity`（1 精确 / 0.78 大类 / 0.7 亲缘 / 0.55 同家族兄弟 / 0 无关）、`genreMatches`、`selectableChildrenOf`、`defaultSelectableGenre`（旧档 `pop` 自动落到当年最热的流行子流派）、`normalizeGenreForYear`、`pickerGenreGroups`、`genreGroupName`、`trendingGenres`（只取当年可选具体子流派）。

### 1.3 家族匹配改造（不再要求字符串完全相等）
`genreAffinity / genreMatches / genreFamilyOf` 已接入：电台格式偏好与口味（`radioformats` / `radiocharts` / `radiopromo`）、年代适配（`eras`）、编曲制作人契合（`songmix`）、企划主题契合 / 制作人匹配 / DJ 匹配（`projects`）、选秀与灵感（`sim`）、词曲作者匹配（`credits`）、代言品牌契合（`endorsements`）、商业企划条件（`marketplays`）、格莱美流派分类（`awards`）、艺人视觉主题（`avatar`）、厂牌契合文案（`actions`）、作品结算中的乡村/说唱/硬核判定（`releases`）。做 `dancepop` 的歌手配擅长 `pop` 的制作人不再被当「完全不搭」。

### 1.4 地区口味与市场风向（`regionspalate` / `marketwind`）
- `SUB_REGION_BASE` 为子流派写入各地区基础口味覆盖，合并进 `DEFS[].base`；未单独定义的子流派继承家族 base，年代波动按 `pow(家族波幅, 0.75)` 平滑。
- `regionGenreRanking` / `marketWindTable` / `topTastes` 只列当年可选的具体子流派；回看已消失旧曲风（如 1990 年榜单里的 disco）仍给合理参考名次。

### 1.5 UI 入口全部改成分组子流派
- **企划向导**（`wizards.tsx`）：主流派按 9 大类分组渲染；旧档里是 `pop` 自动换成当年可选子流派；选中后显示「同曲风重复疲劳 ×0.xx（已发 N 个同曲风 era）」提示；主题契合改用家族匹配。
- **自创艺人 / 人声转型**（`modals.tsx`、`PersonaPanel.tsx`）：流派下拉改为 `optgroup` 分组，自创默认取当年首个可选子流派。

### 1.6 对手、本地乐坛、补位池全部归一化
- `rivals.ts`：`makeRivalArtist` 新增 `pickRivalGenre`，把厂牌种子 `pop / rock / rnb / hiphop / country` 等大类或过期曲风落到当年可选的子流派（按 `genreFit` 加权）；`acclaimBase` 回退家族；狙击厂牌亲和度用 `genreAffinity`；MV/视频加成按家族判定。
- `localscene.ts`：`pickGenre` 改用 `availableGenres(year)`；`chartfill.ts`：`FILLER_GENRES` 改为 `GENRES.filter(g => !g.parentOnly)`。

---

## 2. 同流派重复疲劳（全游戏同一把尺，`releases.ts` + `rivals.ts` + `localscene.ts`）

### 2.1 公式
```
raw = Σ era权重 × exp(-相隔周数 / 360) × 相似度系数        // ≈7 年半衰期
相似度：完全相同 1.0 / 家族·亲缘 0.35 / 同家族兄弟 0.15
惩罚 = min(0.40, raw × 0.17)
倍率 = 1 − 惩罚，下限 ×0.60（封顶 −40%）
```
- 只用**早于本次发行**的 era，发片后倍率稳定，不会因后续作品被追溯打折。
- 同一 `projectId` 多张作品（先行单曲 + 专辑）只按权重最大的算一次：专辑 1.0 / EP 0.7 / 单曲 0.45。
- 效果：1 年内重复同子流派约 ×0.85；连续 3 个同曲风 era（每 1–2 年一张）约 ×0.65；换同家族兄弟约 ×0.98、亲缘约 ×0.95；跨大类换曲风清零。

### 2.2 三个使用方
- **玩家**：`artistGenreFreshness(s, artistId, genre, {beforeAbsWeek, excludeProjectId, excludeReleaseId})` 接入周结算 `genreF`，同一子流派连发会被听众嫌套路化。
- **对手**：`RivalArtist.genreEraLog`（最多 16 条）+ `RivalRelease.genreFatigueMult`，`makeRivalRelease` 按历史算疲劳；同时新增「对手也会转型」——每张新作约 72% 概率在同家族当年可选子流派里按 `genreFit` 加权换一个曲风（决定性哈希，不扰动旧随机流语义）；若新作原曲风的年代窗口已结束则先强制落到当年可选子流派（初始铺池的旧作保留年代标签）。避免整个对手世界卡死在同一子流派被疲劳压哑，也避免 1993 年还发 citypop、2013 年还发 teenpop 的新作。初始铺池显式带 `age`（包括 0）不计入历史，只有真正新发的 era 才记账。
- **本地乐坛**：`rollLocalSingle / rollLocalAlbum` 通过 `localGenreFresh` 乘疲劳。

---

## 3. 版权口径统一：词曲池 14%（单一事实来源）

- 词曲池比例统一从 `economics.ts` 的 `PUB_RATE`（= 0.14，r71 起就是 14%）读取，不再各处手写旧值 10%。
- `credits.ts`：所有说明、买断/分成提示改成 `${Math.round(PUB_RATE*100)}%`。
- UI 硬编码清理：`CreditPanel.tsx`（词曲池说明、分成按钮 title、歌手本人创作 chip）、`ArtistModal.tsx` 合约说明、`modals.tsx` 自创艺人说明全部改为 `PUB_RATE` 动态显示 14%。`Menu.tsx` 里 r71 的历史更新日志保留「10%→14%」记录。

---

## 4. 专辑 / 企划封面可改

### 4.1 之前为什么不能改
`Work.tsx`（作品页）和发行向导本来就能用 `CoverDesigner` 改封面，但两个最常用的入口没接：
- **制作企划页 Studio 的项目卡片**：只有封面展示，没有编辑入口（录制中/待发行都改不了）；
- **发行档案 ReleaseDetailModal**：已发行作品点进去只有只读封面，无法改。

### 4.2 实装
- `actions.ts` 新增 `updateProjectCoverAction(d, projectId, cover)`：直接写 `Project.cover`；若企划已定档/已发行（专辑走 `releaseId`，单曲按 `trackIds` 找对应 release），同步更新对应 `Release.cover`。
- `updateReleaseMetaAction` 改封面时反向同步 `Project.cover`（非版本/精选，且是企划主作品）。
- `Studio.tsx`：每张未取消的企划卡片操作行新增「🎨 改封面」按钮，点开内联 `CoverDesigner`，实时 `perform(updateProjectCoverAction)`，实时生效并同步到已定档/已发行作品；支持调色板/图案/字体/装饰与上传自定义图片。
- `ReleaseParts.tsx` `ReleaseDetailModal`：标签栏右侧新增「🎨 修改封面 / 收起封面编辑」，展开 `CoverDesigner` 走 `updateReleaseMetaAction`，同样双向同步制作企划。
- 发行档案与企划卡片都复用 `CoverDesigner`，不再有「封面锁死」的入口。

---

## 5. 顺手修掉的两个回归（与 r1022 直接相关）

1. **对手世界被新流派/疲劳压弱**：r1005 对手 #1 点数中位数在 2008/2012 掉到 0.52–0.55×。根因是：①初始铺池 `age=0` 也被记进 `genreEraLog`；②对手艺人 `genre` 终身不变，连续发片吃满重复疲劳。修复：`opts.age == null` 才记账 + 新作 72% 概率同家族换子流派（按 `genreFit` 加权）；新作若原曲风年代窗口已结束（如 1993 年的 citypop、2013 年的 teenpop）先强制 `defaultSelectableGenre` 落到当年可选子流派（初始铺池里带 `age` 的历史在榜作品保留年代标签，不追溯改旧作）。修复后 r1005 19/19 通过。
2. **对手电台软饱和在极端点数下卡同一个值**：`tanh` 在双精度里大 x 直接等于 1，1.6× 与 2.4× 封顶都是 104.5。改为有理饱和 `x/(1+x)`，仍单调渐近 1.1× 参考电台且永不等于精确上限，r1005 通过。

---

## 6. 测试与验证

- `npx tsc --noEmit` 通过。
- 新增 `scripts/r1022test.ts`（30+ 断言）全过：流派 64=5+59、大类不可选、分组/窗口/defaultSelectableGenre、家族亲和度 1/0.78/0.7/0.55/0、重复疲劳首次/单次/三连/兄弟/亲缘/跨大类/年代衰减/EP 权重、`artistGenreFreshness` 按 era 去重与 exclude、`PUB_RATE=0.14`、企划录制中改封面、发行档案↔企划封面双向同步。
- 回归：`palatetest` 全过（按家族匹配更新旧断言，7 市场 46 个当年可选曲风）；`r56test`、`realismtest`、`r46test`、`r1021test`、`r1020test`、`r1005test` 19/19、`r97test / r1008test / r1004test / r95test` 通过。（`r71test` 里「实战成本版税占比 >18%」1 项在基线 `da4807e` 上同样失败，属 r100.8 出版分成口径遗留，与本轮无关。）
- **全年代巡检 `scripts/probe1022years.ts`（1958–2026 共 69 年 × 每年 5 种子中位，每年采样 30 周后取中位；2021–2026 因新档起始年上限 2020 改为从 2020 连续模拟到目标年采样）：69/69 全部通过**：
  - 流派/选项：每年 `availableGenres(year)` 非空、不含 `parentOnly` 大类、4 大主流 `defaultSelectableGenre` 均落到合法子流派、选曲分组非空；可选子流派数量随年代从 1958 年 15 个逐步增长到 2008 年 48 个、2026 年 45 个。
  - 对手单曲 #1 点数：年度中位 0.69–1.15× 参考冠军周（均值 0.86，中位 0.85），没有任何一年整年塌掉或虚高。
  - 对手单曲 #1 纯销：年度中位 0.39–0.86× 参考（均值 0.62）。**60/70 年代实体不夸张**：1960 约 32 万、1965 约 40 万、1970 约 34 万、1975 约 27 万张/周；**00 年代初期单曲低销也对**：2000 约 7.7 万、2002 约 4.3 万、2003 约 2.1 万张/周，到 2006–2008 数字下载期才回升到约 19–21 万张/周；2020 年代纯销 1–1.5 万/周。
  - 对手单曲 #1 电台：年度中位 0.74–0.99× 参考（均值 0.90），全年最高单曲电台不超过参考 ×1.036（电台硬上限为 ×1.1），1958–2026 没有年代塌陷也没有 2 亿听众那种爆表。
  - 对手专辑 #1 销量：年度中位 0.35–1.23× 参考（均值 0.88），实体/下载年代 0.85–1.23×，流媒体时代随纯销萎缩（2020 后 0.35–0.41×）；仅作观测，未放宽到必须 1.0。
- `npm run build` 产出 `dist/`；桌面端 zip 与 iPad 未签名 IPA 由 GitHub Actions 构建交付。

## 7. 旧存档兼容

- 旧存档里的 `pop / rock / rnb / hiphop / country` 大类仍能读取和展示；企划向导打开时自动切到当年可选子流派。
- 旧企划里的曲风字符串不迁移、不重算历史；`artistGenreFreshness` 只统计已上线作品，老存档首次发新作会按现有作品历史正常计疲劳。
- 新增字段 `RivalArtist.genreEraLog?`、`RivalRelease.genreFatigueMult?` 全部可选，缺失按 0 / 1 兼容。