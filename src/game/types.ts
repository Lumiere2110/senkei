import type { Mat2, Rect2D, TransformId, Vec2 } from '../math/linalg';

export type StageMode = 'ACTION' | 'PUZZLE' | 'HYBRID';

export type MedalRank = 'GOLD' | 'SILVER' | 'BRONZE' | 'CLEAR' | 'NONE';

export interface MedalCriteria {
  readonly gold: { readonly maxSteps: number; readonly maxEnergy: number };
  readonly silver: { readonly maxSteps: number; readonly maxEnergy: number };
  readonly bronze: { readonly maxSteps: number; readonly maxEnergy: number };
}

export interface WindZone {
  readonly id: string;
  readonly label: string;
  readonly rect: Rect2D;
  readonly vectorAt: (timeSec: number) => Vec2;
}

export interface SwitchTarget {
  readonly id: string;
  readonly label: string;
  readonly pos: Vec2;
  readonly owner: 'primary' | 'coupled';
}

export interface TimedGate {
  readonly rect: Rect2D;
  readonly period: number;
  readonly openStart: number;
  readonly openEnd: number;
  readonly label: string;
}

export interface StageDefinition {
  readonly id: string;
  readonly index: number;
  readonly mode: StageMode;
  readonly title: string;
  readonly subtitle: string;
  readonly conceptNote: string;
  readonly clearCondition: string;
  readonly bounds: Rect2D;
  readonly start: Vec2;
  readonly defaultVector: Vec2;
  readonly goal?: Vec2;
  readonly goalTolerance: number;
  readonly walls: readonly Rect2D[];
  readonly windZones?: readonly WindZone[];
  readonly coupledProbe?: {
    readonly start: Vec2;
    readonly couplingMatrix: Mat2;
    readonly couplingLabel: string;
  };
  readonly switches?: readonly SwitchTarget[];
  readonly timedGate?: TimedGate;
  readonly stepDurationSec?: number;
  readonly energyTank: number;
  readonly medals: MedalCriteria;
  readonly hints: readonly string[];
}

export interface FormulaLogEntry {
  readonly id: number;
  readonly stepNumber: number;
  readonly expression: string;
  readonly detail: string;
}

export interface QueuedVectorStep {
  readonly id: number;
  readonly rawVector: Vec2;
  readonly scalar: number;
  readonly sign: 1 | -1;
  readonly transformId: TransformId;
  readonly effectiveVector: Vec2;
  readonly expression: string;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export interface PuzzleSnapshot {
  readonly primaryPos: Vec2;
  readonly coupledPos: Vec2 | null;
  readonly trailPrimary: readonly Vec2[];
  readonly trailCoupled: readonly Vec2[];
  readonly stepsUsed: number;
  readonly energyUsed: number;
  readonly logs: readonly FormulaLogEntry[];
}

export interface FailureInfo {
  readonly title: string;
  readonly reason: string;
  readonly point?: Vec2;
}
