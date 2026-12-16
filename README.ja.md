# X/Twitter メディア一括ダウンローダー

[English](README.md) | [简体中文](README.zh-CN.md) | **日本語**

**X (`x.com`)** および **Twitter (`twitter.com`)** のポストにワンクリックのダウンロードボタンを追加し、高画質の画像・動画・GIF を簡単に保存できるユーザースクリプトです。PC ブラウザはもちろん、iPhone/iPad（Safari）や Android にも対応しています。

> **最新の `x.com` に対応済み（`v1.5.3`）：** X の新しい Web フロントエンド構造とメディア配信方式に合わせて全面的に修正し、ダウンロードボタンの表示、複数枚画像、4K 動画、GIF、ダークモード、ブックマーク同期、設定画面が正常に動作するようになりました。

---

## 主な機能

- **ワンクリックでオリジナル画質を保存**：ポストのアクションバーや全画面メディアビューアーから、オリジナル解像度の画像・最高ビットレートの MP4 動画（最大 4K）・GIF を直接ダウンロードできます。
- **モバイル向け ZIP 一括保存（iOS / Android）**：スマホ環境で複数メディアを含むポストをダウンロードする際、自動で 1 つの `.zip` ファイルにまとめて一括保存します。
- **引用ポストのメディア除外**：メインのポストに添付されたメディアのみを抽出し、引用ポスト（Quote Post）内の画像や動画が誤って混ざるのを防ぎます。
- **ファイル名・日時フォーマットの自由なカスタマイズ**：`{userId}`、`{userName}`、`{postId}`、`{postTime}`、`{mediaType}`、`{index}` 変数と任意の `dayjs` 日時形式で保存名を自由に設定できます。
- **ダウンロード履歴管理＆ブックマーク同期**：IndexedDB によるローカル履歴保存（JSON エクスポート／インポート対応）に加え、X のブックマーク機能を使った端末間のオンライン同期にも対応しています。
- **ライト／ダークモード自動追従**：X のテーマ設定（ライト／ダーク／システム連動）に自動で合わせます。

---

## インストール方法

1. お使いのブラウザにユーザースクリプト管理拡張機能をインストールします：
   - **PC（Chrome / Edge / Firefox / Brave / Safari）**：[Tampermonkey](https://www.tampermonkey.net/) または [Violentmonkey](https://violentmonkey.github.io/)
   - **iOS / iPadOS（Safari）**：[Userscripts](https://apps.apple.com/app/userscripts/id1463298887) または [Stay](https://apps.apple.com/app/stay-for-safari/id1591620171)
   - **Android**：Firefox / Edge / Kiwi Browser ＋ Tampermonkey または Violentmonkey
2. [`one-click-x-download.js`](https://raw.githubusercontent.com/livingfree2023/one-click-x-download/main/one-click-x-download.js) をインストールします：
   - 上記の Raw リンクからユーザースクリプトマネージャーへインポートするか、新規スクリプトを作成して `one-click-x-download.js` の内容を貼り付けて保存してください。
3. `https://x.com` を再読み込みすると、画像・動画・GIF を含むポストの共有ボタン横にダウンロードアイコンが表示されます。

---

## 使い方と設定

- **ダウンロード**：ポスト下部のダウンロードアイコンをクリック／タップします。処理中はスピナーが表示され、完了すると青いチェックマークに変わります。
- **設定画面を開く**（いずれかの方法）：
  - ポスト上のダウンロードボタンを **右クリック** する；
  - ユーザースクリプトマネージャーの拡張機能メニューから **⚙️ メディアダウンローダー設定** を選ぶ；
  - `x.com/settings` を開き、**メディアダウンローダー設定** をクリックする。

### 設定項目一覧

| 設定項目 | デフォルト値 | 説明 |
| :--- | :--- | :--- |
| **ファイル名のフォーマット** | `{userId}-{postId}-{mediaType}{index}` | `{userId}`、`{userName}`、`{postId}`、`{postTime}`、`{mediaType}`、`{index}` が使用可能 |
| **日時のフォーマット** | `YYYYMMDD_HHmmss` | 有効な [Day.js フォーマット文字列](https://day.js.org/docs/en/display/format) を指定可能 |
| **ブックマーク履歴同期** | オフ | X のブックマークを利用してダウンロード済み状態をオンライン同期 |
| **iOS 旧仕様 Data URL モード** | オフ | 古い iOS Safari で Blob ダウンロードが動作しない場合に Data URL 形式を強制 |
| **履歴のエクスポート／インポート** | — | ローカルのダウンロード履歴を `.json` ファイルとしてバックアップ・復元 |

---

## クレジット・原作者への謝辞

本リポジトリは **Azuki** 氏によって制作されたオリジナルスクリプトをベースにした修正・メンテナンス版です：

- **原作者**：[Azuki (@Azuki_0147)](https://x.com/Azuki_0147)（[GreasyFork プロフィール](https://greasyfork.org/users/1441951)）
- **オリジナルスクリプト**：[X/Twitter メディア一括ダウンローダー（iPhone/Android 対応）](https://greasyfork.org/scripts/528890)（v1.5.2・MIT ライセンス）

基本設計、モバイル向け ZIP 集約機能、設定モーダルおよびブックマーク同期のアイデアはすべて原作者 Azuki 氏によるものです。

---

## ライセンス

[MIT License](LICENSE) の下で公開されています。
