# r63：周边售罄 / 补货修复 + 粉丝 6000 万暴涨根治

> 版本：r63（iOS 工程 1.63.0 / build 63，`encore-shell-v63`，侧栏 `更新版 · 2026-12-22 · r63`）
> 适用：Windows 桌面版、网页 / iPad PWA、未签名侧载 IPA。旧存档、旧归档格式继续兼容。
> 说明：`docs/` 不参与构建，本文件在 r63 提交中由引擎 / UI 回归与长测结果填充；CI 运行结果与 IPA 下载链接见交付回复。

## 一、本轮反馈

1. 「为啥会突然变成 6000 万分丝你找下是什么原因」——艺人粉丝会在长线经营中突然 / 必然到达 6000 万（`FAN_CAP`），且多个艺人一起顶到上限。
2. 「还有就是周边卖了一周就卡住了」——周边产品上架后首周售罄，卡片长期停在「销售中 · 剩 9 周」，没有售罄播报、不能补货，看似卡死。

两项均定位到真实引擎 / UI 缺陷并通过代码修复，不是单纯调低数值。

## 二、周边卖一周就卡住：根因与修复

### 根因

| 层 | 旧实现 | 后果 |
| --- | --- | --- |
| 数据语义 | `MerchLine.stock` 是「累计总备货」，引擎按 `stock - sold` 计算剩余可售 | 引擎本身正确 |
| 周边页 UI | 把 `stock` 当「剩余库存」：`done = weeksLeft <= 0 \|\| stock <= 0`、在库显示 `stock`、进度 `sold / (sold + stock)` | `done` 永不成立、进度永远偏低、售罄后还显示「在库 5000 件」 |
| 售罄结算 | `processMerch` 在 `weeksLeft <= 0 \|\| sold >= stock` 时直接 `continue`；售罄新闻与粉圈口碑奖励只在 `weeksLeft <= 0 && sold / stock > 0.92` 时发 | 大粉盘艺人第一周卖光后 `weeksLeft` 冻结在 9 周，永远不触发售罄新闻 / 口碑，也没有任何补货入口 |
| 上架弹窗 | 默认备货固定 800 件 | 大粉盘艺人首周必售罄；小艺人又可能压货 |

### 修复

- **语义保持兼容**：`stock` 继续表示累计总备货，旧存档无须迁移；UI 改为 `remaining = max(0, stock - sold)`、进度 `sold / stock`、在库显示 `remaining`。
- **当周售罄立即结算**（`extras.ts`）：
  - `MerchLine` 新增可选字段 `soldOut?: boolean`、`soldOutRewardGiven?: boolean`。
  - 某周销量使 `sold >= stock` 时当周置 `soldOut = true`，播报「🛍️ 售罄！」新闻并给艺人 `fandomRep +1.2`；**每条产品线仅首次**发放（`soldOutRewardGiven` 防补货刷口碑）。
  - 售罄后剩余 `weeksLeft` 暂停消耗（销售窗口不空转）；补货后清除 `soldOut` 继续按剩余窗口结算。
  - 旧存档里已经 `sold >= stock` 但缺 `soldOut` 标记的周边线，下一次周推进自动补一次售罄结算并冻结窗口，之后不重复。
  - 窗口自然结束且售出 >92% 的统一走同一售罄结算函数，避免重复新闻 / 口碑。
- **补货**（`extras.ts` + `actions.ts` + `Tours.tsx`）：
  - 新增 `restockMerch(s, lineId, qty, report?)` 与 `restockMerchAction(d, lineId, qty)`：校验产品线存在、窗口未结束、数量 > 0、现金足够、单线上限 500,000 件；按上架时 `unitCost` 预付成本（`qty × unitCost`，无 `report` 时即时扣现金 / 累计成本，有 `report` 时记制造费用）；`stock += qty`、`soldOut = false`、不重置 `weeksLeft`。
  - 周边卡片在未结束产品线上显示 **+200 / +1000 / +5000** 补货按钮（按当前现金禁用，title 显示成本）；已售罄卡片提示「补货后恢复销售（剩余 N 周不重置）」。
- **建议备货**：
  - 新增 `suggestedMerchStock(s, artist, product, { limited, touring })`：按死忠 / 路人盘、产品 appeal / limitedAppeal、巡演 ×1.85、话题、粉圈口碑、节日、常规 10 周 / 限量 6 周窗口及首周 1.35 新鲜度估算总需求，再打约 0.9 安全垫（100–500,000 件、50 件取整）。
  - 上架弹窗初始备货与切换艺人 / 产品 / 限量时自动同步为建议值，显示「建议 X 件」并提供「采用建议备货」按钮；不再固定 800。
- **UI 状态**：`已售罄 · 可补货 / 已售罄 · 已结束 / 已结束 / 销售中 · 剩 N 周`，已售 `sold / stock 件（总备货）`，在库 `remaining 件`。

## 三、粉丝为什么突然到 6000 万：根因与修复

### 根因

1. **同一周多来源各自复利**：`addFans` 每次调用都按当前总盘 `oldTotal × (倍率 - 1)` 加粉。每周同一艺人会同时有 5–8 个周期来源各自调用：
   - `releases.ts` 每张在活跃期作品（每个 single / album）的 `releaseWeeklyFanRate`；
   - `charts.ts` `applyChartReward` 对每首在榜单曲 / 每张在榜专辑的榜单奖励；
   - `tours.ts` 巡演每周、海外站、暖场新人；
   - `sim.ts` 商务通告、宣传 assignment、经纪人专长、`driftReputationAndFans`（公开口碑与粉圈口碑漂移 + 转化）。
   每个来源单次都被 r58 限制在 3.5% / 4.5% 以内，但多个来源同周依次乘在当前总盘上就是相加再复利；只要艺人持续发片 / 巡演 / 接通告，每周 +2%–4.5% 可持续数年。
2. **口碑正向漂移被每次调用重复执行**：`addFans` 内的 `pubDrift = 1 + (pub-50)/100 × 0.011` 每次调用都会作用在全部路人盘上，高口碑（pub≈90–100）时每次 +0.44%–0.55%；7 个来源一周就额外 +3%–4.6% 且不受体量饱和约束；死忠的自然口碑增益 `(fanRep-50)/100 × 0.01` 同样不受 damp 约束。
3. **饱和只按总盘线性且无名气门槛**：旧 `damp = clamp(1 - oldTotal / 60M, 0.0005, 1)` 在 10M 粉时仍有 0.83、20M 时 0.67；普通名气艺人也能无阻力接近 6000 万硬上限。
4. **直接乘粉路径绕过上限**：`changePersona`、厂牌合集、限定组合录制、事件 `artistStat` 等直接 `fans *= …`，没有夹在 6000 万内。

实测（修复前 15 年一键托管，1995→2010 seed 395）：三名艺人分别在 2004–2006 年全部触及 6000 万上限；峰值周涨幅约 +4.7%/周（多来源叠加）。

### 修复

- **周期涨粉每周合并**（`artists.ts` + `sim.ts`）：
  - `advanceWeek` 开始调用 `beginWeeklyFanAccum()` 开启按 `Artist` 的聚合桶；周期来源（release / chart / tour / booking / assignment / agent / drift）改调 `queueFans(...)` 累计本周曝光增幅、死忠增益与转化率；负向倍率（丑闻 / 脱粉）仍立即 `addFans`。
  - 周末（日期推进前）`flushWeeklyFanAccum()` 对每个艺人只调用一次 `addFans(1 + raw, die, conv)`，消除重复复利与重复口碑漂移；同一周多个来源总曝光增幅超过 4% 的部分只按 35% 软压缩（防止多作品 + 巡演同周堆叠单周跳涨）。
  - 一次性玩家动作（市场打法、特别企划、通告活动、事件等）仍即时 `addFans`，不改变操作反馈。
- **名气软天花板**：
  - `softCeiling = 60,000,000 × (0.12 + 0.88 × (fame / 100)^1.6)`；普通名气（fame 55–60）软天花板约 2700–3000 万，一线（80）约 4400 万，95 以上才接近 5600 万+ / 6000 万硬上限。
  - `damp = clamp((1 - oldTotal / softCeiling)^1.35, 0.0005, 1)`；所有正向增长（曝光新增、公众口碑正向漂移、粉圈口碑死忠正漂移、额外转化 / diehardExtra）均乘以该 `damp`；负向波动不受限。
  - 超过软天花板后正向增长几乎停止（damp 接近 0.0005），从机制上避免普通艺人靠长线复利顶到 6000 万。
- **直接乘粉路径夹上限**：`artistplus.ts`（changePersona / 到场活动）、`releases.ts`（厂牌合集）、`events.ts`（artistStat）、`units.ts`（限定组合录制）统一 `Math.min(FAN_CAP, …)`，并保持死忠 ≤ 总盘。
- **旧存档**：已有存档中已经达到 6000 万的艺人不会被强制回滚（避免存档数值突变），但不再会被普通来源继续推高；`addFans` 对缺失 `fans / diehardFans / fame` 的旧对象安全。

## 四、兼容性

- 旧 JSON / lz-string 归档 / IndexedDB `{meta,state}` / 旧无 `soldOut` 的 `MerchLine` / 旧 `community` / 无 `bankLoan` / 无 `statusId` 等继续可读。
- 周边 `stock` 语义保持累计总备货；新增 `soldOut` / `soldOutRewardGiven` 均为可选字段。
- `addFans` 单次调用行为（r58 的 1.2 倍约 +13%–20%、1.05 倍约 +3%–5.5%、负向 0.9 倍约 -10%–-14%、近上限增长趋近 0）保持；`FAN_CAP` 现从 `artists.ts` 导出。
- 未改动 r52 合约、r53 经济、r55 员工、r56 内容审查、r57 多企划 / 贷款 / 发行预设、r58 写实成长与 CD 物价（仅在其上加强粉丝饱和与合并）、r60 打单联动、r61 filler / ATRL、r62 对手与 filler 扶正逻辑。

## 五、修改文件

- `src/game/artists.ts`：`FAN_CAP`、`beginWeeklyFanAccum / queueFans / flushWeeklyFanAccum`、软天花板、口碑正向漂移 / 死忠正漂移阻尼。
- `src/game/sim.ts`：`advanceWeek` 开桶与周末 flush；booking / assignment / agent / drift 改用 `queueFans`。
- `src/game/releases.ts`、`src/game/charts.ts`、`src/game/tours.ts`：周期来源改 `queueFans`。
- `src/game/artistplus.ts`、`src/game/events.ts`、`src/game/units.ts`、`src/game/releases.ts`：直接乘粉路径夹 `FAN_CAP`。
- `src/game/extras.ts`：`suggestedMerchStock`、`restockMerch`、售罄标记 / 新闻 / 口碑一次奖励与暂停窗口。
- `src/game/actions.ts`：`restockMerchAction`。
- `src/game/types.ts`：`MerchLine.soldOut / soldOutRewardGiven` 可选字段与注释。
- `src/ui/pages/Tours.tsx`：周边卡片剩余库存 / 进度 / 状态 / 补货按钮；上架弹窗建议备货默认值与同步。
- `src/ui/Menu.tsx`、`src/App.tsx`、`public/sw.js`、`ios/App/App.xcodeproj/project.pbxproj`、`docs/IPAD_SIDELOAD.md`、`README.md`：r63 版本、规则百科与文档。
- `scripts/r63test.ts`：34 项 r63 回归。

## 六、验证（r63）

- `tsc --noEmit`：0 错误。
- **52 个快测全部通过**（原 51 + 新增 `r63test`），合计约 68.8 秒：
  - 新增 `scripts/r63test.ts`：**34 项全部通过**——周边首周售罄立即结算 / 仅一次新闻与口碑、售罄后连续 4 周暂停不空转、+1000 补货扣款与恢复销售 / 不重置窗口、补货后再售罄不重复口碑、现金不足 / 非法数量 / 窗口结束 / 未知产品线守卫、`restockMerch` 直调、旧存档无 `soldOut` 已售罄与在售线兼容、建议备货随粉丝盘 / 巡演 / 限量 / 产品变化、旧艺人缺字段安全、高口碑正向漂移受饱和约束、名气软天花板对比、5000 万粉 + 1.4 倍强曝光几乎不涨、同周 5 来源合并与 >4% 软压缩、按艺人隔离、负向即时生效、连续 520 周 3 来源不触顶、周推进集成 12 周无新作不滚雪球、直接乘粉路径夹 6000 万等。
  - `r58test`（41）、`r59test`（59）、`r60test`（41）、`r61test`（39）、`r62test`（43）等全部 51 个既有快测全部通过。
- **3 个长测全部 PASS、Anomalies: none**：
  - `longtest 1990 40 390`：2080 周、平均 13.84 ms/周、30.9 秒；发行 298 / 企划 269；Top 10 单曲 30、Top 10 专辑 188、No.1 单曲 4、冠军专辑 123 周；历史总榜 6934；对手艺人 1602；存档 45.87 MB；Coverage 196/196；Anomalies none。
  - `longtest 1958 35 389 partial`：1820 周、平均 15.06 ms/周、30.1 秒；发行 372 / 企划 213；Top 10 单曲 73、Top 10 专辑 145、冠军专辑 88 周；历史总榜 6334；对手艺人 1432；存档 42.84 MB；LONG TEST PASS、Anomalies none、Coverage 157/196（仅年代未到内容）。
  - `autolong 1995 15 395`：AUTO LONG PASS、Anomalies none；12 企划 / 12 专辑 / 12 先行单曲 / 30 轮巡演 / 40 条周边线售出 240 万件；现金 $638,834,426；labelFame 69；2010 年三名艺人合计粉丝约 8020 万（r62 时三人在 2005–2006 年全部触及 6000 万上限，合计 1.8 亿）。
  - 独立同种子 3 艺人托管探针（1995 15 年 seed 395）：2010 年末约 2577 万 / 2617 万 / 2900 万，`capHits=[]`；全期最高单周涨幅约 +3.7%（2001 年 517 万粉档），此后随名气 / 体量递减。
- **UI 巡检**（`audit-r63-ui.cjs`，0 控制台错误 / 0 死按钮 / 0 NaN）：11/11 项通过——创立 2020 沙盒公司页脚 r63；规则百科含 r63 周边 / 粉丝说明；注入售罄线 / 在售线（库存 100,000 已售 20,000）/ 旧存档无 `soldOut` 已售罄线（库存 800 已售 800）→ 周边页显示「已售罄 · 可补货」「销售中 · 剩 7 周」「在库 80.0K 件」「已售 20.0K / 100.0K 件（总备货）」，不再显示总备货当在库；卡片有 9 个可用 +200/+1000/+5000 按钮；点击售罄线 +1000 → 现金扣款、卡片实时变「销售中 · 剩 9 周 / 在库 1,000 件 / 已售 5,000 / 6,000 件」；推进一周 → 补货线再次售罄停在剩 8 周且不重复口碑、旧存档线自动补售罄并冻结 4 周、在售线继续卖出（25,271/100,000，剩 6 周）；上架弹窗默认备货从建议值 53.6K 起，切 T 恤 63.6K、勾选限量 39.5K 自动同步；提交创建限量 T 恤成功（备货 39,550、6 周）；旗下艺人页正常显示 400 万粉丝且无 NaN。
- **iPad 适配巡检**（`audit-r63-adapt.cjs`，744×1133 竖屏 / 1133×744 横屏，触屏粗指针）：两个方向各 11 个主页面全部打开、0 文档横向溢出 / 0 独立窗口越界；规则百科 / 创立新子厂牌 / 制作企划向导弹窗铺满视口、底部按钮可见、内容可纵向滚动、0 横向溢出 / 0 控制台错误；截屏 `shot-r63-adapt-*.png` 留档。
- **打包与 exe 冒烟**（`cdp-r63.mjs`）：`release/Encore-win32-x64` 209 文件 / **2,200,292,729 B**；bundle `assets/index-DJqVH1Si.js`（**2,408,756 B**）+ `assets/index-IjP5iFy9.css`（74,091 B）；`sw.js = encore-shell-v63`；`ios/App/App/public` 同步同一 bundle 并移除旧 `index-CgddFUwP.js`。打包 exe（file:///…/release/Encore-win32-x64/resources/dist/index.html）加载 `./assets/index-DJqVH1Si.js`；页脚 `更新版 · 2026-12-22 · r63`；bundle 内含 r63 周边 / 粉丝规则文案与历史 r58–r62 文案、旧 r59 贴吧文案已移除；`sw.js` 含 `encore-shell-v63`；Electron IPC 字符串存档往返正常（`auto` 字符串 1,209 KB、meta week 与存档一致、`community.rates` 存在、`autosave` 开启）。

## 七、交付记录

- 本次提交触发 GitHub Actions Pages 与 iOS 未签名 IPA；运行结果、Pages 地址校验与 IPA 下载链接见交付回复；本地 IPA 保存为 `release/Encore-unsigned-ipa-r63/Encore-unsigned.ipa`。
