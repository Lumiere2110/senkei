import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  add,
  distance,
  formatNum,
  formatVec,
  getTransformSpec,
  isInsideBounds,
  isWithinTolerance,
  mulMatVec,
  norm,
  scale,
  segmentRectHitT,
  type TransformId,
  type Vec2,
} from './math/linalg';
import { sfx } from './audio/sfx';
import {
  MEDAL_ORDER,
  STAGES,
  evaluateMedal,
  isTimedGateOpen,
  sampleWindAt,
} from './game/stages';
import type {
  FailureInfo,
  FormulaLogEntry,
  MedalRank,
  Particle,
  PuzzleSnapshot,
  QueuedVectorStep,
  StageDefinition,
} from './game/types';
import { StageSelect } from './components/StageSelect';
import { TopHud } from './components/TopHud';
import { GameCanvas } from './components/GameCanvas';
import {
  ControlPanel,
  type InputMode,
  type PresetComposeMode,
} from './components/ControlPanel';

function formatStepFormula(
  sign: 1 | -1,
  scalar: number,
  baseVector: Vec2,
  transformId: TransformId,
  effectiveVector: Vec2,
  isHybrid: boolean
): string {
  const op = sign === 1 ? '+' : '-';
  const kStr = Math.abs(scalar - 1) < 1e-6 ? '' : `${formatNum(scalar, 2)}*`;
  const vStr = formatVec(baseVector, 2);

  if (isHybrid && transformId !== 'identity') {
    const spec = getTransformSpec(transformId);
    return `p' = p ${op} ${spec.shortSymbol}(${kStr}${vStr}) = p + ${formatVec(effectiveVector, 2)}`;
  }
  if (kStr) {
    return `p' = p ${op} ${kStr}${vStr}`;
  }
  return `p' = p ${op} ${vStr}`;
}

export function App(): React.ReactElement {
  const [selectedStageId, setSelectedStageId] = useState<string | null>(null);
  const [bestMedals, setBestMedals] = useState<Record<string, MedalRank>>({});
  const [audioEnabled, setAudioEnabled] = useState(true);

  const stage: StageDefinition | null = useMemo(
    () => STAGES.find((s) => s.id === selectedStageId) ?? null,
    [selectedStageId]
  );

  // Visual / Learning aid toggles
  const [showGridLabels, setShowGridLabels] = useState(true);
  const [showDecomposition, setShowDecomposition] = useState(true);
  const [showHint, setShowHint] = useState(false);

  // Input controls state
  const [inputMode, setInputMode] = useState<InputMode>('preset');
  const [presetComposeMode, setPresetComposeMode] = useState<PresetComposeMode>('accumulate');
  const [baseVector, setBaseVector] = useState<Vec2>({ x: 1, y: 0 });
  const [scalar, setScalar] = useState<number>(1);
  const [sign, setSign] = useState<1 | -1>(1);
  const [transformId, setTransformId] = useState<TransformId>('identity');

  // Simulation / stage progress state
  const [primaryPos, setPrimaryPos] = useState<Vec2>({ x: 0, y: 0 });
  const [coupledPos, setCoupledPos] = useState<Vec2 | null>(null);
  const [trailPrimary, setTrailPrimary] = useState<readonly Vec2[]>([]);
  const [trailCoupled, setTrailCoupled] = useState<readonly Vec2[]>([]);
  const [simTime, setSimTime] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [stepsUsed, setStepsUsed] = useState(0);
  const [energyUsed, setEnergyUsed] = useState(0);
  const [logs, setLogs] = useState<readonly FormulaLogEntry[]>([]);
  const [undoStack, setUndoStack] = useState<readonly PuzzleSnapshot[]>([]);
  const [queuedSteps, setQueuedSteps] = useState<readonly QueuedVectorStep[]>([]);
  const [failure, setFailure] = useState<FailureInfo | null>(null);
  const [clearedMedal, setClearedMedal] = useState<MedalRank | null>(null);

  const particlesRef = useRef<Particle[]>([]);
  const nextIdRef = useRef(1);

  const spawnParticles = useCallback((origin: Vec2, color: string, count = 18, speed = 2.8) => {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = speed * (0.45 + Math.random() * 0.8);
      particlesRef.current.push({
        x: origin.x,
        y: origin.y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        color,
        size: 2.5 + Math.random() * 2.5,
      });
    }
  }, []);

  // Compute raw scaled vector & effective transformed vector
  const rawScaledVector = useMemo(
    () => scale(baseVector, sign * scalar),
    [baseVector, sign, scalar]
  );

  const effectiveVector = useMemo(() => {
    if (stage?.mode === 'HYBRID') {
      const spec = getTransformSpec(transformId);
      return mulMatVec(spec.matrix, rawScaledVector);
    }
    return rawScaledVector;
  }, [stage?.mode, transformId, rawScaledVector]);

  const effectiveVectorRef = useRef(effectiveVector);
  useEffect(() => {
    effectiveVectorRef.current = effectiveVector;
  }, [effectiveVector]);

  const initStage = useCallback((target: StageDefinition) => {
    setPrimaryPos(target.start);
    setCoupledPos(target.coupledProbe ? target.coupledProbe.start : null);
    setTrailPrimary([target.start]);
    setTrailCoupled(target.coupledProbe ? [target.coupledProbe.start] : []);
    setBaseVector(target.defaultVector);
    setScalar(1);
    setSign(1);
    setTransformId('identity');
    setSimTime(0);
    setIsRunning(false);
    setStepsUsed(0);
    setEnergyUsed(0);
    setLogs([]);
    setUndoStack([]);
    setQueuedSteps([]);
    setFailure(null);
    setClearedMedal(null);
    setShowHint(false);
    particlesRef.current = [];
  }, []);

  const handleSelectStage = useCallback(
    (stageId: string) => {
      const found = STAGES.find((s) => s.id === stageId);
      if (!found) return;
      sfx.click();
      setSelectedStageId(stageId);
      initStage(found);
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

  const appendLog = useCallback((expression: string, detail: string, stepNum: number) => {
    const id = nextIdRef.current++;
    setLogs((prev) => [...prev.slice(-11), { id, stepNumber: stepNum, expression, detail }]);
  }, []);

  const recordClear = useCallback(
    (currentStage: StageDefinition, finalSteps: number, finalEnergy: number, pos: Vec2) => {
      const medal = evaluateMedal(finalSteps, finalEnergy, currentStage.medals);
      setClearedMedal(medal);
      setIsRunning(false);
      setFailure(null);
      spawnParticles(pos, '#059669', 32, 3.6);
      sfx.clear();
      setBestMedals((prev) => {
        const oldRank = prev[currentStage.id] ?? 'NONE';
        if (MEDAL_ORDER[medal] > MEDAL_ORDER[oldRank]) {
          return { ...prev, [currentStage.id]: medal };
        }
        return prev;
      });
    },
    [spawnParticles]
  );

  const triggerFailure = useCallback(
    (title: string, reason: string, point?: Vec2) => {
      setIsRunning(false);
      setFailure({ title, reason, point });
      if (point) {
        spawnParticles(point, '#DC2626', 22, 3.0);
      }
      sfx.fail();
    },
    [spawnParticles]
  );

  // Track vector changes during Stage 1 realtime action as formula log entries
  const handleChangeBaseVector = useCallback(
    (v: Vec2) => {
      setBaseVector(v);
      sfx.click();
      if (stage?.mode === 'ACTION' && isRunning) {
        const nextEff = scale(v, sign * scalar);
        setStepsUsed((prev) => {
          const nextStep = prev + 1;
          appendLog(
            `v_thrust = ${formatVec(nextEff, 2)}`,
            `リアルタイム推進ベクトル更新: v_net = ${formatVec(nextEff, 2)} + w(t)`,
            nextStep
          );
          return nextStep;
        });
      }
    },
    [stage?.mode, isRunning, sign, scalar, appendLog]
  );

  const handleApplyPresetScale = useCallback(
    (factor: number) => {
      const scaled = scale(baseVector, factor);
      handleChangeBaseVector(scaled);
    },
    [baseVector, handleChangeBaseVector]
  );

  // Stage 1: Real-time simulation loop
  const simStateRef = useRef({
    pos: primaryPos,
    simTime,
    energyUsed,
    stepsUsed,
  });
  useEffect(() => {
    simStateRef.current = { pos: primaryPos, simTime, energyUsed, stepsUsed };
  }, [primaryPos, simTime, energyUsed, stepsUsed]);

  useEffect(() => {
    if (!stage || stage.mode !== 'ACTION' || !isRunning || clearedMedal || failure) {
      return;
    }

    let rafId = 0;
    let lastTs = performance.now();
    let trailAccum = 0;

    const tick = (now: number) => {
      const rawDt = Math.max(0, Math.min(0.04, (now - lastTs) / 1000));
      lastTs = now;

      const subSteps = 3;
      const dt = rawDt / subSteps;

      let curPos = simStateRef.current.pos;
      let curT = simStateRef.current.simTime;
      let curE = simStateRef.current.energyUsed;
      const thrust = effectiveVectorRef.current;

      for (let i = 0; i < subSteps; i++) {
        const w = sampleWindAt(stage, curPos, curT);
        const vNet = add(thrust, w);
        const nextPos = add(curPos, scale(vNet, dt));
        const dE = norm(thrust) * dt;

        if (curE + dE > stage.energyTank + 1e-6) {
          setPrimaryPos(curPos);
          setSimTime(curT);
          setEnergyUsed(stage.energyTank);
          triggerFailure(
            'エネルギー不足',
            `タンク残量が枯渇しました（消費 ${formatNum(curE + dE, 2)} E > 上限 ${stage.energyTank} E）。`,
            curPos
          );
          return;
        }

        if (!isInsideBounds(nextPos, stage.bounds, 0.08)) {
          setPrimaryPos(curPos);
          setSimTime(curT);
          triggerFailure(
            '領域外に逸脱',
            `座標平面の範囲外 ${formatVec(nextPos, 1)} に出ました。`,
            curPos
          );
          return;
        }

        const wallHit = stage.walls.some(
          (wall) => segmentRectHitT(curPos, nextPos, wall, 0.08) !== null
        );
        if (wallHit) {
          setPrimaryPos(nextPos);
          setSimTime(curT);
          triggerFailure(
            '壁に衝突',
            `座標 ${formatVec(nextPos, 2)} 付近で障害物ウォールに接触しました。`,
            nextPos
          );
          return;
        }

        curPos = nextPos;
        curT += dt;
        curE += dE;

        if (stage.goal && isWithinTolerance(curPos, stage.goal, stage.goalTolerance)) {
          setPrimaryPos(curPos);
          setSimTime(curT);
          setEnergyUsed(curE);
          setTrailPrimary((prev) => [...prev, curPos]);
          recordClear(stage, Math.max(1, simStateRef.current.stepsUsed), curE, curPos);
          return;
        }
      }

      simStateRef.current.pos = curPos;
      simStateRef.current.simTime = curT;
      simStateRef.current.energyUsed = curE;

      setPrimaryPos(curPos);
      setSimTime(curT);
      setEnergyUsed(curE);

      trailAccum += rawDt;
      if (trailAccum >= 0.08) {
        trailAccum = 0;
        setTrailPrimary((prev) => (prev.length > 260 ? [...prev.slice(-240), curPos] : [...prev, curPos]));
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [stage, isRunning, clearedMedal, failure, recordClear, triggerFailure]);

  // Stage 3: Timed Program Execution loop
  useEffect(() => {
    if (!stage || stage.mode !== 'HYBRID' || !isRunning || clearedMedal || failure) {
      return;
    }

    const stepDur = stage.stepDurationSec ?? 1.0;
    const totalDuration = queuedSteps.length * stepDur;
    if (totalDuration <= 0) {
      return;
    }

    // Precompute exact waypoints for zero floating drift
    const waypoints: Vec2[] = [stage.start];
    let acc = stage.start;
    for (const q of queuedSteps) {
      acc = add(acc, q.effectiveVector);
      waypoints.push(acc);
    }

    let rafId = 0;
    let lastTs = performance.now();
    let elapsed = 0;
    let prevPos = stage.start;
    let lastStepLogged = -1;

    const tick = (now: number) => {
      const dt = Math.max(0, Math.min(0.035, (now - lastTs) / 1000));
      lastTs = now;
      elapsed = Math.max(0, Math.min(totalDuration, elapsed + dt));

      const stepIdx = Math.max(0, Math.min(queuedSteps.length - 1, Math.floor(elapsed / stepDur)));
      const localT = (elapsed - stepIdx * stepDur) / stepDur;
      const clampedLocalT = Math.max(0, Math.min(1, localT));

      const segStart = waypoints[stepIdx];
      const segVec = queuedSteps[stepIdx].effectiveVector;
      const curPos = add(segStart, scale(segVec, clampedLocalT));

      if (stepIdx !== lastStepLogged) {
        lastStepLogged = stepIdx;
        sfx.step();
        appendLog(
          queuedSteps[stepIdx].expression,
          `Step #${stepIdx + 1} 実行中 (${(stepIdx * stepDur).toFixed(1)}s〜${((stepIdx + 1) * stepDur).toFixed(1)}s)`,
          stepIdx + 1
        );
      }

      // Compute smooth cumulative energy
      let eSoFar = 0;
      for (let i = 0; i < stepIdx; i++) {
        eSoFar += norm(queuedSteps[i].effectiveVector);
      }
      eSoFar += norm(segVec) * clampedLocalT;

      if (!isInsideBounds(curPos, stage.bounds, 0.04)) {
        setPrimaryPos(curPos);
        setSimTime(elapsed);
        triggerFailure('領域外に逸脱', `座標平面の外 ${formatVec(curPos, 2)} に出ました。`, curPos);
        return;
      }

      const wallHit = stage.walls.some(
        (w) => segmentRectHitT(prevPos, curPos, w, 0.05) !== null
      );
      if (wallHit) {
        setPrimaryPos(curPos);
        setSimTime(elapsed);
        triggerFailure(
          '壁に衝突',
          `Step #${stepIdx + 1} (t = ${elapsed.toFixed(2)}s) で障害物に接触しました。`,
          curPos
        );
        return;
      }

      if (stage.timedGate) {
        const open = isTimedGateOpen(stage.timedGate, elapsed);
        const hitsGate = segmentRectHitT(prevPos, curPos, stage.timedGate.rect, 0.05) !== null;
        if (hitsGate && !open) {
          setPrimaryPos(curPos);
          setSimTime(elapsed);
          triggerFailure(
            '時限ゲートに遮断',
            `閉鎖中 (t = ${elapsed.toFixed(2)}s) にゲートへ接触しました（開放: ${stage.timedGate.openStart}s〜${stage.timedGate.openEnd}s）。`,
            curPos
          );
          return;
        }
      }

      prevPos = curPos;
      setPrimaryPos(curPos);
      setSimTime(elapsed);
      setEnergyUsed(eSoFar);
      setTrailPrimary((prev) => [...prev, curPos]);

      if (elapsed >= totalDuration - 1e-6) {
        const finalPos = waypoints[waypoints.length - 1];
        const totalEnergy = queuedSteps.reduce((sum, s) => sum + norm(s.effectiveVector), 0);
        setPrimaryPos(finalPos);
        setEnergyUsed(totalEnergy);
        setTrailPrimary((prev) => [...prev, finalPos]);

        if (stage.goal && isWithinTolerance(finalPos, stage.goal, stage.goalTolerance)) {
          recordClear(stage, queuedSteps.length, totalEnergy, finalPos);
        } else if (stage.goal) {
          const dist = distance(finalPos, stage.goal);
          triggerFailure(
            'ゴール座標不一致',
            `最終座標 ${formatVec(finalPos, 2)} ≠ 目標 ${formatVec(stage.goal, 2)}（誤差 ${formatNum(dist, 2)} > 許容 ${stage.goalTolerance}）。`,
            finalPos
          );
        }
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [stage, isRunning, queuedSteps, clearedMedal, failure, appendLog, recordClear, triggerFailure]);

  // Execute button handler (Stage 1: toggle realtime, Stage 3: launch queued program)
  const handleExecute = useCallback(() => {
    if (!stage || clearedMedal) return;

    if (stage.mode === 'ACTION') {
      if (failure) {
        initStage(stage);
        return;
      }
      if (!isRunning) {
        // Save undo snapshot before starting realtime segment
        setUndoStack((prev) => [
          ...prev,
          {
            primaryPos,
            coupledPos,
            trailPrimary,
            trailCoupled,
            stepsUsed,
            energyUsed,
            logs,
          },
        ]);
        const nextStep = stepsUsed + 1;
        setStepsUsed(nextStep);
        appendLog(
          `p' = p + (${formatVec(effectiveVector, 2)} + w(t))·dt`,
          'リアルタイム合成ベクトル移動を開始',
          nextStep
        );
        sfx.step();
        setIsRunning(true);
      } else {
        sfx.click();
        setIsRunning(false);
      }
      return;
    }

    if (stage.mode === 'HYBRID') {
      if (queuedSteps.length === 0) return;
      setFailure(null);
      setPrimaryPos(stage.start);
      setTrailPrimary([stage.start]);
      setSimTime(0);
      setEnergyUsed(0);
      setStepsUsed(queuedSteps.length);
      setLogs([]);
      setIsRunning(true);
    }
  }, [
    stage,
    clearedMedal,
    failure,
    isRunning,
    initStage,
    primaryPos,
    coupledPos,
    trailPrimary,
    trailCoupled,
    stepsUsed,
    energyUsed,
    logs,
    effectiveVector,
    appendLog,
    queuedSteps.length,
  ]);

  // Step handler (Stage 1: +0.5s impulse, Stage 2: discrete snapshot step)
  const handleStep = useCallback(() => {
    if (!stage || clearedMedal || isRunning) return;
    setFailure(null);

    if (stage.mode === 'ACTION') {
      const duration = 0.5;
      const subSteps = 25;
      const dt = duration / subSteps;

      const snapshot: PuzzleSnapshot = {
        primaryPos,
        coupledPos,
        trailPrimary,
        trailCoupled,
        stepsUsed,
        energyUsed,
        logs,
      };

      let curP = primaryPos;
      let curT = simTime;
      let curE = energyUsed;
      const newTrail = [...trailPrimary];

      for (let i = 0; i < subSteps; i++) {
        const w = sampleWindAt(stage, curP, curT);
        const nextP = add(curP, scale(add(effectiveVector, w), dt));
        const dE = norm(effectiveVector) * dt;

        if (curE + dE > stage.energyTank + 1e-6) {
          triggerFailure(
            'エネルギー不足',
            `タンク残量が不足しています（残量 ${formatNum(stage.energyTank - energyUsed, 2)} E）。`,
            curP
          );
          return;
        }
        if (!isInsideBounds(nextP, stage.bounds, 0.08)) {
          triggerFailure('領域外に逸脱', `範囲外 ${formatVec(nextP, 1)} に出ました。`, curP);
          return;
        }
        if (stage.walls.some((wall) => segmentRectHitT(curP, nextP, wall, 0.08) !== null)) {
          triggerFailure(
            '壁に衝突',
            `座標 ${formatVec(nextP, 2)} で障害物に衝突しました。`,
            nextP
          );
          return;
        }

        curP = nextP;
        curT += dt;
        curE += dE;
        if (i % 5 === 4) newTrail.push(curP);

        if (stage.goal && isWithinTolerance(curP, stage.goal, stage.goalTolerance)) {
          setUndoStack((prev) => [...prev, snapshot]);
          setPrimaryPos(curP);
          setSimTime(curT);
          setEnergyUsed(curE);
          setTrailPrimary([...newTrail, curP]);
          const nextSteps = stepsUsed + 1;
          setStepsUsed(nextSteps);
          appendLog(
            `p' = p + 0.5*(${formatVec(effectiveVector, 2)} + w)`,
            `Step実行でゴール到達: ${formatVec(curP, 2)}`,
            nextSteps
          );
          recordClear(stage, nextSteps, curE, curP);
          return;
        }
      }

      setUndoStack((prev) => [...prev, snapshot]);
      setPrimaryPos(curP);
      setSimTime(curT);
      setEnergyUsed(curE);
      setTrailPrimary(newTrail);
      const nextSteps = stepsUsed + 1;
      setStepsUsed(nextSteps);
      appendLog(
        `p' = p + 0.5*(${formatVec(effectiveVector, 2)} + w)`,
        `現在位置 ${formatVec(curP, 2)}`,
        nextSteps
      );
      spawnParticles(curP, '#0F766E', 10, 1.8);
      sfx.step();
      return;
    }

    if (stage.mode === 'PUZZLE') {
      const cost = norm(effectiveVector);
      if (cost < 1e-6) {
        triggerFailure('ゼロベクトル', '大きさが 0 のベクトルは実行できません。');
        return;
      }

      if (energyUsed + cost > stage.energyTank + 1e-6) {
        triggerFailure(
          'エネルギー不足',
          `必要 ‖u‖ = ${formatNum(cost, 2)} E > 残タンク ${formatNum(
            stage.energyTank - energyUsed,
            2
          )} E。Undo または Reset してください。`,
          primaryPos
        );
        return;
      }

      const nextP1 = add(primaryPos, effectiveVector);
      const coupledStep = stage.coupledProbe
        ? mulMatVec(stage.coupledProbe.couplingMatrix, effectiveVector)
        : null;
      const nextP2 = coupledPos && coupledStep ? add(coupledPos, coupledStep) : null;

      if (!isInsideBounds(nextP1, stage.bounds, 0.02)) {
        triggerFailure(
          '領域外に逸脱',
          `P₁ の移動先 ${formatVec(nextP1, 2)} が座標範囲外です。`,
          primaryPos
        );
        return;
      }
      if (nextP2 && !isInsideBounds(nextP2, stage.bounds, 0.02)) {
        triggerFailure(
          '領域外に逸脱',
          `連動プローブ P₂ の移動先 ${formatVec(nextP2, 2)} が座標範囲外です。`,
          coupledPos ?? undefined
        );
        return;
      }

      for (const wall of stage.walls) {
        const hit1 = segmentRectHitT(primaryPos, nextP1, wall, 0.04);
        if (hit1 !== null) {
          const hitPt = add(primaryPos, scale(effectiveVector, hit1));
          triggerFailure(
            '壁に衝突 (P₁)',
            `P₁ の移動経路が座標 ${formatVec(hitPt, 2)} で障害物に接触します。`,
            hitPt
          );
          return;
        }
        if (coupledPos && nextP2 && coupledStep) {
          const hit2 = segmentRectHitT(coupledPos, nextP2, wall, 0.04);
          if (hit2 !== null) {
            const hitPt = add(coupledPos, scale(coupledStep, hit2));
            triggerFailure(
              '壁に衝突 (P₂)',
              `連動プローブ P₂ の経路が座標 ${formatVec(hitPt, 2)} で障害物に接触します。`,
              hitPt
            );
            return;
          }
        }
      }

      // Valid move -> push snapshot for Undo
      const snapshot: PuzzleSnapshot = {
        primaryPos,
        coupledPos,
        trailPrimary,
        trailCoupled,
        stepsUsed,
        energyUsed,
        logs,
      };
      const nextSteps = stepsUsed + 1;
      const nextEnergy = energyUsed + cost;
      const expr = formatStepFormula(sign, scalar, baseVector, transformId, effectiveVector, false);

      setUndoStack((prev) => [...prev, snapshot]);
      setPrimaryPos(nextP1);
      setCoupledPos(nextP2);
      setTrailPrimary((prev) => [...prev, nextP1]);
      if (nextP2) setTrailCoupled((prev) => [...prev, nextP2]);
      setStepsUsed(nextSteps);
      setEnergyUsed(nextEnergy);
      appendLog(
        expr,
        `P₁: ${formatVec(primaryPos, 2)} → ${formatVec(nextP1, 2)}${
          nextP2 ? ` / P₂ → ${formatVec(nextP2, 2)}` : ''
        }`,
        nextSteps
      );
      spawnParticles(nextP1, '#0F766E', 12, 2.0);
      if (nextP2) spawnParticles(nextP2, '#D97706', 12, 2.0);
      sfx.step();

      // Check simultaneous switch activation
      if (stage.switches && stage.switches.length > 0) {
        const allActive = stage.switches.every((sw) => {
          const target = sw.owner === 'primary' ? nextP1 : nextP2;
          return target !== null && isWithinTolerance(target, sw.pos, stage.goalTolerance);
        });
        if (allActive) {
          recordClear(stage, nextSteps, nextEnergy, nextP1);
        }
      }
    }
  }, [
    stage,
    clearedMedal,
    isRunning,
    primaryPos,
    coupledPos,
    trailPrimary,
    trailCoupled,
    stepsUsed,
    energyUsed,
    logs,
    simTime,
    effectiveVector,
    sign,
    scalar,
    baseVector,
    transformId,
    appendLog,
    recordClear,
    spawnParticles,
    triggerFailure,
  ]);

  // Stage 3: Add vector to execution queue
  const handleQueueAdd = useCallback(() => {
    if (!stage || stage.mode !== 'HYBRID' || isRunning || clearedMedal) return;
    setFailure(null);

    const cost = norm(effectiveVector);
    if (cost < 1e-6) {
      triggerFailure('ゼロベクトル', '大きさが 0 のベクトルはキューに追加できません。');
      return;
    }

    const plannedEnergy =
      queuedSteps.reduce((acc, q) => acc + norm(q.effectiveVector), 0) + cost;
    if (plannedEnergy > stage.energyTank + 1e-6) {
      triggerFailure(
        'エネルギー不足',
        `計画合計 ${formatNum(plannedEnergy, 2)} E がタンク上限 ${stage.energyTank} E を超過します。`
      );
      return;
    }

    const expr = formatStepFormula(sign, scalar, baseVector, transformId, effectiveVector, true);
    const newItem: QueuedVectorStep = {
      id: nextIdRef.current++,
      rawVector: baseVector,
      scalar,
      sign,
      transformId,
      effectiveVector,
      expression: expr,
    };

    const nextQueue = [...queuedSteps, newItem];
    setQueuedSteps(nextQueue);
    setStepsUsed(nextQueue.length);
    setEnergyUsed(plannedEnergy);
    appendLog(expr, `実行キュー #${nextQueue.length} に登録`, nextQueue.length);
    sfx.click();
  }, [
    stage,
    isRunning,
    clearedMedal,
    effectiveVector,
    queuedSteps,
    sign,
    scalar,
    baseVector,
    transformId,
    appendLog,
    triggerFailure,
  ]);

  const handleQueueRemove = useCallback(
    (id: number) => {
      if (!stage || stage.mode !== 'HYBRID' || isRunning) return;
      const nextQueue = queuedSteps.filter((q) => q.id !== id);
      setQueuedSteps(nextQueue);
      setStepsUsed(nextQueue.length);
      setEnergyUsed(nextQueue.reduce((acc, q) => acc + norm(q.effectiveVector), 0));
      setFailure(null);
      sfx.undo();
    },
    [stage, isRunning, queuedSteps]
  );

  // Undo handler (1手戻し)
  const handleUndo = useCallback(() => {
    if (!stage || isRunning) return;
    setFailure(null);
    setClearedMedal(null);

    if (stage.mode === 'HYBRID') {
      if (queuedSteps.length === 0) return;
      const nextQueue = queuedSteps.slice(0, -1);
      setQueuedSteps(nextQueue);
      setPrimaryPos(stage.start);
      setTrailPrimary([stage.start]);
      setSimTime(0);
      setStepsUsed(nextQueue.length);
      setEnergyUsed(nextQueue.reduce((acc, q) => acc + norm(q.effectiveVector), 0));
      setLogs((prev) => prev.slice(0, -1));
      sfx.undo();
      return;
    }

    if (undoStack.length === 0) return;
    const prevSnap = undoStack[undoStack.length - 1];
    setUndoStack((stack) => stack.slice(0, -1));
    setPrimaryPos(prevSnap.primaryPos);
    setCoupledPos(prevSnap.coupledPos);
    setTrailPrimary(prevSnap.trailPrimary);
    setTrailCoupled(prevSnap.trailCoupled);
    setStepsUsed(prevSnap.stepsUsed);
    setEnergyUsed(prevSnap.energyUsed);
    setLogs(prevSnap.logs);
    sfx.undo();
  }, [stage, isRunning, queuedSteps, undoStack]);

  const handleReset = useCallback(() => {
    if (!stage) return;
    sfx.undo();
    initStage(stage);
  }, [stage, initStage]);

  // Keyboard shortcuts (R = reset, Ctrl/Cmd+Z = undo)
  useEffect(() => {
    if (!stage) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        handleReset();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stage, handleReset, handleUndo]);

  if (!stage) {
    return (
      <StageSelect
        stages={STAGES}
        bestMedals={bestMedals}
        audioEnabled={audioEnabled}
        onToggleAudio={handleToggleAudio}
        onSelectStage={handleSelectStage}
      />
    );
  }

  const canUndo =
    stage.mode === 'HYBRID' ? queuedSteps.length > 0 : undoStack.length > 0;
  const nextStage = STAGES.find((s) => s.index === stage.index + 1) ?? null;

  return (
    <div className="gameplay-shell">
      <TopHud
        stage={stage}
        logs={logs}
        audioEnabled={audioEnabled}
        onToggleAudio={handleToggleAudio}
        onBackToSelect={() => {
          setIsRunning(false);
          setSelectedStageId(null);
        }}
      />

      <main className="gameplay-main">
        <div className="canvas-column">
          {/* Debug / Learning Aid Toolbar */}
          <div className="canvas-toolbar">
            <div className="toolbar-left">
              <label className="toggle-pill">
                <input
                  id="toggle-grid-labels"
                  type="checkbox"
                  checked={showGridLabels}
                  onChange={(e) => setShowGridLabels(e.target.checked)}
                />
                <span>座標ラベル表示</span>
              </label>
              <label className="toggle-pill">
                <input
                  id="toggle-decomp"
                  type="checkbox"
                  checked={showDecomposition}
                  onChange={(e) => setShowDecomposition(e.target.checked)}
                />
                <span>ベクトル分解（x/y点線）</span>
              </label>
              <button
                type="button"
                id="toggle-hint-btn"
                className={showHint ? 'hint-btn active' : 'hint-btn'}
                onClick={() => setShowHint((h) => !h)}
              >
                {showHint ? 'ヒントを隠す' : 'ヒント'}
              </button>
            </div>

            <div className="toolbar-right mono">
              <span>p = {formatVec(primaryPos, 2)}</span>
              {coupledPos && <span className="coupled-pill">P₂ = {formatVec(coupledPos, 2)}</span>}
              {(stage.mode === 'ACTION' || stage.mode === 'HYBRID') && (
                <span>t = {simTime.toFixed(2)}s</span>
              )}
            </div>
          </div>

          {showHint && (
            <div className="hint-strip">
              <ul>
                {stage.hints.map((h, i) => (
                  <li key={i}>{h}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Main Coordinate Canvas */}
          <div className="canvas-stage-frame">
            <GameCanvas
              stage={stage}
              primaryPos={primaryPos}
              coupledPos={coupledPos}
              trailPrimary={trailPrimary}
              trailCoupled={trailCoupled}
              stagedRawVector={rawScaledVector}
              stagedEffectiveVector={effectiveVector}
              stagedTransformId={transformId}
              queuedSteps={queuedSteps}
              simTime={simTime}
              isRunning={isRunning}
              isCleared={clearedMedal !== null}
              showGridLabels={showGridLabels}
              showDecomposition={showDecomposition}
              particlesRef={particlesRef}
              failurePoint={failure?.point}
            />

            {/* Failure Feedback Banner with Instant Retry */}
            {failure && (
              <div className="feedback-banner error" role="alert">
                <div className="feedback-copy">
                  <strong>{failure.title}</strong>
                  <span>{failure.reason}</span>
                </div>
                <div className="feedback-actions">
                  {stage.mode === 'HYBRID' && (
                    <button
                      type="button"
                      className="btn-secondary small"
                      onClick={() => {
                        setFailure(null);
                        setPrimaryPos(stage.start);
                        setTrailPrimary([stage.start]);
                        setSimTime(0);
                      }}
                    >
                      設計へ戻る
                    </button>
                  )}
                  <button
                    type="button"
                    id="btn-instant-retry"
                    className="btn-primary small"
                    onClick={handleReset}
                  >
                    即リトライ (R)
                  </button>
                </div>
              </div>
            )}

            {/* Clear Overlay */}
            {clearedMedal && (
              <div className="clear-overlay" role="dialog" aria-label="ステージクリア">
                <div className="clear-modal">
                  <span className={`medal-badge large rank-${clearedMedal.toLowerCase()}`}>
                    {clearedMedal === 'GOLD'
                      ? 'GOLD MEDAL'
                      : clearedMedal === 'SILVER'
                        ? 'SILVER MEDAL'
                        : clearedMedal === 'BRONZE'
                          ? 'BRONZE MEDAL'
                          : 'STAGE CLEAR'}
                  </span>
                  <h2>Stage {stage.index} クリア！</h2>
                  <p className="clear-subtitle">{stage.title}</p>

                  <div className="clear-stats mono">
                    <div>
                      <span>使用手数</span>
                      <strong>{stepsUsed} 手</strong>
                    </div>
                    <div>
                      <span>消費エネルギー</span>
                      <strong>{formatNum(energyUsed, 2)} E</strong>
                    </div>
                  </div>

                  <div className="clear-actions">
                    <button type="button" className="btn-secondary" onClick={handleReset}>
                      再挑戦
                    </button>
                    {nextStage ? (
                      <button
                        type="button"
                        id="btn-next-stage"
                        className="btn-primary"
                        onClick={() => handleSelectStage(nextStage.id)}
                      >
                        次のステージへ →
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn-primary"
                        onClick={() => setSelectedStageId(null)}
                      >
                        ステージ選択へ戻る
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        <ControlPanel
          stage={stage}
          inputMode={inputMode}
          onChangeInputMode={setInputMode}
          presetComposeMode={presetComposeMode}
          onChangePresetComposeMode={setPresetComposeMode}
          baseVector={baseVector}
          scalar={scalar}
          sign={sign}
          transformId={transformId}
          effectiveVector={effectiveVector}
          onChangeBaseVector={handleChangeBaseVector}
          onChangeScalar={(k) => {
            setScalar(k);
            sfx.click();
          }}
          onChangeSign={(s) => {
            setSign(s);
            sfx.click();
          }}
          onChangeTransformId={(id) => {
            setTransformId(id);
            sfx.click();
          }}
          onApplyPresetScale={handleApplyPresetScale}
          isRunning={isRunning}
          canUndo={canUndo}
          onExecute={handleExecute}
          onStep={handleStep}
          onQueueAdd={handleQueueAdd}
          onQueueRemove={handleQueueRemove}
          onUndo={handleUndo}
          onReset={handleReset}
          queuedSteps={queuedSteps}
          stepsUsed={stepsUsed}
          energyUsed={energyUsed}
          simTime={simTime}
        />
      </main>
    </div>
  );
}

export default App;
