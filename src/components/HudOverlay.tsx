import React from 'react';
import { formatNum } from '../math/linalg3d';
import type { Stage3DDefinition, TerminalDevice } from '../game/types';

export interface HudOverlayProps {
  stage: Stage3DDefinition;
  opsUsed: number;
  energyUsed: number;
  elapsedSec: number;
  hintLevel: number;
  onAdvanceHint: () => void;
  onCloseHint: () => void;
  showCoordLabels: boolean;
  onToggleCoordLabels: () => void;
  audioEnabled: boolean;
  onToggleAudio: () => void;
  nearTerminal: TerminalDevice | null;
  onInteractTerminal: () => void;
  toastMessage: string | null;
  onRetry: () => void;
  // Esc Menu
  menuOpen: boolean;
  onOpenMenu: () => void;
  onCloseMenu: () => void;
  onBackToSelect: () => void;
  // Clear Modal
  clearResult: {
    stars: number;
    ops: number;
    energy: number;
    timeSec: number;
  } | null;
  hasNextStage: boolean;
  onNextStage: () => void;
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  stage,
  opsUsed,
  energyUsed,
  elapsedSec,
  hintLevel,
  onAdvanceHint,
  onCloseHint,
  showCoordLabels,
  onToggleCoordLabels,
  audioEnabled,
  onToggleAudio,
  nearTerminal,
  onInteractTerminal,
  toastMessage,
  onRetry,
  menuOpen,
  onOpenMenu,
  onCloseMenu,
  onBackToSelect,
  clearResult,
  hasNextStage,
  onNextStage,
}) => {
  const remainingEnergy = Math.max(0, stage.energyBudget - energyUsed);
  const energyPct = Math.max(0, Math.min(100, (remainingEnergy / stage.energyBudget) * 100));

  return (
    <>
      {/* Top HUD Bar */}
      <header className="game-top-hud">
        <div className="hud-brand">
          <button
            type="button"
            id="btn-open-menu"
            className="btn-hud"
            onClick={onOpenMenu}
            title="メニュー (Esc)"
          >
            ☰ メニュー
          </button>
          <div className="hud-stage-meta">
            <span className="sc-code mono">STAGE {stage.code}</span>
            <span className={`diff-tag diff-${stage.difficulty}`}>{stage.difficulty}</span>
            <h1>{stage.title}</h1>
          </div>
        </div>

        {/* Metrics: Energy, Ops, Time */}
        <div className="hud-metrics">
          <div className="energy-hud">
            <div className="energy-hud-label">
              <span>エネルギー残量</span>
              <strong className="mono">
                {formatNum(remainingEnergy, 1)} / {stage.energyBudget} E
              </strong>
            </div>
            <div className="energy-track">
              <div
                className={`energy-fill ${energyPct < 22 ? 'low' : ''}`}
                style={{ width: `${energyPct}%` }}
              />
            </div>
          </div>

          <div className="metric-pill mono">
            <span>操作</span>
            <strong>{opsUsed} 回</strong>
          </div>
          <div className="metric-pill mono">
            <span>時間</span>
            <strong>{elapsedSec.toFixed(1)} s</strong>
          </div>
        </div>

        {/* Utility Buttons */}
        <div className="hud-utils">
          <button
            type="button"
            id="btn-hint"
            className={hintLevel > 0 ? 'btn-hud active' : 'btn-hud'}
            onClick={onAdvanceHint}
          >
            ヒント ({hintLevel}/{stage.hints.length})
          </button>
          <button
            type="button"
            id="btn-labels-toggle"
            className={showCoordLabels ? 'btn-hud active' : 'btn-hud'}
            onClick={onToggleCoordLabels}
          >
            座標表示
          </button>
          <button
            type="button"
            id="btn-sfx-toggle"
            className={audioEnabled ? 'btn-hud active' : 'btn-hud'}
            onClick={onToggleAudio}
          >
            {audioEnabled ? 'SFX ON' : 'SFX OFF'}
          </button>
        </div>
      </header>

      {/* Clear Objective Banner (Solves "what should I do?" immediately) */}
      <div className="objective-banner" role="status">
        <span className="obj-tag">OBJECTIVE</span>
        <span className="obj-text">{stage.objectiveBanner}</span>
      </div>

      {/* Progressive Hint Drawer */}
      {hintLevel > 0 && (
        <div className="hint-drawer">
          <div className="hint-drawer-head">
            <strong>
              段階ヒント（{hintLevel} / {stage.hints.length}）— {stage.mathTopic}
            </strong>
            <div className="hint-drawer-btns">
              {hintLevel < stage.hints.length && (
                <button type="button" className="btn-hud small active" onClick={onAdvanceHint}>
                  次のヒントを見る
                </button>
              )}
              <button type="button" className="btn-hud small" onClick={onCloseHint}>
                閉じる
              </button>
            </div>
          </div>
          <ol>
            {stage.hints.slice(0, hintLevel).map((h, i) => (
              <li key={i}>{h}</li>
            ))}
          </ol>
        </div>
      )}

      {/* Nearby Interactive Terminal Prompt */}
      {nearTerminal && !clearResult && !menuOpen && (
        <button
          type="button"
          id="btn-interact-e"
          className="interact-prompt"
          onClick={onInteractTerminal}
        >
          <kbd>E</kbd> {nearTerminal.label} を開く
        </button>
      )}

      {/* Failure / Warning Toast */}
      {toastMessage && !clearResult && (
        <div className="status-toast" role="alert">
          <span>{toastMessage}</span>
          <button type="button" className="btn-hud small active" onClick={onRetry}>
            リトライ (R)
          </button>
        </div>
      )}

      {/* Bottom-Left Controls Legend */}
      <div className="controls-legend" aria-label="操作ガイド">
        <span><kbd>WASD</kbd> 移動</span>
        <span><kbd>Space</kbd> ジャンプ</span>
        <span><kbd>ドラッグ</kbd> カメラ回転</span>
        <span><kbd>ホイール</kbd> ズーム</span>
        <span><kbd>E</kbd> 端末</span>
        <span><kbd>R</kbd> リトライ</span>
        <span><kbd>Tab</kbd> 数学パネル</span>
        <span><kbd>Esc</kbd> メニュー</span>
      </div>

      {/* Esc Pause Menu */}
      {menuOpen && !clearResult && (
        <div className="modal-backdrop" role="dialog" aria-label="メニュー">
          <div className="cyber-modal">
            <p className="panel-eyebrow">PAUSED</p>
            <h2>STAGE {stage.code}: {stage.title}</h2>
            <p className="modal-sub">{stage.mathTopic}</p>

            <div className="modal-star-rules mono">
              <div>
                ★★★ 目標: 操作 ≤{stage.stars.threeStars.maxOps}回 / 消費 ≤
                {stage.stars.threeStars.maxEnergy}E / {stage.stars.threeStars.maxTimeSec}s以内
              </div>
              <div>
                ★★☆ 目標: 操作 ≤{stage.stars.twoStars.maxOps}回 / 消費 ≤
                {stage.stars.twoStars.maxEnergy}E
              </div>
            </div>

            <div className="modal-btn-stack">
              <button type="button" className="btn-neon-primary" onClick={onCloseMenu}>
                ゲームに戻る (Esc)
              </button>
              <button
                type="button"
                className="btn-neon-secondary"
                onClick={() => {
                  onCloseMenu();
                  onRetry();
                }}
              >
                ステージをリトライ (R)
              </button>
              <button type="button" className="btn-subtle" onClick={onBackToSelect}>
                ステージ選択へ戻る
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Stage Clear Modal */}
      {clearResult && (
        <div className="modal-backdrop" role="dialog" aria-label="ステージクリア">
          <div className="cyber-modal clear">
            <p className="panel-eyebrow emerald">STAGE CLEAR</p>
            <h2>STAGE {stage.code} クリア！</h2>
            <p className="modal-sub">{stage.title}</p>

            <div className="clear-stars" aria-label={`獲得評価 ${clearResult.stars} / 3`}>
              {[1, 2, 3].map((n) => (
                <span key={n} className={n <= clearResult.stars ? 'star big on' : 'star big'}>
                  ★
                </span>
              ))}
            </div>

            <div className="clear-metrics-grid mono">
              <div>
                <span>クリア時間</span>
                <strong>{clearResult.timeSec.toFixed(1)} s</strong>
              </div>
              <div>
                <span>数学操作回数</span>
                <strong>{clearResult.ops} 回</strong>
              </div>
              <div>
                <span>消費エネルギー</span>
                <strong>{formatNum(clearResult.energy, 2)} E</strong>
              </div>
            </div>

            <div className="modal-btn-row">
              <button type="button" className="btn-neon-secondary" onClick={onRetry}>
                再挑戦
              </button>
              {hasNextStage ? (
                <button
                  type="button"
                  id="btn-next-stage"
                  className="btn-neon-primary"
                  onClick={onNextStage}
                >
                  次のステージへ →
                </button>
              ) : (
                <button
                  type="button"
                  id="btn-back-select"
                  className="btn-neon-primary"
                  onClick={onBackToSelect}
                >
                  ステージ選択へ
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
