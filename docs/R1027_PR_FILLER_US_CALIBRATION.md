# r1027：filler 流派主题多样化 · 公关自动代劳 · 美国口径校准

> 承接 r1026 年代媒介门禁。本轮三条线：① 专辑/EP 量产 filler 不再全部套用专辑主流派与单一主题；② 艺人丑闻由宣传（PR）岗自动危机公关，老板只拍板改判；③ 剔除与美国无关的冲榜工具与韩日偶像向粉丝经济，粉丝经济保留并按美国口径校准。规则对玩家、AI 对手、本地乐坛同一份口径。

---

## 一、filler 量产多样化（`src/game/projects.ts`）

### 旧问题
旧版每首 filler 都继承专辑主流派 `genre`、整包 `genreMix` 与单一主题，一张专辑后半张风格/歌词高度同质化，容易“一个歌手一直做流行就爆红”。

### 新规则
- **流派池**：`fillerGenrePool(primary, year)` = 专辑主流派 + 亲缘流派（`genreKinOf`）+ 所属家族可选子流派（`selectableChildrenOf`），按当年年代门禁过滤、归一化到可用流派。
- **配比**：约 62% 的 filler 贴近专辑主流派，约 38% 落到亲缘/子流派；异流派曲目 `genreMix` 为单流派 `[genre]`，主流派曲目继承专辑混搭 `pGenreMix`。
- **主题**：`fillerThemeForGenre` 优先挑与该曲流派契合的专辑主题，其次流派 synergy 主题，回退流派 mood / 默认主题；主题存为单元素 `themes`。
- **质量基值**：`fillerBase` 改为接收该曲实际流派与混搭，`trackBase` 按实际流派/混搭计算；标题、时长、基值都随该曲流派走。
- gem 出彩逻辑、fillerRatio 免计、翻红/回炉扶正等既有规则不变。

### 落点
- 新增纯函数：`fillerGenrePool`、`fillerThemeForGenre`；`fillerBase` 签名扩展为 `(s, project, artist, producer, genre, mix)`。
- `batchProduceFiller` 批量循环按上述配比逐曲选流派/混搭/主题；`flavors` 文案扩到 9 条。
- 预览 `fillerBatchPreview` 同步按实际流派计算基值。
- UI：`FillerBatchModal` 规则块补一句多样化说明。

---

## 二、危机公关自动化（`src/game/events.ts`）

### 自动范围（仅公关类，不越界）
| 事件 | defId | 自动角色 | 首选选项 |
|---|---|---|---|
| 绯闻缠身（狗仔/八卦） | `tabloid_scandal` | `promo` | `a` 立刻公开道歉 + 危机公关 |
| 社媒发言翻车 | `social_scandal` | `promo` | `a` 道歉/回应公关 |
| 人设崩塌（枪手团队爆料） | `manufactured_expose` | `promo` | `a` 公开回应 + 危机公关 |

法律/刑事类（酒驾被捕、牢狱事件）、成瘾/声带医疗类（戒断、 vocal damage）**不**纳入公关自动。

### 自动代劳条件（全部满足才执行，否则留给老板拍板）
1. 自动化开关 `automation.promoEnabled` 开启；
2. 有在岗启用的 `promo` 岗位（`roleEnabled` 校验通过）；
3. 该艺人的 `pr` 领域已下放给团队/厂牌（`isDelegated(s, artist, 'pr')`）——老板保留 pr 权责的艺人不越权；
4. 现金安全垫充足（可用现金 > 公关成本 ×3 + `15000 × dollarScale(year)`），不足时不强行自动花钱。

自动结算走既有 `resolveEventChoice(..., auto=true, autoBy=公关名, report)`，记入 `resolvedEvents`，财报成本随周终统一结算。三个事件构建函数已导出，便于回归测试直接构造。

---

## 三、美国口径校准（`src/game/charttools.ts` / `superfans.ts` / `fanops.ts` / UI）

### 移除的非美专属冲榜工具
- `jp_tokuten`（日本特典商法·复数购入，无握手券版）：删除工具定义、类型联合、switch 分支、适用性守卫、相关 import 与区域加成引用。
- `kr_sajaegi`（韩国 사재기 囤货刷榜）：同上删除。

### 保留的美国/通用冲榜工具
垃圾时段 Spin（`late_night_spin`）、渠道压货回购（`channel_stuffing`）、粉丝团购集资（`fan_bulk`）、数字多版本（`digital_bundle`）、YouTube 买播放（`yt_views`）、流媒体农场（`stream_farm`）。各档位合规/激进/机器的风险、被抓清算规则不变。

### 粉丝经济：保留并去韩日化
- 下线韩日偶像向体验 `fan_sign`（签售/握手会·特典会）；保留美国式 `meet_greet`、`soundcheck`、`video_call`、`group_call`。
- 官方年费 FC 触达不再吃日本/韩国欢迎度加成：`fanChannelReach` 恒为基础触达系数（移除 `jpKrMax`）。
- 会员订阅、专属内容、D2C 限定掉落、VIP 体验、粉丝众筹、粉圈作战室（stream party / 短视频挑战 / 多版本矩阵 / 论坛控评，三档合规/激进/机器）全部保留。
- 文案去韩日化：Weverse / Bubble / r/kpopthoughts 等韩日平台与论坛表述替换为 Patreon / YouTube 会员 / Discord / 官方 FC / r/popheads / ATRL；随机小卡改为“收藏卡”表述。
- 区域销量/榜单仍按多市场写实（日本、韩国作为市场与流派类别保留，不属于本轮移除范围）。

---

## 四、回归与验证

- 新测试：`scripts/r1027test.ts`（14 项）——filler 流派/主题多样化与合法性、三起危机事件自动角色标记、公关自动/保留边界四态（开启在岗下放自动 · 关闭开关留老板 · 无公关留老板 · pr 保留留老板 · 现金不足留老板）、非美工具与韩日体验下线、FC 触达中性。
- 回归：`r1026test` 33/0、`r1025test` 18/0、`r1024test` 全过、`r61test` 39、`r62test` 43、`r70test` 46、`r80test` 30、`featuretest` ALL PASS、`quicktest2–6` 退出码 0。
- 既有基线已知失败（非本轮引入，保持原状）：`r69test` 2 项旧流派混搭规范化断言、`r64test` 1 项 CFO 稽查概率随机抽样、`longtest` 的 `mv:lyric` 10 周时机种子问题。

## 五、涉及文件
- `src/game/projects.ts`：filler 多样化
- `src/game/events.ts`：危机事件 autoRole 标记 + promo 自动分支
- `src/game/charttools.ts`：移除日韩专属工具
- `src/game/superfans.ts`：下线 fan_sign、FC 触达去日韩加成、文案去日化
- `src/game/fanops.ts`：论坛表述去 kpop
- `src/ui/FillerBatchModal.tsx`、`FanEconomyPanel.tsx`、`FanOpsPanel.tsx`：规则与文案同步
- `scripts/r1027test.ts`（新）、`scripts/r69test.ts`、`scripts/r80test.ts`、`scripts/quicktest4.ts`：测试同步放宽/更新
