import React from 'react';
import type { MedalRank, StageDefinition } from '../game/types';

export interface StageSelectProps {
  stages: readonly StageDefinition[];
  bestMedals: Record<string, MedalRank>;
  audioEnabled: boolean;
  onToggleAudio: () => void;
  onSelectStage: (stageId: string) => void;
}

const MEDAL_LABEL: Record<MedalRank, string> = {
  GOLD: 'GOLD MEDAL',
  SILVER: 'SILVER MEDAL',
  BRONZE: 'BRONZE MEDAL',
  CLEAR: 'CLEARED',
  NONE: 'NOT CLEARED',
};

export const StageSelect: React.FC<StageSelectProps> = ({
  stages,
  bestMedals,
  audioEnabled,
  onToggleAudio,
  onSelectStage,
}) => {
  return (
    <div className="stage-select-page">
      <header className="select-header">
        <div>
          <p className="eyebrow">LINEAR ALGEBRA PUZZLE ACTION · MVP STAGE 1</p>
          <h1>SENKEI — ベクトル空間ラボ</h1>
          <p className="subtitle">
            数式操作がそのまま座標空間とギミックに反映される線形代数パズルアクション。
            厳密な座標・ベクトル一致でステージを攻略してください。
          </p>
        </div>
        <button
          type="button"
          id="select-audio-toggle"
          className={audioEnabled ? 'btn-audio on' : 'btn-audio'}
          onClick={onToggleAudio}
        >
          {audioEnabled ? 'SFX ON' : 'SFX OFF'}
        </button>
      </header>

      <main className="stage-grid">
        {stages.map((stage) => {
          const best = bestMedals[stage.id] ?? 'NONE';
          return (
            <article key={stage.id} className="stage-card">
              <div className="stage-card-top">
                <span className={`mode-tag tag-${stage.mode.toLowerCase()}`}>
                  [{stage.mode}]
                </span>
                <span className={`medal-badge rank-${best.toLowerCase()}`}>
                  {MEDAL_LABEL[best]}
                </span>
              </div>

              <h2 className="card-title">
                Stage {stage.index}: {stage.title}
              </h2>
              <p className="card-subtitle">{stage.subtitle}</p>
              <p className="card-concept">{stage.conceptNote}</p>

              <div className="card-meta">
                <div>
                  <span className="meta-label">クリア条件</span>
                  <p className="meta-text">{stage.clearCondition}</p>
                </div>
                <div className="card-medal-row mono">
                  <span>金: ≤{stage.medals.gold.maxSteps}手 / {stage.medals.gold.maxEnergy}E</span>
                  <span>銀: ≤{stage.medals.silver.maxSteps}手 / {stage.medals.silver.maxEnergy}E</span>
                  <span>銅: ≤{stage.medals.bronze.maxSteps}手 / {stage.medals.bronze.maxEnergy}E</span>
                </div>
              </div>

              <button
                type="button"
                id={`select-${stage.id}`}
                className="btn-primary stage-launch-btn"
                onClick={() => onSelectStage(stage.id)}
              >
                Stage {stage.index} をプレイ →
              </button>
            </article>
          );
        })}
      </main>

      <footer className="select-footer">
        <div className="legend-row">
          <span>
            <strong className="tag-inline action">[ACTION]</strong> リアルタイム移動＋変動ベクトル場
          </span>
          <span>
            <strong className="tag-inline puzzle">[PUZZLE]</strong> スナップショット合成＋同時スイッチ＋1手戻し
          </span>
          <span>
            <strong className="tag-inline hybrid">[HYBRID]</strong> 事前キュー設計＋線形変換トグル＋時限実行
          </span>
        </div>
      </footer>
    </div>
  );
};
