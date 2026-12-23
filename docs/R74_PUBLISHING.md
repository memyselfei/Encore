# r74：音乐出版、词曲版税与曲库估值写实（Publishing / Mechanicals / NPS Catalog）

> 版本：1.74.0 (74) · 2026-12-24 · 回应「继续深度学习」：把欧美音乐产业里「谁拥有词曲、法定机械费怎么定、曲库按什么倍数卖」做成可玩机制

## 1. 深度学习：出版、版税与曲库交易的真实规则

### 1.1 法定机械复制权（Mechanical Royalty）
- 美国版权法 Section 115 的**法定机械复制权费率**由版权局 / 版权使用费委员会（CRB）设定：1909–1977 年 **2.0¢/首**，1978 年 2.75¢（或 0.5¢/分钟取高），1981 年 4.0¢，此后经多轮 CPI 调整到 1997 年约 6.95¢；1998 年 7.1¢，逐年上调到 2005 年约 8.5¢；**2006–2022 年长期冻结在 9.1¢/首**（或 1.75¢/分钟取高）。一首 5 分钟以上的长曲按分钟费率；一张 12 首歌的专辑每卖一张就要为 12 首作品付机械费，这正是传统唱片公司痛恨机械费、倾向让艺人写歌换 publishing 的原因。
- **CRB Phonorecords IV**（2022-12-30 联邦公报裁定，覆盖 2023–2027）：实体/下载机械费 2023 年基准升至 **12.0¢/首**（或 2.31¢/分钟），并按 CPI 年度调整——2025 年约 **12.7¢**（2.45¢/分钟），2026 年约 **13.1¢**（2.52¢/分钟）。流媒体机械权池（headline rate）：2023 **15.1%** 美国平台收入 → 2024 15.2% → 2025 15.25% → 2026 15.3% → 2027 15.35%；此前 Phonorecords III 阶段（2018–2022）约 11.4%。

### 1.2 出版分账与 NPS
- 一首歌的版权收入分为 **writer share（词曲作者份额，50%）** 与 **publisher share（出版商份额，50%）**；出版合约常见形态：
  - **标准出版 / 全出版（full publishing）**：作者拿 writer share 50%，出版商拿 publisher share 50%（总收入的 50/50）；
  - **共同出版（co-publishing）**：作者保留一半 publisher share，共拿 **75%**，出版商拿 25%；
  - **管理协议（administration deal）**：作者保留 100% 版权，只付出版商/管理方约 **10%–15%** 管理费（本作取 12%，作者拿 88%）；
  - **自管（self-published）**：作者拿 100%，但需自己处理登记、收付与维权。
- **NPS（Net Publisher's Share，净出版收入）** = 出版收入扣除管理费/行政成本后的净额（管理费率常见 10%–15% 自管，第三方 15%–20%）。

### 1.3 曲库估值与交易（Catalog Sale）
- 曲库交易通常按 **NPS 倍数**定价：2024 年 Billboard 统计的 $20M+ 曲库交易平均约 **16.1× NPS**；出版曲库约 15×，经典老歌（含出版权）可到 17×+，标志性常青曲库 25–35×，年轻母带约 13.7×。
- 2024 年曲库交易一度因高利率降温，2025 年回暖（Hipgnosis、Deadmau5、Notorious B.I.G. 等交易；估值机构 Citrin Cooperman 统计 2025 年曲库估值总额重回高位）。曲库交易是艺人/厂牌「用未来现金流换今天现金」的典型资本操作：卖掉录音母带（master）与卖掉词曲份额（publishing）是两笔独立资产，可以分开出售。

## 2. 游戏化转译与实现

### 2.1 纯函数模块 `src/game/publishing.ts`
- **法定费率**：`mechanicalRate(year)`（2¢ → 2.75¢ → 4¢ 线性到 6.95¢ → 7.1¢ 线性到 8.5¢ → 9.1¢ 冻结 → 2023 12¢ → 2025 12.7¢ → 2026+ 13.1¢；NaN→9.1¢）；`streamingMechanicalRate(year)`（2018 前 10.5%，2018–2022 11.4%，2023 15.1%，2024 15.2%，2025 15.25%，2026 15.3%，2027+ 15.35%）。
- **分账**：`pubSplitForDeal('full_pub' | 'co_pub' | 'admin' | 'self')` → 50/50 / 75/25 / 88/12 / 100%；常量 `STANDARD_PUB_WRITER_SHARE=0.5`、`STANDARD_PUB_PUBLISHER_SHARE=0.5`、`PUB_ADMIN_FEE_RATE=0.12`。
- **年化 NPS**：`trailingArtistRevenue(s, artistId, 52)` 汇总该艺人未售曲库作品过去 52 周历史收入（`release.history.revenue`，排除 `soldCatalog`）；`companyPublishingNps(s, artist)` = 流水 ×（词曲池 `PUB_RATE` 14%）× 合约 `publishingShare`；已售词曲份额（`publishingSoldAbsWeek != null`）返回 0。
- **留存计算**：`companyPubShareFor(artist, pubPool)` 替代 `releases.ts` 原先的 `pubPool × publishingShare`——词曲份额售出后公司留存 0（词曲池归买方，周结算里计入成本，不再给公司留存）。
- **估值倍数**：`publishingMultiple(s, artist)` = 11 + 名气/15（名气 0→11×，100→17.7×）+ 获奖（≤3×0.8）+ 冠军单曲/冠军专辑（≤3×0.6）+ Top10 单曲（≤3×0.25）+ 近 52 周有新作 +1.2，钳制在 **8–30×**。
- **报价**：`publishingCatalogQuote(s, artistId)` 返回 `{ok, reason, share, trailingRevenue, annualNps, multiple, minMultiple, maxMultiple, value}`（value = round1000(annualNps × multiple)）；拒绝条件：找不到艺人、词曲份额为 0（唱片约/授权约）、词曲份额已售、年化 NPS < $500、估值低于当年 $50,000（按 CPI 折算）。
- **出售**：`sellPublishing(d, artistId)` 一次性把 value 加入 `label.cash` 与 `label.totalRevenue`；写入 `artist.publishingSoldAbsWeek / publishingSoldValue`；发出「🎼 词曲版权交易：… 以 $X 售出」新闻。**母带与录音版权不受影响**，之后仍可出售唱片曲库或制作纪念版/精选集。

### 2.2 接入现有引擎与动作
- `Artist` 新增可选字段 `publishingSoldAbsWeek / publishingSoldValue`（旧存档缺省=未售）。
- `releases.ts` 的词曲池留存改为 `companyPubShareFor(artist, pubPool)`；`royaltyCost = 版权税 + (pubPool − companyPubShare) + creditCost`，公司不再留存被卖出的词曲份额。
- `actions.ts` 新增 `sellPublishingAction(d, artistId)` 包装（成功/失败消息）。

### 2.3 UI
- **制作企划「词曲创作」面板（`CreditPanel.tsx`）**：顶部新增 `🎼 词曲版税参考（r74 写实）`——显示当年法定机械复制权费率（¢/首）、流媒体机械权池比例、标准词曲作者/出版商 50/50、共同出版 75%、管理协议 10%–12% 管理费，以及词曲池 14% 计提和可在「公司与财务 → 曲库交易 → 词曲版权交易」按 NPS × 倍数出售公司份额的提示。
- **公司与财务 → 曲库交易（`Company.tsx`）**：新增 `🎼 词曲版权交易（Publishing Catalog · NPS 倍数估值）` 小节——列出持有词曲份额（`publishingShare > 0`）或已售出的艺人：词曲份额 %、年化 NPS、估值倍数、报价与区间（倍数−3 ~ +4）、过去 52 周流水；二次确认后「确认出售」；已售出显示「已售出 · 第 N 周（成交额）」与「未来词曲池分成归买方，母带与唱片曲库仍归公司」；无法报价时显示原因（未持有 / 流水不足 / 估值过低）。
- 规则百科新增 r74 规则块；`marketplays.ts` 新增 5 条研究来源（CRB Phonorecords IV、版权局机械费率表、CRB 2026 CPI 调整、AltStreet 曲库估值方法、Tower Capital / Billboard 2024 平均 16.1× NPS）。

### 2.4 旧存档与边界
- `Artist.publishingSoldAbsWeek / publishingSoldValue` 皆可选；旧存档无字段按「未售」处理，`companyPubShareFor` 与旧公式完全一致（`pubPool × publishingShare`）。
- `publishingCatalogQuote` 对 NaN/空历史/不存在的艺人安全返回 0 / 明确 reason；已售份额 NPS=0、不能重复出售；出售后仍需保留录音母带收益（若未卖 master 曲库）。
- 原 r71 经济口径（PUB_RATE=14%、distribution / overhead / profit 公式）不变：未卖词曲时 `companyPubShareFor` 与旧实现逐位等价；只有主动出售词曲份额后才改变公司留存。

## 3. 验证（本地）
- **新增 `scripts/r74test.ts`：10 项断言全 PASS**——法定机械费率史（1960 2.0¢ / 1978 2.75¢ / 1981 4.0¢ / 1997 6.95¢ / 1998 7.1¢ / 2005 8.5¢ / 2010 与 2022 9.1¢ / 2023 12.0¢ / 2025 12.7¢ / 2026 13.1¢ / NaN→9.1¢）；流媒体机械池（2015 10.5% / 2018–2022 11.4% / 2023 15.1% / 2024 15.2% / 2025 15.25% / 2026 15.3% / 2027 15.35%）；分账（全出版 50/50、co-pub 75/25、admin 88/12、self 100%）；52 周流水只计未售窗口（$5.2M，不含已售曲库虚构的 $46.8M），年化 NPS $254,800；倍数（名气 82 + 2 奖 + 冠军单曲/专辑 + Top10 + 近期发片 = 21.8×；低名气 12.3×；上限 30×/下限 8×）；报价（$254,800 × 21.8× = $5,555,000，区间 18.8–25.8×；无份额/无流水/不存在艺人给出原因）；出售（现金 +$5,555,000、总收入 +同额、写入第 60 周与成交额、新闻「🎼 词曲版权交易」、`companyPubShareFor` 归 0、`companyPublishingNps` 归 0）；重复出售被拦截且提示已售周/成交额；旧档缺字段仍返回 $70,000（$200K 池 × 35%）；低流水（NPS $147）被拦截并说明原因；非法艺人安全失败。
- **全套快测：60 个测试全部 PASS**（59 个既有 + `r74test`）。
- **3 个长测全部 PASS / 异常 0**：`longtest 1990 40 390`（2080 周，平均 17.19 ms/周，总 37.8s，存档 JSON 42.41 MB，Coverage 195/195，Anomalies none）；`longtest 1958 35 389 partial`（1820 周，平均 19.12 ms/周，40.75 MB，Coverage 156/195，PASS）；`autolong 1995 15 395`（780 周，平均 9.87 ms/周，现金 $137.37M，22 轮巡演全部完成，PASS）。
- `tsc --noEmit` 通过；`vite build`：`assets/index-cXarDg82.js`（2,628,406 B）+ `assets/index-C1eQz7zZ.css`（78,278 B）；同步 `ios/App/App/public`；Win 打包 `release/Encore-win32-x64`：209 个文件 ≈ 2,098.6 MB。
- **r74 UI 巡检 17/17 PASS，console error 0**：页脚 `更新版 · 2026-12-24 · r74`；规则百科含 r74 音乐出版/词曲版权 + r73 巡演票务 + r72–r64 全部规则；**r74 词曲版权 UI**：公司与财务 → 曲库交易显示「曲库交易（Catalog Sale）」与「🎼 词曲版权交易（Publishing Catalog · NPS 倍数估值）」（CSS 大写下渲染），包含「年化 NPS」「词曲份额」「出售词曲份额」「2024 年 $20M+ 曲库交易平均约 16.1×」「唱片曲库仍可另行出售」与 52 周流水/年化净出版收入说明，0 NaN；r73 巡演票务 / r72 直接买电台 / r71 作品页 / 格式电台榜等 16 项既有检查全部保持 PASS。
- **iPad 适配巡检 0 错误**：触屏粗指针模拟，744×1133 竖屏 / 1133×744 横屏各 11 个主页面全部可打开、无横向溢出、独立窗口不超视口；规则百科 / 创立子厂牌弹窗铺满视口且底部按钮可见；6 张 `shot-r74-adapt-*.png` 截图留档。
- **exe CDP 冒烟 PASS**：加载 `resources/dist/index.html` 的 `./assets/index-cXarDg82.js`；页脚 `更新版 · 2026-12-24 · r74`；SW `encore-shell-v74`；hasR74Copy=true（音乐出版与词曲版权写实 / 词曲版权交易 / 年化 NPS / Publishing Catalog / Phonorecords IV / 16.1× / companyPubShareFor / 词曲版税参考）且 r73–r52 文案与 r59 旧贴吧清理保持通过；推进 1 周后 Electron IPC 字符串存档正常（`auto` 约 1,299 KB、`metaWeek=2` 与存档一致、`companyName=r74桌面冒烟`、`isString=true`、`hasCommunity=true`、自动存档开启）。

## 4. 提交、CI 与交付
- **提交**：`d016c19 r74: music publishing realism - statutory mechanicals, splits, NPS catalog valuation and publishing sale`（15 files，+412/−12）→ 经 Git Data API 推送至远端 main `27d1afa3e8e5f3c913f7705c95f15d9d24fab3e3`（tree `378f7979e81646a2f360c018bf4141eeadc8979c`，与本地 HEAD tree 一致；远端 parent tree `02be03ebca8b5cac393f1ac0a5572ba56a672b96` 与本地 `HEAD~1^{tree}` 一致）。
- **CI**：Pages run `51417360628` success；push 自动触发的 iOS run `51417360439` 已取消；手动 `workflow_dispatch`（`runner=macos-15-intel`）run `51417432185` success（Set up / Checkout / Node 22 / Install / Build web assets / Sync Capacitor iOS / xcodebuild / Package unsigned .ipa / Upload artifact 全部 success）。
- **线上校验**：https://memyselfei.github.io/Encore/ 的 index 引用 `assets/index-cXarDg82.js` 与 `assets/index-C1eQz7zZ.css`；线上 JS 200 共 2,628,406 B、CSS 200 共 78,278 B，SHA256 与本地 dist 一致；SW 为 `encore-shell-v74`；线上 bundle 的 r74 出版/词曲版权文案与 r73 巡演票务、r72 Payola、r71 电台写实文案全部存在。
- **iOS IPA**：`release/Encore-unsigned-ipa-r74/Encore-unsigned.ipa`（38,722,376 B；`1.74.0 (74)`、`com.encore.labelgame`、显示名「金曲年代」、最低 iOS 16.0、`Payload/App.app/public/assets/index-cXarDg82.js` 2,628,406 B + `index-C1eQz7zZ.css` 78,278 B、SW `encore-shell-v74`、r74/r73/r72/r71/r70 文案检查 13/13 全 True，bundle 与本地 `ios/App/App/public` 哈希一致）；`release/Encore-unsigned-ipa-r74.zip`（38,722,701 B）；IPA SHA256 `1F713F79DA62F6D593FC92D07515A7169AEBE0125B010A821AB0FC2A3FCAD6AF`，zip SHA256 `55ABE33A4A00C825751089823D9CA9202F93D6253B072F12F8CF45A9489C8660`。
