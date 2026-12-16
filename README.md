# One-Click X/Twitter Media Downloader

**English** | [简体中文](README.zh-CN.md) | [日本語](README.ja.md)

A userscript that adds a one-click download button directly to posts on **X (`x.com`)** and **Twitter (`twitter.com`)** to save original-quality images, videos, and GIFs — with full support for desktop browsers, iPhone/iPad (Safari), and Android.

> **Updated for current `x.com` (`v1.5.3`):** Rebuilt for X's modern web interface and media delivery pipeline so download buttons, multi-image carousels, 4K videos, GIFs, dark mode, bookmark history sync, and settings work reliably again.

---

## Features

- **One-Click Original-Quality Downloads**: Download photos at full original resolution, highest-bitrate MP4 videos (up to 4K), and GIFs right from the post action bar or fullscreen media viewer.
- **Mobile Bulk ZIP Support (iOS & Android)**: Automatically bundles multi-media posts into a single `.zip` archive on mobile devices for effortless one-tap saving.
- **Quote-Post Isolation**: Downloads only the target post's own media without accidentally pulling in images or videos from embedded quoted posts.
- **Customizable Filenames & Date Formats**: Customize output filenames using `{userId}`, `{userName}`, `{postId}`, `{postTime}`, `{mediaType}`, and `{index}`, plus any `dayjs` date/time format.
- **Download History & Optional Bookmark Sync**: Tracks downloaded posts locally in IndexedDB (with JSON export/import) and optionally syncs download status across devices using X Bookmarks.
- **Automatic Light/Dark Mode**: Matches X's active theme (`light`, `dark`, or system preference).

---

## Installation

1. Install a userscript manager for your browser:
   - **Desktop (Chrome / Edge / Firefox / Brave / Safari)**: [Tampermonkey](https://www.tampermonkey.net/) or [Violentmonkey](https://violentmonkey.github.io/)
   - **iOS / iPadOS (Safari)**: [Userscripts](https://apps.apple.com/app/userscripts/id1463298887) or [Stay](https://apps.apple.com/app/stay-for-safari/id1591620171)
   - **Android**: Firefox / Edge / Kiwi Browser with Tampermonkey or Violentmonkey
2. Install [`one-click-x-download.js`](https://raw.githubusercontent.com/livingfree2023/one-click-x-download/main/one-click-x-download.js):
   - Open the raw script link above and import it into your userscript manager (or create a new userscript and paste the contents of `one-click-x-download.js`).
3. Reload `https://x.com` — a download icon will appear next to the Share button on any post containing images, videos, or GIFs.

---

## Usage & Settings

- **Download**: Click or tap the download icon in a post's action bar. The icon animates while downloading and turns blue with a checkmark when complete.
- **Open Settings**:
  - **Right-click** any download button on a post, or
  - Choose **⚙️ Media Downloader Settings** from your userscript manager's extension menu, or
  - Visit `x.com/settings` and select **Media Downloader Settings**.

### Configurable Options

| Setting | Default | Description |
| :--- | :--- | :--- |
| **Filename Format** | `{userId}-{postId}-{mediaType}{index}` | Supports `{userId}`, `{userName}`, `{postId}`, `{postTime}`, `{mediaType}`, `{index}` |
| **Date/Time Format** | `YYYYMMDD_HHmmss` | Any valid [Day.js format string](https://day.js.org/docs/en/display/format) |
| **Bookmark History Sync** | Off | Checks/bookmarks downloaded posts for cross-device history tracking |
| **iOS Legacy Data URL Mode** | Off | Forces Data URL downloads on iOS Safari if Blob downloads fail on older iOS versions |
| **Export / Import History** | — | Back up or restore your local downloaded-post history as `.json` |

---

## Credits & Attribution

This repository is a maintained fix based on the original userscript created by **Azuki**:

- **Original Author**: [Azuki (@Azuki_0147)](https://x.com/Azuki_0147) ([GreasyFork Profile](https://greasyfork.org/users/1441951))
- **Original Script**: [X/Twitter メディア一括ダウンローダー（iPhone/Android 対応） / One-Click X/Twitter Media Downloader (Android/iPhone support)](https://greasyfork.org/scripts/528890) (v1.5.2, MIT License)

All original credit for the concept, mobile ZIP workflow, settings UI, and bookmark sync design belongs to Azuki.

---

## License

Released under the [MIT License](LICENSE).
