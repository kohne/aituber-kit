# フォークからの取り込み一覧

tegnike/aituber-kit のフォーク（2026-12-17 時点で 216 件）のうち、本家にまだ入っていない変更を確認し、local-patches（b068ccd、本家 v2.82.0 合わせ込み済み）を土台に取り込んだ記録です。

- 取り込み先ブランチ: `claude/fork-picks`
- 各コミットは `git cherry-pick -x` で取り込み、元の作者を残しています（コミット本文に元コミットの番号があります）。
- フォークは本家と同じライセンスを引き継いでいます。別ライセンスのコードが混ざるものは対象外にしました。
- 確認: 依存パッケージを入れていないため、ビルド・型チェック・jest は未実施です。変更ファイルの構文チェックと、`speechSegmenter` のテストを簡易ランナーで流す確認（40 件すべて通過）だけ行いました。

## 取り込んだもの

| 出どころ（フォーク / 元コミット） | 内容 | 理由 |
| --- | --- | --- |
| ZapoVerde/aituber-kit `7f17b5b4` | `<Html lang>` を `NEXT_PUBLIC_SELECT_LANGUAGE` から決める（既定は ja） | 常に固定の lang だったのを、設定言語に合わせる小さな修正 |
| mouriman2/aituber-kit `fed16286` | 外部連携（WebSocket）で受け取ったテキスト先頭の `[motion:xxx]` をモーション指定として扱う | 内蔵 AI 経路と同じ書式を外部連携でも使えるようにする。外部連携モードを使う構成で役立つ |
| calces-jiro/aituber-kit `4cc12f45` | `NEXT_PUBLIC_INITIAL_SPEECH_TIMEOUT=0`（無制限）が 5 秒に置き換わる不具合を直す | 本家は `parseFloat(...) \|\| 5.0` のため 0 が指定できない |
| moritanian/aituber-kit `24879fd0` | `/api/save-chat-log` が `ServerSecretAccessDenied`（403）を返したら、以後の自動保存を止める（テスト 2 件つき） | アクセス制限時に保存エラーが繰り返し出るのを防ぐ。本家の save-chat-log はこのエラーを返す設定になっている |
| moritanian/aituber-kit `43aad68c` | `AITUBERKIT_ALLOWED_DEV_ORIGINS`（カンマ区切り）を Next.js の `allowedDevOrigins` に渡す | 別ホストから開発サーバーへつなぐときの警告・拒否を環境変数で回避できる。未設定なら挙動は変わらない |
| moritanian/aituber-kit `2c63bf3d` | チャットログの各メッセージ部品を `React.memo` で包み、変わっていない行を再描画しない | 見た目は変えずに長いログでの描画負荷を下げる |
| moritanian/aituber-kit `bb686a50`（一部） | AI の返答に含まれる Markdown の参照リンク `([label](url))` を読み上げから外し、文中リンクはラベルだけ読む（表示はそのまま） | Web 検索つきモデルで URL を読み上げてしまうのを防ぐ。フォーク独自の「ログ再生ボタン」に依存する部分は外した |

## 見送ったもの

| 出どころ（フォーク / 元コミット） | 内容 | 見送った理由 |
| --- | --- | --- |
| calces-jiro `17c694f1` | 常時マイクでの発話の切れ目修正 | 完了判定に `chatProcessing` を加えるため、外部連携モードで発話中のまま止まるおそれがある |
| calces-jiro `c96f4fdf` `6de8979c` `dea49b41` | Claude 5 系モデル対応 | 本家の AI SDK 更新で対応済み。差分の挙動は依存なしでは確かめられない |
| calces-jiro `31428714` | マイク状態のバッジ表示 | UI の変更のため |
| calces-jiro `dcbf6227` `85734b41` | 設定のサーバー保存、外部ブリッジ | 規模が大きく、他の独自変更に依存する |
| moritanian `20ff6db1` `e0ba64f4` `451e3720` `236828e0` | 発話なしモーション、ログ描画の高速化、履歴の切り詰め、サービスごとのモデル記憶 | フォーク独自の変更に依存して衝突し、単独で取り込めない |
| moritanian（Gemini Live、ChatGPT サインイン、ジェスチャー等） | 大型の新機能 | 規模が大きく相互依存しており、検証できない |
| moritanian `1dd2b74c` | 音声エンジン再読み込みの修正 | 日本語以外の言語設定でのみ効くため |
| matkaparka `69e63888` | VRMA の親指ボーン名修正 | フォーク独自のモーションファイルにだけ関係する |
| krockworks `0d482711` ほか | Live2D の iOS 口パク、独自キャラクター素材 | 本家にない口パク変更が前提。素材はフォーク独自 |
| koiusa / kaken17 `83dfb5d8` `9328fc18` | T ポーズのちらつき対策 | 本家側で待機モーション読み込みまで表示しない対策が入っている |
| hitoshinoda `7c4688f3` | カスタム API 本文のフォールバック | 本家の custom.ts で同等の処理がある |
| uwaguchi `0d3396bd` | temperature の扱い | 古い変更で、本家の AI SDK 更新と重なる |
| GenerativeAgents `808a5afb` | 画面キャプチャ停止、API 更新 | 本家で対応済み |
| tiltmeter-dev `8389e97e`、23821 `497d5bbc` | Groq 既定モデル、Cartesia モデル変更 | 本家でモデル一覧を更新済み |
| tk-zzz `d660d9e0` | Vertex AI 経由の Anthropic | 新しいパッケージ（`@ai-sdk/google-vertex`）の追加が必要 |
| 各社の AI プロバイダー追加（Nodecode、Morse、CloudGPU、Runcrate、Cheaper Inference、Opper） | 特定サービスの追加 | 宣伝目的の追加で、使う予定がない |
| ZapoVerde（OpenCode ヘッダー、Vercel Analytics 除去） | 特定サービス向けの調整 | 特定サービス専用のため |
| onfi `aituber-kit-1` | 旧版を MIT として保守するブランチ | ライセンスの扱いに問題があるため除外 |
| lincleejun、sontv6666、okugauchi、RimgO、taka302、mouriman2（Electron）、fsinbad、yaslow37、hayasaki、takuya-takeda88 ほか | 独自キャラクター、独自連携、モーションキャプチャ、ワークフロー、素材 | 各フォーク独自の用途向け |
| tk-zzz、prowlee、nustaro74、tkrnkym、goemonwanwan、Sunnyshineshow ほかの main | 本家 develop のまとめコミット | 本家に既に入っている |
| dependabot ブランチ、ドキュメントだけのフォーク | 依存更新、文書 | パッケージ更新は許可制のため／内容が文書のみ |
