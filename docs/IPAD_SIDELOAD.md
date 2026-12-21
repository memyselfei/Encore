# 金曲年代 ENCORE — iPad 侧载版（Capacitor + 未签名 IPA）

> 目标设备：iPad mini 7（iPadOS 18，A17 Pro）完全够用。游戏本体是本地 Web 应用（约 2.0MB JS），离线运行、不发热。
>
> 项目里已经准备好（当前同步版本：**r56**（内容与玩法逻辑审查版：修正岗位职责与艺人特质文案并与引擎对齐（商务经纪总监每星 +4% 通告报酬；现场之王电视打歌/现场舞台/巡演上座 +25%；夜猫子写歌灵感 +25% 且接通告体力消耗 +20%；创作天才写歌灵感 +30%；A&R 与供应链总监删除未实现职责；宣传/财务折扣改为每星表述）；人才市场改为 10 类岗位统一加权随机；商务通告品牌/节目/场地/跨界项目按年代分池；沙盒起始资金说明更正为标准 12 倍（2020 年开局 $600 万）；并完整保留 r55 —— 团队扩编 + 性能再优化版：办公室工位扩至 3/10/20/40/80、艺人容量 3/6/12/24/48 组，娱乐帝国可容纳 80 名员工与 48 组旗下艺人；经纪人每人带 3 组，主理人分管子厂牌，其余 8 类专业岗位多位在岗员工可叠加团队协作加成（星级最高者主责，其余每人按自身星级 +0.16，合计最多 +2.5 星，等效星级决定岗位加成上限）并在「公司与财务 → 团队」显示在岗人数与等效星级；热路径按年整表预计算流派热度/地区口味/渠道份额与可用渠道，本地乐坛按市场预分组并缓存单周计算，海外与地区榜改用局部 Map/单曲索引并复用已算销量与曲风，发行周每渠道只计算一次渠道表现；40 年长测平均单周推进 19.97ms → 10.86ms（约 -45%）、存档 JSON 45.99MB、Coverage 196/196 异常 0，旧 officeLevel 0–4/旧归档格式与旧存档文件继续兼容；完整保留 r54（后期性能、存档瘦身与确定性版：周榜年度归档改用自研列式二进制 + LZ 压缩（美国周榜约 190–230KB/年、较旧 lz-string 缩小 2 倍以上，年末压缩约 10 倍、解码 5–10 倍提速）；对手指标反推/折算表/流派热度/海外粉丝盘与打单引流/工程与发行及对手索引等热路径缓存；存档统一改为纯 JSON 字符串写入（网页与 iPad 不再对整份状态对象做结构化克隆，桌面版 IPC 只传字符串 + 轻量 meta）；自动存档延后渲染并合并连续推进（80ms 防抖）；巡演口碑掷骰改为确定性哈希；40 年长测平均单周推进 34.54ms → 19.97ms（-42%）、全存档 JSON 63.62MB → 45.81MB（-28%），旧 lz-string 归档与旧 IndexedDB 对象格式继续兼容；完整说明见 docs/R54_PERFORMANCE.md）；完整保留 r53（对手 AI 加强 + 全品类写实物价体系：对手整体实力上调、军备压力 EMA 0.72/0.28、竞争力上限 +85%，并按你本周最高榜分定标由巨无霸/大型公司发动「王牌狙击作」抢榜——逼近/占据榜首时几乎每周都有同量级顶流新作正面竞争，单曲/专辑 No.1 必须靠真正的大热作品去拼且无法长期垄断冠军；同时按 2020 美元购买力 + 美国 CPI-U 实测曲线重定全部价格基准：开局资金 $50 万、签约预付、制作费/录音棚/母带/词曲买断、渠道周投放（电台推广轻投约 $2.5 万/周）、特别企划、营销活动（格莱美 $25 万、超级碗 $500 万）、44 种市场打法、电台拍台（$1.5 万/$4.5 万/$12 万）与电台集团收购（单城 $180 万/区域 $1,800 万/全国 $3.2 亿）、巡演票价/制作/赞助、周边、并购（数百万至数亿美元）、曲库、办公室租金/搬迁、员工 CPI 薪资、治疗/转型/选秀、同步许可与事件金额等全部写实，并修复内页交叉宣传 $380/张 与 Remaster 默认定价误乘 CPI 等定价错误；完整说明见 docs/R53_REALISTIC_ECONOMY.md）；完整保留 r52（合约年限 + 专辑张数承诺版：全约/唱片约签约时除年限外约定原创录音室专辑张数（≥1 张，滑杆 / 按年限推荐 / ±1 调整，要价越高接受度越低）；仅原创录音室专辑首发计入交付（≥8 首新歌的标准专辑或专辑合集，合集需新录曲目过半；现场/混音/精选/再版/豪华纪念版/巡演 DVD/单曲/EP/旧作新收拼盘不计）；年限到了没交齐不能单方面解约（主动买断、事件离队、隐退巡演均拦），到期弹出谈判事件（续签重置承诺 / 补偿豁免解约 / 暂不处理 30 周后再提醒）；交齐但年限未到只能巡演/现场/商务等非录音活动，可在艺人档案合约页付费「谈判追加 1 张专辑承诺」或续签；艺人主动赎买金包含未完成专辑补偿；旧存档按 0 张不追溯；同时修复 r51 二次审计的回归企划/日本作品池/市场打法回滚/后续打单入口口径并修复常规周事件长期不触发等底层缺陷，完整说明见 docs/R52_CONTRACT_ALBUMS.md）；完整保留 r51（专辑发行后选曲打单修复版：已正式发行的专辑 / EP 卡片、制作日志、作品页曲目列表与发行档案都恢复「🎵 选曲打单 / 以此曲打单」入口——专辑上线后可从尚未打单的曲目里选曲筹备「后续打单曲」（singleRole=promo：上线当周专辑热度 +6、销量 3 周 +12%，活跃期按榜单名次 / 热度 / 电台持续为专辑引流）；每首歌只能打单一次（先行曲、后续曲、旧作新收原单曲均占用），已定档的单曲也占位、取消定档后重新可打；专辑已定档未上线时不能插队打单，现场专辑不拆单曲打单；完整保留 r50（全品类企划化 + 发行前定价版：所有独立发行作品——单曲/专辑/EP/合集、精选集、厂牌合辑、特别版本、影像作品（MV合集/纪录片/现场精选）、巡演现场 DVD、豪华版混音单曲——统一走「企划 + 发行方案」：发行格式、定价、版本配置（官网 D2C/签名版/限量编号版）、渠道、发行地区与 MV 预拍都在发行前确定；提交后统一显示在「待发行 → 📅 已定档待上线企划」，上线前可查看/调整方案或取消定档，正式上线后定价与版本配置锁定、不可再改价（促销改用特别企划「打折」与营销活动）；单曲发行向导支持官方 MV 预拍（发行当周同步上线）；影像作品/现场 DVD/精选集/特别版本/豪华版混音单曲从制作企划右侧「🧩 企划工坊」与各自企划弹窗筹备，不再塞在发行后操作里；完整保留 r49（iPad mini 7 适配重做 + 已发单曲旧作新收 + 取消企划 + 专辑≥8首否则 EP：iPad mini 7 竖屏 744×1133 顶栏第二行三个推进按钮铺满整行、制作企划页头按钮网格重排、卡片标题「不再显示」复位、独立窗口压紧；横屏 1133×744 恢复 196px 固定紧凑侧栏 + 单行顶栏 + 全高页面窗口（不再误用抽屉 + 底部标签栏）；已发行的独立单曲可在已发行卡片「📀 收进专辑…」或合集卡片「🎼 收进歌曲 / 已发单曲 / 曲库 → 📼 旧作新收」收进合集专辑（付母带重制与排期费，原单曲企划 / 发行 / 榜单保留，专辑整体发行时带动旧曲回温）；未发行的企划（录制中 / 待发行 / 未上线定档 / 合集专辑）全部可「🗑️ 取消企划」（合集取消时未发行歌曲退回「待发行」池，已上线作品不可取消）；合集与标准专辑至少 8 首否则自动按 EP 判定、收满 8 首自动升为专辑；单曲卡片 / 作品页概览 / 制作日志直接显示曲目与预录 Remix 版）；完整保留 r48（单曲先行工作流版：每首歌单独录制（🎙️ 录一首新歌，歌名 = 企划标题 = 主曲目名 = 发行标题，改名 / 作品页改名同步，旧存档错位单曲名自动统一）→ 录完在「✅ 待发行 · 已录完的歌曲」逐首决定 💿 发单曲 / 📀 收进专辑或 EP 合集企划（新建或已有，保留歌曲自己的曲风 / 主题 / 制作人 / 质量 / 火花，最多 24 首）/ 🗄️ 放入曲库（可从曲库收进专辑或用于精选集 / 厂牌合辑）；专辑合集企划只是歌单合集：不自动录歌、无周成本、可改专辑名 / 精修母带 / 先发先行曲 / 整体发行；完整保留 r47（自查加固版：全并购软锁修复、周推进 12 类收支统一入财报实现周报现金恒等、难度成本/收入/对手系数全面生效、幽灵代码清理）、r46（对手 AI 重做：随机数量与名单的梯队化对手公司 + 军备竞赛 + 巨无霸王牌反击 + 小公司天降紫微星）、r45（拍台全付费、早期年代走访封顶、过期/失效预约退款、在播台数按年代池过滤）、r44、r43、r42、r41 及 r40–r34 全部内容；网页资源已同步进 `ios/App/App/public/`）：
> - `ios/App/`：Capacitor 9.2 原生 Xcode 工程（SPM，无 CocoaPods），Bundle ID `com.encore.labelgame`，显示名「金曲年代」，最低 iOS 16（iPad mini 7 / iPadOS 18 完全支持），版本号 1.56.0 (56)，已替换 App 图标与启动图。
> - `.github/workflows/ios-unsigned.yml`：在 GitHub 的 **macos-26** 云构建机上（Node 24 + Xcode 26.6，兼容 Capacitor 9，实测可正常编译；若镜像标签变化可换回自带 Xcode 27 的 macOS 运行器）编译「未签名 .ipa」，不需要自己有 Mac。
> - `capacitor.config.json`、`scripts/make-ios-assets.cjs`（生成 iOS 图标/启动图）。

## 最省事：直接在 iPad 上装网页版 App（PWA，不用电脑、不用签名）

> 在线地址（每次推送自动更新）：**https://memyselfei.github.io/Encore/**（由 `.github/workflows/pages.yml` 自动发布到 GitHub Pages）

1. 在 **iPad 的 Safari** 打开 https://memyselfei.github.io/Encore/ ，等游戏主菜单加载出来（首次需联网加载约 2MB 游戏本体与画卷）。
2. 点 Safari 工具栏的 **分享** 按钮 → **添加到主屏幕** → 确认名称「金曲年代」→ **添加**。
3. 回主屏幕点「金曲年代」图标：全屏无地址栏、可离线玩（Service Worker 已缓存游戏本体与画卷）、**不用电脑、不用签名、不会 7 天过期**；以后联网打开会自动更新到最新版（当前 r56）。
4. 存档：网页版存档保存在 Safari 的 IndexedDB（自动存档 + 3 个手动位）。网页版与侧载 App 的存档互相独立——想把旧 App 的进度带过来，先在旧 App 里「存档 / 读档 → 导出」得到 `.json` 存档文件（存到「文件」App），再在网页版「存档 / 读档 → 导入存档文件（.json）」选它即可。
5. 说明：GitHub 仓库不包含 1.7GB WAV 配乐，所以网页版与云端 IPA 一样没有 WAV 音乐（玩法、18 幅画卷、AI 封面、全部系统都完整；与侧载 IPA 体验一致）。

## 为什么不能在这里直接给一个 ipa
Apple 的 iOS 应用必须用 macOS + Xcode 的 iOS SDK 编译。Windows 上没有 iOS 编译器，无法凭空产出能安装的 `.ipa`——所以走「云端 macOS 编译出未签名 ipa → Windows 上用 Sideloadly 用你的 Apple ID 重签名侧载」这条路，全程免费、不需要买 Mac。

## 步骤一：用 GitHub Actions 云编译未签名 ipa（一次性配置，约 5–10 分钟）
1. 注册/登录 GitHub，新建一个仓库（Public 免费额度足够；Private 也可，Actions 每月有免费额度）。
2. 把本项目推送到仓库（只需源码与配置，不需要 node_modules / release / dist）：
   - 本地 `Encore` 目录已经初始化好 Git 仓库并提交了 r27 就绪版本（`main` 分支），只需在 GitHub 新建一个空仓库后关联远端并推送：
     ```bash
     git remote add origin https://github.com/<你的用户名>/<仓库名>.git
     git push -u origin main
     ```
   - 或者用 GitHub Desktop：Add existing repository → 选择 `C:\Users\二马\Documents\默认项目\Encore` → Publish repository。
   - 仓库里的 `.gitignore` 已忽略 `node_modules/`、`dist/`、`release/`、`ios/App/App/public/`（云构建时 `npm ci` + `vite build` + `cap sync ios` 会自动重建这些）。
   - 注意：`ios/App/App.xcodeproj/xcshareddata/xcschemes/App.xcscheme` 与 `ios/App/CapApp-SPM/` 需要提交（默认不会被忽略）。
3. 打开仓库的 **Actions** 页 → 左侧选 **Build unsigned iOS IPA (Encore)** → 点 **Run workflow**（push 到 main 且改动到 `src/`、`ios/` 等路径时也会自动触发）。
4. 等 5–10 分钟构建完成 → 点开这次运行 → 页面底部 **Artifacts** 下载 **Encore-unsigned-ipa** → 解压得到 `Encore-unsigned.ipa`。

> 构建环境说明：Capacitor 9 需要 Node ≥ 24 与较新的 Xcode（最低部署 iOS 16；本工程实测 Xcode 26.6 可正常构建，2026-12-19 原 `xcode-27` 预览镜像托管队列无法分配，workflow 已切回 `runs-on: macos-26` + Node 24）；如果在自己的 fork 里镜像名变化，选任意带 Xcode 26.6+/27 的 macOS 运行器即可。

## 步骤二：Windows 上用 Sideloadly 侧载到 iPad（免费 Apple ID 即可）
1. 在 Windows 电脑安装：
   - **iTunes**（或 Microsoft Store 的「Apple Devices」应用，提供 Apple 驱动）
   - **Sideloadly**：https://sideloadly.io （Windows 版）
2. iPad 用数据线连电脑 → iPad 上点「信任此电脑」。
3. 打开 Sideloadly：
   - **IPA 文件** 拖入 `Encore-unsigned.ipa`
   - **Apple ID** 填你的 Apple ID（免费账号即可）
   - 设备选你的 iPad mini 7 → 点 **Start**，按提示输入 Apple ID 密码（只发往 Apple 服务器用于签名）。
4. 第一次安装后，在 iPad 上开启开发者模式：**设置 → 隐私与安全性 → 开发者模式 → 打开 → 重启 iPad**（重启后确认打开）。
   再信任证书：**设置 → 通用 → VPN 与设备管理 → 开发者 App → 信任你的 Apple ID**。
5. 回到主屏幕，点「金曲年代」图标启动。全屏、离线、存档在 iPad 本机（IndexedDB），横竖屏自适应，iPad mini 7 上非常流畅。

### 免费 Apple ID 的限制（Apple 的规则）
- 签名 **7 天有效**，到期后 App 打不开：连电脑再点一次 Sideloadly Start 即可续签（**存档不会丢**，存档在 App 沙盒的 IndexedDB 里，重签覆盖安装保留数据；保险起见可在游戏里「存档/读档 → 导出存档」备份）。
- 同时最多 3 个自签 App。
- 想 1 年有效：加入 Apple Developer Program（$99/年）后用同样方式签名，或把设备 UDID 注册为 Ad Hoc。也可以用 **AltStore**（Windows 版 AltServer）自动 7 天续签。

## 备选方案
- **有 Mac 的朋友 / 云 Mac**：在 Mac 上打开 `ios/App/App.xcodeproj` → 选 App target → Signing & Capabilities 选你的 Team（免费 Apple ID 的 Personal Team 即可，需把 Bundle ID 改成唯一如 `com.yourname.encore`）→ 连接 iPad 点 Run。效果和 Sideloadly 一样，7 天后重装。
- **改 UI 后重新出包**：直接提交推送即可——GitHub Actions 构建时会自动执行 `npm run build:ipad` + `npx cap sync ios` 生成最新 ipa。若想在本地提前同步网页资源，可在 Node 24+ 下执行 `npm run build:ipad` 后运行 `npx cap copy ios`（只复制 `dist` 到 iOS 工程，Windows 可用；`cap sync` 会更新 SPM 链接，Windows 未开开发者模式时可能报 symlink 权限错误，交给 macOS CI 即可）。
- **PWA 方式（无需侧载、无需电脑）**：已自动发布在 **https://memyselfei.github.io/Encore/**，iPad Safari 打开 → 分享 → 添加到主屏幕即可；也可自行把 `dist/` 上传 Netlify Drop / Cloudflare Pages 等 HTTPS 静态托管。

## 常见问题
- **签名成功但安装失败**：确认 iPad 已开启开发者模式、iPadOS 版本足够（≥15，mini 7 出厂即 18+）、数据线连接正常；Sideloadly 里可勾选「Use Anisette」或换 USB 口重试。
- **打开后白屏**：先确认 `npm run ios:copy` 已把 `dist/` 复制进 `ios/App/App/public/`；CI 日志里 `cap sync ios` 应显示复制成功。若手动在 Mac 用 Xcode，先在电脑执行 `npm run build:ipad && npx cap sync ios`。
- **联网 AI 封面无法用**：游戏本体完全离线；只有「🌐 联网生成封面封面」需要网络（Pollinations 接口），失败会自动回退本地智能适配。
- **关于 r33 原创配乐（约 1.7GB WAV）**：68 首无损配乐体积很大，**不提交进 Git 仓库**（`.gitignore` 忽略 `public/audio/`，避免 GitHub 仓库/推送限制与 Actions 云端构建过重）。因此 **GitHub Actions 云端构建出的 IPA 默认只含 18 幅画卷与全部玩法，不含 WAV 配乐**（音乐播放器会提示「当前构建未包含音频文件」，其他功能不受影响）。完整配乐包含在 Windows 版 `release/Encore-win32-x64/resources/dist/audio/` 与本地 `public/audio/` 中；若要在本机 Xcode 构建带完整配乐的 IPA：先在本机运行 `python scripts/gen-audio.py` 生成 WAV，再 `npm run ios:copy`（Node 24 `cap copy ios`）后打开 Xcode 编译（IPA 会超过 1.5GB，免费 Apple ID 侧载可能耗时较长）。
