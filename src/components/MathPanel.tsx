import React from 'react';
import {
  detMat2XZ,
  formatMat2XZ,
  formatNum,
  formatVec3,
  invMat2XZ,
  mat2ReflectAcrossX,
  mat2ReflectAcrossZ,
  mat2RotationXZ,
  mat2ScaleXZ,
  mat2XZ,
  mulMat2XZ,
  norm3,
  vec3,
  type Mat2XZ,
  type Vec3,
} from '../math/linalg3d';
import type {
  FormulaHistoryItem,
  MathToolMode,
  Stage3DDefinition,
  VectorPreviewResult,
} from '../game/types';

export interface MathPanelProps {
  stage: Stage3DDefinition;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mathMode: MathToolMode;
  onChangeMathMode: (mode: MathToolMode) => void;
  targetEntity: 'player' | 'cube';
  onChangeTargetEntity: (entity: 'player' | 'cube') => void;
  // Vector inputs
  vec1: Vec3;
  vec2: Vec3;
  scalar1: number;
  scalar2: number;
  onChangeVec1: (v: Vec3) => void;
  onChangeVec2: (v: Vec3) => void;
  onChangeScalar1: (k: number) => void;
  onChangeScalar2: (k: number) => void;
  resultantVec: Vec3;
  vectorPreview: VectorPreviewResult | null;
  // Matrix inputs
  matrixState: Mat2XZ;
  stagedMatrix: Mat2XZ;
  onChangeStagedMatrix: (m: Mat2XZ) => void;
  // Execution
  isAnimating: boolean;
  canUndo: boolean;
  remainingEnergy: number;
  onExecuteVector: () => void;
  onExecuteMatrix: () => void;
  onApplyInverseMatrix: () => void;
  onUndo: () => void;
  onReset: () => void;
  history: readonly FormulaHistoryItem[];
}

const MODE_LABELS: Record<MathToolMode, string> = {
  vector: 'ベクトル',
  'vector-combo': 'ベクトル合成',
  matrix: '行列変換',
};

export const MathPanel: React.FC<MathPanelProps> = ({
  stage,
  collapsed,
  onToggleCollapse,
  mathMode,
  onChangeMathMode,
  targetEntity,
  onChangeTargetEntity,
  vec1,
  vec2,
  scalar1,
  scalar2,
  onChangeVec1,
  onChangeVec2,
  onChangeScalar1,
  onChangeScalar2,
  resultantVec,
  vectorPreview,
  matrixState,
  stagedMatrix,
  onChangeStagedMatrix,
  isAnimating,
  canUndo,
  remainingEnergy,
  onExecuteVector,
  onExecuteMatrix,
  onApplyInverseMatrix,
  onUndo,
  onReset,
  history,
}) => {
  if (collapsed) {
    return (
      <button
        type="button"
        id="btn-expand-math"
        className="math-collapse-tab"
        onClick={onToggleCollapse}
        title="数学操作パネルを開く (Tab)"
      >
        ◀ 数学パネルを開く
      </button>
    );
  }

  const isBasisLocked = Boolean(stage.basisComboVectors && mathMode === 'vector-combo');
  const resNorm = norm3(resultantVec);
  const notEnoughVecEnergy = resNorm > remainingEnergy + 1e-6;
  const matrixCost = 2.0;
  const notEnoughMatEnergy = matrixCost > remainingEnergy + 1e-6;
  const detStaged = detMat2XZ(stagedMatrix);
  const previewComposed = mulMat2XZ(stagedMatrix, matrixState);
  const canInvertCurrent =
    invMat2XZ(matrixState) !== null &&
    (Math.abs(matrixState.a - 1) > 1e-4 ||
      Math.abs(matrixState.b) > 1e-4 ||
      Math.abs(matrixState.c) > 1e-4 ||
      Math.abs(matrixState.d - 1) > 1e-4);

  const adjustAxis = (
    cur: Vec3,
    axis: 'x' | 'y' | 'z',
    delta: number,
    setter: (v: Vec3) => void
  ) => {
    const next = { ...cur, [axis]: Math.max(-8, Math.min(8, cur[axis] + delta)) };
    setter(vec3(next.x, next.y, next.z));
  };

  const renderXYZInputs = (
    label: string,
    v: Vec3,
    setter: (next: Vec3) => void,
    disabled: boolean,
    idPrefix: string
  ) => (
    <div className="vec-group">
      <div className="vec-group-title">{label}</div>
      <div className="xyz-grid">
        {(['x', 'y', 'z'] as const).map((axis) => (
          <div key={axis} className={`axis-input axis-${axis}`}>
            <span className="axis-tag">{axis.toUpperCase()}</span>
            <div className="stepper-row">
              <button
                type="button"
                className="step-btn"
                disabled={disabled}
                onClick={() => adjustAxis(v, axis, -1, setter)}
                aria-label={`${axis}を1減らす`}
              >
                −
              </button>
              <input
                id={`${idPrefix}-${axis}`}
                type="number"
                step="0.5"
                min="-8"
                max="8"
                disabled={disabled}
                value={v[axis]}
                onChange={(e) => {
                  const num = Number(e.target.value);
                  const safe = Number.isFinite(num) ? Math.max(-8, Math.min(8, num)) : 0;
                  setter(vec3(axis === 'x' ? safe : v.x, axis === 'y' ? safe : v.y, axis === 'z' ? safe : v.z));
                }}
              />
              <button
                type="button"
                className="step-btn"
                disabled={disabled}
                onClick={() => adjustAxis(v, axis, 1, setter)}
                aria-label={`${axis}を1増やす`}
              >
                +
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <aside className="math-panel" aria-label="数学操作パネル">
      <div className="math-panel-header">
        <div>
          <span className="panel-eyebrow">MATH CONTROL</span>
          <h2>数学操作パネル</h2>
        </div>
        <button
          type="button"
          id="btn-collapse-math"
          className="icon-btn"
          onClick={onToggleCollapse}
          title="パネルを閉じる (Tab)"
        >
          ✕
        </button>
      </div>

      {/* Mode Tabs */}
      {stage.allowedModes.length > 1 && (
        <div className="mode-tabs" role="tablist">
          {stage.allowedModes.map((m) => (
            <button
              key={m}
              type="button"
              id={`tab-mode-${m}`}
              className={mathMode === m ? 'active' : ''}
              onClick={() => onChangeMathMode(m)}
            >
              {MODE_LABELS[m]}
            </button>
          ))}
        </div>
      )}

      {/* Target Entity Selector (for Power Cube stages) */}
      {stage.pushCube && mathMode !== 'matrix' && (
        <div className="target-selector">
          <span className="mini-label">操作対象</span>
          <div className="target-pills">
            <button
              type="button"
              id="target-player-btn"
              className={targetEntity === 'player' ? 'active' : ''}
              onClick={() => onChangeTargetEntity('player')}
            >
              プレイヤー
            </button>
            <button
              type="button"
              id="target-cube-btn"
              className={targetEntity === 'cube' ? 'active cube' : 'cube'}
              onClick={() => onChangeTargetEntity('cube')}
            >
              パワーキューブ
            </button>
          </div>
        </div>
      )}

      {/* ========== VECTOR SINGLE MODE ========== */}
      {mathMode === 'vector' && (
        <div className="panel-body">
          {renderXYZInputs('移動ベクトル v = (X, Y, Z)', vec1, onChangeVec1, false, 'v1')}

          <div className="scalar-row">
            <span className="mini-label">スカラー倍 k</span>
            <div className="scalar-btn-group">
              {[0.5, 1, 2, -1].map((k) => (
                <button
                  key={k}
                  type="button"
                  className={Math.abs(scalar1 - k) < 1e-6 ? 'chip active' : 'chip'}
                  onClick={() => onChangeScalar1(k)}
                >
                  {k}×
                </button>
              ))}
            </div>
          </div>

          <div className="math-readout">
            <div className="readout-line">
              <span>適用ベクトル</span>
              <strong className="mono cyan">{formatVec3(resultantVec, 2)}</strong>
            </div>
            <div className="readout-line">
              <span>大きさ ‖v‖（消費E）</span>
              <strong className="mono">{formatNum(resNorm, 2)} E</strong>
            </div>
            {vectorPreview && (
              <div className="readout-line">
                <span>移動先座標</span>
                <strong className="mono">{formatVec3(vectorPreview.targetPos, 1)}</strong>
              </div>
            )}
          </div>

          {vectorPreview && (
            <div
              className={`preview-status ${
                notEnoughVecEnergy
                  ? 'bad'
                  : vectorPreview.valid
                    ? 'ok'
                    : 'bad'
              }`}
            >
              {notEnoughVecEnergy
                ? `エネルギー不足（残 ${formatNum(remainingEnergy, 1)} E）`
                : vectorPreview.valid
                  ? '✓ 3Dプレビュー安全：着地可能です'
                  : `× ${vectorPreview.blockedReason}`}
            </div>
          )}

          <button
            type="button"
            id="btn-exec-vector"
            className="btn-neon-primary"
            disabled={isAnimating || !vectorPreview?.valid || notEnoughVecEnergy}
            onClick={onExecuteVector}
          >
            {isAnimating ? '移動中...' : '▶ ベクトル実行'}
          </button>
        </div>
      )}

      {/* ========== VECTOR COMPOSITION / LINEAR COMBINATION MODE ========== */}
      {mathMode === 'vector-combo' && (
        <div className="panel-body">
          {isBasisLocked && stage.basisComboVectors && (
            <div className="basis-banner mono">
              <span>
                <em className="cyan">{stage.basisComboVectors.labelA}</em> ={' '}
                {formatVec3(stage.basisComboVectors.a, 1)}
              </span>
              <span>
                <em className="violet">{stage.basisComboVectors.labelB}</em> ={' '}
                {formatVec3(stage.basisComboVectors.b, 1)}
              </span>
            </div>
          )}

          <div className="combo-scalar-grid">
            <label className="combo-k">
              <span className="cyan">
                {stage.basisComboVectors ? `係数 c₁ (${stage.basisComboVectors.labelA})` : '係数 k₁ (v₁)'}
              </span>
              <div className="stepper-row">
                <button
                  type="button"
                  className="step-btn"
                  onClick={() => onChangeScalar1(Math.max(-4, scalar1 - 1))}
                >
                  −
                </button>
                <input
                  id="input-k1"
                  type="number"
                  step="0.5"
                  min="-4"
                  max="4"
                  value={scalar1}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    onChangeScalar1(Number.isFinite(n) ? n : 0);
                  }}
                />
                <button
                  type="button"
                  className="step-btn"
                  onClick={() => onChangeScalar1(Math.min(4, scalar1 + 1))}
                >
                  +
                </button>
              </div>
            </label>

            <label className="combo-k">
              <span className="violet">
                {stage.basisComboVectors ? `係数 c₂ (${stage.basisComboVectors.labelB})` : '係数 k₂ (v₂)'}
              </span>
              <div className="stepper-row">
                <button
                  type="button"
                  className="step-btn"
                  onClick={() => onChangeScalar2(Math.max(-4, scalar2 - 1))}
                >
                  −
                </button>
                <input
                  id="input-k2"
                  type="number"
                  step="0.5"
                  min="-4"
                  max="4"
                  value={scalar2}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    onChangeScalar2(Number.isFinite(n) ? n : 0);
                  }}
                />
                <button
                  type="button"
                  className="step-btn"
                  onClick={() => onChangeScalar2(Math.min(4, scalar2 + 1))}
                >
                  +
                </button>
              </div>
            </label>
          </div>

          {!isBasisLocked && (
            <>
              {renderXYZInputs('第1ベクトル v₁（シアン）', vec1, onChangeVec1, false, 'v1')}
              {renderXYZInputs('第2ベクトル v₂（パープル）', vec2, onChangeVec2, false, 'v2')}
            </>
          )}

          <div className="math-readout">
            <div className="readout-line">
              <span>合成 w（ゴールド矢印）</span>
              <strong className="mono gold">{formatVec3(resultantVec, 2)}</strong>
            </div>
            <div className="readout-line">
              <span>大きさ ‖w‖（消費E）</span>
              <strong className="mono">{formatNum(resNorm, 2)} E</strong>
            </div>
            {vectorPreview && (
              <div className="readout-line">
                <span>移動先座標</span>
                <strong className="mono">{formatVec3(vectorPreview.targetPos, 1)}</strong>
              </div>
            )}
          </div>

          {vectorPreview && (
            <div
              className={`preview-status ${
                notEnoughVecEnergy
                  ? 'bad'
                  : vectorPreview.valid
                    ? 'ok'
                    : 'bad'
              }`}
            >
              {notEnoughVecEnergy
                ? `エネルギー不足（残 ${formatNum(remainingEnergy, 1)} E）`
                : vectorPreview.valid
                  ? '✓ 合成ベクトル適用可能（3D矢印を確認）'
                  : `× ${vectorPreview.blockedReason}`}
            </div>
          )}

          <button
            type="button"
            id="btn-exec-vector"
            className="btn-neon-primary"
            disabled={isAnimating || !vectorPreview?.valid || notEnoughVecEnergy}
            onClick={onExecuteVector}
          >
            {targetEntity === 'cube' ? '▶ キューブへ合成ベクトル適用' : '▶ 合成ベクトル実行'}
          </button>
        </div>
      )}

      {/* ========== MATRIX TRANSFORMATION MODE (CHAPTER 2) ========== */}
      {mathMode === 'matrix' && (
        <div className="panel-body">
          <div className="matrix-presets">
            <span className="mini-label">線形変換プリセット（XZ平面）</span>
            <div className="preset-2col">
              <button
                type="button"
                id="mat-rot90"
                className="chip"
                onClick={() => onChangeStagedMatrix(mat2RotationXZ(90))}
              >
                90°回転 R(90°)
              </button>
              <button
                type="button"
                id="mat-rot-90"
                className="chip"
                onClick={() => onChangeStagedMatrix(mat2RotationXZ(-90))}
              >
                -90°回転 R(-90°)
              </button>
              <button
                type="button"
                id="mat-scale-x2"
                className="chip"
                onClick={() => onChangeStagedMatrix(mat2ScaleXZ(2, 1))}
              >
                X拡大 2×
              </button>
              <button
                type="button"
                id="mat-scale-z2"
                className="chip"
                onClick={() => onChangeStagedMatrix(mat2ScaleXZ(1, 2))}
              >
                Z拡大 2×
              </button>
              <button
                type="button"
                id="mat-reflect-z"
                className="chip"
                onClick={() => onChangeStagedMatrix(mat2ReflectAcrossZ())}
              >
                左右鏡映 (-x, z)
              </button>
              <button
                type="button"
                id="mat-reflect-x"
                className="chip"
                onClick={() => onChangeStagedMatrix(mat2ReflectAcrossX())}
              >
                前後鏡映 (x, -z)
              </button>
            </div>
          </div>

          <div className="matrix-editor">
            <span className="mini-label">2×2 変換行列 T（p&apos; = T · p）</span>
            <div className="matrix-grid-2x2">
              {(
                [
                  ['a', stagedMatrix.a],
                  ['b', stagedMatrix.b],
                  ['c', stagedMatrix.c],
                  ['d', stagedMatrix.d],
                ] as const
              ).map(([field, val]) => (
                <input
                  key={field}
                  id={`mat-${field}`}
                  type="number"
                  step="0.5"
                  min="-3"
                  max="3"
                  value={val}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    const safe = Number.isFinite(n) ? Math.max(-3, Math.min(3, n)) : 0;
                    onChangeStagedMatrix(
                      mat2XZ(
                        field === 'a' ? safe : stagedMatrix.a,
                        field === 'b' ? safe : stagedMatrix.b,
                        field === 'c' ? safe : stagedMatrix.c,
                        field === 'd' ? safe : stagedMatrix.d
                      )
                    );
                  }}
                />
              ))}
            </div>
          </div>

          <div className="math-readout">
            <div className="readout-line">
              <span>行列式 det(T)</span>
              <strong className={`mono ${Math.abs(detStaged) < 1e-4 ? 'red' : 'emerald'}`}>
                {formatNum(detStaged, 2)}
              </strong>
            </div>
            <div className="readout-line">
              <span>現在状態 M</span>
              <span className="mono">{formatMat2XZ(matrixState)}</span>
            </div>
            <div className="readout-line">
              <span>適用後 T·M</span>
              <strong className="mono emerald">{formatMat2XZ(previewComposed)}</strong>
            </div>
          </div>

          <div className={`preview-status ${Math.abs(detStaged) < 1e-4 || notEnoughMatEnergy ? 'bad' : 'ok'}`}>
            {Math.abs(detStaged) < 1e-4
              ? '× det(T) = 0（面積が潰れる特異行列は適用できません）'
              : notEnoughMatEnergy
                ? `× エネルギー不足（必要 ${matrixCost} E）`
                : '✓ 緑のワイヤーフレームが変換後の足場位置です（消費 2.0 E）'}
          </div>

          <div className="matrix-actions">
            <button
              type="button"
              id="btn-exec-matrix"
              className="btn-neon-primary"
              disabled={Math.abs(detStaged) < 1e-4 || notEnoughMatEnergy}
              onClick={onExecuteMatrix}
            >
              ▶ 行列変換を実行
            </button>
            <button
              type="button"
              id="btn-inv-matrix"
              className="btn-neon-secondary"
              disabled={!canInvertCurrent}
              onClick={onApplyInverseMatrix}
              title="現在の変換行列 M の逆行列 M⁻¹ を掛けて初期状態へ戻します"
            >
              M⁻¹ 逆行列で復元
            </button>
          </div>
        </div>
      )}

      {/* Undo / Reset */}
      <div className="panel-footer-actions">
        <button
          type="button"
          id="btn-undo"
          className="btn-subtle"
          disabled={!canUndo || isAnimating}
          onClick={onUndo}
        >
          ↶ 1手戻す
        </button>
        <button type="button" id="btn-reset" className="btn-subtle danger" onClick={onReset}>
          ↺ リトライ (R)
        </button>
      </div>

      {/* Formula Log */}
      <div className="formula-history">
        <span className="mini-label">数式ログ</span>
        {history.length === 0 ? (
          <p className="history-empty mono">まだ数式操作は実行されていません</p>
        ) : (
          <ul>
            {history.slice(-3).map((item) => (
              <li key={item.id} className="mono" title={item.detail}>
                <span className="hist-num">#{item.opNumber}</span> {item.formula}
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
};
