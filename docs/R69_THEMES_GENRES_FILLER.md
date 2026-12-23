# r69：主题多选 · 流派混搭 · filler 可造出好歌（gem）

> 版本：1.69.0 (69) · 2026-12-23 · 回应「filler 可以造出好歌，歌的主题可以多选，甚至流派也可以混搭。继续深度学习」

## 1. 深度学习：现实里的多主题、流派混搭与「deep cut / B 面遗珠」

### 1.1 主题可以多选：一首歌常常同时写两三种情绪
- 流行歌曲很少只有单一情绪：分手歌常同时写「失恋 + 自我成长 + 怀旧」，派对歌常同时写「狂欢 + 孤独 / 暗恋」，夏日歌常叠加「青春 + 公路 + 怀旧」。多主题并不等于多首歌，而是让同一首 3 分钟作品拥有更立体的叙事层次。
- 游戏模型：主题最多 3 个，第 1 个为主主题；多主题提高歌词维度与契合收益，但每个额外主题让整张作品的整体性 -0.8（概念更杂），同时任一主题与流派契合即可建立基础契合，避免「副主题选错反而拖垮整首歌」。现实中 cool / deep cut 常因「歌词有第二层意思」被乐迷反复解读，与游戏里 deep cut/gem 的叙事一致。
- 现实参照：Fleetwood Mac《Silver Springs》（Rumours 时期 B 面遗珠，后成现场经典）、Radiohead《Let Down》（2025 年因 TikTok 首次进入 Hot 100 第 91 名）、Kate Bush《Running Up That Hill》（发行 37 年后借影视/TikTok 回榜）、Pavement《Harness Your Hopes》（原本是 B 面，多年后经算法/TikTok 成为其唯一美国金唱片单曲）。

### 1.2 流派可以混搭：跨界热单往往不是「纯血」
- 真实热单经常把两种或三种流派装进同一首歌：
  - **Old Town Road**（Lil Nas X / Billy Ray Cyrus）：country × trap，Hot 100 冠军 19 周；
  - **Despacito**（Luis Fonsi / Daddy Yankee / Justin Bieber remix）：Latin pop × reggaeton × urban，Hot 100 冠军 16 周；
  - **Uptown Funk**（Mark Ronson / Bruno Mars）：funk / R&B × pop，Hot 100 冠军 14 周，Billboard 2010 年代 Hot 100 第一；
  - **Havana**（Camila Cabello / Young Thug）：Latin × pop × hip-hop；
  - **Linkin Park《Hybrid Theory》**：metal × rap × alternative rock × pop，史上最畅销出道专辑之一；
  - **Jelly Roll《Need a Favor》**：country × rock × gospel × soul，同时登顶 Country Airplay、Hot Rock、Alternative 榜。
- 游戏模型：`genreMix` 最多 3 个流派，主流派权重最高（双流派 72% / 28%，三流派 60% / 25% / 15%）：
  - 加权艺人亲和度（强项 + 弱项混合不会像纯单流派那样走极端）；
  - 加权制作人匹配（制作人只擅长一半时拿部分加成，全擅长才满额）；
  - 加权商业抓耳加成（pop/hiphop/disco/edm 按权重给 +4 钩子）；
  - 加权硬核流派占比（≥50% 才按硬核脏标规则判定）；
  - 融合创意：双流派 +1.2 质量 / +0.6 抓耳，三流派 +1.7 / +0.9；每个额外流派整体性 -1.2，且 1990 年不能选 trap、1960 年不能选 K-Pop 等年代不存在的流派（按年份自动过滤）；
  - 混搭流派进入 `projectGenres` / `releaseTrackGenres`，不同市场可凭自己的口味（如美国吃 country、拉美吃 latin、欧洲吃 pop/edm）从混搭作品里选代表曲风，影响海外销量与地区榜。
- 边界：榜单归档仍只有一个主 `genre`（主流派）用于显示与榜单口径；混搭只是创作与市场口味层面的加权，不改变 Hot 100 / Billboard 200 主分类。

### 1.3 filler 也可以造出好歌：deep cut 不是垃圾
- 传统认知里量产 filler 是「凑数曲」；但现实专辑的 deep cut / B 面 / 写歌营批量曲目里有不少后来被乐迷发现的好歌：
  - Billie Eilish《Birds of a Feather》最初并非主打单曲，发行后凭流媒体与粉丝传播反超主打，成为专辑最强热单之一；
  - Fleetwood Mac《Silver Springs》最初只是《Go Your Own Way》B 面与 Rumours 弃曲，后来成为乐迷最爱的 deep cut 之一；
  - Pavement《Harness Your Hopes》是 B 面旧曲，2020 年代借 Spotify 算法与 TikTok 翻红，成为乐队唯一 RIAA 金唱片单曲；
  - Radiohead《Let Down》1997 年未发单曲，2025 年因 TikTok 首次进入 Hot 100（#91）；
  - The Walters《I Love You So》、Evergreen（87 秒旧歌 2024 年英国榜 35 周）等 sleeper hit 均由非首单/旧作翻红。
- 因此 r69 把 filler 从「一律 72/68 封顶」改成 **普通偏低 + 小概率出彩（gem）**：
  - 普通 filler：中心仍为团队正常水准的 85% / 82% + 6 / 4（不膨胀），方差约 3.5–3.8，仍拉低均质与整体性；
  - **gem 概率**：`fillerGemChance = clamp(10% + 制作人星级×1.8% + 实验制作 +3% + 创造力≥68 +1.5% + 写作≥70 +1.5%, 8%, 24%)`；
  - gem 额外 **质量 +4–12 / 抓耳 +3–11**（22% 的 gem 再加 2–5 / 1–4），单曲最高 96 / 94，强团队常见 80+；
  - gem 标记 `fillerGem`、备注「意外捡到宝」，**不计入 `fillerRatio` 凑数曲**（不再按 ×20 扣乐评）；普通未扶正 filler 仍照旧计入；
  - 翻红权重：每首 filler 每周翻红概率按 `0.45 + 1.15 × (质量×0.45 + 抓耳×0.55)/100`（gem 再 ×1.15）加权——好歌更容易被粉丝/短视频翻出来；未扶正前仍不可打单，翻红或回炉后解锁单曲资格；回炉/翻红上限同步提升至 96 / 94，不再把高质 gem 回炉成 86。
- 研究来源：Vulture《How Fans Made Billie Eilish’s ‘Birds of a Feather’ a Hit》、American Songwriter《3 Deep Cuts From Classic Albums Fans Now Love More Than the Hits》、BBC《The Night We Met, Evergreen and more 2010s songs that became sleeper hits》、Uncut《These songs were decades old. Then they became hits again》、Billboard《Country’s Rap Revival》、BMI《The Power of Hybrids》、Billboard《Uptown Funk: Songs That Defined the Decade》。

## 2. 实现

### 2.1 新增 `src/game/songmix.ts`（纯函数单一事实来源）
- 常量 `MAX_SONG_THEMES=3` / `MAX_SONG_GENRES=3`；权重 `[1] / [0.72,0.28] / [0.6,0.25,0.15]`。
- 规范化与读取：`normalizeThemes`、`projectThemesOf`、`trackThemesOf`、`composeGenreMix`（按年份过滤不存在的流派）、`projectGenreMixOf`、`trackGenreMixOf`；旧存档仅 `theme` / `genre` 时自动退化为单元素。
- 混搭计算：`genreMixWeights`、`genreMixWeighted`、`genreMixAffinity`、`producerGenreMatch`、`commercialGenreHookBonus`、`hardGenreShare`、`isHardGenreMix`、`genreFusionBonus`、`genreMixCohesionPenalty`。
- 多主题：`themeMixEffect`（单主题精确等于旧规则：契合 +4/+2、不契合 -2/-2；额外契合主题 +0.8/+0.4，不契合 +0.1；额外主题整体性 -0.8；任一节日主题 → holiday）、`themePreferenceMatch`、`isHolidayProject`。
- 统一预估：`projectBaseStats`（质量 / 抓耳 / 亲和度 / 制作人匹配）供 `projects.trackBase` 与 `estimateProjectQuality` 共用，单主题/单流派与旧公式一致；`mixSummaryLines` 生成向导说明。
- 展示与旧曲库：`projectMixLabel`、`trackMixBadges`、`mixHighlight`、`vaultTrackThemes`、`vaultTrackGenreMix`。

### 2.2 `src/game/projects.ts` / `types.ts`
- `Project`、`Track`、`VaultTrack` 新增可选 `themes?: string[]`、`genreMix?: GenreId[]`；`Track` 新增 `fillerGem?: boolean`；旧 `theme` / `genre` 保留为第一主项以兼容全部旧逻辑与旧存档。
- `CreateProjectParams` 新增 `themes?` / `genreMix?`；`createProject` 规范化并存储（混音专辑 `themes=[]`、`genreMix=[genre]`）；所有生成曲目经 `rollProjectTrack` / `trackBase` 继承企划主题与流派混搭（多曲风变体曲目按其自身流派），`evaluateSpark` 支持多主题与混搭流派火花（混搭 +0.12 火花分、标签「流行×嘻哈 混搭火花」）；`finalizeProject` 应用多主题/混搭整体性代价、节日识别（任一主题为节日）、硬核占比脏标判定、偏好按任一选中主题判断；`estimateProjectQuality` 与旧 `estimateQuality` 兼容。
- 收录 / 旧作新收 / 曲库 / 取消专辑恢复均保留 `themes` / `genreMix`；`createAlbumCollection` 初始化 `themes: []`、`genreMix: [artist.genre]`；`removeTrackToVault`、`addVaultTrackToProject`、`moveRecordedSongToVault`、`addRecordedSongToAlbum`、`addReleasedSingleToAlbum`、`cancelProject` 同步。

### 2.3 filler gem（`projects.ts` / `releases.ts` / `workscore.ts`）
- `FILLER_QUALITY_CAP 72→96`、`FILLER_HOOK_CAP 68→94`；`fillerBase` 普通中心保持 85%/82% + 6/4。
- 新增 `fillerGemChance`（8%–24%）与 `rollFillerStats`；`batchProduceFiller` 每首掷骰——gem 写入 `fillerGem: true` 与「意外捡到宝」备注；继承 `themes/genreMix`；日志/新闻汇报 gem 数量。
- `fillerBatchPreview` 新增 `gemChance / estGemQuality`，`estQualityMax/estHookMax` 扩展至 96/94 区间；`FillerBatchModal` 更新 gem 说明与动态上限显示。
- `reworkFiller` 与 `rollFillerBreakout` 上限改 96/94（不再把高质 gem 压回 86）；`rollFillerBreakout` 按质量/抓耳加权每首概率（gem ×1.15）。
- `workscore.ts` `fillerRatio` 排除 `fillerGem`（普通未扶正 filler 仍计入）；`Studio.tsx` / `Work.tsx` 为 gem 显示金色「✨ filler gem」chip。

### 2.4 多市场曲风识别（`trackmeta.ts`）
- `projectGenres` 与 `releaseTrackGenres` 合并曲目/企划 `genreMix` 的全部流派；`releaseGenreForMarket` 可在混搭流派中按市场口味选择代表曲风（如 pop×country 在英国/美国可各取所长），地区口味/市场推广与销量随之受惠。

### 2.5 UI / 文案 / 文档
- `wizards.tsx`：制作企划向导第 1 步支持主流派 + 最多 2 个混搭流派（含权重 chip、年代过滤、混搭提示），主题卡片多选（主主题/主题2/主题3、最多 3 个、至少保留 1 个）；第 2 步制作人显示混搭匹配百分比；预估使用 `estimateProjectQuality` 并按任一选中主题判断偏好；右侧显示 `mixSummaryLines`；提交传 `genreMix` / `themes`。
- `Studio.tsx`：企划卡片/制作日志/曲目表/待发行/曲库显示多主题与混搭流派、gem chip；制作要诀新增 r69 说明；`Menu.tsx` 新增 r69 规则块并更新 r61 filler 旧上限描述；`marketplays.ts` 研究来源追加 7 条现实案例来源；`actions.ts` 启动新闻显示主题/流派混搭。
- `App.tsx` 页脚 r69、`public/sw.js` `encore-shell-v69`、`project.pbxproj` `1.69.0 / 69`、README / `docs/IPAD_SIDELOAD.md` 同步。

## 3. 旧存档兼容
- 所有新字段均可选；`normalizeThemes / projectThemesOf / projectGenreMixOf / trackGenreMixOf` 对旧存档仅 `theme` / `genre` 返回单元素数组；`fillerGem` 缺失按普通 filler 处理；旧 `fillerRatio` 计算对无 `fillerGem` 曲目行为不变。
- 旧 `estimateQuality` 签名保留；旧 `createProject` 只传 `theme` / `genre` 自动生成 `themes=[theme]`、`genreMix=[genre]`；旧测试与旧存档继续通过/读取。
- 空值/NaN 风险：`themeMixEffect` 未知主题被 `normalizeThemes` 过滤；`composeGenreMix` 未知流派过滤；`rollFillerStats` 概率/数值钳制；旧 `gameState` 无 `themes/genreMix` 不会创建 NaN。

## 4. 验证

- 新增 `scripts/r69test.ts`：**28 项断言全过**——主题规范化/旧兼容/节日/偏好；流派规范化（年代过滤）/权重/加权亲和度/制作人匹配/商业与硬核加权/融合加成/整体性代价；单主题旧公式一致、多主题收益、无契合多主题、节日识别；`projectBaseStats` 双/三流派收益、多主题收益、脏标/双版本预览；`createProject → finalizeProject → createSingleRelease` 集成（字段落库、曲目继承、项目曲风集合、单曲发行流派与节日、旧调用兼容）；filler gem 概率范围、确定性、400 次掷骰分布（gem 平均质/抓耳显著高于普通，最高可破旧 72 上限）、批量生成继承主题/混搭与 gem 标记、`fillerRatio` 排除 gem；混搭说明文案；旧曲库字段兼容。
- 全套快测：**55 个测试全部 PASS**（54 个既有 + `r69test`）。
- 3 个长测全部 PASS / 异常 0（`longtest 1990 40 390`、`longtest 1958 35 389 partial`、`autolong 1995 15 395`）。
- `tsc --noEmit` 通过；`vite build`：`assets/index-CtfrAgg6.js`（2,473,952 B）+ `assets/index-C1eQz7zZ.css`（78,278 B）；同步 `ios/App/App/public`；Win 打包 `release/Encore-win32-x64`：209 个文件 ≈ 2,098.4 MB。
- r69 UI 巡检 **11/11 PASS**、console error 0：页脚 r69；规则百科含 r69 规则块（主题多选 / 流派混搭 / filler gem）与 r64–r68 全部规则；新增制作企划向导 r69 检查（主题多选 3 个并显示 3/3、流派混搭主 + 嘻哈 25% / 摇滚 15%、混搭摘要与 0 NaN）；其余 r64 巡检项全部通过。
- iPad 适配巡检（触屏粗指针模拟）竖屏 744×1133 / 横屏 1133×744：11 个主页面全部打开、无横向溢出、独立窗口不超出视口、规则百科 / 创立子厂牌弹窗铺满视口且底部按钮可见、0 控制台错误。
- exe CDP 冒烟 PASS：加载 `resources/dist/index.html` 的 `./assets/index-CtfrAgg6.js`；页脚「更新版 · 2026-12-23 · r69」；SW `encore-shell-v69`；r52–r69 全部文案存在于 bundle；推进一周后 Electron IPC `saveMeta`/`saveRead` 字符串存档正常（`auto.json` 约 1.2MB、周次一致、`community.rates` 存在、自动存档开启）。
- 提交与远端：`9886185 r69: multi-theme, genre mix, filler gems`（20 files，+1054/−189）→ 经 Git Data API 推送至 main `bf107b76d91f787dc5ff04a2638a68487edd7902`（parent tree 校验通过）。
- CI：Pages run `51299003681` success；push 触发的自动 iOS run `51299003655` 已取消，手动 `workflow_dispatch`（`runner=macos-15-intel`）run `51299046885` success。
- 线上校验：https://memyselfei.github.io/Encore/ 的 `index-CtfrAgg6.js` / `index-C1eQz7zZ.css` 哈希与本地 dist 一致，SW 为 `encore-shell-v69`，r69 文案在线可读。
- iOS IPA：`release/Encore-unsigned-ipa-r69/Encore-unsigned.ipa`（38,664,735 B；`1.69.0 (69)`、`com.encore.labelgame`、显示名「金曲年代」、iOS 16.0+、`index-CtfrAgg6.js`、SW v69、r69 文案齐备且 bundle 与本地 `ios/App/App/public` 一致）；`release/Encore-unsigned-ipa-r69.zip`（38,665,098 B）。
