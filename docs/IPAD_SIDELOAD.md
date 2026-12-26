# 金曲年代 ENCORE — iPad 侧载版（Capacitor + 未签名 IPA）

> 目标设备：iPad mini 7（iPadOS 18，A17 Pro）完全够用。游戏本体是本地 Web 应用（约 2.8MB JS），离线运行、不发热。
>
> 项目里已经准备好（当前同步版本：**r100.2** — 1.100.0 (100)，不升版本号：💿 **销量写实校准**（流媒体时代销量 = 等效销量：单曲纯销 + 点播音频流 ÷100/150、专辑纯销 + TEA + SEA；专辑 SEA 2020–2025 计入官方视频流；电台时代 1999–2004 实体单曲非默认/低需求/低名义上限可手动选；各年代 × 7 地区自然渐近饱和上限，不到顶硬停；海外份额校准；`scripts/salescal.ts` 模拟）· r100.1 Hot 100 真实点数口径 · 同电台同艺人只能播一首 · 离队艺人实时起伏 · r100 专辑常卖长尾与 2 年打单窗口 等，详见 `docs/R100_SALES_REALISM.md` 与 `docs/R100_ALBUM_LONGEVITY_AND_ALUMNI.md`）
> - `ios/App/`：Capacitor 9.2 原生 Xcode 工程（SPM，无 CocoaPods），Bundle ID `com.encore.labelgame`，显示名「金曲年代」，最低 iOS 16（iPad mini 7 / iPadOS 18 完全支持），版本号 1.100.0 (100)，已替换 App 图标与启动图。
> - **最新手动 iOS 构建（r100.2，同版本号 1.100.0 (100)）**：run 51910882482 success · IPA 大小 **38,944,502 B**（zip 38,944,954 B）· SHA256 **49718C0E485FB2EBA1A7F8868D7B2207A9908C51CA0C52960F27ACC547461F60** · 版本 1.100.0 (100) · 本地路径 `release/Encore-unsigned-ipa-r100/Encore-unsigned.ipa`（bundle `index-Ucj-Yu49.js` 3,245,620 B，SHA-256 `414481702171719141CB98583BDC0E2A5A2143353766939CC52CCFBA6EDCA9A0`，与本地 dist / iOS public 一致；IPA 内规则串检查 166/166）。r100.1 IPA（38,939,003 B / SHA256 4B1C3D7B…）与 r100 首版已被同一路径覆盖；Pages run 51910854860 success，线上校验 169/169。
> - `.github/workflows/ios-unsigned.yml`：在 GitHub 的 **macos-26** 云构建机上（Node 24 + Xcode 26.6，兼容 Capacitor 9）编译「未签名 .ipa」，不需要自己有 Mac。若 macos-26 托管容量不足长时间排队，可在 Actions 页手动 **Run workflow** 并把 `runner` 填为 **`macos-15-intel`**（r66/r67 实测约 5–8 分钟成功；`macos-14` 不支持 Capacitor 9 的 Xcode 版本）。
> - `capacitor.config.json`、`scripts/make-ios-assets.cjs`（生成 iOS 图标/启动图）。

## 最省事：直接在 iPad 上装网页版 App（PWA，不用电脑、不用签名）

> 在线地址（每次推送自动更新）：**https://memyselfei.github.io/Encore/**（由 `.github/workflows/pages.yml` 自动发布到 GitHub Pages）

1. 在 **iPad 的 Safari** 打开 https://memyselfei.github.io/Encore/ ，等游戏主菜单加载出来（首次需联网加载约 2MB 游戏本体与画卷）。
2. 点 Safari 工具栏的 **分享** 按钮 → **添加到主屏幕** → 确认名称「金曲年代」→ **添加**。
3. 回主屏幕点「金曲年代」图标：全屏无地址栏、可离线玩（Service Worker 已缓存游戏本体与画卷）、**不用电脑、不用签名、不会 7 天过期**；以后联网打开会自动更新到最新版（当前 r100.2，同一版本号 1.100.0）。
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
