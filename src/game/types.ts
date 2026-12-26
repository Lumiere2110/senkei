import type { Box3D, Mat2XZ, Vec3 } from '../math/linalg3d';

export type DifficultyTier = '入門' | '基礎' | '標準' | '応用' | '挑戦';

export type ChapterId = 'ch1-vectors' | 'ch2-matrices' | 'ch3-basis' | 'ch4-systems' | 'ch5-eigen';

export type MathToolMode = 'vector' | 'vector-combo' | 'matrix';

export type TileKind = 'normal' | 'start' | 'goal' | 'floating' | 'moving' | 'disappearing' | 'matrix';

export interface PlatformTile {
  readonly id: string;
  readonly kind: TileKind;
  /** Center position of the tile's TOP surface */
  readonly center: Vec3;
  readonly sizeX: number;
  readonly sizeZ: number;
  readonly thickness?: number;
  readonly neonColor?: string;
  /** For moving platforms: sinusoidal offset vector & angular speed */
  readonly moveAmplitude?: Vec3;
  readonly moveSpeed?: number;
  /** For disappearing platforms: cycle period (s) and solid duration (s) */
  readonly blinkPeriod?: number;
  readonly blinkOnDuration?: number;
  readonly blinkPhase?: number;
}

export interface ObstacleBlock {
  readonly id: string;
  readonly box: Box3D;
  readonly color?: string;
  readonly label?: string;
  /** If linked to a switch, barrier disappears once that switch is activated */
  readonly unlockBySwitchId?: string;
}

export interface PushCubeSpec {
  readonly id: string;
  readonly startPos: Vec3;
  readonly targetSwitchId: string;
  readonly switchPos: Vec3;
  readonly label: string;
}

export interface TerminalDevice {
  readonly id: string;
  readonly pos: Vec3;
  readonly label: string;
  readonly targetMode: MathToolMode;
  readonly targetEntity: 'player' | 'cube' | 'matrix';
}

export interface StarCriteria {
  readonly threeStars: { readonly maxOps: number; readonly maxEnergy: number; readonly maxTimeSec: number };
  readonly twoStars: { readonly maxOps: number; readonly maxEnergy: number };
}

export interface Stage3DDefinition {
  readonly id: string;
  readonly chapterId: ChapterId;
  readonly code: string;
  readonly difficulty: DifficultyTier;
  readonly title: string;
  readonly subtitle: string;
  readonly objectiveBanner: string;
  readonly mathTopic: string;
  readonly allowedModes: readonly MathToolMode[];
  readonly defaultMode: MathToolMode;
  readonly startPos: Vec3;
  readonly goalPos: Vec3;
  readonly defaultVec1: Vec3;
  readonly defaultVec2?: Vec3;
  /** Optional fixed basis vectors for linear combination stages (c1*a + c2*b) */
  readonly basisComboVectors?: {
    readonly a: Vec3;
    readonly b: Vec3;
    readonly labelA: string;
    readonly labelB: string;
  };
  readonly tiles: readonly PlatformTile[];
  readonly obstacles: readonly ObstacleBlock[];
  readonly pushCube?: PushCubeSpec;
  readonly terminals?: readonly TerminalDevice[];
  readonly energyBudget: number;
  readonly stars: StarCriteria;
  readonly hints: readonly string[];
}

export interface ChapterDefinition {
  readonly id: ChapterId;
  readonly number: number;
  readonly title: string;
  readonly subtitle: string;
  readonly topics: readonly string[];
  readonly comingSoon?: boolean;
}

export interface FormulaHistoryItem {
  readonly id: number;
  readonly opNumber: number;
  readonly formula: string;
  readonly detail: string;
}

export interface UndoSnapshot3D {
  readonly playerPos: Vec3;
  readonly cubePos: Vec3 | null;
  readonly switchActive: boolean;
  readonly matrixState: Mat2XZ;
  readonly opsUsed: number;
  readonly energyUsed: number;
  readonly history: readonly FormulaHistoryItem[];
}

export interface StageClearRecord {
  readonly cleared: boolean;
  readonly bestStars: number;
  readonly bestOps: number;
  readonly bestEnergy: number;
  readonly bestTimeSec: number;
}

export interface VectorPreviewResult {
  readonly valid: boolean;
  readonly targetPos: Vec3;
  readonly energyCost: number;
  readonly hasLandingTile: boolean;
  readonly blockedByObstacle: boolean;
  readonly blockedReason?: string;
  readonly hitPoint?: Vec3;
}
