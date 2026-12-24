# SENKEI — 線形代数パズルアクション（第1段階 MVP）

数式操作（ベクトル加算・減算・スカラー倍・簡易線形変換）がそのまま2D座標空間とギミックに反映されるブラウザ向けパズルアクションゲームです。

## 技術スタック
- TypeScript + React 19 + Vite
- HTML5 Canvas 2D（外部画像・アセット依存なし）
- Web Audio API（任意トグル付きプロシージャル効果音）
- 純粋数学ユーティリティ分離：`src/math/linalg.ts`

## 起動手順
```bash
npm install
npm run dev
```

ビルドおよび Lint チェック：
```bash
npm run build
npm run lint
```

## 収録ステージ
- **Stage 1 `[ACTION]` 風洞の合成ベクトル**: リアルタイム移動＋変動ベクトル場（`v_net = v + w(t)`）
- **Stage 2 `[PUZZLE]` 同期プローブと基底共鳴**: スナップショット型ベクトル合成パズル＋同時スイッチ起動＋1手戻し（Undo）
- **Stage 3 `[HYBRID]` 線形変換と時限ゲート**: 事前設計キュー＋簡易変換トグル（`I` / `R₉₀` / `M`）＋時間経過実行フェーズ
