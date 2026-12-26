import {
  add3,
  boxFromCenterSize,
  distance3,
  lerp3,
  norm3,
  pointInQuadXZ,
  scale3,
  segmentBox3DHitT,
  transformBoxXZ,
  vec3,
  type Box3D,
  type Mat2XZ,
  type Vec3,
} from '../math/linalg3d';
import type {
  ObstacleBlock,
  PlatformTile,
  Stage3DDefinition,
  StarCriteria,
  VectorPreviewResult,
} from './types';

export interface ResolvedTile {
  readonly tile: PlatformTile;
  readonly active: boolean;
  readonly topY: number;
  readonly thickness: number;
  readonly bounds: Box3D;
  readonly cornersXZ: readonly { readonly x: number; readonly z: number }[];
  readonly centerWorld: Vec3;
}

export function isDisappearingTileSolid(tile: PlatformTile, timeSec: number): boolean {
  if (tile.kind !== 'disappearing') return true;
  const period = tile.blinkPeriod ?? 4.0;
  const onDur = tile.blinkOnDuration ?? 2.6;
  const phase = ((timeSec + (tile.blinkPhase ?? 0)) % period + period) % period;
  return phase <= onDur;
}

export function resolveTileAt(
  tile: PlatformTile,
  timeSec: number,
  matrixState: Mat2XZ
): ResolvedTile {
  const thickness = tile.thickness ?? 0.36;
  let center = tile.center;

  if (tile.kind === 'moving' && tile.moveAmplitude) {
    const speed = tile.moveSpeed ?? 1.4;
    const offset = scale3(tile.moveAmplitude, Math.sin(timeSec * speed));
    center = add3(tile.center, offset);
  }

  const baseBox: Box3D = {
    minX: center.x - tile.sizeX / 2,
    maxX: center.x + tile.sizeX / 2,
    minY: center.y - thickness,
    maxY: center.y,
    minZ: center.z - tile.sizeZ / 2,
    maxZ: center.z + tile.sizeZ / 2,
  };

  if (tile.kind === 'matrix') {
    const transformed = transformBoxXZ(baseBox, matrixState);
    const centerWorld = vec3(
      (transformed.bounds.minX + transformed.bounds.maxX) / 2,
      center.y,
      (transformed.bounds.minZ + transformed.bounds.maxZ) / 2
    );
    return {
      tile,
      active: true,
      topY: center.y,
      thickness,
      bounds: transformed.bounds,
      cornersXZ: transformed.cornersXZ,
      centerWorld,
    };
  }

  const active = isDisappearingTileSolid(tile, timeSec);
  return {
    tile,
    active,
    topY: center.y,
    thickness,
    bounds: baseBox,
    cornersXZ: [
      { x: baseBox.minX, z: baseBox.minZ },
      { x: baseBox.maxX, z: baseBox.minZ },
      { x: baseBox.maxX, z: baseBox.maxZ },
      { x: baseBox.minX, z: baseBox.maxZ },
    ],
    centerWorld: center,
  };
}

export function getActiveObstacles(
  stage: Stage3DDefinition,
  switchActive: boolean
): readonly ObstacleBlock[] {
  return stage.obstacles.filter((obs) => !(obs.unlockBySwitchId && switchActive));
}

/**
 * Finds the highest solid tile supporting (x, z) near or below currentY.
 */
export function findSupportingTile(
  pos: Vec3,
  tiles: readonly ResolvedTile[],
  maxStepUp = 0.45,
  footMargin = 0.22
): ResolvedTile | null {
  let best: ResolvedTile | null = null;
  for (const rt of tiles) {
    if (!rt.active) continue;
    if (rt.topY > pos.y + maxStepUp) continue;
    if (pointInQuadXZ(pos.x, pos.z, rt.cornersXZ, footMargin)) {
      if (!best || rt.topY > best.topY) {
        best = rt;
      }
    }
  }
  return best;
}

/**
 * Evaluates a parabolic 3D vector launch from `origin` by displacement `v`.
 * Checks obstacle collisions along the arc and landing tile presence at destination.
 */
export function evaluateVectorPreview(
  origin: Vec3,
  v: Vec3,
  stage: Stage3DDefinition,
  timeSec: number,
  matrixState: Mat2XZ,
  switchActive: boolean,
  isCubePush = false
): VectorPreviewResult {
  const targetPos = add3(origin, v);
  const len = norm3(v);

  if (len < 1e-4) {
    return {
      valid: false,
      targetPos,
      energyCost: 0,
      hasLandingTile: true,
      blockedByObstacle: false,
      blockedReason: 'ゼロベクトル (0, 0, 0) は実行できません',
    };
  }

  const activeObs = getActiveObstacles(stage, switchActive);
  const resolvedTiles = stage.tiles.map((t) => resolveTileAt(t, timeSec, matrixState));

  // Sample arc trajectory for obstacle collision
  const arcHeight = isCubePush ? 0.08 : Math.min(1.1, 0.35 + len * 0.12);
  const samples = 20;
  let prev = vec3(origin.x, origin.y + 0.35, origin.z);

  for (let i = 1; i <= samples; i++) {
    const t = i / samples;
    const basePt = lerp3(origin, targetPos, t);
    const arcY = basePt.y + arcHeight * 4 * t * (1 - t) + 0.35;
    const cur = vec3(basePt.x, arcY, basePt.z);

    for (const obs of activeObs) {
      const hitT = segmentBox3DHitT(prev, cur, obs.box, 0.18);
      if (hitT !== null) {
        const hitPoint = lerp3(prev, cur, hitT);
        return {
          valid: false,
          targetPos,
          energyCost: len,
          hasLandingTile: false,
          blockedByObstacle: true,
          blockedReason: obs.label
            ? `障害物「${obs.label}」に衝突します`
            : '障害物に衝突します',
          hitPoint,
        };
      }
    }
    prev = cur;
  }

  // Check if destination lands on a solid tile at matching height
  const landingTile = resolvedTiles.find(
    (rt) =>
      rt.active &&
      Math.abs(rt.topY - targetPos.y) <= 0.35 &&
      pointInQuadXZ(targetPos.x, targetPos.z, rt.cornersXZ, 0.15)
  );

  if (!landingTile) {
    return {
      valid: false,
      targetPos,
      energyCost: len,
      hasLandingTile: false,
      blockedByObstacle: false,
      blockedReason: `着地点 (${targetPos.x.toFixed(1)}, ${targetPos.y.toFixed(1)}, ${targetPos.z.toFixed(1)}) に足場がありません`,
    };
  }

  return {
    valid: true,
    targetPos: vec3(targetPos.x, landingTile.topY, targetPos.z),
    energyCost: len,
    hasLandingTile: true,
    blockedByObstacle: false,
  };
}

/**
 * Checks if player position is blocked horizontally by an active obstacle box.
 */
export function collidesWithObstacles(
  pos: Vec3,
  obstacles: readonly ObstacleBlock[],
  radius = 0.28,
  height = 0.9
): boolean {
  const playerBox = boxFromCenterSize(
    vec3(pos.x, pos.y + height / 2, pos.z),
    radius * 2,
    height,
    radius * 2
  );
  for (const obs of obstacles) {
    const b = obs.box;
    const overlap =
      playerBox.minX <= b.maxX &&
      playerBox.maxX >= b.minX &&
      playerBox.minY <= b.maxY &&
      playerBox.maxY >= b.minY &&
      playerBox.minZ <= b.maxZ &&
      playerBox.maxZ >= b.minZ;
    if (overlap) return true;
  }
  return false;
}

export function isGoalReached(playerPos: Vec3, goalPos: Vec3): boolean {
  const horizDist = Math.hypot(playerPos.x - goalPos.x, playerPos.z - goalPos.z);
  const vertDist = Math.abs(playerPos.y - goalPos.y);
  return horizDist <= 0.68 && vertDist <= 0.6;
}

export function isCubeOnSwitch(cubePos: Vec3, switchPos: Vec3): boolean {
  return distance3(cubePos, switchPos) <= 0.55;
}

export function evaluateStars(
  opsUsed: number,
  energyUsed: number,
  elapsedSec: number,
  criteria: StarCriteria
): number {
  if (
    opsUsed <= criteria.threeStars.maxOps &&
    energyUsed <= criteria.threeStars.maxEnergy + 1e-6 &&
    elapsedSec <= criteria.threeStars.maxTimeSec
  ) {
    return 3;
  }
  if (
    opsUsed <= criteria.twoStars.maxOps &&
    energyUsed <= criteria.twoStars.maxEnergy + 1e-6
  ) {
    return 2;
  }
  return 1;
}
