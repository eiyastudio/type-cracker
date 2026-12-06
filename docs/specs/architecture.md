# Architecture Specification: 爆速タイプクリッカー (`type-cracker`)

## 1. 概要
Cookie Clicker のインフレ＆自動生産システムに、高速タイピング入力・卵割りギミック・3D演出を融合させた PCブラウザ / PWA ゲーム。
完全オフライン動作（`localStorage` 永続化）、広告ゼロ、外部通信ゼロで安全に遊べる。
- リポジトリ: `git@github-eiyastudio:eiyastudio/type-cracker.git`
- ローカル開発ポート: `17850`（[vite.config.ts](file:///Users/t-nagaoka/Workspace/eiya/type-clicker/vite.config.ts)）
- **アーキテクチャ規約**: [somen-architecture.md](file:///Users/t-nagaoka/Workspace/eiya/type-clicker/docs/specs/somen-architecture.md)（Somen Architecture）に完全準拠：
  - `src/core/state.ts`（`AppSnapshot`: `game` / `battle` / `fx`）
  - `src/core/commands.ts`（型付きコマンド `AppCommand`）
  - `src/core/transitions.ts` & `src/core/battleTransition.ts`（純粋状態遷移 `transition(snap, cmd)`）
  - `src/core/effects.ts`（明示的副作用ハンドラ `executeEffects`）
  - `src/core/store.ts`（`useSyncExternalStore` 外部ストア＋100msループ/自動セーブ）
  - `src/hooks/useGameEngine.ts` & UIコンポーネント（Passive View）

## 2. ビジュアルテーマ・配色
- **宇宙・宗教テーマ（Cosmic / Sacred Dark）**:
  - 漆黒（`#06040d`）をベースに、青〜紫〜インディゴのグラデーション・オーラ・発光パーツで構成。
  - 背景の浮遊アイテムや UI カードも青〜紫基調に統一。

## 3. 画面構成（拠点アウトゲーム ↔ バトルインゲーム ↔ 成績発表）
- **拠点（アウトゲーム画面：[HubScreen.tsx](file:///Users/t-nagaoka/Workspace/eiya/type-clicker/src/components/HubScreen.tsx)）**:
  - 開始時および成績発表を閉じた後の共通画面。
  - 上部ナビのアウトゲームメニュー（宝箱・装備・デッキ＆図鑑・宝石図鑑・実績・統計・転生・設定）と右側の **ババア商店（[RightPanel.tsx](file:///Users/t-nagaoka/Workspace/eiya/type-clicker/src/components/RightPanel.tsx)）** はすべて拠点のみに配置。
  - 現在のデッキ5枠・装備・鍵を確認＆調整して **「⚔️ バトルへ出発！」** で出撃する。
- **バトル画面（インゲーム：[MainStage.tsx](file:///Users/t-nagaoka/Workspace/eiya/type-clicker/src/components/MainStage.tsx)）**:
  - バトル中は上部メニューやショップをすべて非表示にし、画面全体を使って「卵の大群＋おとも5枠＋タイピング」に集中する。
- **成績発表モーダル（[Modals.tsx](file:///Users/t-nagaoka/Workspace/eiya/type-clicker/src/components/Modals.tsx)）**:
  - Victory余韻後に独立して開く純粋な成績画面（鍵・宝箱UIは持たず、`🏠 拠点へ戻る` で拠点に帰還する）。

## 4. ゲームシステム
### 4.1 卵割り＆セッションシステム（[battleTransition.ts](file:///Users/t-nagaoka/Workspace/eiya/type-clicker/src/core/battleTransition.ts)）
- セッションは **「割った卵の数」**（設定で 5 / 10 / 15 卵、デフォルト **10卵**）で区切られ、複数ウェーブを突破して最後の卵が割れた後、Victory余韻（紙吹雪・2.8秒）を経て独立した成績発表画面へ遷移する（持ち越しなし）。

### 4.2 卵レアリティ（[eggs.ts](file:///Users/t-nagaoka/Workspace/eiya/type-clicker/src/data/eggs.ts)）
1. **普通の卵** (`normal`): 目標 5 ワード / コイン1倍 / 鍵率 22%
2. **白銀の卵** (`silver`): 目標 10 ワード / コイン2倍 / 宝石率 1.8倍 / 鍵率 48%
3. **黄金の卵** (`golden`): 目標 15 ワード / コイン4倍 / 宝石率 3.0倍 / 鍵率 78%
4. **虹の伝説卵** (`rainbow`): 目標 30 ワード / コイン8倍 / 宝石率 5.0倍 / 鍵率 100%

### 4.3 宝石システム（[gems.ts](file:///Users/t-nagaoka/Workspace/eiya/type-clicker/src/data/gems.ts) / [GemIcon.tsx](file:///Users/t-nagaoka/Workspace/eiya/type-clicker/src/components/GemIcon.tsx)）
N〜GOD まで全10種類の宝石が存在し、それぞれコイン換算価値（`coinValue`: 100〜50,000）と恒久生産ボーナス（`bonusPercent`: +2%〜+100%）を持つ。

### 4.4 ババア＆モンスターミニオン図鑑（[cards.ts](file:///Users/t-nagaoka/Workspace/eiya/type-clicker/src/data/cards.ts) / [TradingCard.tsx](file:///Users/t-nagaoka/Workspace/eiya/type-clicker/src/components/TradingCard.tsx)）
宝箱から入手できるミニオンカード（N / R / SR / SSR / UR、全12種類）。
- **おともデッキ編成（最大5枚・空きスロット常時表示）**: 装備武器（未装備時は `✊ 素手`）の隣に5スロットが常時表示され（バトル中は閲覧専用、拠点のデッキ編集で組み替え可能）、攻撃ターン中に武器に続いて順番に卵へ突撃して追撃を行う。回復系おとも（`treasure`特性）をセットしている場合、**5連続成功入力でHP回復（その後10文字クールダウン）**が発動する。
- **レベルアップ**: 重複カード＋コインを消費して `Lv.1` → `Lv.2`… と強化可能。
- **初期配布**: 初回起動時から `寝起きのババア`（`card_babaa_tired`）を1体所持・編成済み、`見習いの光キーボード`（`gear_starter_weapon`）を装備済み。

### 4.5 卵の大群バトル＆Diablo風装備システム（[equipment.ts](file:///Users/t-nagaoka/Workspace/eiya/type-clicker/src/data/equipment.ts) / [gameMath.ts](file:///Users/t-nagaoka/Workspace/eiya/type-clicker/src/engine/gameMath.ts)）
- **卵の大群**: 1セッション（デフォルト10卵、設定で5/10/15卵変更可）の中で複数ウェーブが出現。「ちび卵4〜5体の大群」「強敵ボス1体」「混成3体」「ツイン守護卵」など変化のある編成で並び、それぞれ `HP`・`DEF`・`SPD`・`ATK`・`弱点特性` を持つ。割れた卵は位置を保ったままドロップ報酬を表示し、最後の卵を倒した後は紙吹雪＆`VICTORY!!` 余韻（2.8秒・入力欄非表示）を経て成績画面へ遷移する。
- **ターン制タイピングバトル（パズドラ方式）**:
  - **入力フェーズ**: タイピング中は敵も味方も勝手に動かず、1文字打つごとに「コンコン」と軽い小ダメージを与える。
  - **攻撃ターン**: 単語を打ち切ると入力欄が一時的に隠れ、まず **装備武器（未装備時は素手）** が卵へ飛んで本命攻撃を行い、続いて **おとも達（初期おとも `寝起きのババア`＋編成カード最大5体）** が順番に卵へ突撃して追撃する。
  - **敵の反撃判定**: その単語の入力に基準時間以上かかった場合のみ、生き残った卵が反撃してくる（爆速で打てば回避可能）。攻撃＆反撃が終わると次の単語が出現する。
- **装備（ギア）**: 宝箱やボス卵からランダム性能の `武器` / `防具` / `お守り`（5レアリティ）がドロップし、装備・不要品のコイン分解ができる。
