# 作業日誌 (Work Journal)

新しい作業は上に追記するか、時系列で管理する。

---

## 2026-12-06
### 動作確認・レイアウト微調整＆`master` マージ準備
- **内容**:
  - `http://localhost:17850/` にて Somen Architecture リファクタリング後の拠点画面（[HubScreen.tsx](file:///Users/t-nagaoka/Workspace/eiya/type-clicker/src/components/HubScreen.tsx)）・バトル画面（[MainStage.tsx](file:///Users/t-nagaoka/Workspace/eiya/type-clicker/src/components/MainStage.tsx)）・ターン制タイピング攻撃・おとも回復・各種モーダルの動作を実ブラウザで確認（コンソールエラー・ネットワークエラー 0 件）。
  - 確認時に見つかった卵ステータス表記（`HP ... · 防 ...`）の2行折り返しと、`720px` 以下狭幅時のステージ行高さ見切れを [index.css](file:///Users/t-nagaoka/Workspace/eiya/type-clicker/src/index.css) で修正。
- **変更ファイル**: `src/index.css`, `docs/journal.md`
- **検証**: `source ~/.zshrc && npm run build` 成功

### 引き継ぎ準備（仕様書同期＆`HANDOVER.md` 作成）
- **内容**:
  - [architecture.md](file:///Users/t-nagaoka/Workspace/eiya/type-clicker/docs/specs/architecture.md) の古い記載（3卵表記・自動間隔表記）を最新の10卵ターン制仕様へ同期し、引き継ぎ書 [HANDOVER.md](file:///Users/t-nagaoka/Workspace/eiya/type-clicker/HANDOVER.md) を作成。

### Somen Architecture 全面導入リファクタリング
- **内容**:
  - `docs/specs/somen-architecture.md` をプロジェクトへ導入し、[rule.md](file:///Users/t-nagaoka/Workspace/eiya/type-clicker/rule.md) に Somen 準拠規約を追記。
  - 約1,650行あった `useGameEngine.ts`（`useState`/`useRef`/`useEffect` の二重管理・タイマー連鎖）を解体し、`src/core/`（`state.ts` / `commands.ts` / `effects.ts` / `fxHelpers.ts` / `battleTransition.ts` / `transitions.ts` / `store.ts`）へ完全移行。`useSyncExternalStore`＋純粋 `transition(state, command)`＋明示的 `AppEffect` による単方向フローへ刷新し、`useGameEngine.ts` は約90行の薄い Passive View アダプタへ整理。
- **変更ファイル**: `docs/specs/somen-architecture.md`, `rule.md`, `src/core/*`, `src/hooks/useGameEngine.ts`, `docs/specs/architecture.md`
- **検証**: `source ~/.zshrc && npm run build` 成功

### パズドラ方式のターン制バトル＋装備武器の突撃演出＋初期おとも追加
- **内容**:
  - `.main-stage` を `flex`（`space-between`）から厳密な固定行 `CSS Grid`（`76px minmax(0, 1fr) 216px`）へ、`.medal-centerpiece` も2行グリッド（`minmax(0, 1fr) 114px`）へ刷新し、`index.css` 内の重複定義を整理。単語の日本語/英語切替やターン遷移時に他の要素が1pxもズレないよう根本修正。
  - 攻撃ターン・敵反撃・Victory中に下部入力パネル（`.typing-stage` / `.word-box`）を差し替えず同一サイズ・高さのまま中身のみ切り替えるように修正。
  - タイピング中の視線分散を防ぐため、ランダム間隔の自動攻撃を廃止し **ターン制（1文字ごとに軽打 → 単語完了で攻撃ターン突入・新単語待ち → 装備武器＆全おともが順番に卵へ突撃 → 入力時間が遅かった場合のみ敵反撃 → 次の単語）** へ刷新。
  - おとも5枠の隣に **装備武器（未装備時は `✊ 素手`）** のスロットを配置し、武器自身が卵へ飛んで攻撃を視覚化。初期状態から `寝起きのババア` を1体所持・編成済みに設定。
- **変更ファイル**: `src/hooks/useGameEngine.ts`, `src/App.tsx`, `src/components/MainStage.tsx`, `src/index.css`, `docs/specs/architecture.md`
- **検証**: `source ~/.zshrc && npm run build` 成功

### 卵破裂エフェクト（殻破片・衝撃波・3Dコイン/宝石・テキスト）の発生位置を実際の卵位置へ修正
- **内容**:
  - 卵が割れた時の殻破片（`shellShards`）・衝撃波（`.hatch-shockwave`）・飛び散る3Dコイン・3D宝石・`🥚💥` フローティングテキストが画面中央固定で発生していた問題を修正。割れた卵の実座標（`[data-egg-id] .horde-egg-visual` の `getBoundingClientRect()`）を `originX` / `originY` として渡し、割れた卵の真上から発生するように変更。
- **変更ファイル**: `src/types/game.ts`, `src/hooks/useGameEngine.ts`, `src/components/MainStage.tsx`, `src/components/WebGpuCoinsCanvas.tsx`, `src/App.tsx`, `src/index.css`
- **検証**: `source ~/.zshrc && npm run build` 成功

## 2026-12-05
### 卵の大群RPGバトル＆ミニオン強化＆Diablo風装備システム実装（`feat/egg-horde-rpg-battle`）
- **内容**:
  - アウトゲーム（開始時・帰還後共通の **拠点画面** `HubScreen.tsx`）とインゲーム（**バトル画面**）を明確に分離。バトル中は上部メニューボタンおよびババア商店を非表示にして戦闘へ集中できるようにし、成績発表モーダルは鍵UIを外した純粋な結果画面として独立（閉じると拠点へ帰還）。
  - おともカードデッキを最大3枚から **5枚** へ拡張し、未所持時でも5スロットを空きスロットとして常時表示。スロットや上部ナビからデッキの入れ替え・編成ができるよう改善し、カードの自動攻撃間隔も `4.5〜7.5秒` へ緩和。
  - 最終卵撃破後に約2.8秒の `VICTORY!!` 余韻＆紙吹雪演出（その間は下部入力欄を非表示）を追加し、バトル画面のミニオンカードおよび図鑑・宝箱カードを大幅に拡大。
  - 1セッションの目標卵数を3卵から10卵（設定で5/10/15卵）へ引き上げ、複数ウェーブ制（ちび4〜5体大群 / 強敵ボス1体 / 混成3体 / ツイン2体）で変化がつくよう `spawnEggHorde` を強化。
  - 卵が割れても残りの卵を再配列せず元のスロット位置を維持（撃破済みスロットにそのまま `🗝️` / `💎` / `🪙` の獲得報酬を表示）するよう修正。
  - ミニオン（ババア等）の攻撃時、対象となる卵の実座標まで直接ダッシュ移動して体当たりしてから戻る `minionDashToEgg` アニメーションを実装。
  - ミニオン（ババア等）の自動攻撃間隔を `800ms〜1800ms` から `2200ms〜4200ms` に緩和（1撃の威力も少し上げてテンポを改善）。
  - ダメージ数値の表示位置を攻撃対象の卵（`[data-egg-id]`）の真上およびプレイヤーHPバー上へ正確に合わせ、フォントサイズも見やすいサイズ（`1.35rem〜2.25rem`）へ調整。
  - Diablo風のダメージ数値ポップ演出（`is-damage` / `is-crit` / `is-enemy-hit` の `diablo-pop` アニメーション）を敵・味方双方の命中時に表示するよう実装。
  - 卵撃破時の確定HP回復を廃止し、回復特性（`treasure`）のおともカードによる条件付き回復（**5連続成功入力でHP回復＋10文字クールダウン**、ミスで連続数リセット、アイコン上に `💚x/5` / `⏳x` 表示）へ変更。
  - ミニオン自動攻撃時にミニオンが大きく跳躍し、対象の卵へ衝撃波＆特性ヒットエフェクト（`minion-hit-fx`）を発生。卵の攻撃時突進（`eggLunge`）も手前へ大きく迫りつつズームする演出（`420ms`）へ強化。
  - 敵の卵のステータス位置を上揃え（`align-items: stretch` + `margin-top: auto`）で水平に統一し、攻撃クールダウンゲージを非表示化。
  - 卵のステータス・HPゲージを卵の上側へ移動し、攻撃時の突進アニメ（`eggLunge`）および脈動は卵ビジュアル本体のみ動くよう修正。
  - 中央ステージ上部の卵レアリティ／カウンタ帯を排除（HUDへ最小バッジ統合）し、`.medal-arena` の幅260px制限を解除して戦闘画面を画面目一杯に拡大。
  - 卵の周囲の枠・背景ボックスを削除し、初期ドラクエのように横一列（`flex-wrap: nowrap`）に並ぶよう調整。
  - `master` から検証用新ブランチ `feat/egg-horde-rpg-battle` を分岐し、卵の大群（大小サイズ・HP/DEF/SPD/ATK・弱点・定期攻撃）、プレイヤーHP（ガードブレイク回復方式）、ワード完了時のスピード/ノーミス/コンボ連動ダメージ計算を実装。
  - ミニオンカード（最大3体のおとも編成＋自動援護攻撃＋重複カードとコインでのレベルアップ）を実装。
  - 宝箱およびボス卵からドロップするDiablo風ランダム装備（武器・防具・お守り）の装備・コイン分解モーダルを実装。
- **変更ファイル**: `src/types/game.ts`, `src/data/cards.ts`, `src/data/equipment.ts`, `src/engine/gameMath.ts`, `src/hooks/useGameEngine.ts`, `src/components/MainStage.tsx`, `src/components/Modals.tsx`, `src/components/TradingCard.tsx`, `src/App.tsx`, `src/index.css`, `docs/specs/architecture.md`
- **検証**: `source ~/.zshrc && npm run build` 成功

### トレーディングカード5種類追加（全12種類へ拡張）
- **内容**:
  - お子さん向けにコレクションの楽しさを広げるため、新規カードイラスト5枚を生成・追加（`キーボード踏みネコ` [N]、`爆走スケボーババア` [R]、`アメジスト・タマゴゴーレム` [R]、`銀河DJババア` [SR]、`星屑のフェニックス` [SSR]）。
- **変更ファイル**: `src/data/cards.ts`, `public/assets/monster-cat.png`, `public/assets/babaa-skate.png`, `public/assets/monster-golem.png`, `public/assets/babaa-dj.png`, `public/assets/monster-phoenix.png`, `docs/specs/architecture.md`
- **検証**: `source ~/.zshrc && npm run build` 成功

### ルール整備・仕様書更新・作業日誌導入
- **内容**:
  - プロジェクトの継続的運用ルールとして [rule.md](file:///Users/t-nagaoka/Workspace/eiya/type-clicker/rule.md) を新設（変更ごとの仕様更新・日誌記録・引き継ぎ手順・ビルド検証を定義）。
  - [docs/specs/architecture.md](file:///Users/t-nagaoka/Workspace/eiya/type-clicker/docs/specs/architecture.md) を初期版から現在の実装仕様へ全面更新。
  - リモートリポジトリ `git@github-eiyastudio:eiyastudio/type-cracker.git` へのプッシュ設定・初回プッシュ。

### 3Dコインの質感・サイズ・厚み改善
- **内容**:
  - コインが銅色・安っぽく大きく厚すぎた問題を解消するため、24Kゴールド調の色味・立体星ベベルのバンプマップ法線計算・薄いメッシュ（`halfThick: 0.18 -> 0.065`）・小さいスケール（`21 -> 11` / `19 -> 10`）へ修正。2D Canvas フォールバックも同様に金配色・薄型化。
- **変更ファイル**: `src/engine/webgpuCoins.ts`, `src/components/WebGpuCoinsCanvas.tsx`
- **検証**: `source ~/.zshrc && npm run build` 成功

### 卵の4段階ヒビ重ね演出＆空白時の入力ガード
- **内容**:
  - 卵のヒビが1段階しか見えない問題に対し、既存の高精細ヒビ画像（`crack-2.png` → `crack-3.png` → `crack-1.png` → 回転・反転重ね＋発光＋`eggTremble`震え）を4段階で重ねて表示するよう修正。
  - 卵が割れて画面から消えている間（報酬演出中・セッション終了待ち中）はクリックおよびタイピングを無効化。
- **変更ファイル**: `src/components/MainStage.tsx`, `src/index.css`, `src/hooks/useGameEngine.ts`
- **検証**: `source ~/.zshrc && npm run build` 成功

### セッション（インターバル）仕様改善・宇宙/宗教テーマ刷新・宝石発光
- **内容**:
  - セッション区切りをワード数/クリック数ベースから「卵の孵化数（1/3/5卵、デフォルト3、持ち越しなし）」へ変更し、必ず卵が割れて成績モーダルが開くように修正。
  - セッション成績画面にタイプ数・獲得コイン・宝石コイン換算レート表を追加。
  - 全体の配色を茶色基調から黒ベース＋青〜紫の宇宙・宗教テーマへ刷新し、宝石マテリアルを発光仕様へ改善。
  - 卵クリック（localhost検証用）をタイピングと同等のセッション進行扱いに統一し、上部HUDの所持コイン表示を視認性向上。

---

## 2026-11-29 〜 2026-12-04（初期〜主要機能実装）
- `6a65cb0`: Type Clicker PWA 初期構築（タイピングエンジン、せんべい進化、ババア施設・アップグレード、レア演出）。
- `c1da3f6`: 卵システム、リアルヒビ画像、ゴールドコイン・宝石、ババア／モンスターカード実装。
- `9e499a3`: WebGPU 3Dコイン・宝石描画、卵レアリティ、宝箱・鍵システム、1画面完結レイアウト導入。
