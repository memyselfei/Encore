# r75：实体唱片收藏版本限定发售（彩胶 / 溅墨 / 画胶 / 卡带复兴 / RSD）

> 版本：1.75.0 (75) · 2026-12-24 · 回应「继续深度学习」：把黑胶复兴时代最真实的实体生意——彩胶变体、画胶、卡带复兴、Record Store Day 限定与「割韭菜」版本反噬——做成可玩机制

## 1. 深度学习：实体收藏经济为何又活了
- **黑胶复兴**：2023 年美国黑胶唱片收入约 **$1.4B**（同比 +10%，连续 17 年增长），约占实体唱片收入的 **71%**（Wausau Pilot & Review / RIAA 数据报道，2024-04-20）。黑胶不只是听歌载体，更是收藏品与偶像周边。
- **彩色变体（Colored Vinyl）**：2024 年约 **24%** 的黑胶发行推出彩色变体（AxioBench 统计）；同一张专辑推出多色/溅墨/透明/画胶，核心收藏者会重复购买，直接推高首周实体销量与二级市场溢价（Taylor Swift、Olivia Rodrigo 等均以多版本彩胶著称）。但同一作品版本太多会被粉丝批评「割韭菜」（尤其价格高、内容无差异时）。
- **画胶（Picture Disc）**：盘面印封面/写真，展示性强、压制成本高；硬核黑胶迷常吐槽音质与底噪，属于“颜值收藏向”产品。溅墨/泼墨（Splatter）与透明胶良率低、成本更高，但晒图传播与转售溢价更强。
- **卡带复兴（Cassette Revival）**：2014 年后在独立/另类/流行圈复兴：单张成本极低（约 $2–4）、限量 500–2,000 盒、发售价 $12–18；Guardian 等报道英国/美国卡带销量连年回升，成为粉丝向低成本收藏品与周边组合的一部分。
- **Record Store Day（RSD）**：2008 年创办，每年 **4 月第三个周六**（2020 疫情改为分批 drop）与 **11 月 Black Friday** 在独立唱片店发售限定独占版本（限量编号彩胶、画胶、7 寸、卡带）；2024 年 RSD 单日帮助独立唱片店创下高额销售（单日约 $80M+ 报道），限定版当天秒罄、二级市场溢价常见 1.5–3×。
- **压盘产能**：2020–2022 年黑胶需求爆发把压盘周期拉长到 6–11 个月（甚至约 7 个月的排队，RSD 与限定版进一步挤占产能），排产窗口与限量数量是真实风险：备货太多会剩仓清仓，备货太少则秒罄后只能看着黄牛溢价。

## 2. 游戏化机制（纯函数 `src/game/collectors.ts`）
### 2.1 五种收藏版本
| 版本 | 年代 | 格式门槛 | 成本/张（2020$） | 发售价（2020$） | 开版费 | 吸引力 |
|---|---|---|---|---|---|---|
| 🌈 彩胶限定版 | 2010+ | 需黑胶格式（黑胶 LP / 7 寸彩胶单曲） | $9.50 | $32.98 | $800 | 1.00 |
| 🎨 溅墨彩胶限定版 | 2016+ | 需黑胶格式 | $11.50 | $37.98 | $1,000 | 1.15 |
| 🖼️ 画胶 Picture Disc | 2012+ | 仅黑胶 LP | $14.00 | $42.98 | $1,400 | 1.25（音质争议公众 −0.15） |
| 📼 卡带复兴限定版 | 2014+ | 任何已上线作品 | $3.20 | $14.98 | $350 | 0.85 |
| 🎁 RSD 唱片店日限定版 | 2008+ | 需黑胶格式 | $10.50 | $34.98 | $1,200 | 1.35（额外热度/话题） |

成本、售价、开版费按年代 CPI（`dollarScale`）折算；限定数量按版本 250–5,000 张（50 的整数倍）。同一作品最多 3 种收藏版本、同种不可重复；已售曲库与未上线作品不可发售。

### 2.2 需求与去化（确定式，无 RNG）
- 核心收藏盘：`需求 = (180 + (死忠/10,000)^0.4 × 85 + 名气×7 + 作品热度×5 + 话题×2.5) × 版本吸引力 × 版本边际系数 × (0.8 + 话题/250)`
  - 版本边际系数：第 1 版 ×1.0、第 2 版 ×0.82、第 3 版 ×0.58；
  - 去化率 `sellRate = clamp(需求/数量, 0.12, 1)`；预计售出 `round(数量 × sellRate)`（`预计库存不足/余货转清仓` 时仍有 12% 保底去化）；
  - 毛销售 = 售出 × 发售价；**净回款 = 毛销售 × 80%**（扣 20% 渠道 / 支付 / 独立店 / 履约）；制作费 = 数量 × 单位成本 + 开版费；净收益 = 净回款 − 制作费；
  - 去化 ≥99.5% 判定 **限量秒罄**：二级市场溢价约 ×1.45–×1.60（`1 + 0.45 × 吸引力`），额外热度 +2 / 话题 +0.8；未秒罄溢价仅约 ×1.08–×1.14。
- 热度/话题/口碑：首版 粉圈口碑 +0.45 / 公众 +0.10；第 2 版 粉圈 −0.10 / 公众 −0.05；第 3 版 粉圈 −1.6 / 公众 −0.55（“割韭菜”，新闻文案明确标注，卡面预警）；热度 +（2.5 + 1.5×吸引力 + 秒罄 2 + RSD 2）、话题 +（0.9 + 0.8×吸引力 + 秒罄 0.8 + RSD 0.5）。

### 2.3 发售结算（`dropCollectorEdition` / `dropCollectorEditionAction`）
- 校验：作品存在/已上线/未售曲库、年代与格式门槛、同版本未发过、同作 <3 版、数量在版本区间且为 50 倍数、现金足够支付制作费。
- 账务：立即扣 `cash` / `label.totalCosts` / `release.totalCost` 制作费；入账 `cash + netRevenue` / `label.totalRevenue` / `release.totalRevenue`。
- `release.collectorEditions[]` 记录 `{kind,name,icon,qty,sold,sellRate,price,unitCost,cost,grossRevenue,netRevenue,resaleMarkup,absWeek,year,note}`；播报「💿 …限定秒罄！」或「💿 …发售…」新闻（含成本、净回款、热度/话题、割韭菜提示）。收藏版为一次性限量直售，**不进入周榜销量口径**（不计入 Billboard 周榜/认证折算），但会真实改变作品热度、艺人话题与口碑。

### 2.4 UI（`src/ui/WorkExtras.tsx` `CollectorEditionsCard` + `Work.tsx`「发行与操作」）
- 作品页「发行与操作」页签新增 `💿 收藏版本限定发售（r75 黑胶彩胶 / 溅墨 / 画胶 / 卡带复兴 / RSD）` 卡：
  - 版本按钮（已发/未解锁显示 🔒 与原因）、限量张数快捷档、四个预估 KPI（预计售出/去化率+秒罄溢价、制作成本、净回款 80% 与净收益、口碑/热度）、「💿 发售…限定」按钮（二次确认含成本/去化/口碑与第 2/3 版预警）；
  - 已发售收藏版本台账表（版本、限量、售出、去化率、发售价、制作成本、净回款、备注/预计溢价）；
  - 安全处理旧存档 `collectorEditions` 缺省（空数组，首次发售自动创建）。
- 规则百科新增 r75 规则块；`marketplays.ts` 新增 4 条研究来源（Record Store Day 官网、Wausau Pilot & Review 2024 黑胶 $1.4B、Best Rock News 7 个月压盘排队、AxioBench 24% 彩胶变体）。

## 3. 验证（本地）
- **新增 `scripts/r75test.ts`：9 项断言全 PASS**——年代/格式门槛（2009 彩胶 🔒 2010、2009 RSD 可、画胶 2011 🔒 / 2012+ 仅黑胶 LP、卡带 2013 🔒 / 2014+、溅墨 2011 🔒 / 2016+；2020 黑胶专辑 5 种全开；数字单曲仅卡带可；7 寸单曲画胶不可；5 版本字价格成本合理）；重复版本/最多 3 版/已售曲库/未上线拦截；估价（1000 张彩胶成本 1000×$9.5+$800=$10,300、发售价 $32.98、净回款=毛收入×80%、秒罄溢价 1.45；3000 张去化率下降；卡带成本低于彩胶且定价 $14.98；RSD 需求高；画胶 $42.98 成本更高）；边际递减（第 2 版需求 ×0.82、粉圈 −0.10 / 公众 −0.05、3000 张时售出低于新作首版）；发售账务（现金净变动 = 净回款 − 成本、公司与作品成本/收入台账、热度/话题/口碑同步、新闻、collectorEditions 写入）；第 2 版正常 + 第 3 版粉圈 −1.6 / 公众 −0.55 与「割韭菜」新闻 + 第 4 版「最多发售 3 种」拦截；数量非 50 倍数/低于下限/现金不足拒绝且不扣款；动作包装与旧存档 `collectorEditions: undefined` 安全；冷门艺人去化率触底 12%、NaN/缺失艺人估算无 NaN。
- **全套快测：61 个测试全部 PASS**（60 个既有 + `r75test`）。
- **3 个长测全部 PASS / 异常 0**：`longtest 1990 40 390`（2080 周，平均 17.24 ms/周，37.9s，JSON 42.41 MB，Coverage 195/195，Anomalies none）；`longtest 1958 35 389 partial`（1820 周，平均 19.41 ms/周，40.75 MB，Coverage 156/195，PASS）；`autolong 1995 15 395`（780 周，平均 9.72 ms/周，现金 $137.37M，22 轮巡演全完成，PASS）。
- `tsc --noEmit` 通过；`vite build`：`assets/index-DTuwP-5Z.js`（2,646,933 B）+ `assets/index-C1eQz7zZ.css`（78,278 B）；同步 `ios/App/App/public`；Win 打包 `release/Encore-win32-x64`：209 个文件 ≈ 2,098.6 MB（`index-DTuwP-5Z.js` 三处 SHA256 一致，前缀 49ADC6F775E6698A）。
- **r75 UI 巡检 18/18 PASS，console error 0**：页脚 `更新版 · 2026-12-24 · r75`；规则百科含 r75 收藏版本 + r74 音乐出版/词曲版权 + r73 巡演票务 + r72–r64 全部规则；**r75 收藏版本 UI**：注入含 7 寸彩胶格式的演示单曲后，作品页「发行与操作」显示卡片标题、五种版本按钮（彩胶/溅墨/画胶[🔒 仅黑胶 LP]/卡带/RSD）、限量张数、预计售出 / 去化率、制作成本（立即支付）、净回款（80%）、发售彩胶限定按钮、单张成本/售价/开版费与「不进入周榜销量口径」说明；默认彩胶估价触发秒罄（去化率 100%、溢价 ×1.45），0 NaN；r74 曲库/词曲版权、r73 巡演票务、r72 直接买电台、r71 作品页、格式电台榜等 17 项既有检查全部 PASS。
- **iPad 适配巡检 0 错误**：触屏粗指针模拟，744×1133 竖屏 / 1133×744 横屏各 11 个主页面全部可打开、无横向溢出、独立窗口不超视口；规则百科 / 创立子厂牌弹窗铺满视口且底部按钮可见；6 张 `shot-r75-adapt-*.png` 截图留档。
- **exe CDP 冒烟 PASS**：加载 `resources/dist/index.html` 的 `./assets/index-DTuwP-5Z.js`；页脚 `更新版 · 2026-12-24 · r75`；SW `encore-shell-v75`；hasR75Copy=true（收藏版本限定发售 / 彩胶限定版 / 溅墨彩胶限定版 / 画胶 Picture Disc / 卡带复兴限定版 / RSD 唱片店日限定版 / Record Store Day / 制作成本（立即支付））且 r74–r52 文案与 r59 旧贴吧清理保持通过；推进 1 周后 Electron IPC 字符串存档正常（`auto` 约 1,298 KB、`metaWeek=2` 与存档一致、`companyName=r75桌面冒烟`、`isString=true`、`hasCommunity=true`、自动存档开启）。

## 4. 提交、CI 与交付
- **提交**：`5115894 r75: physical collector editions - colored vinyl, splatter, picture disc, cassette revival and RSD`（14 files，+519/−13）→ 经 Git Data API 推送至远端 main `512348137537dfe6e35690e0bb537a46d2f08a84`（tree `ac7cda7535799a83b4fe93dd790c708e88023bca`，与本地 HEAD tree 一致；远端 parent tree `2fb207d5ae5264a44783f1b2ebc5e0fc8c35ca86` 与本地 `HEAD~1^{tree}` 一致）。
- **CI**：Pages run `51421251645` success；push 自动触发的 iOS run `51421251741` 已取消；手动 `workflow_dispatch`（`runner=macos-15-intel`）run `51421297495` success（Set up / Checkout / Node 22 / Install / Build web assets / Sync Capacitor iOS / xcodebuild / Package unsigned .ipa / Upload artifact 全部 success）。
- **线上校验**：https://memyselfei.github.io/Encore/ 的 index 引用 `assets/index-DTuwP-5Z.js` 与 `assets/index-C1eQz7zZ.css`；线上 JS 200 共 2,646,933 B、CSS 200 共 78,278 B，SHA256 与本地 dist 一致；SW 为 `encore-shell-v75`；线上 bundle 的 r75 收藏版本文案与 r74 出版、r73 巡演票务、r72 Payola、r71 电台文案全部存在。
- **iOS IPA**：`release/Encore-unsigned-ipa-r75/Encore-unsigned.ipa`（38,728,868 B；`1.75.0 (75)`、`com.encore.labelgame`、显示名「金曲年代」、最低 iOS 16.0、`Payload/App.app/public/assets/index-DTuwP-5Z.js` 2,646,933 B + `index-C1eQz7zZ.css` 78,278 B、SW `encore-shell-v75`、r75/r74/r73/r72/r71 文案检查 13/13 全 True，bundle 与本地 `ios/App/App/public` 哈希一致）；`release/Encore-unsigned-ipa-r75.zip`（38,729,243 B）；IPA SHA256 `A795DEC7B60DB5EFB8594B795E2BE9DD35BD3ECCB23584F70832AC8FB5E08A7B`，zip SHA256 `DBD181B3779258EB47E2492A73BE20CD33F5E51C0E88B302A5D20F138AB3EB46`。
