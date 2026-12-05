# Architecture Specification: 爆速タイプクリッカー (`type-cracker`)

## 1. 概要
Cookie Clicker のインフレ＆自動生産システムに、高速タイピング入力・卵割りギミック・3D演出を融合させた PCブラウザ / PWA ゲーム。
完全オフライン動作（`localStorage` 永続化）、広告ゼロ、外部通信ゼロで安全に遊べる。
- リポジトリ: `git@github-eiyastudio:eiyastudio/type-cracker.git`
- ローカル開発ポート: `17850`（[vite.config.ts](file:///Users/t-nagaoka/Workspace/eiya/type-clicker/vite.config.ts)）

## 2. ビジュアルテーマ・配色
- **宇宙・宗教テーマ（Cosmic / Sacred Dark）**:
  - 漆黒（`#06040d`）をベースに、青〜紫〜インディゴのグラデーション・オーラ・発光パーツで構成。
  - 背景の浮遊アイテムや UI カードも青〜紫基調に統一。

## 3. 画面レイアウト
- **上部 HUD（[MainStage.tsx](file:///Users/t-nagaoka/Workspace/eiya/type-clicker/src/components/MainStage.tsx)）**:
  - 視認性を高めた大きめの全所有コイン表示、コンボ倍率・ゲージ、設定／コレクション等のアクションボタン。
- **中央ステージ（卵エリア）**:
  - 卵本体（`/assets/egg-1.png`）＋ レアリティ別カラーフィルタ／オーラ。
  - **4段階のリアルなヒビ演出**: 既存のヒビ画像（`crack-1.png`・`crack-2.png`・`crack-3.png`）を `.egg-crack-mask-layer` 内で位置調整して段階的に重ね合わせ、Stage 4（75%以上）では強い発光＋小刻みな震え（`eggTremble`）で「もうすぐ割れる」緊迫感を演出。
  - **3D WebGPU 演出（[webgpuCoins.ts](file:///Users/t-nagaoka/Workspace/eiya/type-clicker/src/engine/webgpuCoins.ts) / [WebGpuCoinsCanvas.tsx](file:///Users/t-nagaoka/Workspace/eiya/type-clicker/src/components/WebGpuCoinsCanvas.tsx)）**:
    - 卵から飛び散る／空から降る 3D ゴールドコイン（24Kゴールド調・バンプマップによる立体星レリーフ・薄型小径サイズ）。WebGPU 非対応環境向け 2D Canvas フォールバック付き。
    - 宝石獲得時・空からの降下時のファセットカット 3D 宝石（発光・プリズム反射）。
  - **入力ガード**: 卵が割れて消えている間（報酬演出中 `justHatchedInfo !== null` およびセッション終了待ち `sessionEndingRef.current === true`）は、クリック・タイピングをともに無効化し、中央ボタンのカーソル／ホバー反応も抑止。
  - **localhost 検証用クリック**: `IS_LOCALHOST` 時のみ、卵クリックがタイピングと同等の進行（5クリックで確実に孵化）として機能する。
- **下部タイピングエリア**:
  - お題ジャンル切替、お題表示、ローマ字入力ガイド、次の期待キーヒント。
- **右パネル（[RightPanel.tsx](file:///Users/t-nagaoka/Workspace/eiya/type-clicker/src/components/RightPanel.tsx)）**:
  - ストア（アップグレード・施設・1/10/100まとめ買い）およびコレクション（宝石・カード・実績）。
- **モーダル群（[Modals.tsx](file:///Users/t-nagaoka/Workspace/eiya/type-clicker/src/components/Modals.tsx)）**:
  - **セッション成績（インターバル）モーダル**: セッション完了時にタイプ数・ミス数・KPS・最大コンボ・獲得コイン・獲得宝石・宝箱の鍵・宝石換算レート表を表示。
  - **設定／隠しオプション**: インターバル卵数（1 / 3 / 5 卵、デフォルト 3）の切り替えなど。

## 4. ゲームシステム
### 4.1 卵割り＆セッション（インターバル）システム（[useGameEngine.ts](file:///Users/t-nagaoka/Workspace/eiya/type-clicker/src/hooks/useGameEngine.ts)）
- ワード完了ごとに卵へダメージが入り、一定数で卵が割れて報酬（コイン・宝石・宝箱の鍵）をドロップ。
- セッションは **「割った卵の数」**（1 / 3 / 5 卵、デフォルト 3）で区切られ、最後の卵が割れた直後にインターバル成績画面へ遷移する（持ち越しなし・必ず卵が割れて終了）。

### 4.2 卵レアリティ（[eggs.ts](file:///Users/t-nagaoka/Workspace/eiya/type-clicker/src/data/eggs.ts)）
1. **普通の卵** (`normal`): 目標 5 ワード / コイン1倍 / 鍵率 22%
2. **白銀の卵** (`silver`): 目標 10 ワード / コイン2倍 / 宝石率 1.8倍 / 鍵率 48%
3. **黄金の卵** (`golden`): 目標 15 ワード / コイン4倍 / 宝石率 3.0倍 / 鍵率 78%
4. **虹の伝説卵** (`rainbow`): 目標 30 ワード / コイン8倍 / 宝石率 5.0倍 / 鍵率 100%

### 4.3 宝石システム（[gems.ts](file:///Users/t-nagaoka/Workspace/eiya/type-clicker/src/data/gems.ts) / [GemIcon.tsx](file:///Users/t-nagaoka/Workspace/eiya/type-clicker/src/components/GemIcon.tsx)）
N〜GOD まで全10種類の宝石が存在し、それぞれコイン換算価値（`coinValue`: 100〜50,000）と恒久生産ボーナス（`bonusPercent`: +2%〜+100%）を持つ。

### 4.4 ババア＆モンスターカード図鑑（[cards.ts](file:///Users/t-nagaoka/Workspace/eiya/type-clicker/src/data/cards.ts) / [TradingCard.tsx](file:///Users/t-nagaoka/Workspace/eiya/type-clicker/src/components/TradingCard.tsx)）
宝箱などから入手できるトレーディングカード（N / R / SR / SSR / UR、全12種類）。各カードは `ATK` / `SPD` / `bonusPercent`（+5%〜+120%）を持つ。
