# r41 调研补遗：ATRL 数据党社区二轮深挖

> 接 `docs/MARKET_RESEARCH_R40.md`。r40 把主干规则、37 种打法与精选正撞/档期对撞做进游戏后，这一轮直接阅读了 ATRL 多个具体讨论帖（含高赞回复与数据党长评），把上一轮没吃透的细节补成 **7 种新打法 + 版本通胀/SPV 过低反噬系统**。

## 一、这一轮在 ATRL 具体读了什么

### 1. 2025-10 Hot 100 Recurrent 新规讨论（12 页，Charts & Sales）
帖：*Billboard announces new Hot 100 recurrent rules*（2025-10-20，https://atrl.net/forums/topic/517304-billboard-announces-new-hot-100-recurrent-rules/）
- 高赞回复：**“Songs like Lose Control can finally leave the chart.”**（像《Lose Control》这样的歌终于能离开榜单了）、“This is a good rule change.”；另一派则认为“Let charts represent what is popular, it's the point.”（榜单就该代表当下流行）。
- 数据党指出 **#5 以下 78 周 / #10 以下 52 周 / #25 以下 26 周 / #50 以下 20 周** 四档之间差距巨大（“The difference of 50+ weeks between the top 5 and top 25 rules is huge though”）。
- 社区预期：**《Lose Control》《Die With a Smile》《Beautiful Things》等长红老歌会被清出**；“圣诞歌也不会在 12 月堵塞那么多位置”（“The Xmas songs will also not clog up as much space during December”）。
- 落地：游戏 r38 已实现 2025 四档 Recurrent；本轮修正长测不变量——不再用“最大周数 > 52 即异常”一刀切，而是逐档按“满 N 周且低于某名次才转出”精确校验（旧规则允许在榜 52 周以上的 Top 25 长红热单），并把 ATRL 对 Lose Control 等长红歌的讨论补进规则图鉴。

### 2. 2026 Billboard 折算公式再改（6 页，Charts & Sales，2025-12-16）
帖：*Billboard changes the Hot 100 and B200 formula, gives more weight to streaming*（https://atrl.net/forums/topic/521382-billboard-changes-the-hot-100-and-b200-formula-gives-more-weight-to-streaming/）
- 原帖逐字引用 Billboard：自 **2026-01-17 榜单（统计 1/2–1/8 数据）** 起，每个专辑消费单位 = **1,000 次付费/订阅点播官方音频或视频流**，或 **2,500 次广告支持点播流**（此前为 1,250 / 3,750）；销量与下载折算不变。
  - 广告支持流所需数量减少 **33.3%**，付费流减少 **20%**；Hot 100 的付费:广告流权重比从 **1:3 收窄为 1:2.5**。
- 数据党反应：“Cowboy Carter would have debuted with approx. 290k units from streaming alone under this rule rather than the actual 232k”（同一张专辑在 2026 规则下仅流媒体就有约 29 万单位，而当时实际 23.2 万）。
- 社区担忧：“流媒体更重后，靠纯销的专辑会更快暴跌；Greatest Hits（不是真实消费）与圣诞/长专辑会更占便宜”；也有人喊“下一步该限制 variants、mass looping/streaming、mass buying”。
- 落地：游戏 r38 已写入 2026 规则（B200 付费 1000 / 广告+视频 2500；Hot 100 付费 1.0 / 广告+视频 0.4 / 被动 0.25）；本轮在规则图鉴美国“榜单口径/公式”中明确标注 1:2.5 与 ATRL 社区担忧，并加入来源；同时新增 **版本通胀/SPV 过低反噬** 回应“variants/mass buying”争议。

### 3. 英国专辑榜“前两首热单中立化”：UK Charts 讨论（3 页）+ MAYHEM 出榜帖（8 页）
帖：*What do you think of UK's chart rule of excluding top 2 streamed songs from an album?*（https://atrl.net/forums/topic/509556-what-do-you-think-of-uks-chart-rule-of-excluding-top-2-streamed-songs-from-an-album/）
帖：*Lady Gaga's MAYHEM DEPARTS the UK Albums Charts after only 17 weeks.*（https://atrl.net/forums/topic/509548-lady-gagas-mayhem-departs-the-uk-albums-charts-after-only-17-weeks/）
- 规则讨论帖高赞观点：
  - “**One or two songs doing heavy lifting do not a successful album make**”（一两首歌扛整张专辑不算成功专辑）。
  - “Album units should reflect how many times people listen to an album from beginning to end; not how many times a hit song off an album was streamed.”
  - 有人指出副作用：“someone who releases more singles will likely do better on the charts”（愿意持续打多首单曲的艺人更占便宜）。
- MAYHEM 帖粉丝直接说：“This is good indicator how album would've fared in US too without Bruno's song, because **UK chart rules exclude top 2 streaming songs**”；并统计该专辑在澳、爱、新、丹、瑞典、荷兰等市场同样短命。
- 落地：新增英国专属 **「专辑深度战：多首曲目同步打单」**——只有同一企划已有 ≥2 首已上线单曲（连同本作形成 3 首以上曲目深度）才能启动；效果为英国实销 ×1.28/流媒体 ×1.18（4 周）+ 专辑 boost ×1.08。它把“单曲多的人更占优”的社区观察变成英国市场的独特策略，并与「专辑后追加单曲」形成真实联动（先追加 2 首后续单曲，再启动英国深度战）。

### 4. 多版本通胀第 2 页数据党盘点 + SPV（每版本销量）帖
帖：*Should Billboard ban variants?*（第 2 页，https://atrl.net/forums/topic/516280-should-billboard-ban-variants/page/2/）
帖：*The rules are changing, what is your fave's SPV?*（https://atrl.net/forums/topic/500604-the-rules-are-changing-what-is-your-faves-spv/）
- 数据党盘点：“**The Weeknd has 80+ merch variants; Gaga had 23 variants; Billie had 20; Olivia had 22.**”
- 主流意见：“**2–3 variants are fine** in my opinion, I think it should be to buy your favourite, not to build FOMO and push people to buy all of them.”；“buying multiple copies (especially more than 5, let alone 20) of the same album is crazy.”
- 另一类批评：“limited edition pressing variant only available for 24 hours — fifty-seven times per era”；“Putting out multiple variant exclusive tracks so you need to buy them all to get the full recording is lowkey unethical.”
- 也有为实体辩护：“for smaller artists/bands physicals are pretty important. A lot of them probably wouldn't even be able to put an album out without them.”
- SPV 帖：假设 Billboard 用 **SPV = 总销量 ÷ 版本数** 计算，“100 万张 ÷ 10 个版本 = 10 万”；跟帖确认“**标准版 + 豪华版算 2 个版本**”；结论是版本越少 SPV 越高、只发一个版本反而最优。
- 落地：新增 **版本通胀 / SPV 过低反噬**（规则见下）：同一作品叠加第 2 种版本类打法，或同一艺人 26 周内推出第 3 种版本（含豪华/现场/纪念版），触发数据党与歌迷批评：粉圈口碑 -2、公众口碑 -1.5，并在历史记录打上「⚠️ SPV 过低争议」。2–3 个版本是安全区，过度堆版本才会反噬；普通非版本打法不计数。

### 5. 日本 Diva Rate 第 10 页：宇多田《First Love》专辑后补发同名曲 & DISTANCE vs A BEST
帖：*The ULTIMATE Diva Rate: Japan Edition*（第 10 页，https://atrl.net/forums/topic/511188-the-ultimate-diva-rate-japan-edition/page/10/）
- 长评提到：“The singles run for the record had initially stopped after just two, but **huge fan demand forced them to release the title track as another single shortly after the album launch. This was the right choice, as it became the...**”（《First Love》原定单曲只发了两首，歌迷强烈要求在专辑发行后补发同名曲，结果成为超级热单）。
- “Can You Keep A Secret?”是宇多田自作词曲的《DISTANCE》最后一首单曲；帖中再次回顾 **DISTANCE vs A BEST 的“光歩大戦”**：“Two musical titans at the peak of their success going head to head... it truly is the kind of stuff they write articles about, even 25 years later.”
- 落地：新增全球可重复打法 **「专辑后追加单曲 / 粉丝呼声曲」**（1960+，专辑上线 26 周内、仍有未打单曲目）：自动选 hook+质量最高的未打单曲目生成一张待发行单曲；每张专辑最多 3 次，费用每次 +35%，公司冷却 2 周；新单曲热度 20 / 销量 ×1.12 / 流媒体 ×1.30（2 周），专辑热度 +8、销量 ×1.10（3 周）。既覆盖 Havana 式临阵换主打，也覆盖 First Love 式歌迷呼声曲，还能为英国专辑深度战凑够后续单曲。

### 6. Pentatonix 以不到 300 张挡住 Demi Lovato（Base，2 页）
帖：*TB: Pentatonix blocks Demi Lovato by less than 300 units despite Lovatics bulk-buying*（https://atrl.net/forums/topic/500558-tb-pentatonix-blocks-demi-lovato-by-less-than-300-units-despite-lovatics-bulk-buying/）
- 原帖：Pentatonix 首张冠军专辑卖出 **98,447** 单位（含专辑+流媒体等价），Demi Lovato《Confident》**98,176** 单位，相差 **271 单位**；Lovatics 在 Twitter 上团购并称专辑将捐给儿童医院。
- 跟帖：“the way demi is always blocked by like 10 units”“She always gets blocked by a few units”；也有人质疑“粉丝同一笔交易团购算不算榜”——再次呼应 SPV 与首周团购的边界。
- 落地：对撞/首周“贴身战”与 SPV 反噬机制共同体现“粉丝团购能改变临门一脚，但社区会用 SPV 审视实际需求”；规则图鉴美国保留该案例来源。

## 二、r41 新增 7 种打法一览（总数 37 → 44）

| # | ID | 市场/年份 | 名称 | 核心效果与条件 |
|---|---|---|---|---|
| 38 | `jp_kohaku` | 日本 / 1953+ | NHK 红白歌会出场 | 每年第 34 周后启动，单曲/专辑、发行 8 周内；日本实销 ×1.35/流媒体 ×1.20（4 周）、热度 +14、卖气 +8、口碑 +2/+1.5、粉丝 +2.5%；公司冷却 36 周 |
| 39 | `uk_album_depth` | 英国 / 1970+ | 专辑深度战：多首曲目同步打单 | 专辑上线 12 周内 + 同一企划已有 ≥2 首已上线单曲；英国实销 ×1.28/流媒体 ×1.18（4 周）、专辑 boost ×1.08、热度 +8、粉圈口碑 +1 |
| 40 | `us_festival_headline` | 美国 / 1999+ | 美国音乐节压轴（Coachella / Lollapalooza / Bonnaroo） | 知名度 ≥35、发行 4 周内；流媒体 ×1.28、销量 ×1.15（3 周）、热度 +14、话题 +10、粉丝 +3%/死忠 +2%、英欧澳新转播 +6% 实销/+12% 流媒体（3 周）；公司冷却 10 周 |
| 41 | `us_d2c_exclusive` | 美国 / 2004+ | 官网 D2C 独家预售（签名 / 限量编号） | 实体专辑、发行 4 周内、三项 D2C 配置未全开；开启 webStore + signedEdition + limitedEdition，销量 boost ×1.20（2 周）、粉圈口碑 +2、死忠 +5%、热度 +6；公司冷却 6 周；文案标注 2025 新规（D2C 数字专辑须兑换/最低 $7.99/最多 4 个独家数字版/首周中途不得加推） |
| 42 | `latam_portuguese_version` | 拉美 / 1970+ | 巴西葡语版（葡语重录/本地封面） | 适配流派单曲/专辑、发行 4 周内；拉美实销 ×1.28/流媒体 ×1.25（4 周）、拉美欢迎度 +2、热度 +6、粉圈口碑 +1 |
| 43 | `global_album_cut` | 全球 / 1960+ | 专辑后追加单曲 / 粉丝呼声曲（可重复） | 专辑上线 26 周内、有未打单曲目；自动生成待发行单曲（热度 20、销量 ×1.12、流媒体 ×1.30，2 周）；专辑热度 +8、销量 ×1.10（3 周）；同一专辑最多 3 次、费用 +35%/次、公司冷却 2 周 |
| 44 | `global_rsd_vinyl` | 全球 / 2008+ | Record Store Day 独立店彩胶限定 | 实体单曲/专辑、发行 4 周内；销量 ×1.12（2 周）、英/欧/澳新实销 ×1.12（2 周）、粉圈口碑 +1.5、热度 +6；公司冷却 4 周 |

## 三、版本通胀 / SPV 过低反噬规则

- 版本类打法（7 种）：日本多版本 CD、韩国小卡写真多版本、英国三格式实体、美国彩胶多版本、美国 Fan Pack、美国官网 D2C 独家预售、Record Store Day 独立店彩胶。
- 触发条件（任一）：
  1. 同一作品已经用过 1 种版本类打法，再用第 2 种（哪怕分别是不同市场的版本）；
  2. 同一艺人近 26 周内已用过 2 种版本类打法，或已有已发行的豪华/现场/纪念版（标准版 + 豪华版在 SPV 帖里算 2 个版本）使版本数达到 3 时，再使用版本类打法。
- 触发效果：粉圈口碑 -2、公众口碑 -1.5（在该打法自身口碑效果之后结算）；新闻 `📊 版本通胀争议：XX 被批“SPV 过低”` 解释 SPV = 总销量 ÷ 版本数；历史记录标记 `variantBacklash: true` 与「⚠️ SPV 过低争议」；UI 商战面板顶部与卡片说明公开展示规则。
- 安全区：同一作品只用 1 种版本打法、或同一艺人 26 周内版本类打法不超过 2 种且无特别版本叠加，不触发。

## 四、本轮测试与验收
- 新增 `scripts/r41test.ts`：44 种/7 新玩法/来源 49 条完整性；红白歌会（时间窗/冷却/卖气 +8/拒绝重赛）；英国专辑深度战（0/1/2 首单曲三种状态）；美国音乐节（知名度门槛/海外转播）；D2C（配置真实写入/三项全开拒绝）；巴西葡语版（欢迎度/地区倍率）；RSD（实体要求/多市场加成）；专辑后追加单曲（未发行拒绝、自动选曲、3 次重复与 +35%/+70% 费用、达到上限、曲目用尽、冷却、联动英国深度战）；版本通胀（第 1 次不触发、同作品第 2 次触发净变化粉圈 -0.5/公众 -1.5、普通电台不误触发、跨作品 26 周内第 3 次触发）全部通过。
- `r40test.ts` 更新为 44 种框架（通用场景 42/42 + r41 专项 2 种）；`longtest.ts` 把 37 种上限改为 44 种并允许长窗口/可重复打法真实联动（英国深度战通过「专辑后追加单曲」凑齐 3 首曲目深度）。
- 长测结果与最终构建见 README r41 章节。
