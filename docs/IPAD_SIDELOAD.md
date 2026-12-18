# 金曲年代 ENCORE — iPad 侧载版（Capacitor + 未签名 IPA）

> 目标设备：iPad mini 7（iPadOS 18，A17 Pro）完全够用。游戏本体是本地 Web 应用（约 2.0MB JS），离线运行、不发热。
>
> 项目里已经准备好（当前同步版本：**r47**（自查加固版：修复全并购对手后推进周软锁；周推进 12 类绕过财报的现金收支统一入账，实现周报净额 = 现金变动、详细财报分项/事业部对平（156 周自动托管 0 偏差）；难度修正全面生效（收入/成本按系数缩放、对手强度系数 轻松 0.88 / 标准 1.00 / 硬核 1.10 / 沙盒 0.95）；清理 RenpatsuPanel 等幽灵代码与空操作；完整保留 r46（对手 AI 重做版：行业重做为**每局随机数量与名单的梯队化对手公司**——从 76 家种子公司库抽取 👑 巨无霸 4–6 家 / 🏢 大型公司 8–12 家 / 🏙️ 中等地区公司 17–23 家 / 🌱 初创公司 27–33 家（合计约 56–74 家，平均 65 家），各有档位、地区、声望基准、专属艺人阵容与发片份额（36% / 28% / 24% / 12%）；小公司也可能「🌟 天降紫微星」签下世代级天才新人一夜翻身；新作强度由公司档位 + 艺人档次 + 声望 + 流派契合共同决定；**对手 AI 军备竞赛**：实时计算玩家庭牌统治力信号（行业榜分份额、Top 10 占比、Hot 100/Billboard 200 双榜冠军），EMA 压力越高对手整体竞争力最高 +32%，并由巨无霸对位你的热门曲风推出「王牌反击」新作（⚔️ 巨头反击新闻与冷却）；旧存档读档一次性迁移 8 家旧厂牌到随机梯队世界且不复活已并购公司；公司数量与卡片均为本局随机结果；竞争公司页新增档位筛选/份额统计/前 20 名折叠展开/军备压力说明，全部公司卡片改轻量摘要按需计算完整档案；并购对手公司仍可将其逐出市场）。完整保留 r45（拍台全付费、早期年代走访封顶、过期/失效预约退款、在播台数按年代池过滤）、r44、r43、r42、r41 及 r40–r34 全部内容；网页资源已同步进 `ios/App/App/public/`）：
> - `ios/App/`：Capacitor 9.2 原生 Xcode 工程（SPM，无 CocoaPods），Bundle ID `com.encore.labelgame`，显示名「金曲年代」，最低 iOS 16（iPad mini 7 / iPadOS 18 完全支持），版本号 1.47.0 (47)，已替换 App 图标与启动图。
> - `.github/workflows/ios-unsigned.yml`：在 GitHub 的 **xcode-27** 云构建机上（Node 24 + Xcode 27，满足 Capacitor 9 要求）编译「未签名 .ipa」，不需要自己有 Mac。
> - `capacitor.config.json`、`scripts/make-ios-assets.cjs`（生成 iOS 图标/启动图）。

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

> 构建环境说明：Capacitor 9 需要 Node ≥ 24 与 Xcode 27（最低部署 iOS 16），workflow 已使用 `runs-on: xcode-27` 与 Node 24；如果在自己的 fork 里镜像名变化，选任意带 Xcode 27 的 macOS 运行器即可。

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
- **PWA 方式（无需侧载、无需电脑保持开机/托管）**：把 `dist/` 上传 Netlify Drop / Cloudflare Pages 等 HTTPS 静态托管，iPad Safari 打开后「添加到主屏幕」，同样全屏离线；见 README 的 iPad/PWA 章节。

## 常见问题
- **签名成功但安装失败**：确认 iPad 已开启开发者模式、iPadOS 版本足够（≥15，mini 7 出厂即 18+）、数据线连接正常；Sideloadly 里可勾选「Use Anisette」或换 USB 口重试。
- **打开后白屏**：先确认 `npm run ios:copy` 已把 `dist/` 复制进 `ios/App/App/public/`；CI 日志里 `cap sync ios` 应显示复制成功。若手动在 Mac 用 Xcode，先在电脑执行 `npm run build:ipad && npx cap sync ios`。
- **联网 AI 封面无法用**：游戏本体完全离线；只有「🌐 联网生成封面封面」需要网络（Pollinations 接口），失败会自动回退本地智能适配。
- **关于 r33 原创配乐（约 1.7GB WAV）**：68 首无损配乐体积很大，**不提交进 Git 仓库**（`.gitignore` 忽略 `public/audio/`，避免 GitHub 仓库/推送限制与 Actions 云端构建过重）。因此 **GitHub Actions 云端构建出的 IPA 默认只含 18 幅画卷与全部玩法，不含 WAV 配乐**（音乐播放器会提示「当前构建未包含音频文件」，其他功能不受影响）。完整配乐包含在 Windows 版 `release/Encore-win32-x64/resources/dist/audio/` 与本地 `public/audio/` 中；若要在本机 Xcode 构建带完整配乐的 IPA：先在本机运行 `python scripts/gen-audio.py` 生成 WAV，再 `npm run ios:copy`（Node 24 `cap copy ios`）后打开 Xcode 编译（IPA 会超过 1.5GB，免费 Apple ID 侧载可能耗时较长）。
