# r93 · 格莱美 2027 新增 5 个类别实装

> 金曲年代 ENCORE 1.93.0 (93) · 2026-12-25  
> 用户要求：「继续深度学习」。

---

## 一、深度学习来源（2026-12-25 检索）

- Recording Academy（2026-06-16）*Five New Categories And Rule Updates Take Effect For 2027 Grammys*（grammy.com）：第 69 届格莱美（2027-02-07）新增 5 个类别，总类别数达到 100 个：
  1. **Best Asian Pop Music Performance（最佳亚洲流行表演）**：源自亚洲市场或获亚洲市场广泛认可的亚洲流行音乐表演（K-pop / J-pop / C-pop 等），须具意义地使用一种或多种亚洲语言；奖给表演艺人。
  2. **Best R&B Collaboration or Duo/Group Performance（最佳 R&B 合作或组合表演）**：当代 R&B 表演（声乐或器乐），面向已成立的组合 / 乐队，以及独唱艺人、组合 / 乐队之间的合作作品；原 Best R&B Performance 同时更名为 Best R&B Solo Performance。
  3. **Best Traditional Pop Vocal Performance（最佳传统流行演唱）**：由无法与当下流行形式混合的歌曲 / 表演类型与风格构成的单曲与曲目；奖给表演艺人。
  4. **Best Traditional Folk Album（最佳传统民谣专辑）**：传统民谣录音专辑；原 Best Folk Album 更名为 Best Contemporary Folk Album。
  5. **Best Latin Song（最佳拉丁歌曲）**：新创作拉丁歌曲（官方要求至少 51% 歌词为西班牙语），表彰词曲作者。
- 交叉来源：The Wrap（2026-06-16）、LAMag、NME、Rolling Stone、Billboard（2027 Grammy Rule Changes）、Grammy 2026-11-17 提名趋势稿（确认 5 个新类别在 69th 首度颁发）。
- 与 r92 的关系：r92 已在规则说明中注明「2027 起新增 5 个类别」但未进入玩法；r93 将其正式实装为可提名、可入围长名单、可终审获奖、可进颁奖礼与论坛楼、可记录到艺人履历的真实类别，格莱美由 5 类扩为 10 类。

---

## 二、实装方案

### 1. 类别与年代门槛

`src/game/awards.ts` 新增常量：

```ts
GRAMMY_2027_START_YEAR = 2027
GRAMMY_2027_NEW_CATEGORIES = ['最佳亚洲流行表演', '最佳 R&B 合作 / 组合表演', '最佳传统流行演唱', '最佳传统民谣专辑', '最佳拉丁歌曲']
GRAMMY_ASIAN_POP_GENRES = ['kpop', 'jpop', 'citypop']
GRAMMY_RNB_COLLAB_GENRES = ['rnb', 'soul']
GRAMMY_TRAD_POP_GENRES = ['swing', 'jazz']
GRAMMY_TRAD_FOLK_GENRES = ['folk', 'bluegrass', 'americana']
GRAMMY_LATIN_GENRES = ['latin', 'reggaeton']
```

- **仅 `year >= 2027`（第 69 届起）生成**；2026 及以前保持原 5 类（年度专辑 / 年度制作 / 年度歌曲 / 最佳新人 / 最佳流派艺人）。
- 每个新类别沿用 `rankAndNominate(..., 5)`：长名单最多 10 位 → **5 位提名**（合格参评不足 5 件/位时空缺，与现有类别一致）；自动接入长名单阶段（第 44 周）→ 提名公布（第 49 周）→ 年末终审颁奖礼、论坛长名单楼 / 提名楼 / 颁奖礼直播楼、工作台卡片、年度总结与艺人 `grammyNominations` / `awards` 履历。
- 2027 年起格莱美合计 **10 个类别**；已有 r92 规则（四大通类 8 位提名、年度专辑格式门槛、最佳新人资格）继续独立生效。

### 2. 资格与评分口径

| 类别 | 候选 | 资格门槛 | 评分（学院派口径，公关 ×0.5） |
|---|---|---|---|
| 最佳亚洲流行表演 | 单曲 | `genre ∈ kpop / jpop / citypop`；AI 合格；口碑 ≥ 60 且（在榜 ≥ 1 周 或 最高 ≤ #30 或 口碑 ≥ 79） | 口碑 0.62 +（年度成绩 0.55 + 峰值 0.25 + 在榜 0.12 + 人气 0.08）× 0.38 |
| 最佳 R&B 合作 / 组合表演 | 单曲 | `genre ∈ rnb / soul`；**须为组合 / 乐队或 Feat. 合作**（`isRnbCollabSingle`）；口碑 ≥ 58 且（在榜 ≥ 1 周 或 最高 ≤ #40 或 口碑 ≥ 78） | 口碑 0.58 +（年度成绩 0.55 + 峰值 0.25 + 在榜 0.12 + 人气 0.08）× 0.42 |
| 最佳传统流行演唱 | 单曲 | `genre ∈ swing / jazz`；口碑 ≥ 62 且（在榜 ≥ 1 周 或 口碑 ≥ 78） | 口碑 0.70 +（年度成绩 0.45 + 峰值 0.20 + 在榜 0.10 + 人气 0.08）× 0.30 |
| 最佳传统民谣专辑 | 专辑 | `genre ∈ folk / bluegrass / americana`；符合 `grammyAlbumFormatOk`（≥5 首且 ≥15 分钟，或 ≥30 分钟）；口碑 ≥ 60 且（在榜 ≥ 1 周 或 口碑 ≥ 78） | 口碑 0.66 +（年度成绩 0.55 + 峰值 0.25 + 在榜 0.12）× 0.34 |
| 最佳拉丁歌曲 | 单曲 | `genre ∈ latin / reggaeton`；口碑 ≥ 60 且（在榜 ≥ 1 周 或 最高 ≤ #30 或 口碑 ≥ 80） | 口碑 0.68 +（年度成绩 0.50 + 峰值 0.30 + 在榜 0.12 + 人气 0.06）× 0.32 |

**最佳 R&B 合作 / 组合表演的玩家判定（`isRnbCollabSingle`）**：
- 乐队艺人（`artist.kind === 'band'`）的 R&B / Soul 单曲自动合格；
- 独唱艺人须该单曲曲目带 `feat.` 合作（`track.feat` 字段，或发行标题含 `(feat.` 兜底）——与游戏「找人 Feat. 重录」/ 专辑曲目 Feat. 功能一致；
- 无 Feat. 的独唱 R&B 只能竞争年度类 / 流派类，不进入本类别；
- 对手世界没有 `kind` / `feat.` 细分字段，按行业组合作品处理（合格）。

**曲风代理说明**：游戏没有歌词语言 / 传统流行录音年代标签，因此按曲风映射：亚洲语言流行 → K-Pop / J-Pop / City Pop；传统流行演唱 → Swing / Jazz；传统民谣 → Folk / Bluegrass / Americana；拉丁歌曲 → Latin / Reggaeton（C-Pop 在游戏曲库中并入 K-Pop / J-Pop 等亚洲流行曲风）。

---

## 三、变更文件

- `src/game/awards.ts`：新增 2027 类别常量、曲风映射、`isRnbCollabSingle`；`buildAwardsNominations` 在 `year >= 2027` 生成 5 个新类别与资格说明。
- `src/ui/Menu.tsx`：规则百科新增 r93 块；更新 2027 格莱美新规说明（5 类 → 10 类）。
- `README.md`、`docs/IPAD_SIDELOAD.md`、`docs/R92_RULE_RESEARCH.md`、本文件；`public/sw.js` v93；`ios/.../project.pbxproj` 1.93.0 (93)；`src/App.tsx` 页脚 r93。
- 测试：新增 `scripts/r93test.ts`（9 项：常量、2026 不生成 / 2027 生成、五类真实提名与各自反例排除、旧年度专辑回归）。

---

## 四、验证记录

- 本地验证：
  - `tsc --noEmit` 通过；全部快测 **75 / 75 PASS**（新增 `r93test` 9 项：常量 / 2026 不生成 / 2027 生成五类且各 5 位提名 / 五类反例排除 / 年度专辑旧类别回归；r52–r92 全部回归通过）。
  - 三项长测全部 PASS（含 2027 年后新类别进入 1990 40 年与 autolong 流程：`longtest 1990 40 390` Coverage 195/195、Anomalies none；`longtest 1958 35 389 partial` PASS；`autolong 1995 15 395` PASS）。
  - 构建 `vite build` 通过：`index-CDYd_u-M.js`（3,118,999 B）/ `index-8crnGPvh.css`（139,452 B）；Windows 打包 `release/Encore-win32-x64`：**209 文件 / 2099.1 MB**。
  - UI 巡检（`audit-r93-ui.cjs`）：**40 / 40 PASS**、console 0 error（规则百科含 r93 格莱美 2027 新类别；r89–r92 全部检查保持通过）。iPad 适配巡检（`audit-r93-adapt.cjs`）：**ERRORS 0**。
  - exe CDP 冒烟通过：`./assets/index-CDYd_u-M.js`、`hasR93Copy=true`、`hasR92Copy=true`、`hasR91Copy=true`、`hasR90Copy..R52Copy=true`、`swV93=true`、`versionOk=true`（页脚 r93）、Electron IPC 存档正常。
- 上线与 CI：
  - 主体提交 `c2726a2`（r93：格莱美 2027 新增 5 个类别实装），`main` 已同步。
  - GitHub Actions：Pages `51756567525` **success**；推送触发的自动 iOS `51756567621` 已取消；手动 iOS（`workflow_dispatch`，`macos-15-intel`）`51756590523` **success**。
  - 线上校验 `check-online-r93.cjs` **102 / 102 PASS**：线上 `assets/index-CDYd_u-M.js` 3,118,999 B / `assets/index-8crnGPvh.css` 139,452 B 与本地逐字节一致；`sw.js` 为 `encore-shell-v93`（旧 v92 已清除）。
  - IPA：`release/Encore-unsigned-ipa-r93/Encore-unsigned.ipa`，**38,899,319 B**，SHA256 `C3658AEB4ACB582D92C5A4DCC92947356159890BAF8D2A2926F197A282C369F3`；`1.93.0 (93)`，包内 r93 文案检查 **99 / 99 PASS**，包内 assets 与本地 `dist` / `ios/App/App/public` 逐字节一致。
