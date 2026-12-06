# Project Rules (`type-cracker` / `type-clicker`)

このプロジェクトで作業するすべてのAIエージェント・開発者は、以下のルールを厳守すること。

## 1. 作業開始前の確認
- コードの計画・編集を行う前に、必ず以下を確認して最新の仕様と経緯を把握する：
  - `docs/specs/architecture.md`（現在のアーキテクチャ・仕様書）
  - `docs/specs/somen-architecture.md`（本プロジェクトの必須アーキテクチャ規約：Somen Architecture）
  - `docs/journals/journal-YYYY-MM-DD.md`（直近の作業日誌）

## 1.5 アーキテクチャ規約（Somen Architecture 準拠）
- **Passive View**: React コンポーネントはスナップショットの描画とコマンドの `dispatch` のみを行い、ビジネス状態（`useState`）やビジネスフロー（`useEffect`）を持たない。
- **Centralized Orchestration**: すべてのビジネスロジックと状態遷移は `src/core/` 配下の純粋な `transition(state, command)` と外部ストア（`useSyncExternalStore`）に集約する。
- **Explicit Effects**: サウンド再生・タイマー進行・セーブ等の副作用は、状態フラグ監視ではなく明示的な `AppEffect` として Effect Handler で実行する。

## 2. 仕様書の継続的更新（必須）
- 機能追加、UI/配色変更、ゲームバランス調整、状態管理・データ構造の変更を行った場合は、**同じ作業の中で必ず `docs/specs/architecture.md` を最新状態に書き換えること**。
- 実装と仕様書が乖離したまま作業を完了としない。

## 3. 作業日誌の記録（必須）
- 機能実装・バグ修正・リファクタリング・設定変更などの作業を完了するたびに、**必ず当日の日付ファイル `docs/journals/journal-YYYY-MM-DD.md` の先頭（または時系列順）に作業記録を追記すること**。
- 日誌には最低限以下を含める：
  - 日付・時刻
  - 変更内容の要約（ユーザーの意図・変更理由を含む）
  - 変更した主なファイルパス
  - 検証結果（`source ~/.zshrc && npm run build` の成否など）

## 4. 引き継ぎ手順（Handover Procedure）
フォルダ名の変更、別PCへの移行、または新しいチャットセッションへ作業を引き継ぐ際は、以下の手順を順に実施すること：

1. **ドキュメント同期**: `docs/specs/architecture.md` と当日の `docs/journals/journal-YYYY-MM-DD.md` を最新状態に更新する。
2. **ビルド検証**: `source ~/.zshrc && npm run build` を実行し、TypeScript（`tsc -b`）および Vite PWA ビルドがエラーなく通ることを確認する。
3. **Git コミット & プッシュ**:
   - リモート `origin`（`git@github-eiyastudio:eiyastudio/type-cracker.git`）へ変更をコミット・プッシュする。
4. **常駐プロセスの停止（フォルダ移動・リネーム時）**:
   - 稼働中の開発サーバー（`npm run dev` / ポート `17850`）を停止してからフォルダをリネーム・移動する。
5. **引き継ぎプロンプトの生成**:
   - 次のセッションで最初に読み込むべきファイル（`rule.md`、`docs/specs/architecture.md`、直近の `docs/journals/journal-YYYY-MM-DD.md`）と、現在の状態・次のアクションを明記した引き継ぎサマリーを提示する。

## 5. 技術・運用ルール
- `npm` / `npx` / `node` コマンドを実行する際は `source ~/.zshrc &&` を先頭に付ける。
- ワークスペース直下や `src/` 内に一時ファイル・テストスクリプトを残さない。
- `tsconfig.json` の strict 設定（`noUnusedLocals` / `noUnusedParameters`）を常に満たすこと。
