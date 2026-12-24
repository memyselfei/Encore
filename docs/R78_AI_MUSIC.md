# r78 · AI 音乐与流媒体治理写实

> 金曲年代 ENCORE 1.78.0 (78) · 2026-12-24
>
> 本轮流程：先做独立三轨深度调研（流媒体平台治理 / 法律、诉讼与授权 / 产业经济与粉丝接受度），再汇总为设计规格并实装。调研截止 **2026-12-24**；所有金额除注明外为美元。

---

## 一、为什么做这一轮：2023–2026 的关键事实

### 1. 供给侧爆炸，注意力与版税份额极小

| 事实 | 数据 | 来源 |
| --- | --- | --- |
| Deezer 全 AI 投稿增长 | 2025-01 约 **1 万首/日（占新上传 10%）** → 2025-04 约 2 万首（18%）→ 2025-09 约 3 万首（28%）→ 2026-01 约 6 万首（39%）→ 2026-04 约 7.5 万首（44%）→ 2026-07 均值约 **9 万首/日、峰值 >50%** | [Deezer 2026-04-20](https://newsroom-deezer.com/2026/04/ai-generated-tracks-represent-44-of-new-uploaded-music/)｜[Deezer 2026-07-21](https://newsroom-deezer.com/2026/07/ai-music-exceeds-50-percent-daily-uploads-deezer) |
| 播放份额 & 欺诈 | 全 AI 曲目仅占 Deezer 总播放 **1%–3%**；2025 年这类播放最高 **85%** 被判定欺诈并取消版税（全目录约 8% 为欺诈） | 同上｜[Deezer 2026-12-21](https://newsroom-deezer.com/2026/12/deezer-activates-ai-music-filter) |
| Spotify 清理 | 截至 2025-09 的 12 个月移除 **7,500 万+** spam 曲目（2024-04 起设 1,000 流年门槛）；2026 年再把 **5,000 万+** slop/spam 移出推荐（非全部下架） | [Spotify 2025-09-25](https://newsroom.spotify.com/2025-09-25/spotify-strengthens-ai-protections)｜[Spotify 2026-10-20](https://newsroom.spotify.com/2026-10-20/prioritizing-human-artistry) |
| 第三方交叉估算 | Spotify 2024 年起可匹配的 4,070 万首新歌（约 77% 目录）中，AI 占每周新发从 2024-01 不足 1% 升至 2025-11-03 当周 **>40%**（202,046 首 vs 人类 238,646）；AI 占目录 5.1%、推荐图仅 1.2%；2026 年 1–5 月 **92.7%** 的 AI 曲目播放 <1,000 次（人类 67.5%）；AI 仅占月度版税支出约 **0.3%** | [arXiv 2606.18052](https://arxiv.org/html/2606.18052v1) |
| 平台分化 | TIDAL：2026-07 全 AI 停付、2026-11-24 宣布禁用、**2026-12-09 起拒收/删除**（约 2,900 万首；94% 来自 Suno，96% 前 3 月零播放）；YouTube：2026-10 上线 Fully/Partly/No Gen AI 三级标签、**2026-12-04 起全 AI 排除订阅版税**；Apple Music 2026-03 四类 Transparency Tags、2026-08 起“实质使用 AI”须申报；Deezer 2025-06 起专辑级 AI 标注、2026-12-21 用户一键屏蔽；QQ 音乐/腾讯音乐 2025-09 起按中国《标识办法》核验显式 + 隐式标识，2026-03 起纯 AI 虚拟人声改走 UGC 激励；Bandcamp 2026-01 起禁全/大部分 AI | [TIDAL/Rolling Stone](https://rollingstone.com/music/music-news/tidal-bans-ai-music-1235663794)｜[YouTube](https://blog.youtube/news-and-events/youtube-ai-music-artist-protections/)｜[Apple/Variety](https://variety.com/2026/music/news/apple-music-to-label-ai-made-tracks-1236839371)｜[CAC](https://www.cac.gov.cn/2025-03/14/c_1743654684782215.htm) |
| 检测并非万能 | Deezer 自称 99.8% 准确率，但 arXiv 实测其同源傅里叶检测器在 MP3 压缩 / 变调 / 混响 / 自编码重建四种简单处理下 **5/5 被绕过**（对抗训练可回升约 95%，清洁准确率 99%→98%）；给 11 家发行商投 88 首 AI 曲，5 家禁止 AI 的发行商中 4 家全部放行，仅 15 首被 2 家拒收 | [arXiv 2606.18052](https://arxiv.org/html/2606.18052v1) |

**设计结论**：AI 曲目“供给≠收入”。游戏不奖励海量上传，而是把**平台投稿配额、检测概率/罚则、洪流稀释系数**做成真实成本；同时保留 2023 年早期套利窗口，让玩家体验从“无规则红利”到“合规成本”的年代变化。

### 2. 诉讼—和解—授权：从被告到 licensed 平台

| 时间 | 事件 | 关键条款 / 数字 | 来源 |
| --- | --- | --- | --- |
| 2024-03-21 / 07-01 | Tennessee **ELVIS Act** 签署 / 生效 | 将声音及 AI 模拟纳入保护，禁止以工具主要用途生成特定人声音；首例大案 Elvis Presley Enterprises v. Suno（2026-11-06，N.D. Cal. 3:26-cv-13398；11-13 增列 100+ 输出；ELVIS Act 损害主张“超过 5,000 万”，版权 859 首 × $150K ≈ $1.2885 亿） | [TN Governor](https://www.tn.gov/governor/news/2024/3/21/photos--gov--lee-signs-elvis-act-into-law.html)｜[CourtListener](https://www.courtlistener.com/docket/75087621/elvis-presley-enterprises-llc-v-suno-inc) |
| 2024-06-24 | RIAA 协调 UMG / Sony / Warner 起诉 Suno & Udio | Suno 662 首、Udio 1,670 首；按故意侵权上限 $150K/首，名义上限约 $9,930 万 / $2.505 亿 | [RIAA](https://www.riaa.com/record-companies-bring-landmark-cases-for-responsible-ai-againstsuno-and-udio-in-boston-and-new-york-federal-courts-respectively/) |
| 2024-09-17 → 2025-01-01 | 加州 **AB 2602**（劳动法 §927）与 **AB 1836**（民法典 §3344.1）签署 / 生效 | 数字复制品替代真人新表演的合同须具体描述用途 + 律师/工会代表，否则不可执行；已故艺人数字复制品须遗产同意（赔偿实际损失或 $10,000 孰高，新闻/评论/戏仿例外） | [CA Governor](https://www.gov.ca.gov/2024/09/17/governor-newsom-signs-bills-to-protect-digital-likeness-of-performers) |
| 2025-08-05 | Kobalt × ElevenLabs | 出版 + 录音约 **50/50 对等分账**，Kobalt 获最惠国条款；仅 Kobalt 控制 100% 机械权且经 Merlin 清权的曲目可参与，按训练集曲目占比分 royalty pool | [MBW](https://www.musicbusinessworldwide.com/kobalts-ai-suno-most-favored-nation-deal) |
| 2025-10-29 / 11-19 / 11-25 | UMG×Udio、Warner×Udio、Warner×Suno 和解转授权 | “compensatory legal settlement” + 录音/出版授权；2026 年推出仅以授权音乐训练的订阅平台；艺人逐项 opt-in 姓名/形象/声音/作品；Suno 免费层禁下载、付费层设上限；公开文件未披露金额/股权 | [UMG](https://www.universalmusic.com/universal-music-group-and-udio-announce-udios-first-strategic-agreements-for-new-licensed-ai-music-creation-platform)｜[WMG](https://www.wmg.com/news/warner-music-group-and-suno-forge-groundbreaking-partnership)｜[MBW 授权解剖](https://wearethemusicmakers.co/news/2026/10/ai-music-licence-anatomy-udio-suno-settlements) |
| 2026-01-20 / 04-09 / 06-03 / 08-12 / 09-09 | Merlin×Udio；Kobalt×Udio；Suno 融资 4 亿美元、估值 **54 亿美元**（2025-11 为 2.5 亿/24.5 亿）；BMG×Suno（逐艺人 opt-in）；Suno v6/v6-Wild 上线（训练语料来自 Warner / BMG / Believe） | 授权平台成主流；Suno 付费订户“远超 200 万”（2026-11 Warner 电话会） | [Merlin](https://merlinnetwork.org/merlin-and-udio-partner-to-advance-ai-for-independent-music)｜[Reuters 融资](https://www.reuters.com/legal/transactional/ai-music-startup-suno-raises-funding-54-billion-valuation-2026-06-03)｜[BMG](https://www.bmg.com/news/bmg-and-suno-announce-global-strategic-alliance-advancing-ai-music-opportunities-and-revenue-streams) |
| 2026-05-21 → 10-20 | Spotify × UMG / Merlin / Kobalt / Believe-TuneCore 授权协议 | 面向 Premium 附加包，仅参与艺人/词曲人作品可用；分成在既有流媒体版税之外；2026-12 报道覆盖训练、Prompt/推理引用与流媒体三类 | [Spotify 2026-05-21](https://newsroom.spotify.com/2026-05-21/universal-music-group-spotify-licensing-agreements-fan-made-covers-remixes)｜[Spotify 2026-08-13](https://newsroom.spotify.com/2026-08-13/kobalt-spotify-licensing-agreements-fan-made-covers-remixes) |
| 2026-07-20 / 09-18 | Sony 对 Udio 二次起诉（30,117 首）；UMG + Sony 对 Suno 二次起诉（60,202 首，指向 v6）；截至 2026-12 审前，无 fair use 裁决 | 和解并不等于行业终局 | [DataPacts Udio](https://datapacts.com/cases/umg-udio)｜[DataPacts Suno](https://datapacts.com/cases/umg-suno) |
| 2026-07-31 | 慕尼黑地方法院 GEMA v Suno 一审基本支持 GEMA | 禁止为美国训练复制 6 首作品、禁止在德国存储于模型参数及提供模型/输出，损害赔偿待算，每次违反可罚 25 万欧元；未生效 | [判决](http://openjur.de/u/2552320.html)｜[Reuters](https://www.reuters.com/world/german-court-rules-ai-music-firm-suno-broke-copyright-rules-2026-07-31) |

**监管与软法**：
- **EU AI Act**（Reg. 2024/1689）：GPAI 义务 2025-08-02 适用（技术文档、版权合规政策含 TDM 退出、训练内容摘要；旧模型 2027-08-02 前补交），委员会含罚款执法权 2026-08-02 起，GPAI 违规最高 **1,500 万欧元或全球营收 3%**；Art.50 深度伪造透明度 + 机器可读标记 2026-08-02 适用（旧系统宽限至 2026-12-02）。[EU GPAI 指南](https://digital-strategy.ec.europa.eu/en/policies/guidelines-gpai-providers)｜[Art.50 FAQ](https://digital-strategy.ec.europa.eu/en/faqs/transparency-obligations-under-article-50-ai-act)
- **中国《人工智能生成合成内容标识办法》**：2025-09-01 施行；音频须加语音/节奏提示等显式标识，文件元数据加隐式标识；无显式标识内容须留日志 ≥6 个月，应用商店核验。[CAC](https://www.cac.gov.cn/2025-03/14/c_1743654684782215.htm)
- **NO FAKES Act**：2024-07 首提、2025-04 重提、2026-05-20 修订为 S.4591/H.R.8915；2026-06-18 参院司法委通过，截至 2026-12 **未院会表决、未成法**——因此游戏只把它当“未来立法风险”，不当作已生效法律。[Congress.gov](https://www.congress.gov/bill/119th-congress/senate-bill/4591)
- **纽约**：2024-12 签 GOL §5-302（合同规则 2025-01-01 生效）；2025-12-11 又签 S.8391（死后 §50-f 数字复制品）与 S.8420（含合成表演者广告须显著披露，2026-06-09 生效）。[NY §50-f](https://www.nysenate.gov/legislation/laws/CVR/50-F)
- **SAG-AFTRA 2024 录音守则**（2024-04-30 以 97.69% 批准，2021–2026 期）：艺员/歌手仅指人类；含数字声音复制品须清晰显著、另纸、载明合理具体用途的逐项目同意；须向在世艺人或遗产取得同意；royalty artist 按协议分成，非 royalty 的 session singer 最低 **3 sides/项目**；克隆录制须提前 48 小时通知并付工时。[SAG-AFTRA](https://www.sagaftra.org/contracts-industry-resources/contracts/sound-recordings-code-2024)

### 3. 版权资格、榜单与奖项门槛

- **美国版权局**：Part 2（2025-01-29）版权只保护人类作者，纯 AI 生成物不可版权，单靠 prompt 不构成充分控制，人类可感知贡献/选择/编排/修改可受保护；Part 3（2025-05-09 预发布）训练是否 fair use 逐案权衡，商业性使用海量版权作品生成竞争性表达（尤其经非法获取）超出 fair use；Thaler v. Perlmutter（D.C. Cir. 2025-03-18）确认作者须自始为人类。[Part 2](https://www.copyright.gov/ai/Copyright-and-Artificial-Intelligence-Part-2-Copyrightability-Report.pdf)｜[Thaler](https://media.cadc.uscourts.gov/opinions/docs/2025/03/23-5233.pdf)
- **格莱美**：2023-06 起实行 AI 规则并延续至第 69 届（2026-06-12 规则书，2027-02-07 颁奖）：仅人类创作者可报名/提名/获奖；含 AI 素材须人类贡献“有意义且超过 de minimis”并与奖项类别相关（词曲类看词曲、表演类看表演）；CEO 称词曲类须多数由人创作、对克隆“零容忍”。[规则书](https://media.grammy.net/uploads/2026/06/69_Rulebook_06112026-FINAL2.pdf)｜[Billboard](https://www.billboard.com/music/awards/grammy-ai-harvey-mason-jr-recording-academy-1236126346/)
- **榜单**：Billboard 至 2026 年底无公开“禁 AI”资格规则，但 2026-08-25 承诺识别并标注 AI 歌曲，Luminate 将加“AI Generated”标签（不当然影响入榜）；IFPI 2026-07-30 推行全球榜单原则：AI 服务须合法授权、作品须“实质由人创作”、无操纵、遵守版权/人格权、向消费者标注，否则官方榜可排除；ARIA 自 2026-08-31 起排除全 AI 生成曲目。[Billboard](https://www.billboard.com/music/music-news/ai-generated-music-billboard-transparency-1236323619)｜[IFPI](https://www.ifpi.org/ifpi-rolls-out-global-principles-for-the-eligibility-of-recordings-developed-using-ai-in-official-charts-worldwide)｜[ARIA](https://www.aria.com.au/charts/news/aria-charts-set-eligibility-rules-for-recordings-made-with-ai)
- **格莱美/榜单现实案例**：Ghostwriter《Heart On My Sleeve》（AI 仿 Drake/The Weeknd）2023 播放超 900 万后被投诉下架且不具格莱美资格；2025-11 Breaking Rust 以约 3,000 次下载登顶 Country Digital Song Sales；2026-08 Fenix Flexin《Rubberz》经 Treblo 检测被指首支进入 Hot 100 的 AI 生成单曲（第 58，本人先否认后承认）；Xania Monet（90% 歌词本人所写）2025-09 约 **300 万美元**签约 Hallwood，累计 4,440 万美国点播并成为首个登上 Billboard 电台榜的 AI 艺人，却遭 SZA、Kehlani 公开反对；The Velvet Sundown 承认“合成项目”后月听众从峰值约 140 万跌至 2026-12 约 8.5 万。[Variety](https://variety.com/2023/music/news/drake-weeknd-heart-on-my-sleeve-not-eligible-for-grammy-1235717602/)｜[Billboard Xania](https://www.billboard.com/pro/ai-music-artist-xania-monet-multimillion-dollar-record-deal/)｜[The Licensing Letter](https://thelicensingletter.com/ai-musician-breaking-rust-hits-number-one-on-billboard-chart/)｜[Berklee](https://www.berklee.edu/news/velvet-sundown-ai-band-controversy-explained)

### 4. 成本、市场与粉丝接受度

- **生成工具价格锚**：Suno Pro $10/月（年付 $8，2,500 credits ≈ 500 首，可商用，20 次下载/月）、Premier $30/月（10,000 credits ≈ 2,000 首，60 次下载/月）；2025-05 v4.5 → 2025-09 v5 → 2026-03 v5.5（Voices/Custom Models）→ 2026-09-09 v6 改用授权数据（旧模型退役）→ 2026-12 v6.1。Udio Standard $10/月 2,400 credits、Pro $30/月 6,000 credits；2025-10-29 和解后关闭下载转站内平台。ElevenLabs Music 约 900 credits/分钟（Starter $6/月 30k≈33 分钟，不可上流媒体；Creator $22/月≈134 分钟；Pro $99/月≈667 分钟；API 超量 $0.15–0.33/分钟），Dubbing v2.5 覆盖 90+ 语言，可给歌曲配唱约 $2.2/分钟。[Suno 定价](https://suno.com/pricing)｜[DMN v6](https://www.digitalmusicnews.com/2026/09/09/suno-v6-launch/)｜[Udio 定价](https://www.udio.com/pricing)｜[ElevenLabs Music](https://elevenlabs.io/music)
- **质量与边际成本**：生成只需数秒至数分钟，但稳定性仍差（第三方实测 v4.5/v5 常把对唱错误叠在一起，v6 强退旧模型引发订阅者不满）；AI 把单曲边际成本压到约 $0.02–1.5，精品率仍靠人工筛选重制。母带/分轨工具（SoundBoost、LANDR、AudioShake）大幅降本，但 Pibox 2026 称自动母带只适合 demo/旧目录，主流程仍不让代理直接出母带。[DMN v6 争议](https://www.digitalmusicnews.com/2026/09/18/suno-subscribers-have-a-big-problem-with-v6/)｜[DMN Pibox](https://www.digitalmusicnews.com/2026/07/29/ai-agents-music-industry-pibox/)
- **AI 艺人 / 虚拟歌手**：Noonoouri（2023 签约 Warner Music Central Europe，首单《Dominoes》数日 YouTube 6 万+）；Xania Monet（见上）；imoliver（Suno 站内 300 万播放，2025-08 上架 DSP 后美国点播仅 4,000 次，站内热度→发行播放转化仅约 0.1%）。[Designboom](https://www.designboom.com/technology/warner-music-record-deal-noonoouri-first-ai-virtual-popstar-09-07-2023/)｜[Billboard imoliver](https://www.billboard.com/pro/ai-music-creator-imoliver-record-deal-hallwood/)
- **粉丝态度**：IFPI 2023（26 国 4.3 万人）：79% 认为人类创造力不可替代、76% 反对未经许可喂 AI、74% 反对未授权克隆；Deezer/Ipsos 2026（8 国 9,000 人）：**80% 要求所有 AI 音乐标注**、67% 担心 AI 削弱创造力、69% 认为威胁音乐人生计、**60% 反对 100% AI 歌曲进主榜**、54% 不能接受偶像“几乎无人工参与”发全曲，但 **45% 接受 AI 制作/混音/母带**；57% 新转投用户歌单里已有 AI 曲（74% 自认没有）。IFPI 瑞典 2026：80% 要求标注（2023 为 65%）、75% 要求授权（2023 为 61%）、62% 希望可一键屏蔽 AI 音乐。[IFPI 2023](https://www.ifpi.org/music-fans-worldwide-believe-human-creativity-essential-in-time-of-ai/)｜[Deezer/Ipsos](https://newsroom-deezer.com/2026/11/ai-music-labeling-deezer-ipsos-survey/)｜[DMN IFPI Sweden](https://www.digitalmusicnews.com/2026/12/09/ifpi-sweden-ai-music-labels-study/)
- **真实性溢价**：IFPI 2026 称 2025 年全球录制音乐收入 **317 亿美元（+6.4%）**，实体 +8.0%、黑胶 +13.7%（连续第 19 年增长）；美国 2025 年黑胶 4,680 万张 / 10.4 亿美元；2026 上半年黑胶 5.438 亿美元（+17.7%）。Live Nation 2025 年收入 252 亿美元、1.59 亿人次。真实人味、现场与实体成为 AI 洪流下的差异化资产。[IFPI 2026](https://www.ifpi.org/global-music-report-2026-global-recorded-music-revenues-grow-6-4-as-record-companies-drive-innovation/)｜[DMN RIAA 2025](https://www.digitalmusicnews.com/2026/03/18/vinyl-sales-2025-analysis/)
- **版税池量化**：纯 pro-rata 下若 AI 有效播放占 s，人类份额 = (1−s)/(1−s+ws)。w=1 时 s=10% 即稀释 10%；若全 AI 支付权重 w=0.25，s=10% 人类得 97.3%、s=30% 得 90.3%；TIDAL/YouTube 已把 w 降到 0；Goldman Sachs 2025-06 称 AI 仅占版税池约 0.1%，基准情形 2035 年为录音版权方年增收约 10%（约 $33 亿），但警告数百万 AI 曲目分流版税池；CISAC/PMP 预测 2028 年 AI 使音乐创作者收入面临约 24% 风险（年均约 €40 亿）。[Goldman 2026-10](https://goldmansachs.com/pdfs/insights/goldman-sachs-research/music-in-the-air-10-years-on/report.pdf)｜[CISAC](https://www.cisac.org/Newsroom/news-releases/global-economic-study-shows-human-creators-future-risk-generative-ai)

---

## 二、从调研到机制：设计原则

1. **不把 AI 一刀切封死**：45% 听众接受 AI 制作/混音/母带，AI 辅助是真实降本工具；把“AI 辅助（人类主导）”与“全 AI 生成 / 仿声翻唱”分开，前者合规、可进榜、可报格莱美。
2. **降本与风险同源**：未授权模型 / 未授权声线成本极低、首发流量高，但风险点累计 → 平台下架 + 罚款 + 诉讼；授权模型贵、分成高，但可长期经营。
3. **治理按年份渐进**：2023 无规则红利 → 2024 清理 → 2025 DDEX 标注 → 2026 授权验证 / 全 AI 停付与主榜门槛 → 2027+ 常态化。旧存档进入任何年份自动按对应年代规则结算。
4. **用玩家自己的作品循环验证**：AI 单曲/翻唱都走真实 `Release`、`Project`、周结算、榜单、奖项、财务与新仓库，不做孤立小游戏。
5. **旧存档安全**：`Project.ai` / `Track.aiGenerated` / `Release.ai` / `GameState.aiMusic` 全部可选、懒初始化；缺省按纯人工 / 无授权 / 无诉讼。

---

## 三、r78 实装内容与精确公式

### 1. AI 制作辅助（企划级，`src/game/aimusic.ts` + `projects.ts` + `actions.ts`）

| 模型 | 年代 | 接入费（2020 美元×CPI） | 周成本 | 进度 | 人类贡献 | 完成效果 |
| --- | --- | --- | --- | --- | --- | --- |
| 🎚️ AI 混音 / 母带助手 `assist` | 2018+ | $1,800 → 四舍五入到 $50 | ×0.78（−22%） | — | 88% | 全曲质量 +1 |
| 🧬 生成式 AI 共创（编曲 / 词曲草案）`cocreate` | 2023+ | $3,200 → $50 | ×0.58（−42%） | 立即 +12pp | 65% | 每首质量随机 −2..+4、抓耳 +0..+2 |

- 仅 `status === 'recording'`、非合集企划、未接过 AI 的企划可接入；一次接入费立即扣现金并计入 `project.totalCost`，之后 `project.weeklyCost = round(weeklyCost × weeklyMult)`（下限 100）。
- 接入生成式共创且艺人 `prefs.artistic ≥ 70`：快乐 −2。
- 企划完成 `finalizeProject` 时应用质量/抓耳修正并写企划备注；发行时 `createSingleRelease` / `createAlbumRelease` 通过 `releaseAiFromProject(project.ai)` 自动写入 `Release.ai = { mode: 'assisted', humanShare, ... }`。
- 数值依据：LANDR（2013 起 AI 母带，2024 Fair Trade AI 把训练收入 20% 分给贡献音乐人）、SoundBoost（$4/月不限次，厂商称 14 万用户）、AudioShake（分轨 A 轮 $1,400 万，40+ 企业客户）；Pibox 称自动母带只适合 demo / 旧目录 → 游戏只给 +1 质量、降本 22%，生成式共创才更快但质量随机。

### 2. 生成式 AI 单曲（2023+，每年最多 12 首，流媒体-only）

| 模型 | 年代 | 路线 | 成本（2020$×CPI，$50 取整） | 质量均值±方差 | 抓耳均值±方差 | 版权分成 | 人类贡献 | 未授权风险 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 🎛️ Suno 式全生成 `suno` | 2023+ | unlicensed | $980 | 64±20（44–84） | 62±18（44–80） | 0 | 12% ±4 | +3/首 |
| 🎚️ Udio 式高保真 `udio` | 2024+ | unlicensed | $1,450 | 69±17（52–86） | 67±15（52–82） | 0 | 14% ±4 | +3/首 |
| 📜 授权模型（Suno v6 / Udio 授权版）`licensed` | 2026+ | licensed | $2,600 | 77±12（65–89） | 74±11（63–85） | 流媒体 10% | 20% ±4 | 0 |

- 无商用实销（`salesPlan: 'withheld'`, `onSale: false`），只走流媒体；不消耗艺人灵感/体力；企划/曲目标记 `Track.aiGenerated = true`。
- 每年额度按本年 `releaseYear` 的 `mode === 'generative'` 发行数计（含已定档未上线）；上限 12 首。支持手动标题（重复自动加序号）或随机歌曲名。
- `createAiSingleAction` 成本立即扣款并计入 `label.totalCosts`；`Release.ai` 记录 `mode/model/route/disclosure/humanShare/rightsShare/createdAbsWeek`；`Release.heat` 初值 = clamp(8 + 艺人话题×0.18 + (未授权 ? 4 : 2), 8, 45)。
- 未授权路线：创建即 `addAiExposure(3)`；高艺术倾向（`prefs.artistic ≥ 65`）艺人快乐 −1.5。
- 2026 起授权模型 + 主动标注仍不进主榜（人类贡献 <50），也不具格莱美资格。

### 3. AI 翻唱 / 声音克隆（2023+，每年最多 8 首，流媒体-only）

| 声线选项 | 年代 | 授权 | 制作费（2020$×CPI，$50 取整） | 流媒体分成 | 前 8 周新鲜度 | 人类贡献 | 未授权风险 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 🎙️ 本司艺人声纹 `self` | 2023+ | licensed | $450 | 0 | ×1.08 | 60% ±3 | 0 |
| 🎤 授权声音库（ElevenLabs Iconic 式）`licensed` | 2025+ | licensed | $2,200 | 15% | ×1.14 | 50% ±3 | 0 |
| ☠️ 未授权声线克隆（当红 / 已故巨星）`unlicensed` | 2023+ | unlicensed | $300 | 0 | ×1.38 | 35% ±3 | +5 |

- 底本限制：必须是本公司已上线、非全 AI 生成 / 非 AI 翻唱、非精选 / 现场 / 混音 / 特别版本 / 影像、未售曲库的原创或 AI 辅助作品；底本质量/抓耳：单曲取该曲，专辑取均；预计质量 = 底本质 + 声线加成（self 0 / licensed +1 / unlicensed +3）± 5，抓耳同理（0 / +1 / +2）± 4。
- 同一年、同一底本、同一声线限 1 首；每首成本立即扣款；未授权声线创建即 `addAiExposure(5)`，艺人快乐 −3。
- `Release.ai.voice = { kind, name, licensed, royaltyShare }`、`sourceReleaseId/sourceTitle`、`buzz` 记录；`evaluateAiReleaseWeek` 中前 8 周（wk=0..7）新鲜度 = `1 + (buzz − 1) × (1 − wk/8)`（wk=8 起为 1）。
- 依据：ElevenLabs Iconic Voice Marketplace（2025-08，Liza Minnelli / Art Garfunkel / Jerry Garcia 遗产等 25+ 声音）、Voice-Swap 按每次转换向艺人分成、SAG-AFTRA 2024 逐项目同意与最低 3 sides；ELVIS Act 2024-07-01、加州 AB 2602/1836（2025-01-01）、纽约死后 §50-f（2025-12-11 签署）；2024 年 Tupac 遗产发函后 Drake《Taylor Made Freestyle》下架；2026-11 Elvis Presley Enterprises v. Suno。

### 4. 平台治理年代线（`evaluateAiReleaseWeek` + `aiPolicyFor`）

| 年份 | 政策档 | 新鲜度（未发现隐瞒时） | 未标注补标周龄 | 隐瞒后流媒体倍率 | 授权模型 ×标注 | 未授权模型 ×标注 | 隐瞒下架周龄 | 未授权模型下架周龄 | 未授权声线下架周龄 | 罚款（当年美元，首次 / 下架） | 全行业洪流稀释 | 全 AI 可进主榜？ |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ≤2022 | pre | 1 | 不检测 | 1 | 1 | 1 | ∞ | ∞ | ∞ | 0 / 0 | 1.000 | 是 |
| 2023 | laissez | ×1.10 | 不检测 | 1 | 1 | 1 | ∞ | ∞ | ∞ | 0 / 0 | 1.000 | 是 |
| 2024 | cleanup | ×1.04 | wk=2（第 3 周） | ×0.55 | ×1.00 | ×0.95 | ∞ | ∞ | wk=6 | 0 / 0 | 0.985 | 是 |
| 2025 | labeling | ×1.00 | wk=1（第 2 周） | ×0.40 | ×0.98 | ×0.85 | wk=4 | ∞ | wk=3 | round(120×CPI) / round(200×CPI) | 0.960 | 是 |
| 2026 | licensed | ×1.00 | wk=0（当周） | ×0.30 | ×0.90 | ×0.55 | wk=2 | wk=6 | wk=1 | round(300×CPI) / round(500×CPI) | 0.930 | 否 |
| 2027+ | licensed | ×0.95 | wk=0 | ×0.20 | ×0.82 | ×0.35 | wk=1 | wk=3 | wk=1 | round(400×CPI) / round(600×CPI) | 0.915 | 否 |

- **周判定顺序**：① 若未标注且未补标且 `wk ≥ autoLabelWeek` → `autoLabeled=true, flagged=true, detectedAbsWeek`，一次性扣 `fine`，`addAiExposure(unlicensed ? 2 : 1)`，口碑惩罚（未授权：公众 −1.8 / 粉圈 −1.0；授权：−1.0 / −0.6），发「🚨 AI 检测」bad 新闻；② 若未下架且触发 `hiddenRemoveWeek`（仍 `!disclosure`）/ `unlicensedRemoveWeek` / `voiceUnlicensedRemoveWeek` → `removed=true`，一次性扣 `removeFine`、`strikes+1`、`addAiExposure(unlicensed ? 3 : 1)`，口碑惩罚（未授权声线额外风险 +2、公众 −2.4 / 粉圈 −1.6 / 快乐 −3；其他 −1.6 / −1.0），发「⛔ AI 下架」bad 新闻；③ 本周 `streamMult = novelty × routeMult × buzzMult`（若已下架则 0）；`revenueMult = streamMult × (1 − rightsShare)`。状态幂等，同一次违规不会重复罚款/下架。
- `novelty`：`info.autoLabeled` 为 true 时记 1，否则取政策 `novelty`（2023 ×1.10、2024 ×1.04、2027+ ×0.95）。
- 未标注且在补标周之前：若未授权，仍按未授权路线乘数（2024 ×0.95、2025 ×0.85）；若授权则按 `licensedMult`。
- AI 辅助 `mode === 'assisted'` 永远中性（1/1、无检测、无罚款）。
- **罚款**在 `processReleaseWeek` 内计入 `report.otherCosts / costTotal / divisions.label.costs`，随周终结算；`aiMusic.totalFines` 与 `release.ai.finesPaid` 累加。
- **AI 洪流版税池稀释** `aiFloodPayoutFactor(year)` 在 `processReleaseWeek` 对所有作品流媒体收入生效（2023 1.0、2024 0.985、2025 0.96、2026 0.93、2027+ 0.915）；按调研“供给爆炸 ≠ 收听份额”设计，抑制后期流媒体利润。

### 5. 榜单 / 格莱美 / 奖项门槛

- `aiChartEligible(info, year)`：
  - 无 AI 或 `assisted` → 始终可进榜；
  - `year < 2026` → 可进榜（Billboard 未禁，仅透明度倡议）；
  - 2026+：必须 `disclosure === true`、`humanShare ≥ 50`；`generative` 必须 `route === 'licensed'`；`voice_cover` 必须 `voice.licensed === true`。
- 落地：`singleChartEligible` 对单曲增加该判断（不合格 → `metrics.points = 0`、`chartEligible = false`，销量/流媒体仍计收入与 RIAA 认证）；专辑在 `processReleaseWeek` 中判定，不合格 → `chartUnits/tea/sea` 仍展示，但 `points / equivalentUnits / breakdown = 0`、`chartEligible=false`。
- `aiGrammyEligible(info, year)`：2023 前无专门限制；2023-06 起（`year ≥ 2023`）`assisted` 且 `humanShare ≥ 60` 可报名；`generative` 与 `voice_cover` 一律不具资格。
- 落地：`awards.ts` 的 `Cand` 增加 `aiOk` 并在 `collectCandidates` 计算（艺人聚合取“任一合格作品”）；仅过滤格莱美各类候选（年度专辑 / 年度制作 / 年度歌曲 / 最佳新人 / 最佳流派艺人），VMA / AMA 粉丝与商业奖不受影响。

### 6. 训练曲库 / 声音 / 生成授权交易（2025+）

| 交易 | 年代 | 一次性授权费/首（2020$×CPI） | 年度版税/首（2020$×CPI） | 公司分成 | 最少曲目 |
| --- | --- | --- | --- | --- | --- |
| 🎙️ ElevenLabs × Kobalt 式训练授权 | 2025+ | $650 | $140 | 50% | 5 |
| 🎧 Spotify × UMG 式粉丝 Remix / 训练授权池 | 2026+ | $520 | $230 | 55% | 8 |
| 🎼 Suno × Warner/BMG 式授权模型训练 | 2026+ | $1,100 | $250 | 52% | 6 |
| 🧪 Udio × UMG/Merlin 式授权蒸馏平台 | 2026+ | $850 | $210 | 50% | 6 |

- **可授权曲目口径** `aiCatalogTrackCount`：全约 / 录音约艺人（公司拥有母带）、愿意 opt-in（`prefs.artistic < 75`）；已上线、未售曲库、非特别版本 / 精选 / 影像；按 `projectId` 去重取该企划最大曲目数；排除全 AI 生成 / AI 翻唱（`mode === 'generative' | 'voice_cover'`）。
- `aiOptInRefusal`：非全约 / 录音约返回“非公司母带…”，`artistic ≥ 75` 返回“艺术倾向 ≥75，拒绝 AI 训练 opt-in”。
- 预览：`upfrontGross = round(trackCount × upfrontPerTrack × dollarScale(year) / 100) × 100`；`companyUpfront = round(upfrontGross × companyShare)`；`annualRoyalty = round(trackCount × annualPerTrack × dollarScale(year) × companyShare)`；低于 `minTracks` / 未到年代 / 已签 / 无可授权曲目均拦截。
- 签约（`signAiCatalogDealAction`）：`companyUpfront` 立即进现金与 `label.totalRevenue`（下周报以周前操作收入入账）；`licenses` 记录 `lastPaidAbsWeek = signedAbsWeek`。**每满 52 周** `processAiMusicWeek` 在周报中计入 `annualRoyalty`：`report.catalogIncome`、`salesRevenue`、`revenueTotal`、`divisions.label.revenue` 同时增加，`payments/totalTrainingIncome` 累加并播报新闻；一次跨多周年逐个结算（最多 4 次/周）。

### 7. 未授权侵权诉讼（2024 年起）

- **风险点** `aiMusic.exposure`：未授权单曲创建 +3、未授权声线克隆创建 +5；被检测 +2、下架 +3；未授权声线下架额外 +2。和解后的授权框架保护期（104 周）内新增风险点减半（向上取整）。
- `processAiMusicWeek`：无待处理案件、`year ≥ 2024`、`exposure ≥ 8` 且有未授权 AI 发行 → 立案并清零 exposure。`claims = max(1, 未授权发行数) × 12` 件；`maxStatutory = claims × $150,000`；`settlementOffer = round(maxStatutory × 0.04 × dollarScale(year) / 1000) × 1000`。发 bad 新闻并在面板显示。
- **和解**（`resolveAiLawsuitAction(caseId, 'settle')`）：现金足够时扣 `settlementOffer`（计入总成本），案件 → `settled`，exposure 0，`legalShieldUntilAbsWeek = max(旧, 当前周 + 104)`；已发行未授权作品仍按平台规则检测/下架（和解不溯及合法化）。
- **应诉**（`fight`）：`aiLawsuitFightOutcome(seed, rec)` 确定性判定：`roll = (seed×31 + filedAbsWeek×17 + claims×7 + year×13) mod 100`，`roll < 18` 胜诉（18%）；胜诉赔偿 0、案件 → `won`；败诉赔偿 `round(maxStatutory × 0.22)`、案件 → `lost`、`unlicensedBanUntilAbsWeek = 当前周 + 52`、所有现存未授权 AI 作品 `removed=true`（法院禁令下架）、涉案艺人公众 −4 / 粉圈 −2、发 bad 新闻。
- 未授权禁令期内，`aiGenerativeQuote` / `aiCoverQuote` 拦截未授权模型 / 未授权声线（提示到第 N 周），授权模型与授权声音仍可发行。

### 8. 接入点 / UI / 规则百科

- 新增 `src/game/aimusic.ts`（纯函数 + 状态迁移）、`src/ui/AiMusicPanel.tsx`；**公司与财务**新增分组「🤖 AI 与合规 → AI 实验室与治理」，页头由“四组”更新为“五组”。
- 面板 5 大区：① 顶部 2026 规则 / 洪流系数 / 风险点 / 授权框架 / 禁令 / 年度额度摘要与规则摘要；② AI 制作辅助（选取录制中企划 + 模型卡 + 报价）；③ 生成式 AI 单曲（艺人、模型、披露、标题、质量区间、风险、额度、资格提示）；④ AI 翻唱（艺人 / 底本 / 声线 / 披露 + 新鲜度 / 分成 / 风险）；⑤ 训练授权 4 卡（opt-in 名单、拒绝原因、一次性 / 年度金额）+ 已签台账；⑥ 平台治理动态与诉讼（待处理案卷 + 和解/应诉按钮、诉讼档案、AI 作品记录表、门槛速查）。
- 作品独立页概览（`Work.tsx`）新增 AI 徽章：AI 辅助 / 全 AI 生成 / AI 翻唱、已标注 / 平台强制补标 / 未标注、授权 / 未授权路线、已被平台检测、已下架。
- 规则百科 `Menu.tsx` 在 r77 前新增 r78 长规则块；`marketplays.ts` 追加 13 条研究来源（Spotify / Deezer / YouTube / RIAA / IFPI / Grammy / 版权局 / ELVIS Act / Goldman 等）。
- `types.ts` 新增可选字段：`Project.ai`、`Track.aiGenerated`、`Release.ai`、`GameState.aiMusic`（懒初始化），旧存档完全兼容。
- 周结算顺序：`processReleaseWeek`（含 `evaluateAiReleaseWeek` / 洪流稀释 / 罚款 / 榜单门槛）→ `processAiMusicWeek`（年度授权分成 + 诉讼触发）→ 后续榜单 / 财务结算；`processReleaseWeek` 的 `aiWeek.fine` 直接进入 `report.otherCosts`。

---

## 四、平衡与体验说明（示例）

- **2023 年套利窗口**：Suno 成本约 $1,207（CPI 后），质量均值 64、方差 20，首周还有 ×1.10 新鲜度；若无检测（2023 全年），12 首/年上限防止无限刷；未授权风险每首 +3，2024 起累计 8 点触发诉讼，所以“2023 年刷完就跑”会在 2024 年收到第一张诉讼传票。
- **2026 年合规玩家**：授权模型 $3,150/首 + 流媒体 10% 分成 + 洪流 ×0.93 + 授权模型 ×0.90 + 全 AI 主榜/格莱美排除；它不再是“印钞机”，而是低成本试水 / 粉丝向补充；如果要主榜成绩，仍应使用真人与 AI 辅助（`assisted`）或人类主导专辑。
- **授权交易现金流**：以 9 首曲目签 Suno 2026 交易为例（CPI 后）：`upfrontGross` ≈ $12,000 → 公司实收 52% ≈ $6,240；年度分成约 $1,423，签后第 52 周计入 `catalogIncome`。曲库越大、全约艺人越多，授权交易越接近“卖出一小部分训练权换取现金流”，但拒绝 opt-in 的艺人会拉低可授权曲目。
- **翻唱风险**：未授权克隆 $350/首，前 8 周 ×1.38，但 2026 年第 1 周就被下架，叠加 +5 创建风险 + 下架 +3 + 人格权 +2 风险，极易触发 $150K/件法定赔偿诉讼，适合“赌一把”而非长期策略；本司声纹只需 $550、无风险、2026 可进榜（人类 60%），但仍是全 AI 翻唱、不具格莱美资格。
- **AI 辅助才是长期答案**：AI 混音/母带接入费约 $1,750、周成本 −22%、质量 +1，无平台处罚、可进榜、可报格莱美——对应现实中 45% 听众接受 AI 混音/母带、79% 认为人类创造力不可替代。

---

## 五、验证记录（r78 交付时回填）

- `tsc --noEmit`：通过（0 错误）。
- 快测：**64/64 PASS**（原 63 + `r78test`）；`r78test` 单独 **33 PASS / 0 FAIL**。
- 长测：
  - `longtest 1990 40 390`：**LONG TEST PASS**，Coverage 195/195，异常 0，2080 周，平均 `advanceWeek` 18.51ms/周，状态 42.41MB。
  - `longtest 1958 35 389 partial`：**LONG TEST PASS**，异常 0。
  - `autolong 1995 15 395`：**AUTO LONG PASS**，异常 0。
- 构建：`dist/assets/index-pyglM_aK.js`（2,762,719 B，r78 最终构建）、CSS `index-C1eQz7zZ.css`（78,278 B）；版本 `1.78.0 (78)`、页脚 `r78`、Service Worker `encore-shell-v78`。Windows 包 209 文件 ≈ 2,098.7 MB；exe CDP 冒烟通过（bundle / 页脚 r78 / SW v78 / r78 文案 / IPC 字符串存档 1,288 KB、周次一致）。
- UI 巡检：`audit-r78-ui.cjs` **22/22 PASS**、console errors **0**（含 r78 AI 面板：接入 AI 混音辅助、生成 AI 单曲 1/12、发行本司声纹翻唱 1/8、签署训练授权 1 项；0 NaN）。
- iPad 适配：`audit-r78-adapt.cjs` 竖屏 744×1133 / 横屏 1133×744 全部主页面无横向溢出、弹窗铺满视口、**ERRORS: 0**。
- Windows 打包：`release/Encore-win32-x64/Encore.exe`，209 文件 ≈ **2,098.7 MB**（`resources/dist/assets/index-pyglM_aK.js` 2,762,719 B）；exe CDP 冒烟通过：bundle 200、页脚 `r78`、SW `encore-shell-v78`、r78 + r52 全部文案为 true、Electron IPC 字符串自动存档 1,288 KB 且 meta/state 周次一致。
- GitHub：本地提交 `31643c1`（r78 主体），API 推送远端 `67ab195`（同 tree）；**Pages run 51541032063 success**；自动 iOS run 51541032055 取消；手动 iOS run **51541092990 success**（macos-15-intel）。
- 产物：`release/Encore-unsigned-ipa-r78/Encore-unsigned.ipa`（**38,767,986 B**，SHA256 `CAF5D8F22F6DCDEB112CF8BB60B57F4636E95E5CA847CF9524BB9C770686680F`）、`release/Encore-unsigned-ipa-r78.zip`（**38,768,253 B**，SHA256 `FDED48940105D768E1B51B70CB962446B24D386C9F33351D3BD35A63B6702378`）；IPA 内 `CFBundleShortVersionString 1.78.0 / CFBundleVersion 78 / MinimumOSVersion 16.0`，`public/assets/index-pyglM_aK.js` 与本地 `ios/App/App/public` 逐字节一致，13/13 文案检查 true。
- 线上校验：https://memyselfei.github.io/Encore/ 首页引用 `index-pyglM_aK.js` + `index-C1eQz7zZ.css`，`sw.js` 含 `encore-shell-v78`，线上 JS/CSS SHA256 与本地 `dist` 一致；r78 / r77..r72 文案逐项 true。

---

## 六、参考来源（精选）

1. Spotify Newsroom, *Spotify Strengthens AI Protections* (2025-09-25) — https://newsroom.spotify.com/2025-09-25/spotify-strengthens-ai-protections
2. Spotify Newsroom, *One Year In: Putting Human Artistry First on Spotify* (2026-10-20) — https://newsroom.spotify.com/2026-10-20/prioritizing-human-artistry
3. Deezer Newsroom, *AI-generated tracks represent 44% of new uploads* (2026-04-20) — https://newsroom-deezer.com/2026/04/ai-generated-tracks-represent-44-of-new-uploaded-music/
4. Deezer Newsroom, *Deezer says more than 50% of daily uploads are AI-generated* (2026-07-21) — https://newsroom-deezer.com/2026/07/ai-music-exceeds-50-percent-daily-uploads-deezer
5. Deezer Newsroom, *Deezer activates AI music filter* (2026-12-21) — https://newsroom-deezer.com/2026/12/deezer-activates-ai-music-filter
6. arXiv 2606.18052, *AI Music on Spotify: prevalence, detection, royalties* (2026-06) — https://arxiv.org/html/2606.18052v1
7. YouTube Blog, *YouTube AI music artist protections* (2026-12-04) — https://blog.youtube/news-and-events/youtube-ai-music-artist-protections/
8. RIAA, *Record Companies Bring Landmark Cases for Responsible AI Against Suno and Udio* (2024-06-24) — https://www.riaa.com/record-companies-bring-landmark-cases-for-responsible-ai-againstsuno-and-udio-in-boston-and-new-york-federal-courts-respectively/
9. UMG, *Universal Music Group and Udio announce strategic agreements* (2025-10-29) — https://www.universalmusic.com/universal-music-group-and-udio-announce-udios-first-strategic-agreements-for-new-licensed-ai-music-creation-platform
10. WMG, *Warner Music Group and Suno Forge Groundbreaking Partnership* (2025-11-25) — https://www.wmg.com/news/warner-music-group-and-suno-forge-groundbreaking-partnership
11. Music Business Worldwide, *Anatomy of an AI-music licence: Udio and Suno settlements* (2026-10) — https://wearethemusicmakers.co/news/2026/10/ai-music-licence-anatomy-udio-suno-settlements
12. Reuters, *Suno raises funding at $5.4 billion valuation* (2026-06-03) — https://www.reuters.com/legal/transactional/ai-music-startup-suno-raises-funding-54-billion-valuation-2026-06-03
13. Music Business Worldwide, *Kobalt's AI Suno most-favored-nation deal* (2025-08) — https://www.musicbusinessworldwide.com/kobalts-ai-suno-most-favored-nation-deal
14. Recording Academy, *69th Grammy Awards Rules Book* (2026-06-12) — https://media.grammy.net/uploads/2026/06/69_Rulebook_06112026-FINAL2.pdf
15. IFPI, *Global Principles for the Eligibility of Recordings Developed Using AI in Official Charts* (2026-07-30) — https://www.ifpi.org/ifpi-rolls-out-global-principles-for-the-eligibility-of-recordings-developed-using-ai-in-official-charts-worldwide
16. ARIA, *ARIA Charts set eligibility rules for recordings made with AI* (2026-08-31) — https://www.aria.com.au/charts/news/aria-charts-set-eligibility-rules-for-recordings-made-with-ai
17. U.S. Copyright Office, *Copyright and Artificial Intelligence, Part 2: Copyrightability* (2025-01-29) — https://www.copyright.gov/ai/Copyright-and-Artificial-Intelligence-Part-2-Copyrightability-Report.pdf
18. Tennessee Governor's Office, *Gov. Lee Signs ELVIS Act Into Law* (2024-03-21) — https://www.tn.gov/governor/news/2024/3/21/photos--gov--lee-signs-elvis-act-into-law.html
19. California Governor's Office, *Governor Newsom signs bills to protect digital likeness of performers* (2024-09-17) — https://www.gov.ca.gov/2024/09/17/governor-newsom-signs-bills-to-protect-digital-likeness-of-performers
20. European Commission, *Guidelines on obligations for General-Purpose AI models* — https://digital-strategy.ec.europa.eu/en/policies/guidelines-gpai-providers
21. CAC, 《人工智能生成合成内容标识办法》(2025-03-14) — https://www.cac.gov.cn/2025-03/14/c_1743654684782215.htm
22. SAG-AFTRA, *Sound Recordings Code 2024* — https://www.sagaftra.org/contracts-industry-resources/contracts/sound-recordings-code-2024
23. Deezer / Ipsos, *AI music labeling survey* (2026-11) — https://newsroom-deezer.com/2026/11/ai-music-labeling-deezer-ipsos-survey/
24. IFPI, *Global Music Report 2026* — https://www.ifpi.org/global-music-report-2026-global-recorded-music-revenues-grow-6-4-as-record-companies-drive-innovation/
25. Goldman Sachs Research, *Music in the Air 10 Years On* (2026-10) — https://goldmansachs.com/pdfs/insights/goldman-sachs-research/music-in-the-air-10-years-on/report.pdf
26. Billboard, *AI Music Artist Xania Monet Signs Multimillion-Dollar Record Deal* — https://www.billboard.com/pro/ai-music-artist-xania-monet-multimillion-dollar-record-deal/
27. Billboard, *How Each Music Listening Platform Treats AI Music* (2026-11-17) — https://www.billboard.com/lists/how-each-music-listening-platform-treats-ai-music/
28. Music Business Worldwide, *IFPI rolls out global principles for AI recordings in official charts* — https://www.musicbusinessworldwide.com/ifpi-rolls-out-global-principles-for-the-eligibility-of-recordings-developed-using-ai-in-official-charts-worldwide
