# r94 · 卖身契（Slave / Indentured Deal）合约

> 金曲年代 ENCORE 1.94.0 (94) · 2026-12-25  
> 用户要求：「能不能加一种签那种卖身契的合约，你可以去论坛了解下」。

---

## 一、论坛与史料研究（2026-12-25 检索）

### 论坛 / 社区

- **ATRL（Base 论坛）**：
  - 《Summer Walker would owe Interscope $50M if she breaks their deal》：Summer Walker 依加州「七年法案（seven-year statute）」发出终止通知，但 5 张专辑合约仅交付 3 张，Interscope 起诉索赔 $50M；跟帖讨论「major label 通常 80/20 且先 recoup 再从艺人 20% 里扣」「签的是 360 deal」。
  - 《How do music artists make money if they get barely anything from tours, streams etc?》《So if artists should own their masters, what's in it for labels?》：讨论唱片公司先以 100% 收入 recoup 投入，再从极低艺人分成里扣除，以及「签约 360 后艺人几乎只剩很小一部分」。
- **Reddit**：
  - r/popheads《Why are labels more willing to let some artists own their masters nowadays?》：高赞回复指出「TLC、Toni Braxton 破产不是因为母带，而是巡演/宣传等成本直接从艺人那份里扣，不管厂牌整体是否盈利」「合同里全是分成、成本、利润的细则」。
  - r/Music《Artists who signed terrible contracts》：TLC《CrazySexyCool》每张专辑仅分 **$0.56**（还要从 3 人份额里扣经纪人、MV、差旅等成本）。
  - r/WeAreTheMusicMakers：新人收到「3 年 $240k，但交出全部母带」的合约，朋友提醒「听到要签走母带就不奇怪了」。
  - r/musicindustry：Little Richard 以 **$50** 卖掉《Tutti Frutti》出版权，另按极低版税（约半美分/张）抽成。

### 行业媒体 / 学术资料

- Billboard（2022-05-11）《Labels Still Want 360 Record Deals — But Artists Can Get Better Terms》：360 / multi-rights 合约覆盖唱片、词曲出版、巡演、周边、代言等全部收入；预付金即便在流媒体时代也因「逐周细水长流」而更久才 recoup；Taylor Swift 重录事件后，新合约对「多少年内不得重录」要求更长。
- NPR（2010-11-24）《You Ask, We Answer: What Exactly Is A 360 Deal?》：360 并非精确定义，常指唱片公司同时参与艺人词曲、周边、巡演、赞助等全部收入；多数实为「270 度」。
- Princeton Legal Journal / Fordham IPLJ / Sage（Lee Marshall, 2013）：360 deal 与长期唱片合约（常 7 张专辑，后续专辑为 option）如何把风险转嫁给艺人；<b>交叉抵押（cross-collateralization）</b>——某一首/某张亏钱的预付可从同一合约下任何后续作品、甚至周边等非唱片收入中回收。
- Vice（2020-10-21）《Black Artists Are Still Getting Ripped Off the Way Little Richard Was》：现代苛刻合约仍可永久拥有母带，预付金只是未来收入的一小部分，艺人仅拿极小版税，必须先靠自己的版税把预付还清才开始见到钱。
- Forbes（2015-04-30）《Five Truly Terrible Record Deals》：Little Richard 出版权 $50 售出、约半美分/张版税；TLC 早期合约：经纪人 Pebbles 拿走 15% 版税并拥有 TLC 名字（后花 $300 万赎回）。
- Billboard（2016-04-28）Prince 专题 / BBC（2014-04-18）：Prince 为抗议 Warner 合约在脸颊写「slave」并改名；1990 年代为脱离合约不断换名/加速发片。
- Taylor Swift masters 系列（The Conversation 2025-06-04 / Billboard 2025-05-30 / NPR 2025-10-01）：早期合约母带归 Big Machine；2025 年以约 $3.6 亿买回前六张母带；行业随后延长新合约的重录限制期。

### 「卖身契」核心条款归纳

| 条款 | 现实做法 | 游戏映射 |
|---|---|---|
| 期限 | 7 张专辑 / 7–10 年长期合约，后续 option | 7–10 年（`d.years + 3`，clamp 7–10） |
| 预付金 | 高额预付诱使年轻/缺钱艺人签字；全额可回收 | 1.5× 全约期望，从唱片版税 + 全部关联收入交叉回收 |
| 艺人版税 | 3–8%，甚至 $0.56/张、半美分/张 | `d.royalty × 0.32`，clamp 3–8% |
| 词曲出版 | 拿走全部或大部分 publishing（含作者份额） | 公司词曲分成 `ex.publishingShare + 0.32`，上限 85%（滑杆可拉到 85%） |
| 商务 / 巡演 / 周边 / 粉丝 / 代言 | 360 全收入参与，常见 10–25%+，极端可到 40–50% | bookingShare = 全约期望 + 0.22，上限 50%；全部 360 权利开放 |
| 母带 | 公司永久持有 | 永久 `mastersWithCompany`，离队后仍归公司 |
| 专辑承诺 | 7 张专辑合约；不交齐不能走 / 被索赔 | 6–9 张原创录音室专辑承诺（`max(albumsFor(years), round(years×0.9))`） |
| 交叉抵押 | 艺人全部收入先还预付；周边/巡演/词曲都能被拿去 recoup | `recoupAdvanceFromAncillary`：按公司分成比例反推艺人份额，计入 `recouped`；唱片版税照旧回收 |
| 提前解约 | 惩罚性赔偿 / 索赔（如 $50M） | 买断倍数 **2.6×**（全约 1.5×、唱片约 1.2×、经纪约 0.7×、发行授权约 0.45×）；专辑豁免 **2.0×**（全约 1.2×） |
| 重录限制 | 合约期 + 若干年竞业禁止重录（Taylor 事件后更长） | 离队后 **7 年（364 周）**内不得重录旧作；重录夺权窗口推迟到离队 7–14 年 |
| 艺人处境 | 长期被压榨、抑郁 / 不满 / 想解约 | 签字时快乐 −6 / 忠诚 −4；之后每周快乐 −0.2 / 忠诚 −0.15（`applyIndenturedMoraleDrain`）；续约仍是苛刻长约 |

---

## 二、游戏实现

### 1. 合约类型与谈判

- `ContractType` 新增 `'indentured'`（第 5 种合约）；UI 名称「卖身契」。
- `demandForType(cand, 'indentured')`（`src/game/artists.ts`）：
  - `years = clamp(d.years + 3, 7, 10)`
  - `advance = roundMoney(d.advance × 1.5)`
  - `royalty = max(0.03, round(d.royalty × 0.32))`（3–8%）
  - `publishingShare = min(0.85, ex.publishingShare + 0.32)`（约 57–85%）
  - `bookingShare = min(0.5, ex.bookingShare + 0.22)`（约 40–50%）
  - `albums = max(albumsFor(years), min(10, round(years × 0.9)))`（6–9 张）
- `evaluateOffer(cand, offer, labelFame)` 卖身契分支：
  - 接受度 = 预付（权重 24）+ 艺人版税（18）+ 词曲分成（11）+ 商务分成（11）+ 年限（12）+ 专辑张数（12）+ 厂牌声望 + 新/老江湖系数（新人 +7 / 老江湖 −7）+ 已成名（fame ≥60 −6）+ 年长（age ≥34 +3）− 创作型对高词曲抽成的惩罚（`clamp((publishingShare − 0.3) × 36, 0, 15)`）。
  - 默认期望价：新人/非创作型约 80–95% 接受；创作型/高名气可能不达标，需要提高预付、降低抽成/年限/专辑；预付砍半显著掉分。
  - 提示语：预付太低 / 版税压太狠 / 词曲太高 / 商务太高 / 年限太长 / 专辑太多 / 创作型抗拒词曲被夺。
- 签约（`signArtistAction`）：写入 `type:'indentured'`、7–10 年 `endAbsWeek`、艺人版税、词曲/商务分成、专辑承诺；快乐 −6 / 忠诚 −4；新闻与返回提示明示全部卖身契条款。
- 续约（`computeRenewalTerms`）：保持 `indentured`，提交 4/6 年新约、低版税（≤12%）、高词曲/商务抽成、预付 1.35× 加压、专辑承诺约 4/5 张；自动续约/续约事件/手动续约共用条款。

### 2. 全部 360 权利与永久母带

凡 `full360`（或对应权利）可用处，`indentured` 同步开放：
- 唱片 / 母带：`labelOwnsMasters`、`releases.ts` 版税回收、录音版权、AI 音乐授权、重录/再版/精选/混音等（`mastersWithCompany` 永久归公司）。
- 经纪 / 商务 / 通告：`generateBookingOffers`、`acceptBooking`、`Inbox` 商务通告、`festivals` 音乐节经营。
- 巡演 / 周边 / 粉丝直营：`canCompanyTour`、`merchShareFor` / `canRunMerch` / `autoMerchPass`、`fanOperationBlocker` / `fanShareFor`、`FanEconomyPanel`、`EndorsementsPanel`（代言分成沿用 `bookingShare`）。
- `Endorse / Endorsement`、`Tours`、`Festivals` 等 UI 列表与文案均已纳入卖身契；合约类型卡片、预设、词曲滑杆（上限 85%）、续约/档案提示同步更新。
- 旧存档兼容：`ContractType` 只是新增联合成员，旧存档不会自动出现 indentured；`Record<ContractType, …>` 已补齐（`labels.ts` 等），`mastersWithCompany` 等旧字段逻辑不受影响。

### 3. 交叉抵押（cross-collateralization）

`src/game/contracts.ts`：
```ts
export function recoupAdvanceFromAncillary(artist, companyRevenue, companyShare): number
```
- 仅 `indentured` 生效；有效 `companyShare ∈ (0.03, 0.97)`；按 `companyRevenue × ((1 − share) / share)` 反推艺人份额，计入 `artist.contract.recouped`（上限 `advance`）。
- 已接入：
  - 唱片版税回收（`releases.ts`：已有 recoupable 逻辑 + 词曲分成 `companyPubShare` 回收）；
  - 商务通告（`sim.ts`：booking 周收入）；
  - 巡演（`tours.ts`：公司巡演分成）；
  - 周边（`extras.ts`：周边销售公司收入）；
  - 代言（`endorsements.ts`：签约金 + 每周保底/联名分成）；
  - 粉丝经济（`superfans.ts`：会员/掉落/体验/众筹等公司收入）。
- 回收完 advance 后，艺人低额版税才开始实际支付；`ArtistModal` 合约页显示「已回收（版税 + 全部收入交叉抵押）」与进度。

### 4. 惩罚条款与艺人代价

- 惩罚性买断：`contractBuyoutMult('indentured') = 2.6`（全约 1.5、唱片 1.2、经纪 0.7、发行 0.45）；`computeBuyoutPrice` 与 `events.ts` 主动赎买请求统一使用。
- 专辑豁免补偿：`contractWaiverMult('indentured') = 2.0`（全约 1.2、唱片 1.0、其他 0.6）；`albumWaiverPrice` 使用。
- 重录限制：`alumniRerecordBlocked(artist, absWeek)`（离队后 364 周内禁止重录事件）；`events.ts` 前艺人重录旧作循环对卖身契 Alumni 推迟到离队 7–14 年窗口。
- 每周压榨：`applyIndenturedMoraleDrain(artist)` 每周快乐 −0.2 / 忠诚 −0.15（下限 0），在 `sim.ts` 每周漂移中调用；快乐过低会拖垮状态、创作与续约，长期合约可能逼出赎买/豁免或丑闻。
- 打工皇帝玩法代价：玩家可用高额预付 + 苛刻条款锁定新人 7–10 年并拿走几乎全部收入，但艺人状态下滑、续约/留队成本与解约赔偿都更高。

### 5. UI

- 谈判弹窗（`src/ui/modals.tsx`）：合约卡片 4 → 5（`g5` 布局），新增「📜 卖身契（苛刻长约）」预设按钮；词曲滑杆卖身契上限 85%；显示版税「卖身契 3–8%」、交叉回收提示、底线说明与条款总结；卖身契默认条款直接可点选。
- `labels.ts`：`CONTRACT_LABEL.indentured = '卖身契'` 与 `CONTRACT_DESC.indentured`。
- `ArtistModal.tsx`：合约页显示「已回收（版税 + 全部收入交叉抵押）」、永久母带、卖身契警告框；赎买提示、档案页离队版权说明更新。
- `Roster.tsx`、`Scout.tsx`、`Inbox.tsx`、`Tours.tsx`、`FestivalsPanel.tsx`、`FanEconomyPanel.tsx`、`EndorsementPanel.tsx`、`ReleaseParts.tsx`、`Menu.tsx` 规则百科与 r94 块、`README.md`、`docs/IPAD_SIDELOAD.md` 全部同步。
- `public/sw.js` v94；`ios/.../project.pbxproj` 1.94.0 (94)；`src/App.tsx` 页脚 r94。

---

## 三、测试

新增 `scripts/r94test.ts`（13 项）：
1. 卖身契期望条款范围（年限/版税/词曲/商务/专辑/预付倍率）。
2. 接受度：基础 ≥70%、预付减半显著下降、加倍提升、抽成拉满/年限专辑加码下降、创作型惩罚。
3. 签约实战：扣预付、合约 type/年限/专辑/分成、快乐 −6 / 忠诚 −4。
4. 360 全部权利：永久母带、巡演/周边/粉丝直营与分成。
5. 惩罚倍数与金额：买断 2.6× > 全约 1.5×、豁免 2.0× > 全约 1.2×。
6. 续约仍为卖身契条款（4/6 年、≤12% 版税、高抽成、预付加压）。
7. 交叉抵押纯函数：50%→10,000、80%→2,500、全约不参与、0 比例不计、封顶 advance。
8. 离队后 7 年重录限制（363 周拦、364 周解禁、全约不拦）。
9. 每周快乐 −0.2 / 忠诚 −0.15（8 周实测）与 0 下限保护。

---

## 四、验证记录

- 本地验证：
  - `tsc --noEmit` 通过；全部快测 **76 / 76 PASS**（新增 `r94test` 13 项：卖身契期望条款、接受度、签约、360 权利、惩罚性买断/豁免倍数、续约、交叉抵押纯函数、7 年重录禁令、每周士气流失与下限；r52–r93 全部回归通过）。
  - 三项长测全部 PASS（`longtest 1990 40 390` Coverage 195/195、Anomalies none；`longtest 1958 35 389 partial` PASS；`autolong 1995 15 395` AUTO LONG PASS）。
  - 构建 `vite build` 通过：`index-CiJPObAg.js`（3,132,063 B）/ `index-8crnGPvh.css`（139,452 B）；Windows 打包 `release/Encore-win32-x64`：**209 文件 / 2099.1 MB**。
  - UI 巡检（`audit-r94-ui.cjs`）：**40 / 40 PASS**、console 0 error（规则百科含 r94 卖身契 + 交叉抵押 + r93 格莱美 2027 新类别等；r89–r94 全部检查通过）。iPad 适配巡检（`audit-r94-adapt.cjs`）：**ERRORS 0**。
  - exe CDP 冒烟通过（`./assets/index-CiJPObAg.js`、`swV94=true`、`versionOk=true` 页脚 r94、Electron IPC 存档正常）。
- 上线与 CI：
  - 主体提交 `8f25967`（r94 卖身契合约；API 推送改写为 `59fd7cba`，`main` 已同步）。
  - GitHub Actions：Pages `51789696535` **success**；推送触发的自动 iOS `51789696578` 已取消；手动 iOS（`workflow_dispatch`，`macos-15-intel`）`51789728296` **success**。
  - 线上校验 `check-online-r94.cjs` **108 / 108 PASS**：线上 `assets/index-CiJPObAg.js` 3,132,063 B / `assets/index-8crnGPvh.css` 139,452 B 与本地逐字节一致；`sw.js` 为 `encore-shell-v94`。
  - IPA：`release/Encore-unsigned-ipa-r94/Encore-unsigned.ipa`，**38,903,949 B**，SHA256 `86E6CC6E1AC8CF1CB02FEFFF59CAE1A8072049AA82FFC585EFC5D0CDCA2C89DC`；`1.94.0 (94)`，包内 r94 文案检查 **108 / 108 PASS**，包内 assets 与本地 `dist` / `ios/App/App/public` 逐字节一致。
