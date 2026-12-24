import React from 'react';
import {
  BASIS_E1,
  BASIS_E2,
  STAGE3_TRANSFORMS,
  add,
  formatNum,
  formatVec,
  getTransformSpec,
  neg,
  norm,
  scale,
  vec,
  type TransformId,
  type Vec2,
} from '../math/linalg';
import type { QueuedVectorStep, StageDefinition } from '../game/types';

export type InputMode = 'preset' | 'numeric';
export type PresetComposeMode = 'accumulate' | 'replace';

export interface ControlPanelProps {
  stage: StageDefinition;
  inputMode: InputMode;
  onChangeInputMode: (mode: InputMode) => void;
  presetComposeMode: PresetComposeMode;
  onChangePresetComposeMode: (mode: PresetComposeMode) => void;
  baseVector: Vec2;
  scalar: number;
  sign: 1 | -1;
  transformId: TransformId;
  effectiveVector: Vec2;
  onChangeBaseVector: (v: Vec2, labelHint?: string) => void;
  onChangeScalar: (k: number) => void;
  onChangeSign: (sign: 1 | -1) => void;
  onChangeTransformId: (id: TransformId) => void;
  onApplyPresetScale: (factor: number) => void;
  // Actions
  isRunning: boolean;
  canUndo: boolean;
  onExecute: () => void;
  onStep: () => void;
  onQueueAdd: () => void;
  onQueueRemove: (id: number) => void;
  onUndo: () => void;
  onReset: () => void;
  // Status
  queuedSteps: readonly QueuedVectorStep[];
  stepsUsed: number;
  energyUsed: number;
  simTime: number;
}

export const ControlPanel: React.FC<ControlPanelProps> = ({
  stage,
  inputMode,
  onChangeInputMode,
  presetComposeMode,
  onChangePresetComposeMode,
  baseVector,
  scalar,
  sign,
  transformId,
  effectiveVector,
  onChangeBaseVector,
  onChangeScalar,
  onChangeSign,
  onChangeTransformId,
  onApplyPresetScale,
  isRunning,
  canUndo,
  onExecute,
  onStep,
  onQueueAdd,
  onQueueRemove,
  onUndo,
  onReset,
  queuedSteps,
  stepsUsed,
  energyUsed,
  simTime,
}) => {
  const effectiveNorm = norm(effectiveVector);
  const remainingEnergy = Math.max(0, stage.energyTank - energyUsed);
  const energyRatio = Math.min(1, energyUsed / stage.energyTank);
  const goldEnergyPct = Math.min(100, (stage.medals.gold.maxEnergy / stage.energyTank) * 100);
  const silverEnergyPct = Math.min(100, (stage.medals.silver.maxEnergy / stage.energyTank) * 100);

  const transformSpec = getTransformSpec(transformId);
  const isAction = stage.mode === 'ACTION';
  const isPuzzle = stage.mode === 'PUZZLE';
  const isHybrid = stage.mode === 'HYBRID';

  const handleBasisPreset = (presetVec: Vec2, name: string) => {
    const next =
      presetComposeMode === 'accumulate' ? add(baseVector, presetVec) : presetVec;
    onChangeBaseVector(next, name);
  };

  return (
    <aside className="control-panel" aria-label="ベクトル操作パネル">
      {/* Vector Input Section */}
      <section className="panel-section">
        <div className="section-header">
          <h2>ベクトル入力</h2>
          <div className="segmented-toggle" role="tablist" aria-label="入力モード切替">
            <button
              type="button"
              id="mode-preset-btn"
              className={inputMode === 'preset' ? 'active' : ''}
              onClick={() => onChangeInputMode('preset')}
            >
              プリセット
            </button>
            <button
              type="button"
              id="mode-numeric-btn"
              className={inputMode === 'numeric' ? 'active' : ''}
              onClick={() => onChangeInputMode('numeric')}
            >
              数値入力
            </button>
          </div>
        </div>

        {/* Add / Sub sign selector */}
        <div className="op-row">
          <span className="field-label">演算</span>
          <div className="segmented-toggle compact">
            <button
              type="button"
              id="op-add-btn"
              className={sign === 1 ? 'active' : ''}
              onClick={() => onChangeSign(1)}
            >
              + 加算
            </button>
            <button
              type="button"
              id="op-sub-btn"
              className={sign === -1 ? 'active' : ''}
              onClick={() => onChangeSign(-1)}
            >
              − 減算
            </button>
          </div>
        </div>

        {inputMode === 'preset' ? (
          <div className="preset-controls">
            <div className="preset-subrow">
              <span className="field-label">基底プリセット</span>
              <div className="mini-toggle">
                <button
                  type="button"
                  className={presetComposeMode === 'accumulate' ? 'active' : ''}
                  onClick={() => onChangePresetComposeMode('accumulate')}
                  title="押すたびに現在ベクトルへ加算合成"
                >
                  加算合成
                </button>
                <button
                  type="button"
                  className={presetComposeMode === 'replace' ? 'active' : ''}
                  onClick={() => onChangePresetComposeMode('replace')}
                  title="現在ベクトルを置換"
                >
                  置換
                </button>
              </div>
            </div>

            <div className="preset-grid">
              <button
                type="button"
                id="preset-e1-btn"
                className="preset-btn basis-x"
                onClick={() => handleBasisPreset(BASIS_E1, 'e₁')}
              >
                <span className="btn-sym">e₁</span>
                <span className="btn-sub">(1, 0)</span>
              </button>
              <button
                type="button"
                id="preset-e2-btn"
                className="preset-btn basis-y"
                onClick={() => handleBasisPreset(BASIS_E2, 'e₂')}
              >
                <span className="btn-sym">e₂</span>
                <span className="btn-sub">(0, 1)</span>
              </button>
              <button
                type="button"
                id="preset-neg-e1-btn"
                className="preset-btn basis-x"
                onClick={() => handleBasisPreset(neg(BASIS_E1), '-e₁')}
              >
                <span className="btn-sym">-e₁</span>
                <span className="btn-sub">(-1, 0)</span>
              </button>
              <button
                type="button"
                id="preset-neg-e2-btn"
                className="preset-btn basis-y"
                onClick={() => handleBasisPreset(neg(BASIS_E2), '-e₂')}
              >
                <span className="btn-sym">-e₂</span>
                <span className="btn-sub">(0, -1)</span>
              </button>
            </div>

            <div className="preset-scale-row">
              <button
                type="button"
                id="preset-2v-btn"
                className="preset-btn accent"
                onClick={() => onApplyPresetScale(2)}
              >
                2*v
              </button>
              <button
                type="button"
                className="preset-btn"
                onClick={() => onApplyPresetScale(0.5)}
              >
                0.5*v
              </button>
              <button
                type="button"
                className="preset-btn"
                onClick={() => onChangeBaseVector(scale(baseVector, -1), '-v')}
              >
                -v
              </button>
              <button
                type="button"
                className="preset-btn muted"
                onClick={() => {
                  onChangeBaseVector(vec(0, 0), '0');
                  onChangeScalar(1);
                }}
              >
                0クリア
              </button>
            </div>
          </div>
        ) : (
          <div className="numeric-controls">
            <div className="numeric-inputs">
              <label className="num-field">
                <span>vₓ</span>
                <input
                  id="input-vx"
                  type="number"
                  step="0.5"
                  min="-8"
                  max="8"
                  value={baseVector.x}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    onChangeBaseVector(vec(Number.isFinite(val) ? val : 0, baseVector.y));
                  }}
                />
              </label>
              <label className="num-field">
                <span>vᵧ</span>
                <input
                  id="input-vy"
                  type="number"
                  step="0.5"
                  min="-8"
                  max="8"
                  value={baseVector.y}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    onChangeBaseVector(vec(baseVector.x, Number.isFinite(val) ? val : 0));
                  }}
                />
              </label>
              <label className="num-field">
                <span>スカラー k</span>
                <input
                  id="input-scalar"
                  type="number"
                  step="0.5"
                  min="-4"
                  max="4"
                  value={scalar}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    onChangeScalar(Number.isFinite(val) ? val : 1);
                  }}
                />
              </label>
            </div>
            <div className="scalar-chips">
              {[0.5, 1, 2, -1].map((k) => (
                <button
                  key={k}
                  type="button"
                  className={Math.abs(scalar - k) < 1e-6 ? 'chip active' : 'chip'}
                  onClick={() => onChangeScalar(k)}
                >
                  k = {k}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Stage 3 Linear Transform Toggle (Bridge to Chapter 2) */}
        {isHybrid && (
          <div className="transform-box">
            <div className="transform-header">
              <span className="field-label">簡易線形変換トグル（第2章プレビュー）</span>
              <span className="matrix-inline">
                [{transformSpec.matrix.a}, {transformSpec.matrix.b}; {transformSpec.matrix.c},{' '}
                {transformSpec.matrix.d}]
              </span>
            </div>
            <div className="segmented-toggle" role="radiogroup" aria-label="線形変換トグル">
              {STAGE3_TRANSFORMS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  id={`transform-${t.id}-btn`}
                  className={transformId === t.id ? 'active' : ''}
                  onClick={() => onChangeTransformId(t.id)}
                  title={t.description}
                >
                  {t.shortSymbol}
                </button>
              ))}
            </div>
            <p className="transform-desc">{transformSpec.description}</p>
          </div>
        )}

        {/* Live Vector + Norm Readout */}
        <div className="vector-readout">
          <div className="readout-row">
            <span className="readout-key">入力 v</span>
            <span className="mono">{formatVec(baseVector, 2)}</span>
          </div>
          <div className="readout-row strong">
            <span className="readout-key">適用ベクトル</span>
            <span className="mono accent-text">{formatVec(effectiveVector, 2)}</span>
          </div>
          <div className="readout-row">
            <span className="readout-key">ノルム ‖u‖</span>
            <span className="mono">
              {formatNum(effectiveNorm, 2)}
              {isPuzzle || isHybrid ? ' E/手' : ' E/s'}
            </span>
          </div>
        </div>
      </section>

      {/* Stage 3 Queue Panel */}
      {isHybrid && (
        <section className="panel-section">
          <div className="section-header">
            <h2>実行キュー（{queuedSteps.length}手）</h2>
            <span className="mono muted-text">
              合計 {(queuedSteps.length * (stage.stepDurationSec ?? 1)).toFixed(1)}s
            </span>
          </div>
          {queuedSteps.length === 0 ? (
            <p className="empty-queue">
              ベクトルを設定して「キューに追加」で経路を事前設計してください。
            </p>
          ) : (
            <ul className="queue-list">
              {queuedSteps.map((item, idx) => (
                <li key={item.id} className="queue-item">
                  <span className="queue-idx">#{idx + 1}</span>
                  <span className="mono queue-expr">{item.expression}</span>
                  <span className="mono queue-norm">‖{formatNum(norm(item.effectiveVector), 1)}‖</span>
                  <button
                    type="button"
                    className="queue-del"
                    disabled={isRunning}
                    onClick={() => onQueueRemove(item.id)}
                    aria-label={`ステップ${idx + 1}を削除`}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Action Buttons */}
      <section className="panel-section">
        <div className="action-buttons">
          {isAction && (
            <>
              <button
                type="button"
                id="btn-execute"
                className={isRunning ? 'btn-primary running' : 'btn-primary'}
                onClick={onExecute}
              >
                {isRunning ? '⏸ 一時停止' : '▶ 実行 (Realtime)'}
              </button>
              <button
                type="button"
                id="btn-step"
                className="btn-secondary"
                disabled={isRunning}
                onClick={onStep}
              >
                Step (+0.5s)
              </button>
            </>
          )}

          {isPuzzle && (
            <button
              type="button"
              id="btn-step"
              className="btn-primary full-span"
              onClick={onStep}
            >
              ▶ Step 実行（座標反映）
            </button>
          )}

          {isHybrid && (
            <>
              <button
                type="button"
                id="btn-queue-add"
                className="btn-secondary"
                disabled={isRunning}
                onClick={onQueueAdd}
              >
                + キューに追加
              </button>
              <button
                type="button"
                id="btn-execute"
                className="btn-primary"
                disabled={isRunning || queuedSteps.length === 0}
                onClick={onExecute}
              >
                {isRunning ? `実行中 ${simTime.toFixed(1)}s` : '▶ プログラム実行'}
              </button>
            </>
          )}
        </div>

        <div className="utility-buttons">
          <button
            type="button"
            id="btn-undo"
            className="btn-ghost"
            disabled={!canUndo || isRunning}
            onClick={onUndo}
          >
            ↶ Undo（1手戻し）
          </button>
          <button type="button" id="btn-reset" className="btn-ghost danger" onClick={onReset}>
            ↺ Reset
          </button>
        </div>
      </section>

      {/* Energy & Step Meters */}
      <section className="panel-section">
        <div className="meter-block">
          <div className="meter-header">
            <span className="field-label">エネルギー消費（任意メダル対象）</span>
            <span className="mono">
              {formatNum(energyUsed, 2)} / {stage.energyTank} E
            </span>
          </div>
          <div className="energy-bar-track" aria-label="エネルギーメータ">
            <div
              className={`energy-bar-fill ${remainingEnergy < 4 ? 'low' : ''}`}
              style={{ width: `${energyRatio * 100}%` }}
            />
            <span
              className="medal-tick gold"
              style={{ left: `${goldEnergyPct}%` }}
              title={`金メダル基準: ≤ ${stage.medals.gold.maxEnergy} E`}
            />
            <span
              className="medal-tick silver"
              style={{ left: `${silverEnergyPct}%` }}
              title={`銀メダル基準: ≤ ${stage.medals.silver.maxEnergy} E`}
            />
          </div>
          <div className="meter-sub">
            <span>残タンク: {formatNum(remainingEnergy, 2)} E</span>
            <span>
              手数: <strong className="mono">{stepsUsed}</strong> 手（金 ≤{' '}
              {stage.medals.gold.maxSteps}）
            </span>
          </div>
        </div>
      </section>
    </aside>
  );
};
