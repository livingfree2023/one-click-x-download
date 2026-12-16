# X/Twitter 媒体一键批量下载器

[English](README.md) | **简体中文** | [日本語](README.ja.md)

一款为 **X (`x.com`)** 和 **Twitter (`twitter.com`)** 帖子添加一键下载按钮的用户脚本，支持直接保存原图、高清视频和 GIF，完整兼容桌面浏览器、iPhone/iPad (Safari) 和 Android 设备。

> **已适配新版 `x.com`（`v1.5.3`）：** 针对 X 全新网页端架构与媒体加载链路进行了全面修复，恢复下载按钮显示、多图轮播下载、4K 视频、GIF、深色模式、书签历史同步与设置面板功能。

---

## 功能亮点

- **一键下载原画质媒体**：直接在帖子操作栏或全屏媒体查看器中下载原图、最高码率 MP4 视频（最高支持 4K）及 GIF。
- **移动端多图 ZIP 打包（iOS / Android）**：在手机端下载包含多个媒体的帖子时，自动打包为单个 `.zip` 文件，一键保存更省心。
- **引用推文精准隔离**：仅下载当前主帖的媒体内容，不会误将内嵌引用推文（Quote Post）的图片或视频混入下载列表。
- **自定义文件名与日期格式**：支持使用 `{userId}`、`{userName}`、`{postId}`、`{postTime}`、`{mediaType}`、`{index}` 变量以及任意 `dayjs` 时间格式自定义保存名称。
- **本地下载记录与书签跨设备同步**：自动在本地 IndexedDB 记录已下载帖子（支持 JSON 导出/导入），并可选启用 X 书签功能实现跨设备下载状态同步。
- **自动适配浅色 / 深色模式**：自动跟随 X 当前主题（浅色、深色或系统偏好）。

---

## 安装指南

1. 在浏览器中安装用户脚本管理器：
   - **桌面端（Chrome / Edge / Firefox / Brave / Safari）**：[Tampermonkey（油猴）](https://www.tampermonkey.net/) 或 [Violentmonkey（暴力猴）](https://violentmonkey.github.io/)
   - **iOS / iPadOS（Safari）**：[Userscripts](https://apps.apple.com/app/userscripts/id1463298887) 或 [Stay](https://apps.apple.com/app/stay-for-safari/id1591620171)
   - **Android**：Firefox / Edge / Kiwi Browser 配合 Tampermonkey 或 Violentmonkey
2. 安装 [`one-click-x-download.js`](https://raw.githubusercontent.com/livingfree2023/one-click-x-download/main/one-click-x-download.js)：
   - 打开上方原始脚本链接导入脚本管理器（或新建脚本并粘贴 `one-click-x-download.js` 的完整内容）。
3. 刷新 `https://x.com` — 所有包含图片、视频或 GIF 的帖子分享按钮旁都会出现下载图标。

---

## 使用与设置

- **下载媒体**：点击帖子操作栏中的下载图标，下载中会显示旋转动画，完成后图标变为蓝色对勾。
- **打开设置面板**（任选其一）：
  - **右键点击**任意帖子上的下载按钮；
  - 点击浏览器扩展栏中脚本管理器菜单里的 **⚙️ Media Downloader Settings**；
  - 访问 `x.com/settings` 页面并点击 **Media Downloader Settings**。

### 可配置选项

| 设置项 | 默认值 | 说明 |
| :--- | :--- | :--- |
| **文件名格式** | `{userId}-{postId}-{mediaType}{index}` | 支持 `{userId}`、`{userName}`、`{postId}`、`{postTime}`、`{mediaType}`、`{index}` |
| **日期/时间格式** | `YYYYMMDD_HHmmss` | 支持任意有效的 [Day.js 格式字符串](https://day.js.org/docs/en/display/format) |
| **书签历史同步** | 关闭 | 开启后利用 X 书签检测并标记已下载帖子，便于跨设备同步 |
| **iOS 旧版 Data URL 模式** | 关闭 | 如旧版 iOS Safari 无法通过 Blob 下载，可开启此项强制使用 Data URL |
| **导出 / 导入历史记录** | — | 将本地已下载帖子历史导出为 `.json` 备份或重新导入 |

---

## 致谢与原作者声明

本仓库基于 **Azuki** 原创的开源用户脚本进行维护与修复：

- **原作者**：[Azuki (@Azuki_0147)](https://x.com/Azuki_0147)（[GreasyFork 主页](https://greasyfork.org/users/1441951)）
- **原脚本**：[X/Twitter メディア一括ダウンローダー（iPhone/Android 対応） / One-Click X/Twitter Media Downloader (Android/iPhone support)](https://greasyfork.org/scripts/528890)（v1.5.2，MIT 协议）

脚本的原始创意、移动端 ZIP 打包流程、设置界面及书签同步设计均归功于原作者 Azuki。

---

## 开源协议

本项目基于 [MIT License](LICENSE) 开源。
