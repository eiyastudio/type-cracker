# 作業日誌 (Work Journal)

新しい作業は上に追記するか、時系列で管理する。

---

## 2026-12-05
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
