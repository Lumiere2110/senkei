import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  MAT2_IDENTITY,
  detMat2XZ,
  formatMat2XZ,
  formatNum,
  formatVec3,
  invMat2XZ,
  linearCombination3,
  mat2RotationXZ,
  mat2ScaleXZ,
  mulMat2XZ,
  norm3,
  scale3,
  vec3,
  type Mat2XZ,
  type Vec3,
} from './math/linalg3d';
import { sfx } from './audio/sfx';
import {
  evaluateStars,
  evaluateVectorPreview,
  isCubeOnSwitch,
  isGoalReached,
} from './game/physics';
import { CHAPTERS, STAGES_3D, getNextStage, getStageById } from './game/stages';
import type {
  FormulaHistoryItem,
  MathToolMode,
  Stage3DDefinition,
  StageClearRecord,
  TerminalDevice,
  UndoSnapshot3D,
} from './game/types';
import { StageSelect } from './components/StageSelect';
import { Scene3D, type ActiveFlightAnim } from './components/Scene3D';
import { MathPanel } from './components/MathPanel';
import { HudOverlay } from './components/HudOverlay';

const PROGRESS_STORAGE_KEY = 'vector-lab-progress-v1';

function loadSavedProgress(): Record<string, StageClearRecord> {
  try {
    const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, StageClearRecord>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function App(): React.ReactElement {
  const [selectedStageId, setSelectedStageId] = useState<string | null>(null);
  const [progress, setProgress] = useState<Record<string, StageClearRecord>>(loadSavedProgress);
  const [unlockAll, setUnlockAll] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(true);

  const stage: Stage3DDefinition | null = useMemo(
    () => (selectedStageId ? getStageById(selectedStageId) ?? null : null),
    [selectedStageId]
  );

  // UI state
  const [panelCollapsed, setPanelCollapsed] = useState(false);
  const [showCoordLabels, setShowCoordLabels] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [hintLevel, setHintLevel] = useState(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [nearTerminal, setNearTerminal] = useState<TerminalDevice | null>(null);

  // Math input state
  const [mathMode, setMathMode] = useState<MathToolMode>('vector');
  const [targetEntity, setTargetEntity] = useState<'player' | 'cube'>('player');
  const [vec1, setVec1] = useState<Vec3>(vec3(2, 0, 0));
  const [vec2, setVec2] = useState<Vec3>(vec3(0, 0, -1));
  const [scalar1, setScalar1] = useState(1);
  const [scalar2, setScalar2] = useState(1);
  const [matrixState, setMatrixState] = useState<Mat2XZ>(MAT2_IDENTITY);
  const [stagedMatrix, setStagedMatrix] = useState<Mat2XZ>(mat2RotationXZ(90));

  // Simulation state
  const [playerPos, setPlayerPos] = useState<Vec3>(vec3(0, 0, 0));
  const [cubePos, setCubePos] = useState<Vec3 | null>(null);
  const [switchActive, setSwitchActive] = useState(false);
  const [flightAnim, setFlightAnim] = useState<ActiveFlightAnim | null>(null);
  const [opsUsed, setOpsUsed] = useState(0);
  const [energyUsed, setEnergyUsed] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [history, setHistory] = useState<readonly FormulaHistoryItem[]>([]);
  const [undoStack, setUndoStack] = useState<readonly UndoSnapshot3D[]>([]);
  const [clearResult, setClearResult] = useState<{
    stars: number;
    ops: number;
    energy: number;
    timeSec: number;
  } | null>(null);

  const nextIdRef = useRef(1);

  const saveProgress = useCallback((next: Record<string, StageClearRecord>) => {
    setProgress(next);
    try {
      window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota / private mode errors
    }
  }, []);

  const initStage = useCallback((target: Stage3DDefinition) => {
    setPlayerPos(target.startPos);
    setCubePos(target.pushCube ? target.pushCube.startPos : null);
    setSwitchActive(false);
    setFlightAnim(null);
    setMathMode(target.defaultMode);
    setTargetEntity(target.pushCube ? 'cube' : 'player');
    setVec1(target.basisComboVectors ? target.basisComboVectors.a : target.defaultVec1);
    setVec2(
      target.basisComboVectors
        ? target.basisComboVectors.b
        : target.defaultVec2 ?? vec3(0, 0, -1)
    );
    setScalar1(1);
    setScalar2(target.basisComboVectors ? 0 : 1);
    setMatrixState(MAT2_IDENTITY);
    setStagedMatrix(
      target.id === 'ch2-s2' ? mat2ScaleXZ(2, 1) : mat2RotationXZ(90)
    );
    setOpsUsed(0);
    setEnergyUsed(0);
    setElapsedSec(0);
    setHistory([]);
    setUndoStack([]);
    setHintLevel(0);
    setMenuOpen(false);
    setToastMessage(null);
    setNearTerminal(null);
    setClearResult(null);
    setPanelCollapsed(false);
  }, []);

  const handleSelectStage = useCallback(
    (stageId: string) => {
      const target = getStageById(stageId);
      if (!target) return;
      sfx.click();
      setSelectedStageId(stageId);
      initStage(target);
    },
    [initStage]
  );

  const handleToggleAudio = useCallback(() => {
    setAudioEnabled((prev) => {
      const next = !prev;
      sfx.setEnabled(next);
      if (next) sfx.click();
      return next;
    });
  }, []);

  // Stage elapsed timer
  useEffect(() => {
    if (!stage || menuOpen || clearResult) return;
    const timer = window.setInterval(() => {
      setElapsedSec((t) => t + 0.1);
    }, 100);
    return () => window.clearInterval(timer);
  }, [stage, menuOpen, clearResult]);

  // Compute scaled vectors & resultant
  const scaledV1 = useMemo(() => {
    const base = stage?.basisComboVectors && mathMode === 'vector-combo'
      ? stage.basisComboVectors.a
      : vec1;
    return scale3(base, scalar1);
  }, [stage, mathMode, vec1, scalar1]);

  const scaledV2 = useMemo(() => {
    if (mathMode !== 'vector-combo') return null;
    const base = stage?.basisComboVectors ? stage.basisComboVectors.b : vec2;
    return scale3(base, scalar2);
  }, [stage, mathMode, vec2, scalar2]);

  const resultantVec = useMemo(() => {
    if (mathMode === 'vector-combo' && scaledV2) {
      const baseA = stage?.basisComboVectors ? stage.basisComboVectors.a : vec1;
      const baseB = stage?.basisComboVectors ? stage.basisComboVectors.b : vec2;
      return linearCombination3(scalar1, baseA, scalar2, baseB);
    }
    return scaledV1;
  }, [mathMode, scaledV1, scaledV2, stage, vec1, vec2, scalar1, scalar2]);

  const activeOrigin = useMemo(() => {
    if (targetEntity === 'cube' && cubePos) return cubePos;
    return playerPos;
  }, [targetEntity, cubePos, playerPos]);

  // Live 3D vector preview validation
  const vectorPreview = useMemo(() => {
    if (!stage || mathMode === 'matrix') return null;
    return evaluateVectorPreview(
      activeOrigin,
      resultantVec,
      stage,
      elapsedSec,
      matrixState,
      switchActive,
      targetEntity === 'cube'
    );
  }, [stage, mathMode, activeOrigin, resultantVec, elapsedSec, matrixState, switchActive, targetEntity]);

  const triggerClear = useCallback(
    (finalOps: number, finalEnergy: number) => {
      if (!stage || clearResult) return;
      const stars = evaluateStars(finalOps, finalEnergy, elapsedSec, stage.stars);
      setClearResult({
        stars,
        ops: finalOps,
        energy: finalEnergy,
        timeSec: elapsedSec,
      });
      setToastMessage(null);
      sfx.clear();

      const prev = progress[stage.id];
      const nextRec: StageClearRecord = {
        cleared: true,
        bestStars: Math.max(prev?.bestStars ?? 0, stars),
        bestOps: prev ? Math.min(prev.bestOps, finalOps) : finalOps,
        bestEnergy: prev ? Math.min(prev.bestEnergy, finalEnergy) : finalEnergy,
        bestTimeSec: prev ? Math.min(prev.bestTimeSec, elapsedSec) : elapsedSec,
      };
      saveProgress({ ...progress, [stage.id]: nextRec });
    },
    [stage, clearResult, elapsedSec, progress, saveProgress]
  );

  // Execute Vector or Linear Combination
  const handleExecuteVector = useCallback(() => {
    if (!stage || !vectorPreview || flightAnim || clearResult) return;
    if (!vectorPreview.valid) {
      setToastMessage(vectorPreview.blockedReason ?? '実行できません');
      sfx.fail();
      return;
    }

    const cost = norm3(resultantVec);
    if (energyUsed + cost > stage.energyBudget + 1e-6) {
      setToastMessage(
        `エネルギー不足：必要 ${formatNum(cost, 2)} E > 残量 ${formatNum(
          stage.energyBudget - energyUsed,
          2
        )} E`
      );
      sfx.fail();
      return;
    }

    // Push Undo snapshot
    const snapshot: UndoSnapshot3D = {
      playerPos,
      cubePos,
      switchActive,
      matrixState,
      opsUsed,
      energyUsed,
      history,
    };
    setUndoStack((s) => [...s, snapshot]);

    const nextOps = opsUsed + 1;
    const nextEnergy = energyUsed + cost;
    const subject = targetEntity === 'cube' ? 'Cube' : 'P';
    const formula =
      mathMode === 'vector-combo'
        ? `${subject}' = ${subject} + ${formatNum(scalar1, 1)}v₁ + ${formatNum(
            scalar2,
            1
          )}v₂ = ${formatVec3(vectorPreview.targetPos, 1)}`
        : `${subject}' = ${subject} + ${formatVec3(resultantVec, 1)} = ${formatVec3(
            vectorPreview.targetPos,
            1
          )}`;

    setOpsUsed(nextOps);
    setEnergyUsed(nextEnergy);
    setHistory((h) => [
      ...h.slice(-11),
      {
        id: nextIdRef.current++,
        opNumber: nextOps,
        formula,
        detail: `消費 ${formatNum(cost, 2)} E`,
      },
    ]);
    setToastMessage(null);
    sfx.vectorLaunch();

    setFlightAnim({
      id: nextIdRef.current++,
      entity: targetEntity,
      from: activeOrigin,
      to: vectorPreview.targetPos,
      arcHeight: targetEntity === 'cube' ? 0.14 : Math.min(1.1, 0.35 + cost * 0.12),
      durationSec: Math.max(0.35, Math.min(0.75, 0.25 + cost * 0.08)),
    });
  }, [
    stage,
    vectorPreview,
    flightAnim,
    clearResult,
    resultantVec,
    energyUsed,
    playerPos,
    cubePos,
    switchActive,
    matrixState,
    opsUsed,
    history,
    targetEntity,
    mathMode,
    scalar1,
    scalar2,
    activeOrigin,
  ]);

  const handleFlightComplete = useCallback(
    (anim: ActiveFlightAnim) => {
      setFlightAnim(null);
      if (!stage) return;

      if (anim.entity === 'player') {
        setPlayerPos(anim.to);
        if (isGoalReached(anim.to, stage.goalPos)) {
          triggerClear(opsUsed, energyUsed);
        }
      } else {
        setCubePos(anim.to);
        if (stage.pushCube && isCubeOnSwitch(anim.to, stage.pushCube.switchPos)) {
          setSwitchActive(true);
          setTargetEntity('player');
          setToastMessage('スイッチ起動！ エネルギー扉が解放されました。ゴールへ進みましょう！');
          sfx.switchUnlock();
        }
      }
    },
    [stage, opsUsed, energyUsed, triggerClear]
  );

  // Execute 2x2 Matrix Transformation
  const handleExecuteMatrix = useCallback(() => {
    if (!stage || clearResult) return;
    const det = detMat2XZ(stagedMatrix);
    if (Math.abs(det) < 1e-4) {
      setToastMessage('det(T) = 0 の特異行列は適用できません');
      sfx.fail();
      return;
    }

    const matrixCost = 2.0;
    if (energyUsed + matrixCost > stage.energyBudget + 1e-6) {
      setToastMessage('エネルギー不足のため行列変換を実行できません');
      sfx.fail();
      return;
    }

    const snapshot: UndoSnapshot3D = {
      playerPos,
      cubePos,
      switchActive,
      matrixState,
      opsUsed,
      energyUsed,
      history,
    };
    setUndoStack((s) => [...s, snapshot]);

    const nextMat = mulMat2XZ(stagedMatrix, matrixState);
    const nextOps = opsUsed + 1;
    const nextEnergy = energyUsed + matrixCost;

    setMatrixState(nextMat);
    setOpsUsed(nextOps);
    setEnergyUsed(nextEnergy);
    setHistory((h) => [
      ...h.slice(-11),
      {
        id: nextIdRef.current++,
        opNumber: nextOps,
        formula: `M' = ${formatMat2XZ(stagedMatrix)} · M`,
        detail: `合成後行列: ${formatMat2XZ(nextMat)} (det=${formatNum(detMat2XZ(nextMat), 2)})`,
      },
    ]);
    setStagedMatrix(MAT2_IDENTITY);
    setToastMessage('空間の線形変換を適用しました！ 橋が繋がったら WASD で渡れます。');
    sfx.matrixTransform();
  }, [
    stage,
    clearResult,
    stagedMatrix,
    energyUsed,
    playerPos,
    cubePos,
    switchActive,
    matrixState,
    opsUsed,
    history,
  ]);

  const handleApplyInverseMatrix = useCallback(() => {
    if (!stage || clearResult) return;
    const inv = invMat2XZ(matrixState);
    if (!inv) {
      setToastMessage('逆行列が存在しません (det = 0)');
      sfx.fail();
      return;
    }

    const snapshot: UndoSnapshot3D = {
      playerPos,
      cubePos,
      switchActive,
      matrixState,
      opsUsed,
      energyUsed,
      history,
    };
    setUndoStack((s) => [...s, snapshot]);

    const nextOps = opsUsed + 1;
    setMatrixState(MAT2_IDENTITY);
    setStagedMatrix(MAT2_IDENTITY);
    setOpsUsed(nextOps);
    setHistory((h) => [
      ...h.slice(-11),
      {
        id: nextIdRef.current++,
        opNumber: nextOps,
        formula: `M⁻¹ · M = I (${formatMat2XZ(inv)})`,
        detail: '逆行列により空間を初期状態へ復元',
      },
    ]);
    setToastMessage('逆行列 M⁻¹ を適用し、空間を元の状態に戻しました。');
    sfx.matrixTransform();
  }, [stage, clearResult, matrixState, playerPos, cubePos, switchActive, opsUsed, energyUsed, history]);

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0 || flightAnim) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setPlayerPos(prev.playerPos);
    setCubePos(prev.cubePos);
    setSwitchActive(prev.switchActive);
    setMatrixState(prev.matrixState);
    setOpsUsed(prev.opsUsed);
    setEnergyUsed(prev.energyUsed);
    setHistory(prev.history);
    setToastMessage(null);
    setClearResult(null);
    sfx.undo();
  }, [undoStack, flightAnim]);

  const handleReset = useCallback(() => {
    if (!stage) return;
    sfx.undo();
    initStage(stage);
  }, [stage, initStage]);

  const handleInteractTerminal = useCallback(() => {
    if (!nearTerminal) return;
    sfx.click();
    setPanelCollapsed(false);
    setMathMode(nearTerminal.targetMode);
    if (nearTerminal.targetEntity === 'cube') {
      setTargetEntity('cube');
    } else if (nearTerminal.targetEntity === 'player') {
      setTargetEntity('player');
    }
    setToastMessage(`${nearTerminal.label} に接続しました。右パネルから操作してください。`);
  }, [nearTerminal]);

  const handlePlayerFall = useCallback(() => {
    if (!stage) return;
    sfx.fail();
    setToastMessage('足場から落下しました！ スタート地点へ復帰しました。');
    setPlayerPos(stage.startPos);
  }, [stage]);

  // Global keyboard shortcuts (R, Esc, Tab, E, Ctrl+Z)
  useEffect(() => {
    if (!stage) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') {
        if (e.key === 'Escape') {
          (e.target as HTMLElement).blur();
        }
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        setMenuOpen((m) => !m);
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        handleReset();
      } else if (e.key === 'Tab') {
        e.preventDefault();
        setPanelCollapsed((c) => !c);
      } else if ((e.key === 'e' || e.key === 'E') && nearTerminal) {
        e.preventDefault();
        handleInteractTerminal();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stage, nearTerminal, handleReset, handleInteractTerminal, handleUndo]);

  if (!stage) {
    return (
      <StageSelect
        chapters={CHAPTERS}
        stages={STAGES_3D}
        progress={progress}
        unlockAll={unlockAll}
        onToggleUnlockAll={() => {
          sfx.click();
          setUnlockAll((u) => !u);
        }}
        audioEnabled={audioEnabled}
        onToggleAudio={handleToggleAudio}
        onSelectStage={handleSelectStage}
      />
    );
  }

  const nextStage = getNextStage(stage.id);
  const remainingEnergy = Math.max(0, stage.energyBudget - energyUsed);
  const previewMatrix =
    mathMode === 'matrix' &&
    (Math.abs(stagedMatrix.a - 1) > 1e-4 ||
      Math.abs(stagedMatrix.b) > 1e-4 ||
      Math.abs(stagedMatrix.c) > 1e-4 ||
      Math.abs(stagedMatrix.d - 1) > 1e-4)
      ? stagedMatrix
      : null;

  return (
    <div className="game-viewport">
      <Scene3D
        stage={stage}
        playerPos={playerPos}
        onSyncPlayerPos={setPlayerPos}
        cubePos={cubePos}
        switchActive={switchActive}
        matrixState={matrixState}
        previewMatrix={previewMatrix}
        mathMode={mathMode}
        targetEntity={targetEntity}
        previewVec1={scaledV1}
        previewVec2={scaledV2}
        previewResultant={resultantVec}
        vectorPreview={vectorPreview}
        flightAnim={flightAnim}
        onFlightComplete={handleFlightComplete}
        onGoalReached={() => triggerClear(opsUsed, energyUsed)}
        onPlayerFall={handlePlayerFall}
        onNearTerminalChange={setNearTerminal}
        onJumpSfx={() => sfx.jump()}
        paused={menuOpen}
        cleared={clearResult !== null}
        showCoordLabels={showCoordLabels}
        panelExpanded={!panelCollapsed}
      />

      <HudOverlay
        stage={stage}
        opsUsed={opsUsed}
        energyUsed={energyUsed}
        elapsedSec={elapsedSec}
        hintLevel={hintLevel}
        onAdvanceHint={() => {
          sfx.click();
          setHintLevel((lvl) => (lvl < stage.hints.length ? lvl + 1 : 0));
        }}
        onCloseHint={() => setHintLevel(0)}
        showCoordLabels={showCoordLabels}
        onToggleCoordLabels={() => {
          sfx.click();
          setShowCoordLabels((v) => !v);
        }}
        audioEnabled={audioEnabled}
        onToggleAudio={handleToggleAudio}
        nearTerminal={nearTerminal}
        onInteractTerminal={handleInteractTerminal}
        toastMessage={toastMessage}
        onRetry={handleReset}
        menuOpen={menuOpen}
        onOpenMenu={() => setMenuOpen(true)}
        onCloseMenu={() => setMenuOpen(false)}
        onBackToSelect={() => {
          sfx.click();
          setSelectedStageId(null);
        }}
        clearResult={clearResult}
        hasNextStage={nextStage !== null}
        onNextStage={() => {
          if (nextStage) handleSelectStage(nextStage.id);
        }}
      />

      <MathPanel
        stage={stage}
        collapsed={panelCollapsed}
        onToggleCollapse={() => {
          sfx.click();
          setPanelCollapsed((c) => !c);
        }}
        mathMode={mathMode}
        onChangeMathMode={(m) => {
          sfx.click();
          setMathMode(m);
        }}
        targetEntity={targetEntity}
        onChangeTargetEntity={(ent) => {
          sfx.click();
          setTargetEntity(ent);
        }}
        vec1={vec1}
        vec2={vec2}
        scalar1={scalar1}
        scalar2={scalar2}
        onChangeVec1={setVec1}
        onChangeVec2={setVec2}
        onChangeScalar1={setScalar1}
        onChangeScalar2={setScalar2}
        resultantVec={resultantVec}
        vectorPreview={vectorPreview}
        matrixState={matrixState}
        stagedMatrix={stagedMatrix}
        onChangeStagedMatrix={(m) => {
          sfx.click();
          setStagedMatrix(m);
        }}
        isAnimating={flightAnim !== null}
        canUndo={undoStack.length > 0}
        remainingEnergy={remainingEnergy}
        onExecuteVector={handleExecuteVector}
        onExecuteMatrix={handleExecuteMatrix}
        onApplyInverseMatrix={handleApplyInverseMatrix}
        onUndo={handleUndo}
        onReset={handleReset}
        history={history}
      />
    </div>
  );
}

export default App;
