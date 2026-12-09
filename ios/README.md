# Folia iOS 构建

GitHub Actions 的 **Build iOS** 使用 `macos-15-intel` 和仓库指定的 Node 版本，在 Intel Mac 上交叉编译 iPhone IPA。App 面向 iOS 16.4 及以上。分支 push 和 PR 会触发构建。将 workflow 放到 fork 的默认分支后，可以在 **Actions → Build iOS → Run workflow** 手动构建。

在 `zitons/folia-android` 默认分支上，由 push 或手动运行触发的每次成功构建都会将 `Folia-iOS-unsigned.ipa` 发布到 GitHub Releases。标签格式为 `ios-build-<运行编号>-<重试编号>`。其他分支和 PR 构建的 IPA 可以在运行详情的 **Artifacts** 下载。构建无需 Apple 证书或仓库 Secrets。在普通 iPhone 上安装前需要自行签名。

iOS 的 WebView 铺满原生视图，页面用 CSS 为控件留出安全区。按屏幕区域查找组件和样式文件，见 [iPhone 界面组件索引](UI-COMPONENTS.md)。

### 音源和实测范围

iOS 默认使用外部 API。在「设置 → 音源 → API 模式」可分别填写网易云、酷狗和 QQ 的 HTTPS 地址，或启用内置桥接入网易云、酷狗、QQ、波点和汽水音乐。保存后应用会重新加载。两种模式遇到音频 CDN 跨域限制时，都会尝试通过原生桥下载到 iOS 临时目录后播放，下载受原生桥的目标域名白名单和文件大小限制。各音源的登录、搜索、歌词和播放需要在 iPhone 上验证。

汽水音乐支持抖音扫码登录。现有汽水接口未返回可用音频时，播放器会按曲目 ID 尝试公开网页接口，使用其提供的未加密音频或试听片段。

旧版 iOS 会话未记录 API 地址。升级后首次使用外部 API 时需要重新登录，各地址的会话会单独保存。

要为新安装的应用预设内置模式，可在本地构建时设置 `VITE_IOS_NATIVE_SOURCES=true`，或在 Actions 的 **Variables** 中设置 `IOS_NATIVE_SOURCES=true`。Web 路径默认使用 `https://api-enhanced-eosin-one.vercel.app` 作为网易云后端，可用 `IOS_NETEASE_API_BASE` 覆盖，或用 `IOS_KUGOU_API_BASE`、`IOS_QQ_API_BASE` 接入对应的自托管服务。也可在应用内配置 HTTPS Navidrome。需要 Folia 的歌词代理时，把 `IOS_LYRIC_PROXY_BASE` 设为部署 `/api/lyric-proxy` 的 HTTPS 站点根地址。服务端需允许来自应用 WebView 的跨域请求。这些地址会编进前端包，凭据应在运行时登录时输入。

这个版本提供 iOS 工程和 IPA 构建。原生后台播放、锁屏切歌和本地曲库属于后续移植范围，各音源的登录、播放和歌词同步需要在 iPhone 上验收。
