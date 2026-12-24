import React from 'react';
import type { FormulaLogEntry, StageDefinition } from '../game/types';

export interface TopHudProps {
  stage: StageDefinition;
  logs: readonly FormulaLogEntry[];
  audioEnabled: boolean;
  onToggleAudio: () => void;
  onBackToSelect: () => void;
}

export const TopHud: React.FC<TopHudProps> = ({
  stage,
  logs,
  audioEnabled,
  onToggleAudio,
  onBackToSelect,
}) => {
  const recentLogs = logs.slice(-3);

  return (
    <header className="top-hud">
      <div className="hud-left">
        <button
          type="button"
          id="btn-back-stages"
          className="btn-back"
          onClick={onBackToSelect}
        >
          ← ステージ選択
        </button>

        <div className="stage-identity">
          <span className={`mode-tag tag-${stage.mode.toLowerCase()}`}>[{stage.mode}]</span>
          <h1 className="stage-title">
            Stage {stage.index}: {stage.title}
          </h1>
        </div>
      </div>

      <div className="hud-middle">
        <div className="hud-info-item">
          <span className="hud-label">クリア条件</span>
          <span className="hud-value">{stage.clearCondition}</span>
        </div>
        <div className="hud-info-item">
          <span className="hud-label">任意メダル基準（クリア必須ではありません）</span>
          <span className="hud-medals mono">
            <span className="medal-chip gold">
              金 ≤{stage.medals.gold.maxSteps}手 / {stage.medals.gold.maxEnergy}E
            </span>
            <span className="medal-chip silver">
              銀 ≤{stage.medals.silver.maxSteps}手 / {stage.medals.silver.maxEnergy}E
            </span>
            <span className="medal-chip bronze">
              銅 ≤{stage.medals.bronze.maxSteps}手 / {stage.medals.bronze.maxEnergy}E
            </span>
          </span>
        </div>
      </div>

      <div className="hud-right">
        <div className="formula-log" aria-label="数式ログ">
          <span className="hud-label">数式ログ（直近操作）</span>
          {recentLogs.length === 0 ? (
            <div className="log-line muted-text mono">p = p₀（操作待機中）</div>
          ) : (
            recentLogs.map((entry) => (
              <div key={entry.id} className="log-line mono" title={entry.detail}>
                <span className="log-step">#{entry.stepNumber}</span>
                <span>{entry.expression}</span>
              </div>
            ))
          )}
        </div>

        <button
          type="button"
          id="btn-audio-toggle"
          className={audioEnabled ? 'btn-audio on' : 'btn-audio'}
          onClick={onToggleAudio}
          title="Web Audio API 効果音トグル"
        >
          {audioEnabled ? 'SFX ON' : 'SFX OFF'}
        </button>
      </div>
    </header>
  );
};
