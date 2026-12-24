# r77：世界音乐节生态（Music Festivals — 压轴 / 次压轴 / 日间阵容 · 演出费 · 竞业半径条款）

> 版本：1.77.0 (77) · 2026-12-24 · 回应「继续深度学习」：把欧美现场产业里最集中的名利场——年度音乐节阵容、演出费分层与竞业半径条款——做成「巡演与周边」的新页签

## 1. 深度学习：音乐节怎么运转

### 1.1 阵容与收入（音乐节的钱从哪来、到哪去）
- **音乐节收入**：票务（双周末/多日通票 + VIP 套餐）、品牌冠名与赞助、周边与餐饮分成、官方直播/影院版权；**支出最大项是艺人演出费**，头部压轴占大头（Wristband / Cold《How Music Festivals Make Money》）。
- **演出费层级**（行业估算）：一线音乐节 Headliner 约 **$2M–$5M+/场**（Coachella / Glastonbury 级；超级 IP 通过周边、直播、冠名与分成更高）；Sub-headliner / 副舞台压轴等中腰部数十万至百万美元；Undercard 日间新秀只有几千至几万美元（部分甚至付费上台）（The City Celeb；fluxus.io 举例 Coachella 小牌约 $15,000）。
- **规模差异**：Coachella 双周末约 **25 万人次**（每日约 12.5 万）、Rock in Rio 约 **70 万**级（两周末）、Glastonbury 约 **21 万**、Lollapalooza 约 **10 万+**、Fuji Rock 约 10 万、Tomorrowland 约 20 万、Reading & Leeds 约 9 万、Primavera Sound 约 6 万（Ticket Fairy / Lineup Atlas 等 2024 数据）。规模决定曝光上限与压轴费天花板。
- **历史**：Glastonbury 1970、Reading 1971、Rock in Rio 1985、Lollapalooza 1991、Fuji Rock 1997、Coachella 1999、Primavera Sound 2001、Tomorrowland 2005；不同音乐节的文化定位（摇滚/独立/电子/综合）决定声望、区域覆盖与观众画像。

### 1.2 竞业半径条款（Radius Clause）
- 头部音乐节常用合约锁定艺人档期与地域独占：**Coachella** 2018 诉讼披露其条款禁止艺人在 12/15–5/1 期间参加其他北美音乐节、并限制南加州硬票演出（Pitchfork / KOSU）；**Lollapalooza** 曾被批要求芝加哥周边约 **300 英里、5 个月**（Consequence 2016：活动前 6 个月+后 3 个月；另说 300 英里/5 个月）不得演出；Pollstar 2018 讨论音乐节半径条款越收越紧，影响艺人个人巡演与中小音乐节生存。
- 对艺人/厂牌的启示：音乐节带来一次性巨额演出费与集中曝光，但**机会成本**是锁死未来数周的巡演与其他音乐节；头部音乐节与个人体育场/体育馆巡演、其他竞品音乐节互斥。这也解释了为何音乐节阵容发布本身就是全年最大营销事件。

## 2. 游戏化机制（`src/game/festivals.ts` 纯函数）
### 2.1 8 大音乐节（年历、规模、声望、竞业半径）
| 音乐节 | 地区 | 创办 | 档期周 | 年人流 | 声望 | 竞业半径 |
|---|---|---|---|---|---|---|
| 🌵 Coachella | 美国 | 1999 | 15 | 250,000 | ×1.28 | 12 周 |
| 🌳 Glastonbury | 英国 | 1970 | 26 | 210,000 | ×1.32 | 10 周 |
| 🎸 Lollapalooza | 美国 | 1991 | 31 | 110,000 | ×1.16 | 12 周 |
| 🎪 Reading & Leeds | 英国 | 1971 | 35 | 90,000 | ×1.06 | 8 周 |
| 🗻 Fuji Rock | 日本 | 1997 | 30 | 100,000 | ×1.10 | 8 周 |
| 🎡 Rock in Rio | 拉美 | 1985 | 37 | 700,000 | ×1.22 | 10 周 |
| 🎹 Tomorrowland | 欧洲 | 2005 | 30 | 200,000 | ×1.12 | 8 周 |
| 🌺 Primavera Sound | 欧洲 | 2001 | 24 | 60,000 | ×1.06 | 6 周 |

每年约第 15–37 周举办；**当年档期结束后不再接受报名**（明年再来）；早于创办年不可用。

### 2.2 三档阵容与资格
- 👑 **压轴 Headliner**：名气 ≥78，且近 52 周有已上线作品或话题 ≥55；基准费 **$3.5M**（2020$）；曝光占比 0.85；热度 +16×声望、名气 +2.0、粉圈 +1.0、公众 +1.2、区域欢迎度 +7。
- 🌟 **次压轴 Sub-headliner**：名气 ≥50；基准费 **$900K**；曝光占比 0.55；热度 +9×声望、名气 +1.0、粉圈 +0.6、公众 +0.7、区域 +5。
- 🌱 **日间 Undercard**：名气 ≥12；基准费 **$60K**；曝光占比 0.30；热度 +4×声望、名气 +0.35、粉圈 +0.2、公众 +0.25、区域 +3。
- 共同门槛：仅全约 360 / 经纪约由公司经营（唱片约 / 授权约艺人团队自理）；不在巡演中（`artist.tourId` 为空）；体力 ≥25；无严重身心状况；未处于竞业半径期内；同年同一音乐节不可重复、**每年最多 3 场**。

### 2.3 报价与结算
- **区域契合** `regionFit = 0.85 + clamp(区域欢迎度/100, 0, 1.2) × 0.3`（`regionPopOf`）。
- **演出费** `fee = round(基准费 × 音乐节声望 × regionFit × (0.65 + 名气/125 + 舞台号召/250) × CPI)`，舞台号召以 `clamp(60 + 话题×0.2, 60, 80)` 近似。
- **公司分成** `= round(fee × bookingShare)`；**公司成本**（差旅 / 舞台支持 / 宣发协作）`= round((40,000 + fee × 0.06) × CPI × 0.75)`；**净收益** `= 分成 − 成本`。
- 示例（2020 名气 82、话题 70、35% 分成、美国欢迎度 0）：Coachella 压轴 `fee $6,737,730 → 公司 $2,358,206 − 成本 $333,198 = 净收益 $2,025,008`，曝光观众 211,200；次压轴约 $1.73M；日间约 $115K。日本欢迎度 0→80 使 Fuji Rock 次压轴费用上升。
- **执行效果**：现金净变动 = 分成 − 成本；`label.totalCosts / totalRevenue` 同步；艺人 `buzz/fame/fandomRep/publicRep` 提升；`energy −7 / stress +4 / happiness +2`；音乐节所在区域 `bumpRegionPop(+×声望系数)`；Fuji Rock 额外日本卖气 +3；写入 `artist.festivalGigs` 并发「🎪 … 登上 … 压轴！」新闻。
- **竞业半径条款**：登台后 `artist.festivalRadiusUntilAbsWeek = max(旧, 当前周 + 音乐节半径周数)`——期内不能接其他音乐节（`festivalQuote` 拦截并提示到第 N 周），也**不能筹办新巡演**（`forecastTour` 在创建前直接报错「音乐节竞业半径条款：需到第 N 周后才能开新巡演」）；旧存档缺 `festivalGigs / festivalRadiusUntilAbsWeek` 按未参加、无半径兼容。

### 2.4 UI（「巡演与周边」新增「🎪 音乐节」页签）
- `ToursPage` 顶部 Seg 新增 `🎪 音乐节`（与 🎤 巡演 / 🧢 周边商品并列），新组件 `src/ui/FestivalsPanel.tsx`：
  - 页头规则说明（头部压轴 $2M–$5M+、中腰/日间、竞业半径现实案例）；
  - 艺人下拉（仅全约 / 经纪约）与当前名气/话题/体力/分成/巡演与半径状态；
  - 8 大音乐节按钮（名称/创办年/地区/档期周 + 不可用 🔒）、3 档阵容按钮（名气门槛与说明）；
  - 选中音乐节描述 + 当年规则 + 报价 KPI（演出费/分成、差旅舞台成本、净收益、曝光观众）与 chip（热度、名气、粉圈/公众口碑、区域欢迎度、竞业半径、体力/压力）；不可用时显示原因；
  - 「🎪 确认登台」按钮 + 二次确认（列明分成/成本/净收益/曝光/口碑/竞业半径）；下方展示艺人音乐节履历表（年份/音乐节/位置/曝光/演出费/分成/成本/净收益）。
- 规则百科新增 r77 规则块；`marketplays.ts` 新增 5 条研究来源（Wristband/Cold 音乐节收入结构、The City Celeb 演出费估算、Consequence Lollapalooza 半径条款、Pollstar 半径条款、Ticket Fairy 2024 音乐节人流）。

## 3. 验证（本地）
- **新增 `scripts/r77test.ts`：10 项断言全 PASS**——8 大音乐节创办年/档期/人流/声望/半径与 3 档基准费；资格校验（1998 Coachella 未创办、名气不足、压轴无近作且话题 <55、唱片约无经营权、巡演中、体力 <25、严重状态、档期已过、找不到艺人各自原因）；报价单调与公式（压轴/次压轴/日间：费用 $6,737,730 / $1,732,559 / $115,504；分成 35%、成本 `(40K+6%)×75%`、观众 211,200/136,659/74,541；各类增益单调）；区域欢迎度（日本 80 vs 0 → Fuji Rock 报价更高）；NaN/未知音乐节安全；登台压轴结算（现金 +$2,025,008、成本/收入台账、热度/名气/口碑/体力 −7/压力 +4/快乐 +2、区域欢迎度提升、写入履历、半径到第 72 周、新闻）；竞业半径拦截其他音乐节与 `forecastTour` 新巡演；同年同音乐节不可重复、同年 3 场后第 4 场拦截；Fuji Rock 加日本卖气 +3 与低现金拒绝不写履历；动作包装与旧存档兼容。
- **全套快测：63 个测试全部 PASS**（62 个既有 + `r77test`）。
- **3 个长测全部 PASS / 异常 0**：`longtest 1990 40 390`（2080 周，平均 16.81 ms/周，36.9s，JSON 42.41 MB，Coverage 195/195，Anomalies none）；`longtest 1958 35 389 partial`（1820 周，平均 18.79 ms/周，36.6s，40.75 MB，Coverage 156/195，PASS）；`autolong 1995 15 395`（780 周，平均 9.60 ms/周，PASS）。
- `tsc --noEmit` 通过；`vite build`：`assets/index-CessDO9h.js`（2,684,556 B）+ `assets/index-C1eQz7zZ.css`（78,278 B）；同步 `ios/App/App/public`；Win 打包 `release/Encore-win32-x64`：209 个文件 ≈ 2,098.6 MB（三处 `index-CessDO9h.js` SHA256 前缀 `9A45777A4290BDB6` 一致）。
- **r77 UI 巡检 20/20 PASS，console error 0**：页脚 `更新版 · 2026-12-24 · r77`；规则百科含 r77 音乐节 + r76–r64 全部规则；**r77 音乐节 UI**：注入演示公司中点击「巡演与周边 → 🎪 音乐节」页签，显示卡片标题、Coachella/Glastonbury/Rock in Rio/Fuji Rock、压轴/次压轴/日间按钮、演出费/公司成本/预计曝光观众/竞业半径/确认登台按钮；点击「确认登台」后显示「的音乐节履历（1 场」记录与竞业半径拦截，登台按钮消失，0 NaN；既有 19 项（r76 直播、r75 收藏版、r74 词曲、r73 票务等）全部保持 PASS。
- **iPad 适配巡检 0 错误**：744×1133 竖屏 / 1133×744 横屏各 11 个主页面全部可打开、无横向溢出、独立窗口不超视口；规则百科 / 创立子厂牌弹窗铺满视口且底部按钮可见；6 张 `shot-r77-adapt-*.png` 截图留档。
- **exe CDP 冒烟 PASS**：加载 `resources/dist/index.html` 的 `./assets/index-CessDO9h.js`；页脚 `更新版 · 2026-12-24 · r77`；SW `encore-shell-v77`；hasR77Copy=true（世界音乐节生态写实 / 世界音乐节（r77 写实）/ 音乐节竞业半径条款 / Fuji Rock / Rock in Rio / 确认登台 / 音乐节履历 / Reading & Leeds）且 r76–r52 文案与 r59 旧贴吧清理保持通过；推进 1 周后 Electron IPC 字符串存档正常（`auto` 约 1,292 KB、`metaWeek=2` 与存档一致、`companyName=r77桌面冒烟`、`isString=true`、`hasCommunity=true`、自动存档开启）。

## 4. 提交、CI 与交付
- **提交**：`f1f2ca9 r77: world music festivals - headliners, fees, regional exposure and radius clauses` → 经 Git Data API 推送至远端 main `dfce9d13c4c68c35310bc9ba479639fb1a8af609`（tree `5cf83312d3a84005202d6318a4ee80deed1c5856`，与本地 HEAD tree 一致；远端 parent tree `64c95a1f1f0583bbaccfbdc92862b35e0d946632` 与本地 `HEAD~1^{tree}` 一致）。
- **CI**：Pages run `51529793576` success；push 自动触发的 iOS run `51529793603` 已取消；手动 `workflow_dispatch`（`runner=macos-15-intel`）run `51529837822` success（全部步骤成功）。
- **线上校验**：https://memyselfei.github.io/Encore/ 的 index 引用 `assets/index-CessDO9h.js` 与 `assets/index-C1eQz7zZ.css`；线上 JS 200 共 2,684,556 B、CSS 200 共 78,278 B，SHA256 与本地 dist 一致；SW 为 `encore-shell-v77`；线上 bundle 的 r77 音乐节文案与 r76 直播、r75 收藏版、r74 出版、r73 票务、r72 Payola 文案全部存在。
- **iOS IPA**：`release/Encore-unsigned-ipa-r77/Encore-unsigned.ipa`（38,741,137 B；`1.77.0 (77)`、`com.encore.labelgame`、显示名「金曲年代」、最低 iOS 16.0、`Payload/App.app/public/assets/index-CessDO9h.js` 2,684,556 B + `index-C1eQz7zZ.css` 78,278 B、SW `encore-shell-v77`、r77/r76/r75/r74/r73/r72 文案检查 13/13 全 True，bundle 与本地 `ios/App/App/public` 哈希一致）；`release/Encore-unsigned-ipa-r77.zip`（38,741,498 B）；IPA SHA256 `CBDF7608551FB4C3E39D909B4CE66B2ACFB7927FC97FEF5202A7A88204F96CBE`，zip SHA256 `94291DF7A493EBDC9432CE0E13A0B32E5514E80BA98E377627C55B5F2764E964`。
