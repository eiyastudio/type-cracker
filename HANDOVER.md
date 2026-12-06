# Session Handover

- **Updated**: 2026-12-06 21:01
- **Branch**: `feat/egg-horde-rpg-battle` (uncommitted working changes branched from `master` at `a152f88`)
- **Running Services**: Vite dev server (`source ~/.zshrc && npm run dev`, `http://localhost:17850/`, task `task-1573`)

## 1. 到達点 (Completed)
- **アウトゲーム／インゲーム分離**:
  - `HubScreen.tsx`（拠点：ショップ・デッキ5枠・装備・宝箱・各種図鑑/設定）↔ `MainStage.tsx`（純粋バトル画面：上部メニューと商店を非表示）↔ 独立した「成績発表」モーダル（閉じると拠点へ帰還）を構築。
- **卵の大群＆パズドラ方式ターン制バトル**:
  - デフォルト10卵・複数ウェーブ編成（ちび大群 / 単体ボス / 混成 / ツイン）。
  - 1文字ごとに軽打（`isTap`）→ 単語完了で入力欄の枠サイズを変えずに `⚔️ 攻撃ターン！` へ移行 → 装備武器（未装備時は `✊ 素手`）とおとも達（最大5体・初期 `寝起きのババア` 編成済み）が順番に卵へ突撃 → 入力時間が基準超過時のみ生存卵が反撃。
  - 卵の破裂エフェクト（殻48片・衝撃波・3Dコイン/宝石・テキスト）は割れた卵の実座標から発生し、割れても他卵の再配列はしない。
  - `.main-stage` / `.medal-centerpiece` / `.word-box` を固定トラック CSS Grid に刷新し、レイアウトの上下ズレを解消。
- **Somen Architecture 全面準拠リファクタリング**:
  - `docs/specs/somen-architecture.md` を導入・`rule.md` へ組み込み、`src/core/`（`state.ts` / `commands.ts` / `effects.ts` / `fxHelpers.ts` / `battleTransition.ts` / `transitions.ts` / `store.ts`）へ状態管理・純粋遷移・明示的副作用を集約。
  - `source ~/.zshrc && npm run build` 成功（exit 0）。

## 2. 変更点 (Modified Files / Artifacts)
- **新規**: `docs/specs/somen-architecture.md`, `HANDOVER.md`, `src/core/*`, `src/components/HubScreen.tsx`, `src/data/equipment.ts`
- **更新**: `rule.md`, `docs/specs/architecture.md`, `docs/journal.md`, `src/hooks/useGameEngine.ts`, `src/App.tsx`, `src/components/MainStage.tsx`, `src/components/Modals.tsx`, `src/components/TradingCard.tsx`, `src/components/FloatingEffects.tsx`, `src/components/WebGpuCoinsCanvas.tsx`, `src/data/cards.ts`, `src/engine/gameMath.ts`, `src/types/game.ts`, `src/index.css`

## 3. 未解決・注意点 (Open Issues & Constraints)
- `feat/egg-horde-rpg-battle` 上の作業はまだ未コミット（動作確認後にコミットし、問題なければ `master` へマージして `origin/master` へプッシュ予定）。
- リモートリポジトリは `~/.ssh/config` の `Host github-eiyastudio` を使用する（`git@github-eiyastudio:eiyastudio/type-cracker.git`）。
- 技術制約：`npm` / `npx` / `node` 実行時は必ず `source ~/.zshrc &&` を先頭に付けること。Somen Architecture（Passive View + `src/core/` 単方向フロー）を厳守すること。

## 4. 次の具体的な1手目 (Next Action)
- ユーザーに `http://localhost:17850/` で新ブランチ（Somenリファクタ後）の動作・手触りを最終確認してもらい、OK が出たら `feat/egg-horde-rpg-battle` をコミット・`master` へマージ＆プッシュする（Vercel 自動デプロイ）。
