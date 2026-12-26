# R1012 · 组合系统设计（歌手是歌手，组合是组合）

> 用户需求（原话逐条）：
> 1. 「歌手是歌手组合是组合，组合里面有多少人就是多少人，不要混在一起了」
> 2. 「公司可以组组合也可以单飞或者解散组合」
> 3. 「每个人都有自己的小99」
> 4. 「也有磨合度这种东西」
> 5. 「组合也有乐队偶像团体的东西」
> 6. 「也有主捧」
>
> 本文 = 现实案例学习 + 游戏数据模型/规则设计。代码实装另起 commit（r1012 系列）。

---

## 1. 现实先例（给设计找依据）

### 1.1 乐队（band）——靠"作品+现场"的共同体

| 乐队 | 人数 | 配置 | 主捧/核心 | 结局 | 给游戏的启示 |
|---|---|---|---|---|---|
| The Beatles | 4 | 主唱×2/吉他/贝斯/鼓 |  Lennon–McCartney（词曲署名的"主捧"） | 1970 解散（成员不合+单飞） | 超高磨合 → 后期瓦解；成员各自单飞都有作品 |
| Queen | 4 | 主唱/吉他/贝斯/鼓 | Freddie Mercury（主唱=主页面） | 主唱去世后以新主唱巡演 | 主唱 = 乐队门面（主捧的自然形态） |
| Nirvana | 3 | 主唱兼吉他/贝斯/鼓 | Kurt Cobain | 主唱去世后解散 | 3 人编制 |
| Linkin Park | 6 | 双主唱+DJ+吉他/贝斯/鼓 | Chester / Mike Shinoda（双核） | 主唱去世后休止 → 2024 新主唱重启 | 6 人也可以有"双主捧" |
| Coldplay | 4 | 主唱/吉他/贝斯/鼓 | Chris Martin | 仍在 | 长期稳定 → 磨合度封顶 |
| Green Day | 3 | 主唱兼吉他/贝斯/鼓 | Billie Joe | 仍在 | 3 人编制 |
| 五月天 | 5 | 主唱/吉他×2/贝斯/鼓 | 阿信（词曲+门面） | 仍在 | 华语乐队 5 人制 |
| B'z | 2 | 主唱+吉他（+支援乐手） | 稻叶浩志/松本孝弘 双核 | 仍在 | **2 人也能是乐队**（现状 memberCount 3–5 不够） |
| X JAPAN | 5 | 主唱/吉他/贝斯/鼓 | TOSHI（主唱） | 多年波折、成员离世 | 乐队可以内讧/解散/重组 |

**乐队要点**
- 人数：2–6 人（常见 3–5）。之前生成的 3–5 偏窄，B'z（2 人）、Linkin Park/五月天（6 人）都真实存在。
- 角色：主唱 / 吉他手 / 贝斯手 / 鼓手 / 键盘手 / DJ。**主唱天然是"主捧"**。
- 创作：往往由 1–2 名成员写歌 → 词曲署名/分成要按成员算（接 r100.8「没参与的人不能分钱」）。
- 瓦解原因：音乐理念不合（磨合度↓）、主唱单飞、成员离世。

### 1.2 偶像团体（idol group）——"人设+运营+粉丝经济"

| 团体 | 人数 | 主捧（center） | 结局 / 代表事件 |
|---|---|---|---|
| AKB48 | 40+（选拔制） | 前田敦子（初代 center，"不动的 center"） | 前田敦子 2012 单飞；大岛优子 2013 单飞；指原莉乃 2012 移籍 HKT48；**总选举 = 粉丝投票决定站位** |
| 乃木坂46 | 30+ | 生驹里奈（初代）→ 白石麻衣（国民偶像） | 白石麻衣 2020 毕业；生驹里奈 2018 毕业 |
| 欅坂46 | 20+ | 平手友梨奈（全团 center 独裁） | 平手 2020 退团 → 改名 櫻坂46 |
| 嵐 | 5 | 大野智（leader） | 2020 活动休止 |
| BTS | 7 | 郑号锡/Jimin（center 轮换） | 2022 起以 solo 为主，团体名义休整 |
| BLACKPINK | 4 | Jennie（center） | 仍在，成员个人活动多 |
| TWICE | 9 | Nayeon（center） | 仍在 |
| 少女时代 | 9→8 | Yoona（门面） | Jessica 2014 退团 → solo；Tiffany/秀英/徐贤 2017 离开 |
| EXO | 12→9 | Kai（center） | 鹿晗/吴亦凡/黄子韬 2014–15 退团 → 单飞 |
| One Direction | 5 | Harry Styles（人气最旺） | Zayn 2015 退团；Harry 2017 单飞爆红；团体 2016 休团 |
| Destiny's Child | 4 | Beyoncé（center） | 2005 解散 → Beyoncé 单飞成为天后 |
| NSYNC | 5 | Justin Timberlake | 2002 休团 → JT 单飞 |
| Spice Girls | 5 | Geri Halliwell（Ginger） | Geri 1998 离团；2000 停摆 |
| Fifth Harmony | 5 | Camila Cabello | Camila 2016 退团单飞（单飞爆红）；2018 无限期休团 |
| IZ*ONE | 12 | 张元英（center） | 2021 合约到期解散（限定团） |
| Wanna One | 11 | 姜丹尼尔（center） | 2019 解散（限定团） |
| 火箭少女101 | 11 | 孟美岐（center） | 2020 解散（限定团） |
| TFBOYS | 3 | 王俊凯 | 各自工作室，团体活动越来越少 |
| 时代少年团 | 7 | 马嘉祺（队长/center） | 仍在 |

**偶像团体要点**
- 人数：4–12（K-pop 4–9；内娱 7–11；48 系 40+ 但按"选拔"16 人）。
- **主捧（center）**：公司指定的站位中心/资源倾斜对象——"谁站 C 位"。
  - 主捧 → 人气、镜头、代言、solo 机会更多；但也会招来**唯粉/其他成员粉丝的不满**（"皇族"黑称）。
  - 例：AKB 总选举让"主捧"与"票选人气"分离；欅坂平手一人 center → 其他人沦为"伴舞" → 球队式内耗。
- **小九九（每个人都有自己的算盘）**：
  - 人气差（top 成员 vs 边缘成员）→ 单独通告、个人代言 → 成员不平等。
  - 唯粉 vs 团粉冲突；"solo 资源"的争夺；解散/单飞的传闻。
  - 韩团 7 年魔咒（合约期到 → 续约 or 解散 or 单飞）。
- **磨合度**：
  - 练习生制度培养出的默契（训练年限 → chemistry 高起点）。
  - 磨合差 → 舞台散、内讧曝出、综艺/巡演质量掉。
- **单飞**：
  - 成员积累个人人气后脱离团体（Beyoncé、JT、Harry Styles、Camila、鹿晗、Jessica）；
  - 也有人单飞糊掉（团体红利 ≠ 个人能力）。
- **解散**：合约到期（IZ*ONE/Wanna One/火箭少女）、成员退团、人气崩塌、丑闻。

### 1.3 主捧在乐队 vs 偶像团体的不同
| | 乐队 | 偶像团体 |
|---|---|---|
| 主捧来源 | 主唱（门面）/ 主要创作者 | 公司指定 / 粉丝投票（center） |
| 主捧合法性 | 靠作品、现场实力 → 争议小 | 靠资源倾斜 → 争议大（"皇族"） |
| 主捧人气增长 | moderate | strong（镜头/通告/代言集中） |
| 其他成员情绪 | "主唱红是应该的" | 其他成员粉丝不满、成员本人不满 |

---

## 2. 游戏数据模型（改造点）

现状（r1011 为止）：
- `Artist.kind: 'solo' | 'band'`；`Artist.members: ArtistMember[]`（id/name/role/look/stats/loyalty/happiness/stress）
- `chemistry` 磨合度已有（仅乐队生效：progress、巡演评分、events 的 band_fight）
- `SpecialUnit` = 限定组合（2–4 名**艺人**，26 周，录一首合作单曲）
- 问题：
  1. `'band'` 混用了"乐队"和"组合"两个概念——没有 `groupType`。
  2. 只能球探直接签"已成立的乐队"，**公司不能自己组组合**；也不能单飞/解散（除限定组合）。
  3. 没有主捧；成员没有个人野心/个人人气 → 没有"小九九"。
  4. 成员数上限：乐队 3–5，**没有偶像团体编制**；限定组合 2–4 人。
  5. 成员忠诚/快乐/压力没有真正驱动什么（只被 events 引用）。

### 2.1 类型字段（新）

```ts
// types.ts
export type GroupType = 'band' | 'idol';   // 乐队 / 偶像团体

export interface Artist {
  kind: 'solo' | 'band';     // 'band' 一律理解为"组合"
  groupType?: GroupType;     // 仅 kind==='band'：乐队 or 偶像团体
  centerMemberId?: string;   // 主捧（成员 id）；undefined → 无主捧（平权）
  chemistry?: number;        // 磨合度 0–100（已有）
  members: ArtistMember[];   // 成员数 = members.length（永远以这个为准）
  ...
}

export interface ArtistMember {
  id; name; role; look; stats;
  loyalty; happiness; stress;     // 已有
  ambition?: number;              // 出位欲/个人野心 0–100（新）→ "小九九"
  pop?: number;                   // 个人人气 0–100（新，按主捧/曝光增长）
  ... 
}
```

**规则**：`组合人数 = members.length`，一切 UI/逻辑以它为准；**不允许**再用 `memberCount` 估算（球探 bio 已用 memberCount 生成，改为 members.length）。

### 2.2 组合类型与编制

| 类型 | 人数 | 角色池 | 初始磨合度 | 主捧默认 |
|---|---|---|---|---|
| 乐队 band | 2–6 | 主唱/吉他手/贝斯手/鼓手/键盘手/DJ | 60–84（bandsoul +8） | 主唱（但可手动改） |
| 偶像团体 idol | 4–12 | 主唱/主舞/Rapper/门面/忙内/队长 | 68–86（练习生出身→高起点） | 公司指定 center |

> 球探签下的"已成立组合"也走同一套（随机 groupType）。

### 2.3 磨合度（chemistry）随时间的演化

现有代码（conditions.ts L326）：`chemistry += (avgHappy - 55) * 0.03`（每周）。
新增输入：
- **同队时间**：每共处 1 周 +0.15（上限 100 → 自然向 95 收敛）。
- **主捧偏心**：`centerPop - avgPop` 越大，其他成员 happiness −、chemistry −（`-(max(0, centerPop - avgPop) * 0.02)`）。
- **小九九**：`ambition` 高但 pop 低的成员 → 幸福下降更快 → 事件「成员想单飞」。
- **成功**：每次团体作品发行 +1~+3（同甘共苦）；内讧/丑闻 −5~−10。
- **巡演/排练**（已有 sim.ts `artist.chemistry += 0.7` 排练）。

**影响**：
- 作品 quality 修正（已有 sim.ts `0.9 + (chem-70)*0.002`，可放大到 ±15%）。
- 巡演评分（已有 tours.ts）。
- chemistry < 45 → 容易触发「解散/单飞/内讧」；< 62 → AI 自动安排"排练"。

### 2.4 主捧（center / 主推）

- 字段：`centerMemberId`
- 效果（每周）：
  - 主捧 `pop` 增速 ×2；非主捧 ×0.3；团体素材里主捧露脸更多 → 主捧个人 `pop` 增长。
  - 主捧 `pop` 高 → 团体魅力 charm 权重提升（主捧的 charm 权 0.4→0.6）。
  - 其他成员的 happiness 每周 −(0.1 + centerPop×0.004)；`ambition` 高的更不满。
- 事件：
  - 「皇族争议」（主捧资源过多，粉丝吵）→ buzz↑ 但 groupRep↓
  - 「成员要求单飞」→ 可选：同意（成员离开）/ 挽留（花钱/承诺主捧）/ 拒绝（chemistry↓）
  - 「主捧单飞」→ 团体掉粉、跌强度
  - 「成员退团」→ 剩余成员继续 or 解散

### 2.5 公司操作（actions）

| 操作 | 前置 | 效果 |
|---|---|---|
| **组组合**（formGroup） | 公司旗下 ≥2 名 *solo* 艺人，无进行中组合/限定组合 | 新建 `Artist kind='band'`；`groupType` 由用户选（乐队/偶像）；成员 = 这些艺人的「人格」并入新组合的 `members`（原 solo Artist 记录封存/移出 roster，保留历史）；`chemistry` 起始 → 低（50±）再随磨合涨；主捧需指定（可空） |
| **单飞**（goSolo） | 组合成员 ≥2 人 | 该成员离开组合 → 变成独立 `Artist kind='solo'`，带回个人 `pop → fame/fans` 的一部分；剩余成员继续（若剩 1 人自动解散为 solo） |
| **解散组合**（disbandGroup） | kind='band' | 所有成员 → 各自 solo 艺人（个人粉丝保留），组合进历史 |
| **指定主捧**（setCenter） | 组合、≥2 人 | `centerMemberId = memberId`（或无主捧） |
| （已有）限定组合 | 2–4 名艺人 | 保留，属"跨组合临时合作"，不动编制 |

### 2.6 "小九九"（成员个人状态）

每名成员新增：
- `ambition`（野心 0–100）：想 solo/想出位。
- `pop`（个人人气 0–100）：由主捧、团体热度、曝光共同涨。
- 每周：
  - 非主捧 & 高 ambition & pop 上升 → happiness ↓
  - 主捧 & pop 远高于队友 → 队友 happiness ↓、chemistry ↓
  - happiness < 25 持续 N 周 → 触发「想单飞」事件
  - 成员个人粉丝数（`memberFans`）也可加（可选）

---

## 3. 需要动到的文件（计划）

| 文件 | 改动 |
|---|---|
| `types.ts` | `GroupType`、`Artist.groupType? centerMemberId?`、`ArtistMember.ambition? pop?` |
| `artists.ts` | 生成器：band → 随机 band/idol；成员初始化 ambition/pop；bio 用 members.length |
| `units.ts` 或新 `groups.ts` | `formGroup / goSolo / disbandGroup / setCenter` 及校验 |
| `actions.ts` | 导出 Action 包装（仿限定组合） |
| `sim.ts` | 每周 chemistry/pop/小九九演化；事件触发 |
| `events.ts` | 皇族争议 / 成员要求单飞 / 成员退团 |
| `ui`（Artist 页） | 显示"组合 · N 人"、成员列表（主捧标记）、磨合度条、组组合/单飞/解散/设主捧 按钮 |
| `scripts/r1012test.ts` | 单元测试：formGroup → 成员数等于实际人数；单飞 → 返回 solo；解散 → 全员 solo；chemistry 变化；主捧 pop 增长 |

---

## 4. 先做 / 后做

**第一步（r1012a，核心规则）**：类型字段 + 生成器（band 分乐队/偶像、2–6 / 4–12）+ `groups.ts` 四个操作 + `Sim` 每周演化 + 测试。
**第二步（r1012b，UI）**：艺人页组合卡片（人数、主捧、磨合度、成员一览、操作按钮）。
**第三步（r1012c，事件）**：皇族争议 / 单飞请求 / 退团 / 解散连锁。

---

## 5. 参考（公开事实，约）

- 乐队编制、成员数：公开乐队百科（The Beatles 4、Queen 4、Nirvana 3、Linkin Park 6、Coldplay 4、Green Day 3、五月天 5、B'z 2、X JAPAN 5）。
- 偶像团体 center/主捧：AKB48 前田敦子（初代 center）、乃木坂46 生驹里奈/白石麻衣、欅坂46 平手友梨奈、BLACKPINK Jennie、TWICE Nayeon、IZ*ONE 张元英、火箭少女101 孟美岐。
- 单飞/退团：Beyoncé（Destiny's Child→2005）、Justin Timberlake（NSYNC→2002）、Harry Styles（1D→2017 单飞）、Zayn（1D 2015 退团）、Camila Cabello（Fifth Harmony 2016 退团）、鹿晗/吴亦凡/黄子韬（EXO 2014–15）、Jessica（少女时代 2014）、前田敦子（AKB48 2012）、平手友梨奈（欅坂46 2020）。
- 解散：IZ*ONE（2021）、Wanna One（2019）、火箭少女101（2020）、Spice Girls（2000 停摆）、NSYNC（2002 休团）、Destiny's Child（2006 解散）、嵐（2020 活动休止）。

---

## 6. 详细规则（可直接实装）

### 6.1 类型字段（精确到签名）

```ts
export type GroupType = 'band' | 'idol';

export interface ArtistMember {
  // …已有：id name role look stats loyalty happiness stress
  ambition?: number;   // 0–100 出位欲（小九九）；旧存档缺省 → 按 45 惰性初始化
  pop?: number;        // 0–100 个人人气；旧存档缺省 → 按 charm*0.5 惰性初始化
}

export interface Artist {
  // …已有：kind 'solo' | 'band'、chemistry
  groupType?: GroupType;       // kind==='band' 时必有；'band'=乐队，'idol'=偶像团体
  centerMemberId?: string | null; // 主捧（member id）；null/undefined = 无主捧（平权）
  formedAbsWeek?: number;      // 组合成立周（用于"成团 X 年"与磨合）
  // solo 艺人被吸进组合时：
  inGroupId?: string;          // 指向所属组合 Artist.id（原记录仍留在 d.artists，但主界面按"已入团"隐藏，不单独发片）
}

// Artist.kind 语义收紧：'solo' = 独唱歌手；'band' = 组合（含 groupType 区分乐队/偶像团体）。
// 人数恒等于 artist.members.length，任何 UI/逻辑不得再看 memberCount 之类的派生数字。
```

**`memberCount` 清理**：`artists.ts` L316 `memberCount` 只用来循环生成；bio 的 `kindZh` 改用 `members.length` 生成（`${members.length} 人乐队` / `${members.length} 人偶像团体`）。

### 6.2 生成器（球探候选 + 初始阵容）

| 项 | 乐队 `groupType='band'` | 偶像团体 `groupType='idol'` |
|---|---|---|
| 人数 | 2–6：2 人 10% / 3 人 25% / 4 人 35% / 5 人 25% / 6 人 5% | 4–12 等权（4–9 占七成，10–12 三成） |
| 触发概率 | 现 kind='band' 36% 中 → 55% 乐队 / 45% 偶像团体（地下乐队偏 band 0.75） | — |
| 角色池 | 2 人：主唱/吉他；3 人：主唱/吉他/鼓；4 人：主唱/吉他/贝斯/鼓；5 人：+键盘；6 人：+DJ | 主唱、主舞、Rapper、门面、忙内、队长（其余循环：成员/成员…） |
| 初始 chemistry | 60–84（bandsoul +8） | 68–86（练习生体系起点更高） |
| 主捧 center | 默认主唱（index 0） | rng 依 charm 加权挑一个（初始 center） |
| 初始 ambition | rng(25, 65) | rng(35, 80) |
| 初始 pop | round(charm*0.5 + rng(0,15)) | round(charm*0.45 + rng(0,20)) |

### 6.3 每周演化（新增 `simulateGroupWeek(d)`，在周推进里对 `kind==='band'` 的艺人各跑一次）

```
members = a.members（members.length ≥ 2）
// ① 磨合度（与 conditions.ts 现有 avgHappy 项并存，不重复扣）
a.chemistry = clamp(a.chemistry + 0.12
  - max(0, centerPop - avgPop) * 0.01
  + (a.buzz > 40 ? 0.05 : 0), 20, 99)
// ② 个人人气 pop（主捧加速）
center.pop = clamp(center.pop + 0.22 + a.buzz * 0.002, 0, 99)
other.pop  = clamp(other.pop  + 0.06 + a.buzz * 0.0008, 0, 99)
// ③ 小九九
for m in members, m.id !== centerMemberId:
  if (m.ambition >= 60 && m.pop < center.pop * 0.6) m.happiness -= 0.4
  if (m.pop - center.pop >= 15) m.happiness -= 0.2   // 人气反超主捧 → 不满
  if (center.pop - m.pop >= 35 && m.ambition >= 50) 触发 'center_gap' 事件概率（每季 ~12%）
// ④ 触发单飞请求
m.happiness < 25 连续 ≥ 4 周 && m.ambition ≥ 60 → 事件 wants_solo（选择：同意单飞 / 加薪留人 / 拒绝）
// ⑤ chemistry 反噬
chemistry < 45 → 每周 3% 概率 'group_break'（内讧/解散危机事件）
```

**效果挂钩（已有，直接吃 chemistry）**：
- 作品质量：`sim.ts` 的 `0.9 + (chem-70)*0.002` → 改为 `0.88 + (chem-70)*0.0028`（chem 40 → ×0.80，chem 95 → ×0.95）。
- 巡演评分：`tours.ts` `(chem-70)*0.15` 保持。
- 舞台：chem < 55 → 现场类企划（巡演/音乐节）额外 −8%。

### 6.4 主捧（center）规则

- 设主捧（`setCenter`）：任意成员；也可清空（平权）。
- 主捧效果：
  - `pop` 周增速 ×3.5（见 6.3 ②）
  - 组合 `charm` 合成时主捧魅力权重 0.55 → 0.70（`blendMemberStats` 里按 centerId 处理）
  - 个人通告/代言收入 20% 归主捧个人（可选，r1012c）
- 主捧副作用：
  - 其他成员 happiness 每周 −(0.05 + 0.0035 × pop 差)
  - 每 8 周若 `chemistry < 70` → 触发 '皇族争议'（buzz +8，fandomRep −4，其他成员 loyalty −3）
- 主捧单飞（事件/玩家操作）：组合 fame −15%、fans −20%、chemistry −20，其余成员 pop 重分配。

### 6.5 四个操作（actions，全公司级）

| 函数 | 输入 | 校验 | 结果 |
|---|---|---|---|
| `formGroupAction` | `{ artistIds: string[]; groupType: 'band' \| 'idol'; name?: string; centerMemberId?: string }` | ① 全部是自家 `kind==='solo'` 艺人且不在限定组合里；② 人数符合：band 2–6 / idol 4–12；③ 现金 ≥ 组团费（$50k×CPI 起，偶像团体 $80k×CPI） | 新建 `Artist`: `id=ar…`, `kind='band'`, `groupType`, `members = 原 solo 艺人的 members[0]（stats 保持）`, `chemistry = 45 + rng(0,10)`（刚组队磨合低）, `name = 用户输入 or 生成团名`；原 solo 艺人的 `inGroupId` 指向新组合；自动设 center；news 发全员公告 |
| `goSoloAction` | `{ groupId: string; memberId: string }` | 组合成员 ≥2；不能是唯一成员（剩 1 人 → 直接解散并 solo） | 新 `Artist kind='solo'`（继承该成员 stats/角色 → vocal 用 vocal 等）；`fame = clamp(组合 fame × (0.55 + pop/200))`, `fans = 组合 fans × (0.15 + pop/160)`, `diehardFans = …`；组合 members 移除该成员，`fans` 按 pop 占比减少；chemistry −8~−15；news |
| `disbandGroupAction` | `{ groupId: string }` | `kind==='band'` | 每个成员各调一次 goSolo（保留 `member.id` 为新 solo 的 `members[0].id`）；删掉/归档组合 Artist；news |
| `setCenterAction` | `{ groupId: string; memberId: string \| null }` | 成员在团内 | `centerMemberId = memberId`；news/提示 |

> 限定组合（`SpecialUnit`，2–4 名"艺人"的临时合作）保留原样——它是**跨组合/跨歌手**的合作，不动各自的编制。

### 6.6 旧存档兼容

- 缺 `groupType` 的 band → 当作 `'band'`（乐队）。
- 缺 `centerMemberId` → 默认主唱（role==='主唱'）或 members[0]。
- 缺 `ambition`/`pop` → 首次访问惰性初始化（ambition 45 / pop = charm×0.5）。
- 缺 `chemistry` → 现有逻辑已用 `?? 80/82/75` 兜底。

### 6.7 UI（r1012b）

- 艺人卡：`🎸 乐队 · 4 人` / `✨ 偶像团体 · 7 人`（人数 = members.length）。
- 成员表：姓名 | 角色 | 唱/创/舞/魅 | 个人人气 pop | 野心 ambition | 忠诚/快乐/压力 | 👑主捧。
- 磨合度条：0–100，分段（≥85 默契无间 / 65–84 磨合中 / 45–64 有隔阂 / <45 貌合神离）。
- 按钮：`设为主捧`、`单飞`（每人一行）、`解散组合`；"球探/艺人群"页有 ≥2 名单人歌手时显示 `🎤 组组合`。

### 6.8 测试清单（`scripts/r1012test.ts`）

1. 生成偶像团体 → `members.length ∈ [4,12]`，且等于展示人数。
2. 生成乐队 → `members.length ∈ [2,6]`。
3. `formGroup` 3 名单人 → 新组合 `members.length === 3`、`kind==='band'`、`groupType` 正确；三个原艺人 `inGroupId` 指向组合。
4. `setCenter` 生效；主捧 pop 周增 > 非主捧。
5. 每周演化：高 ambition 低 pop 的成员 happiness 下降；chemistry 受 avgHappy 驱动。
6. `goSolo` → 新 solo 艺人出现、组合成员数 −1。
7. `disbandGroup` → 所有成员成为 solo，无该组合。
8. 2 人组合 1 人单飞 → 自动解散且剩下一人 solo。
9. r100/100.2/…/r1010 全回归 PASS（不破坏旧存档路径）。

### 6.9 验收（写实锚点）

| 场景 | 现实参照 | 游戏应得 |
|---|---|---|
| 7 人偶像团体（主捧人气 80、其余 30–50） | BTS / TWICE / 时代少年团 | 主捧 pop 半年内明显拉开；其余 happiness 下滑；约 1–2 年后出现单飞请求事件 |
| 主唱单飞（乐队） | Harry Styles / Beyoncé / JT | 单飞 solo 首发首周 ≈ 组合专辑首周 0.5–0.8；粉丝 15–30% 跟走 |
| 高磨合 4 人乐队 | Coldplay / 五月天 | 作品质量 +5~8%、巡演评分 +3~5 |
| 主捧被换掉 | AKB 总选举式换 C | 原主捧 happiness −15、新主捧 pop 起速、粉丝吵（buzz +） |