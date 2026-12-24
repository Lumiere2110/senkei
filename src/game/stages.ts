import { MAT2_REFLECT_X, vec, type Vec2 } from '../math/linalg';
import type { MedalCriteria, MedalRank, StageDefinition, TimedGate } from './types';

export const WORLD_BOUNDS = {
  minX: -6,
  maxX: 6,
  minY: -4,
  maxY: 4,
} as const;

export const STAGES: readonly StageDefinition[] = [
  {
    id: 'stage-1-action',
    index: 1,
    mode: 'ACTION',
    title: '風洞の合成ベクトル',
    subtitle: 'リアルタイム移動 + 変動ベクトル場',
    conceptNote: '推進ベクトル v と風場 w(t) の合成 v_net = v + w(t) で障害物を回避する',
    clearCondition: 'ゴール g = (4, 2) へ到達（厳密許容誤差 ε = 0.30）',
    bounds: WORLD_BOUNDS,
    start: vec(-4, -2),
    defaultVector: vec(1, 2),
    goal: vec(4, 2),
    goalTolerance: 0.3,
    walls: [
      { minX: -1.5, maxX: -0.5, minY: -4, maxY: 0.5 },
      { minX: 1.5, maxX: 2.5, minY: -0.5, maxY: 4 },
    ],
    windZones: [
      {
        id: 'wind-down',
        label: 'w₁(t) 変動下降風',
        rect: { minX: -0.5, maxX: 1.5, minY: -3.8, maxY: 3.8 },
        vectorAt: (t: number) =>
          vec(0.25 * Math.cos(1.4 * t), -1.35 + 0.45 * Math.sin(1.4 * t)),
      },
      {
        id: 'wind-head',
        label: 'w₂(t) 逆風',
        rect: { minX: 2.5, maxX: 5.8, minY: -3.8, maxY: 3.8 },
        vectorAt: (t: number) => vec(-0.95, 0.35 * Math.sin(1.9 * t)),
      },
    ],
    energyTank: 45,
    medals: {
      gold: { maxSteps: 6, maxEnergy: 20 },
      silver: { maxSteps: 10, maxEnergy: 28 },
      bronze: { maxSteps: 16, maxEnergy: 38 },
    },
    hints: [
      '破線のゴースト軌道で風との合成結果 v_net = v + w(t) を事前確認できます。',
      '中央の下降風ゾーンを利用すると少ないエネルギーで下通路を抜けられます。',
      'ゴール手前の逆風 w₂(t) には 2*v や +e₁ を足して押し切ってください。',
    ],
  },
  {
    id: 'stage-2-puzzle',
    index: 2,
    mode: 'PUZZLE',
    title: '同期プローブと基底共鳴',
    subtitle: 'スナップショット型ベクトル合成パズル',
    conceptNote: 'P₁ は +v、連動プローブ P₂ は x軸鏡映 +(vₓ, -vᵧ) で同時移動する',
    clearCondition: 'SW-1 (2, 2) と SW-2 (2, -2) を厳密座標一致 (ε = 0.001) で同時起動',
    bounds: WORLD_BOUNDS,
    start: vec(-4, -2),
    defaultVector: vec(2, 4),
    goalTolerance: 0.001,
    walls: [
      { minX: -1.4, maxX: -0.6, minY: -1.1, maxY: 1.1 },
      { minX: 0.5, maxX: 1.2, minY: 1.7, maxY: 3.8 },
      { minX: -3.3, maxX: -2.5, minY: 1.4, maxY: 3.8 },
    ],
    coupledProbe: {
      start: vec(-4, 2),
      couplingMatrix: MAT2_REFLECT_X,
      couplingLabel: "P₂' = P₂ + (vₓ, -vᵧ)",
    },
    switches: [
      { id: 'sw-1', label: 'SW-1', pos: vec(2, 2), owner: 'primary' },
      { id: 'sw-2', label: 'SW-2', pos: vec(2, -2), owner: 'coupled' },
    ],
    energyTank: 24,
    medals: {
      gold: { maxSteps: 3, maxEnergy: 9.5 },
      silver: { maxSteps: 5, maxEnergy: 12.0 },
      bronze: { maxSteps: 8, maxEnergy: 16.0 },
    },
    hints: [
      '両プローブとも壁に触れずに進む必要があります（1手戻し Undo 対応）。',
      'プリセット e₁, e₂ のみでもクリア可能ですが、斜め合成ベクトルを使うと3手で金メダルを狙えます。',
      '合計移動量は ΔP₁ = (6, 4)、ΔP₂ = (6, -4) です。',
    ],
  },
  {
    id: 'stage-3-hybrid',
    index: 3,
    mode: 'HYBRID',
    title: '線形変換と時限ゲート',
    subtitle: '事前設計キュー + 時間経過実行フェーズ',
    conceptNote: '簡易変換トグル（90°回転 R₉₀ / 鏡映 M）でベクトルを設計し、時限ゲートを突破する',
    clearCondition: '時限ゲート開放中 (1.5s〜3.2s) に通過し、最終座標 g = (4, 2) へ厳密一致',
    bounds: WORLD_BOUNDS,
    start: vec(-4, -2),
    defaultVector: vec(2, 3),
    goal: vec(4, 2),
    goalTolerance: 0.001,
    walls: [
      { minX: -1.5, maxX: -0.5, minY: -3.8, maxY: 0.2 },
      { minX: 1.6, maxX: 2.4, minY: 1.2, maxY: 3.8 },
      { minX: 1.6, maxX: 2.4, minY: -3.8, maxY: -1.6 },
    ],
    timedGate: {
      rect: { minX: 1.88, maxX: 2.12, minY: -1.6, maxY: 1.2 },
      period: 4.0,
      openStart: 1.5,
      openEnd: 3.2,
      label: '時限ゲート',
    },
    stepDurationSec: 1.0,
    energyTank: 26,
    medals: {
      gold: { maxSteps: 3, maxEnergy: 11.5 },
      silver: { maxSteps: 4, maxEnergy: 13.5 },
      bronze: { maxSteps: 6, maxEnergy: 18.0 },
    },
    hints: [
      '1ステップ = 1.0秒 で順に実行されます。まずキューにベクトルを積んでから実行してください。',
      '時限ゲートは周期4.0秒のうち 1.5s〜3.2s の間だけ開放されます。',
      '第2章への橋渡しとして、変換トグル R₉₀（90°回転）や M（鏡映）で入力ベクトルの向きを変えられます。',
    ],
  },
];

export function isTimedGateOpen(gate: TimedGate, timeSec: number): boolean {
  const phase = ((timeSec % gate.period) + gate.period) % gate.period;
  return phase >= gate.openStart && phase <= gate.openEnd;
}

export function evaluateMedal(
  stepsUsed: number,
  energyUsed: number,
  criteria: MedalCriteria
): MedalRank {
  if (stepsUsed <= criteria.gold.maxSteps && energyUsed <= criteria.gold.maxEnergy + 1e-6) {
    return 'GOLD';
  }
  if (stepsUsed <= criteria.silver.maxSteps && energyUsed <= criteria.silver.maxEnergy + 1e-6) {
    return 'SILVER';
  }
  if (stepsUsed <= criteria.bronze.maxSteps && energyUsed <= criteria.bronze.maxEnergy + 1e-6) {
    return 'BRONZE';
  }
  return 'CLEAR';
}

export function sampleWindAt(stage: StageDefinition, pos: Vec2, timeSec: number): Vec2 {
  if (!stage.windZones) return vec(0, 0);
  let wx = 0;
  let wy = 0;
  for (const zone of stage.windZones) {
    if (
      pos.x >= zone.rect.minX &&
      pos.x <= zone.rect.maxX &&
      pos.y >= zone.rect.minY &&
      pos.y <= zone.rect.maxY
    ) {
      const w = zone.vectorAt(timeSec);
      wx += w.x;
      wy += w.y;
    }
  }
  return vec(wx, wy);
}

export const MEDAL_ORDER: Record<MedalRank, number> = {
  NONE: 0,
  CLEAR: 1,
  BRONZE: 2,
  SILVER: 3,
  GOLD: 4,
};
