# r95 · 发行日期、宣传单转正、自行入榜、专辑荣誉、改版专辑与大牌撞档

> 金曲年代 ENCORE 1.95.0 (95) · 2026-12-25  
> 用户要求：再去国内外论坛进修；下载 / 流媒体时代无需电台入榜；单曲本身过硬自行入榜（Britney《Circus》专辑曲目与《Do Somethin'》靠下载入榜）；成绩不好转宣传单 / 成绩太好转正；专辑荣誉（全专入榜、一专 5 冠、Top 3/10）；专辑可以改版；加大难度（千万粉大牌发专也容易被砸，Britney《Oops!... I Did It Again》只拿一周冠专）；发行日期可提前定、可修改、精确到日（每回合按周算但不要只能提前一周）；成绩太差可终止打单（宣传单可能是挽尊说法）。

---

## 一、论坛与史料研究

### 1. 下载 / 流媒体时代：无需电台，自行入榜

- **Billboard 2005-02-12**：Hot 100 正式计入数字下载（Nielsen SoundScan）。据 Billboard 当周原文（worldradiohistory 扫描件）：*"songs without a retail component will now be allowed to chart on the Hot 100 regardless of their rank on the Hot 100 Airplay chart. In the past, a song had to appear among the top 75 of the airplay chart in order to debut on the Hot 100."* —— 此前必须进电台榜 Top 75 才能入榜；2005 起只要数字销量够强即可入榜（《Ten Years Ago, the Digital Download Era Began on the Hot 100》2015-02-12）。
- **1998-12-05**：Hot 100 允许无商业单曲的电台 / 专辑曲目进榜（airplay-only / album cuts）——游戏 r65 已实装 `singleChartEligible`。
- **2012-03-14**：按需流媒体（On-Demand Songs）计入 Hot 100；**2013-02-21 / 2013-03-02**：YouTube 视频流正式加入 Hot 100 公式，Baauer《Harlem Shake》几乎零电台靠 1.03 亿 YouTube 流 + 26.2 万下载空降冠军。
- **2026 新规**：2026-01-17 起付费:广告流权重收窄至 1:2.5；YouTube 暂停报送（2027 恢复，权重 1:1.5）——已在 r92/r89 校准。
- **Britney Spears 案例**：
  - 《Do Somethin'》（2005-04-16 首进榜 #100）：未在美国发行实体单曲，仅凭数字下载进 Hot 100（Wikipedia / Billboard chart history）。
  - 《Circus》专辑（2008-12-02）：除正式单曲外，未打单曲目凭下载进榜——*Shattered Glass* 最高 #70、*Unusual You* #80、*Mmm Papi* #94、*Lace and Leather* #84；标题曲《Circus》首周 21.2 万下载空降 #3（Billboard 2008-12-10）。
- **Taylor Swift / 专辑 bomb**：2010 年 Billboard 问答已指出数字下载让专辑内页曲目未发单就能靠下载进榜（《Speak Now》《Fearless》预热曲）；后来《Midnights》20 首全进 Hot 100、10 首 Top 10（Guinness World Records 2025-10-21）。
- **反例门槛**：1998 前 / 电台时代，未发商业单曲 / 无电台支持不能凭空入榜；专辑滞销或曲目本身不够强也不会入榜。

**游戏映射**：2005 起，已上线专辑当周按 TEA（数字单曲折算）×10 + 流媒体加权点数，按未打单曲目质量/抓耳（综合 ≥68）与专辑平均质量的相对权重分配，超过年代门槛即进入 Hot 100 候选（无电台分、无需正式打单）；使用 `albumCutChart` 记录每首 cut 的最高名次/在榜周数/累计点数；可进 Top 10 / 夺冠（点数与正式单曲同池排名），可触发专辑荣誉、但不得分 `history.no1Singles`（仅正式单曲计生涯冠军单曲）；1998–2004 与电台时代不生成。2008 下载时代与 2020 流媒体时代均可运行。

### 2. 宣传单（Promotional Single）↔ 正式单曲 / 终止打单

- **Wikipedia「宣传单曲」**：宣传成本远低于主打单曲；主打单曲派电台并出钱要求播放，宣传单不强制派台；若销售超预期可能被公司重视成为正式单曲——例：Katy Perry《Dark Horse》原与《Unconditionally》同期作为宣传单，因下载量高居不下而转正成为正式单曲（最终冠军）；专辑前常先放宣传单试水。
- **Reddit r/popheads「re: promotional singles」**（2018-06-28）：宣传单一般不发电台、不推歌单；许多歌先作宣传单后转正式单曲（Taylor《Out of the Woods》、Gaga《Do What U Want》、Bruno《Versace on the Floor》、P!nk《Beautiful Trauma》、Imagine Dragons 整张era 先发宣传单）；也有《Watermelon Sugar》先作 pre-album promo single、未正式推，后来才正式打单并夺冠（r/popheads 2020-08-10 讨论）。
- **ATRL「promotional strategy that changed」/「宣传单成绩好改推」**：Camila Cabello 原定推《Inside Out》，看到《Havana》先爆红临阵改推《Havana》；宇多田《First Love》专辑后补发同名曲；ATRL 指出 80–90 年代很多单曲因电台试水失败被降为 promo single / 撤资。
- **成绩差终止打单 / 「宣传单」挽尊**：论坛与乐迷讨论中，当正式单曲表现不佳，唱片公司常「pull from radio」、撤宣传预算，对外改称「这本来就是宣传单」；宣传单被戏称为挽尊说法。本作据此设计：满 2 周未上榜或最高低于 #60 的正式单曲可「因成绩太差终止打单」，改称宣传单并退还正式单曲名额；日后若靠自身成绩打进 Top 40 仍可转正。

**游戏映射**：
- `Release.promotional / promoTerminated`；创建单曲可勾选宣传单（`ReleaseConfig.promotional`），不占 `preSinglesReleased`、不创建 `promoCycle`、不计 `history.singlesReleased`、不贡献专辑先行蓄水 / 后续回温 / 专辑引流 / 自动投放，不派台 / 不买电台 / 不开电台发酵；但仍进入 Hot 100 点数池，靠自身销量与流媒体自行入榜。
- `canPromotePromoSingle`（最高曾进 Hot 100 Top 40）→ `promotePromoSingleAction`：清除 `promotional`，补计 `history.singlesReleased`，计入专辑打单期 / 先行计数，热度 +8、电台 momentum +0.10、2 周销量 ×1.08。
- `canTerminateSinglePromo`（上线满 2 周且未上榜或最高 >#60）→ `terminateSinglePromoAction`：改 `promotional=true, promoTerminated=true`，清空自动投放与电台强推，扣回 `history.singlesReleased` / 打单期计数 / 未发行先行计数，并发布挽尊新闻（论坛吐槽）。

### 3. 发行日期精确到日 + 提前定档（不再只能提前一周）+ 改期

- **Billboard 2015-06-24**：2015-07-10 起美国及 45+ 国统一周五为全球发行日（IFPI New Music Friday），榜单追踪周期由周一至周日改为周五至周四；此前美国专辑发行日自 1989-04 起为周二（Billboard《Album Release Day: Why Is It Tuesday?》）。英国周一、德国 / 澳洲周五、日本周三等。
- **玩法映射**：每回合按周推进，但 `releaseWeekday`（0=周一…6=周日）与 `releaseDateInfo` 把 `absWeek` 换算为精确日历日期（起始年 1 月第 1 个周一起算）；2015 前默认周二（index 1），2015 起默认周五（index 4）。`ReleaseConfig.leadWeeks` 0–26 周提前定档（0 维持默认下周、>0 写 `scheduledLaunchAbsWeek = now + 1 + lead`）；上线前 `rescheduleReleaseAction` 可改提前周数与星期（受首批压片攒货周数限制）；作品页与新闻显示 `YYYY-MM-DD（周X）`。

### 4. 专辑荣誉：全专入榜 / 一专 5 冠 / Top 3·5·10

- **Guinness World Records（2025-10-21）/ Billboard**：Taylor Swift《Midnights》与《TTPD》《The Life of a Showgirl》各 10 首 Hot 100 Top 10；Drake《Certified Lover Boy》9 首；《Her Loss》8 首；MJ《Thriller》、Bruce Springsteen《Born in the U.S.A.》、Janet《Rhythm Nation 1814》、Drake《Scorpion》各 7 首；2026《ICEMAN》进入 5+ 榜单。
- **Billboard《All the 2020s Albums With Multiple Hot 100 No. 1 Hits》**：一张专辑多首冠军稀缺；经典 5 冠专辑：Michael Jackson《Bad》与 Katy Perry《Teenage Dream》（一专五冠）。
- **ATRL「Album Bombs」**：Taylor《TTPD》31 首全专入榜、Beyoncé《Cowboy Carter》23 首、SZA《SOS》23 首、Taylor《1989 TV》21 首、《Midnights》20 首；专辑曲目全进榜（专辑 bomb）成为流媒体时代现象。

**游戏映射**：`albumHonors(s, rel)` 汇总同企划每首曲目峰值（正式单曲 `peakSingle` 与 `albumCutChart[id].peak` 取最低），生成徽章：
- `💿 全专入榜（x/x）`：所有曲目（≥2 首）都曾进 Hot 100；
- `👑 一专五冠（N 首冠军）`（N≥5）或 `👑 一专 N 冠`（N≥2）；
- `🥉 一专 N 首 Top 3`（≥2）、`🎖️ 一专 N 首 Top 5`（≥3）、`🔟 一专 N 首 Top 10`（≥3）。
展示在专辑页「🏅 专辑荣誉」与作品头图 chips；同理用于规则说明。

### 5. 专辑改版（Repackage / 改版重发）

- **K-pop repackage**（K-POPWORLD 2026-10-20 中文报道）：正规专辑后追加 1–2 首新曲 + 新主打 + 新封面重新发行；SM Super Junior 2007《Don't Don》衍生版本、SHINee、《Mirotic》、EXO 2012《XOXO》后 2 个月推 repack《Growl》合并销量破百万。产业通常把 repackage 销量计入原版专辑累计。
- **Wikipedia「Reissue」/ Reissue 销量统计**：再版 / 改版通常与原版销量合并计入认证与榜单；Billboard 特别版本（豪华版、周年纪念版）在本作 r57 已按「销量 / 流媒体 / 榜单点数并入原版、不单独上榜」实现；K-pop 改版更偏「2–3 首新曲 + 换封面 + 重新打歌」。
- **游戏映射**：`EditionType` 新增 `repackage`（改版专辑 / Repackage）；专辑发行满 6 周后、每张专辑限改版 1 次；加入 2–3 首改版新曲 + 新封面，标题 `(Repackage)`；`editionType === 'repackage'` 当周销量 ×0.58、流媒体 ×0.88（流媒体带动强于豪华版）、并入原版认证 / 专辑榜；在特别版本企划 UI 作为第 4 张卡片可选。

### 6. 加大难度：千万粉大牌也被撞档 / 只拿一周冠专

- **LA Times 2000-05-25 / 2000-06-01、Billboard**：Britney Spears《Oops!... I Did It Again》2000-06-03 以 1,319,200 张首周夺冠（当时女歌手首周纪录）；次周 612,000 张跌至 #2，被 Eminem《The Marshall Mathers LP》1,760,100 张截冠——只拿 1 周冠专。Salon 评论：「Britney 必须提防背后……Eminem 几乎肯定把她赶下冠军」。
- **游戏映射**：`rivals.ts` 狙击逻辑 `trySnipe` 识别千万粉（fans ≥10,000,000）或知名度 ≥85 的大牌：狙击概率 +16%（上限 98%）、冷却恒为 1 周、目标分数改为压过玩家最高分 8%–22%（普通 4.5%–12%）；新闻特别指出「千万粉大牌被顶流王牌正面对撞，稍有不慎只拿一周冠军」。`charts.ts` 在专辑发行满 2 周后判定：若 `weeksAtNo1 < 2`（只拿 1 周或未夺冠）触发一次「💥 千万粉大牌高期待反噬」：公共口碑 −2.5、粉圈口碑 −2、快乐 −4、粉丝 −1.5%、厂牌声望 −0.6（`megaBacklashAbs` 防重复扣）。

### 7. 论坛进修：AI 条款与其它可借鉴手段

- **Billboard 2026-04-21《How AI Rights Are Changing Record Contracts》**：Sony 旗下厂牌在制作人合约里要求「unlimited, exclusive rights」把录音用于生成式 AI 模型训练；BMG 发行合约含「AI Right」可把合约期作品喂给 AI；律师争取 AI 审批权 / 排除 blanket license；合同还出现 AI 生成披露、AI 声音克隆审批、禁止用 AI 仿真艺人声音重录等条款。
- **Council of Music Makers 2026-09-23 / ECSA 2026-06-22 / Gowling WLG 2026-11-18 / The Trichordist 2026-12-19**：AI 授权原本 opt-in，现被大厂变为 opt-out；行业要求艺人主动、具体、可拒绝的同意权。
- **本项目实装（r95）**：卖身契（`indentured`）已把全部 360 权利 + AI 训练 / 声纹合成权一并让渡，`aiOptInRefusal` 对卖身契艺人直接放行（即使 `artistic ≥ 75` 原本拒绝 opt-in）；全约 / 唱片约仍保留艺术倾向 ≥75 的拒绝权。其余论坛手段（律师审核权、Silo 分账隔离条款、Option 与 recoup 挂钩续约、雪藏战术、曲库打包出售、JV 伪装卖身契等）已收录研究笔记，留待后续版本。
- **下一轮（已收到反馈，队列中）**：嗓音状况系统（倒嗓：巡演密集 / 吸毒 / 烟酒 / 作息不规律导致嗓音下降；Celine / Madonna 半开麦或不开麦保养，Whitney / Mariah 倒嗓影响演唱会与现场专辑，Britney / Beyoncé 舞曲高难度半开麦或预录，联动巡演与现场专辑）与各市场销量上限（日本市场最高约 700 万张、2000s 后半衰退）。

---

## 二、测试与代码位置

- 新增 `scripts/r95test.ts`（18 项）：发行日期精确到日 / 默认周五周二；提前 2 周 + 周五创建宣传单；宣传单不派台；改期提前 4 周 + 周四；未提前上线、到档期才上线且不计生涯单曲 / 不建打单期；上线后不可改期；宣传单 Top 40 转正（未达标拒绝）；成绩差终止打单（未满 2 周 / 成绩尚可拒绝）；下载时代 2008 专辑曲目凭 TEA 自行入榜写回 albumCutChart；1998 电台时代与小销量专辑不入榜；流媒体时代 2020 凭 SEA 自行入榜；专辑荣誉一专五冠 + 全专入榜；混合入榜（正式 + 专辑 cut）；改版专辑创建 / 限 1 次 / 上线合并；千万粉大牌反噬一次且不重复扣；AI 卖身契条款。
- 核心文件：`types.ts`（EditionType repackage、Release.promotional / promoTerminated / releaseWeekday / albumCutChart / megaBacklashAbs、ChartRow.cut）、`releases.ts`（发行日期与星期 helper、宣传单 / 终止打单校验、提前定档 / 改期、专辑曲目自行入榜依赖的 streamPointsFor、改版专辑、版本合并）、`actions.ts`（转正 / 终止打单 / 改期 / 电台守卫）、`charts.ts`（专辑 cut 候选 / Recurrent / 写回、千万粉反噬）、`era.ts`（albumHonors / 称号；releaseKindLabel 宣传单 / 改版）、`eras.ts`（streamPointsFor、EDITION_LABEL）、`rivals.ts`（千万粉撞档狙击）、`aimusic.ts`（卖身契 AI opt-in 放弃拒绝权）。
- UI：`ReleaseParts.tsx`（发行向导宣传单勾选、提前 0–26 周、星期选择、定档日期预览）、`Work.tsx`（发行日期 / 定档改期 / 宣传单 ↔ 正式单曲按钮 / 终止打单 / 专辑荣誉徽章与曲目入榜统计）、`PlanModals.tsx`（改版专辑版本卡片）、`Menu.tsx`（r95 规则块、五类合约）、`docs/IPAD_SIDELOAD.md`、`README.md`、`public/sw.js` v95、`ios/.../project.pbxproj` 1.95.0 (95)、`src/App.tsx` 页脚 r95。

---

## 三、验证记录

- 本地验证：
  - `tsc --noEmit` 通过；全部快测 **77 / 77 PASS**（新增 `r95test` 18 项；r52–r94 全部回归通过）。
  - 三项长测全部 PASS（`longtest 1990 40 390` Coverage 195/195、Anomalies none；`longtest 1958 35 389 partial` PASS；`autolong 1995 15 395` AUTO LONG PASS）。
  - 构建 `vite build` 通过：`index-8jW69qnp.js`（3,158,893 B）/ `index-8crnGPvh.css`（139,452 B）；Windows 打包 `release/Encore-win32-x64`：**209 文件 / 2099.1 MB**。
  - UI 巡检（`audit-r95-ui.cjs`）：**40 / 40 PASS**、console 0 error（规则百科含 r95 发行与单曲新规 + r94 卖身契/交叉抵押 + r93 格莱美 2027 新类别等全部历史检查；页脚 r95）。iPad 适配巡检（`audit-r95-adapt.cjs`）：**ERRORS 0**。
  - exe CDP 冒烟通过：`./assets/index-8jW69qnp.js`、`hasR95Copy=true`、`hasR94Copy=true`、`hasR77..R52Copy=true`、`swV95=true`、`versionOk=true`（页脚 r95）、Electron IPC 存档正常。
- 上线与 CI：
  - 主体提交 `5479e58`（r95 发行日期 / 宣传单 / 自行入榜 / 专辑荣誉 / 改版 / 大牌难度 / AI 条款；API 推送 `363e8fc`，`main` 已同步）。
  - GitHub Actions：Pages `51792885232` **success**；推送触发的自动 iOS `51792885167` 已取消；手动 iOS（`workflow_dispatch`，`macos-15-intel`）`51792924549` **success**。
  - 线上校验 `check-online-r95.cjs` **118 / 118 PASS**：线上 `assets/index-8jW69qnp.js` 3,158,893 B / `assets/index-8crnGPvh.css` 139,452 B 与本地逐字节一致；`sw.js` 为 `encore-shell-v95`。
  - IPA：`release/Encore-unsigned-ipa-r95/Encore-unsigned.ipa`，**38,913,871 B**，SHA256 `28DFB2B3873121DD0D89FF9E00B8B0E46EF54B11E533B42C9A34CFD2380B83F5`；`1.95.0 (95)`，包内 r95 文案检查 **118 / 118 PASS**，包内 assets 与本地 `dist` / `ios/App/App/public` 逐字节一致。
  - 后续反馈（r96 队列）：嗓音状况纳入艺人档案栏并与巡演 / 现场专辑联动；全市场（美/英/欧/日/韩/拉美/澳新）按年代变化的销量上限（日本不再是千万级、2000s 后半衰退）。
