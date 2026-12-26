import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  add3,
  formatVec3,
  lerp3,
  mulMat2XZ,
  norm3,
  vec3,
  type Mat2XZ,
  type Vec3,
} from '../math/linalg3d';
import {
  collidesWithObstacles,
  findSupportingTile,
  getActiveObstacles,
  isGoalReached,
  resolveTileAt,
} from '../game/physics';
import type {
  MathToolMode,
  Stage3DDefinition,
  TerminalDevice,
  VectorPreviewResult,
} from '../game/types';

export interface ActiveFlightAnim {
  readonly id: number;
  readonly entity: 'player' | 'cube';
  readonly from: Vec3;
  readonly to: Vec3;
  readonly arcHeight: number;
  readonly durationSec: number;
}

export interface Scene3DProps {
  stage: Stage3DDefinition;
  playerPos: Vec3;
  onSyncPlayerPos: (pos: Vec3) => void;
  cubePos: Vec3 | null;
  switchActive: boolean;
  matrixState: Mat2XZ;
  previewMatrix: Mat2XZ | null;
  mathMode: MathToolMode;
  targetEntity: 'player' | 'cube';
  /** Individual vectors for color-coded composition arrows */
  previewVec1: Vec3;
  previewVec2: Vec3 | null;
  previewResultant: Vec3;
  vectorPreview: VectorPreviewResult | null;
  flightAnim: ActiveFlightAnim | null;
  onFlightComplete: (anim: ActiveFlightAnim) => void;
  onGoalReached: () => void;
  onPlayerFall: () => void;
  onNearTerminalChange: (terminal: TerminalDevice | null) => void;
  onJumpSfx: () => void;
  paused: boolean;
  cleared: boolean;
  showCoordLabels: boolean;
  panelExpanded: boolean;
}

interface ProjectedLabel {
  id: string;
  text: string;
  x: number;
  y: number;
  variant: 'player' | 'goal' | 'preview-ok' | 'preview-bad' | 'cube' | 'switch' | 'terminal';
}

function buildArrowMesh(
  from: Vec3,
  to: Vec3,
  colorHex: number,
  radius = 0.06,
  opacity = 1
): THREE.Group | null {
  const dir = new THREE.Vector3(to.x - from.x, to.y - from.y, to.z - from.z);
  const len = dir.length();
  if (len < 0.05) return null;

  const group = new THREE.Group();
  const headLen = Math.min(0.45, len * 0.35);
  const shaftLen = Math.max(0.01, len - headLen);

  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.7,
    roughness: 0.25,
    metalness: 0.2,
    transparent: opacity < 1,
    opacity,
  });

  const shaftGeo = new THREE.CylinderGeometry(radius, radius, shaftLen, 12);
  const shaft = new THREE.Mesh(shaftGeo, mat);
  shaft.position.y = shaftLen / 2;
  group.add(shaft);

  const coneGeo = new THREE.ConeGeometry(radius * 2.35, headLen, 14);
  const cone = new THREE.Mesh(coneGeo, mat);
  cone.position.y = shaftLen + headLen / 2;
  group.add(cone);

  group.position.set(from.x, from.y, from.z);
  const up = new THREE.Vector3(0, 1, 0);
  const quat = new THREE.Quaternion().setFromUnitVectors(up, dir.clone().normalize());
  group.quaternion.copy(quat);

  return group;
}

function makeXZMatrix4(m: Mat2XZ): THREE.Matrix4 {
  const mat = new THREE.Matrix4();
  mat.set(
    m.a, 0, m.b, 0,
    0, 1, 0, 0,
    m.c, 0, m.d, 0,
    0, 0, 0, 1
  );
  return mat;
}

function disposeObject3D(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => m.dispose());
      } else {
        mesh.material.dispose();
      }
    }
  });
}

export const Scene3D: React.FC<Scene3DProps> = ({
  stage,
  playerPos,
  onSyncPlayerPos,
  cubePos,
  switchActive,
  matrixState,
  previewMatrix,
  mathMode,
  targetEntity,
  previewVec1,
  previewVec2,
  previewResultant,
  vectorPreview,
  flightAnim,
  onFlightComplete,
  onGoalReached,
  onPlayerFall,
  onNearTerminalChange,
  onJumpSfx,
  paused,
  cleared,
  showCoordLabels,
  panelExpanded,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [labels, setLabels] = useState<ProjectedLabel[]>([]);

  // Live refs synced via useEffect so RAF loop never restarts unnecessarily
  const propsRef = useRef({
    stage,
    playerPos,
    cubePos,
    switchActive,
    matrixState,
    previewMatrix,
    mathMode,
    targetEntity,
    previewVec1,
    previewVec2,
    previewResultant,
    vectorPreview,
    flightAnim,
    paused,
    cleared,
    showCoordLabels,
    panelExpanded,
  });

  const callbacksRef = useRef({
    onSyncPlayerPos,
    onFlightComplete,
    onGoalReached,
    onPlayerFall,
    onNearTerminalChange,
    onJumpSfx,
  });

  useEffect(() => {
    propsRef.current = {
      stage,
      playerPos,
      cubePos,
      switchActive,
      matrixState,
      previewMatrix,
      mathMode,
      targetEntity,
      previewVec1,
      previewVec2,
      previewResultant,
      vectorPreview,
      flightAnim,
      paused,
      cleared,
      showCoordLabels,
      panelExpanded,
    };
  }, [
    stage,
    playerPos,
    cubePos,
    switchActive,
    matrixState,
    previewMatrix,
    mathMode,
    targetEntity,
    previewVec1,
    previewVec2,
    previewResultant,
    vectorPreview,
    flightAnim,
    paused,
    cleared,
    showCoordLabels,
    panelExpanded,
  ]);

  useEffect(() => {
    callbacksRef.current = {
      onSyncPlayerPos,
      onFlightComplete,
      onGoalReached,
      onPlayerFall,
      onNearTerminalChange,
      onJumpSfx,
    };
  }, [
    onSyncPlayerPos,
    onFlightComplete,
    onGoalReached,
    onPlayerFall,
    onNearTerminalChange,
    onJumpSfx,
  ]);

  // Physics character ref (so WASD runs smoothly at 60fps and syncs cleanly to React)
  const charRef = useRef({
    pos: playerPos,
    vy: 0,
    grounded: true,
    facingAngle: 0,
    lastReactSyncPos: playerPos,
    goalTriggered: false,
    fallTriggered: false,
    nearTerminalId: null as string | null,
  });

  // Reset character physics state whenever React externally teleports/resets playerPos
  useEffect(() => {
    const cur = charRef.current;
    const dx = Math.hypot(
      playerPos.x - cur.lastReactSyncPos.x,
      playerPos.y - cur.lastReactSyncPos.y,
      playerPos.z - cur.lastReactSyncPos.z
    );
    if (dx > 0.001) {
      cur.pos = playerPos;
      cur.vy = 0;
      cur.grounded = true;
      cur.lastReactSyncPos = playerPos;
      cur.fallTriggered = false;
    }
  }, [playerPos]);

  useEffect(() => {
    charRef.current.pos = stage.startPos;
    charRef.current.vy = 0;
    charRef.current.grounded = true;
    charRef.current.lastReactSyncPos = stage.startPos;
    charRef.current.goalTriggered = false;
    charRef.current.fallTriggered = false;
    charRef.current.nearTerminalId = null;
  }, [stage.id, stage.startPos]);

  useEffect(() => {
    if (!cleared) {
      charRef.current.goalTriggered = false;
      charRef.current.fallTriggered = false;
    }
  }, [cleared]);

  // Animated flight progress ref
  const activeFlightRef = useRef<{
    id: number;
    elapsed: number;
    completed: boolean;
  } | null>(null);

  useEffect(() => {
    if (flightAnim) {
      activeFlightRef.current = { id: flightAnim.id, elapsed: 0, completed: false };
    } else {
      activeFlightRef.current = null;
    }
  }, [flightAnim]);

  // Animated matrix interpolation ref
  const animMatrixRef = useRef<Mat2XZ>(matrixState);
  useEffect(() => {
    // Reset smoothly on stage change
    animMatrixRef.current = { a: 1, b: 0, c: 0, d: 1 };
  }, [stage.id]);

  // Main Three.js lifecycle
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060a14);
    scene.fog = new THREE.FogExp2(0x060a14, 0.022);

    const camera = new THREE.PerspectiveCamera(
      44,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      140
    );

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    // Lighting — crisp sci-fi metallic contrast
    const hemiLight = new THREE.HemisphereLight(0xbbe6ff, 0x162038, 1.05);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.35);
    dirLight.position.set(10, 18, 11);
    scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.75);
    rimLight.position.set(-12, 8, -10);
    scene.add(rimLight);

    const accentLight = new THREE.PointLight(0xa855f7, 0.9, 26);
    accentLight.position.set(0, 6, -4);
    scene.add(accentLight);

    /* ---------- 1. Vast Sci-Fi Digital Backdrop ---------- */
    const backdropGroup = new THREE.Group();
    scene.add(backdropGroup);

    // Coordinate reference grid at Y = -0.38 (right under tiles)
    const mainGrid = new THREE.GridHelper(24, 24, 0x1e3a5f, 0x112038);
    mainGrid.position.y = -0.38;
    backdropGroup.add(mainGrid);

    // Deep abyss grid for depth perception
    const deepGrid = new THREE.GridHelper(64, 32, 0x102542, 0x0a1628);
    deepGrid.position.y = -4.5;
    backdropGroup.add(deepGrid);

    // Giant geometric sci-fi rings around the arena
    const outerRing1 = new THREE.Mesh(
      new THREE.RingGeometry(15.5, 15.75, 6),
      new THREE.MeshBasicMaterial({
        color: 0x0ea5e9,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.22,
      })
    );
    outerRing1.rotation.x = Math.PI / 2;
    outerRing1.position.y = -2.6;
    backdropGroup.add(outerRing1);

    const outerRing2 = new THREE.Mesh(
      new THREE.RingGeometry(21.0, 21.18, 8),
      new THREE.MeshBasicMaterial({
        color: 0xa855f7,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.16,
      })
    );
    outerRing2.rotation.x = Math.PI / 2;
    outerRing2.position.y = -3.8;
    backdropGroup.add(outerRing2);

    // Origin XYZ Coordinate Axis Gizmo (R = +X, G = +Y, B = +Z)
    const gizmoGroup = new THREE.Group();
    const xArrow = buildArrowMesh(vec3(0, 0.04, 0), vec3(1.6, 0.04, 0), 0xff5a36, 0.032, 0.9);
    const yArrow = buildArrowMesh(vec3(0, 0.04, 0), vec3(0, 1.64, 0), 0x10b981, 0.032, 0.9);
    const zArrow = buildArrowMesh(vec3(0, 0.04, 0), vec3(0, 0.04, 1.6), 0x38bdf8, 0.032, 0.9);
    if (xArrow) gizmoGroup.add(xArrow);
    if (yArrow) gizmoGroup.add(yArrow);
    if (zArrow) gizmoGroup.add(zArrow);
    scene.add(gizmoGroup);

    /* ---------- 2. Dynamic Stage Containers ---------- */
    const tilesGroup = new THREE.Group();
    const obstaclesGroup = new THREE.Group();
    const entitiesGroup = new THREE.Group();
    const previewGroup = new THREE.Group();
    const matrixPreviewGroup = new THREE.Group();
    scene.add(tilesGroup, obstaclesGroup, entitiesGroup, previewGroup, matrixPreviewGroup);

    // Build metallic tiles for current stage
    const tileMeshes: {
      tile: Stage3DDefinition['tiles'][number];
      group: THREE.Group;
      bodyMat: THREE.MeshStandardMaterial;
      edgeMat: THREE.LineBasicMaterial;
    }[] = [];

    for (const tile of stage.tiles) {
      const thickness = tile.thickness ?? 0.36;
      const neonHex = new THREE.Color(tile.neonColor ?? '#38BDF8');

      const g = new THREE.Group();
      const geom = new THREE.BoxGeometry(tile.sizeX, thickness, tile.sizeZ);

      const isMatrix = tile.kind === 'matrix';
      const bodyMat = new THREE.MeshStandardMaterial({
        color: isMatrix ? 0xcfd7ff : 0xdce6f2,
        emissive: neonHex,
        emissiveIntensity: isMatrix ? 0.22 : 0.08,
        metalness: 0.48,
        roughness: 0.26,
        transparent: true,
        opacity: 1,
        side: THREE.DoubleSide,
      });

      const body = new THREE.Mesh(geom, bodyMat);
      body.position.set(tile.center.x, tile.center.y - thickness / 2, tile.center.z);
      g.add(body);

      // Dark underside chassis for architectural depth
      const underGeo = new THREE.BoxGeometry(tile.sizeX * 0.92, 0.14, tile.sizeZ * 0.92);
      const underMat = new THREE.MeshStandardMaterial({
        color: 0x11192a,
        metalness: 0.6,
        roughness: 0.5,
        side: THREE.DoubleSide,
      });
      const under = new THREE.Mesh(underGeo, underMat);
      under.position.set(tile.center.x, tile.center.y - thickness - 0.07, tile.center.z);
      g.add(under);

      // Glowing neon perimeter edges
      const edges = new THREE.EdgesGeometry(geom);
      const edgeMat = new THREE.LineBasicMaterial({
        color: neonHex,
        transparent: true,
        opacity: 0.95,
      });
      const line = new THREE.LineSegments(edges, edgeMat);
      line.position.copy(body.position);
      g.add(line);

      // Subtle metallic top-surface grid trim
      const topInset = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.PlaneGeometry(tile.sizeX * 0.84, tile.sizeZ * 0.84)),
        new THREE.LineBasicMaterial({ color: neonHex, transparent: true, opacity: 0.45 })
      );
      topInset.rotation.x = -Math.PI / 2;
      topInset.position.set(tile.center.x, tile.center.y + 0.008, tile.center.z);
      g.add(topInset);

      if (isMatrix) {
        g.matrixAutoUpdate = false;
      }

      tilesGroup.add(g);
      tileMeshes.push({ tile, group: g, bodyMat, edgeMat });
    }

    // Build obstacles
    const obstacleMeshes: { obs: Stage3DDefinition['obstacles'][number]; group: THREE.Group }[] = [];
    for (const obs of stage.obstacles) {
      const b = obs.box;
      const sx = b.maxX - b.minX;
      const sy = b.maxY - b.minY;
      const sz = b.maxZ - b.minZ;
      const cx = (b.minX + b.maxX) / 2;
      const cy = (b.minY + b.maxY) / 2;
      const cz = (b.minZ + b.maxZ) / 2;

      const color = new THREE.Color(obs.color ?? '#FF4D4F');
      const g = new THREE.Group();
      const boxGeo = new THREE.BoxGeometry(sx, sy, sz);
      const boxMat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.55,
        transparent: true,
        opacity: 0.46,
        roughness: 0.2,
      });
      const mesh = new THREE.Mesh(boxGeo, boxMat);
      mesh.position.set(cx, cy, cz);
      g.add(mesh);

      const frame = new THREE.LineSegments(
        new THREE.EdgesGeometry(boxGeo),
        new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.95 })
      );
      frame.position.copy(mesh.position);
      g.add(frame);

      obstaclesGroup.add(g);
      obstacleMeshes.push({ obs, group: g });
    }

    /* ---------- 3. Goal Beacon, Player Avatar, Cube, Switch, Terminals ---------- */
    // Goal Beacon
    const goalGroup = new THREE.Group();
    goalGroup.position.set(stage.goalPos.x, stage.goalPos.y, stage.goalPos.z);

    const goalRing = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.62, 32),
      new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide })
    );
    goalRing.rotation.x = -Math.PI / 2;
    goalRing.position.y = 0.025;
    goalGroup.add(goalRing);

    const goalBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.52, 3.2, 24, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x10b981,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    goalBeam.position.y = 1.6;
    goalGroup.add(goalBeam);

    const goalCrystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.32, 0),
      new THREE.MeshStandardMaterial({
        color: 0x34d399,
        emissive: 0x10b981,
        emissiveIntensity: 0.9,
        metalness: 0.3,
        roughness: 0.15,
      })
    );
    goalCrystal.position.y = 1.25;
    goalGroup.add(goalCrystal);
    entitiesGroup.add(goalGroup);

    // Player Cyber-Avatar
    const playerGroup = new THREE.Group();
    const baseRing = new THREE.Mesh(
      new THREE.RingGeometry(0.24, 0.34, 24),
      new THREE.MeshBasicMaterial({ color: 0x00e5ff, side: THREE.DoubleSide })
    );
    baseRing.rotation.x = -Math.PI / 2;
    baseRing.position.y = 0.03;
    playerGroup.add(baseRing);

    const torso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.28, 0.56, 8),
      new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        metalness: 0.55,
        roughness: 0.22,
      })
    );
    torso.position.y = 0.38;
    playerGroup.add(torso);

    const head = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 1),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0x00e5ff,
        emissiveIntensity: 0.35,
        metalness: 0.4,
        roughness: 0.2,
      })
    );
    head.position.y = 0.84;
    playerGroup.add(head);

    const visor = new THREE.Mesh(
      new THREE.TorusGeometry(0.23, 0.038, 10, 24),
      new THREE.MeshBasicMaterial({ color: 0x00e5ff })
    );
    visor.rotation.x = Math.PI / 2;
    visor.position.y = 0.84;
    playerGroup.add(visor);
    entitiesGroup.add(playerGroup);

    // Optional Power Cube & Switch Pad (Stage 1-4)
    let cubeGroup: THREE.Group | null = null;
    let switchRingMat: THREE.MeshBasicMaterial | null = null;
    if (stage.pushCube) {
      cubeGroup = new THREE.Group();
      const cGeo = new THREE.BoxGeometry(0.76, 0.76, 0.76);
      const cMesh = new THREE.Mesh(
        cGeo,
        new THREE.MeshStandardMaterial({
          color: 0xf59e0b,
          emissive: 0xd97706,
          emissiveIntensity: 0.45,
          metalness: 0.4,
          roughness: 0.25,
        })
      );
      cMesh.position.y = 0.39;
      cubeGroup.add(cMesh);
      const cEdges = new THREE.LineSegments(
        new THREE.EdgesGeometry(cGeo),
        new THREE.LineBasicMaterial({ color: 0xfef08a })
      );
      cEdges.position.y = 0.39;
      cubeGroup.add(cEdges);
      entitiesGroup.add(cubeGroup);

      // Switch socket pad
      const swGroup = new THREE.Group();
      swGroup.position.set(
        stage.pushCube.switchPos.x,
        stage.pushCube.switchPos.y + 0.03,
        stage.pushCube.switchPos.z
      );
      switchRingMat = new THREE.MeshBasicMaterial({
        color: 0xff8c00,
        side: THREE.DoubleSide,
      });
      const swRing = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.58, 4), switchRingMat);
      swRing.rotation.x = -Math.PI / 2;
      swRing.rotation.z = Math.PI / 4;
      swGroup.add(swRing);
      entitiesGroup.add(swGroup);
    }

    // Optional Interactive Terminals (E key)
    const terminalRings: THREE.Mesh[] = [];
    if (stage.terminals) {
      for (const term of stage.terminals) {
        const tg = new THREE.Group();
        tg.position.set(term.pos.x, term.pos.y, term.pos.z);

        const pedestal = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.24, 0.65, 6),
          new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.3 })
        );
        pedestal.position.y = 0.325;
        tg.add(pedestal);

        const holoRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.28, 0.03, 10, 24),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
        );
        holoRing.position.y = 0.88;
        tg.add(holoRing);
        terminalRings.push(holoRing);
        entitiesGroup.add(tg);
      }
    }

    /* ---------- 4. Orbit Camera & Input Listeners ---------- */
    const camOrbit = {
      azimuth: 0.52,
      polar: 0.82,
      distance: 15.2,
      target: new THREE.Vector3(0, 0.4, 0),
      dragging: false,
      lastX: 0,
      lastY: 0,
    };

    const keys = new Set<string>();

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const code = e.code;
      keys.add(code);
      if (code === 'Space' && !propsRef.current.paused && !propsRef.current.cleared) {
        e.preventDefault();
        if (charRef.current.grounded && !activeFlightRef.current) {
          charRef.current.vy = 6.9;
          charRef.current.grounded = false;
          callbacksRef.current.onJumpSfx();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.code);
    };

    const onPointerDown = (e: PointerEvent) => {
      camOrbit.dragging = true;
      camOrbit.lastX = e.clientX;
      camOrbit.lastY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!camOrbit.dragging) return;
      const dx = e.clientX - camOrbit.lastX;
      const dy = e.clientY - camOrbit.lastY;
      camOrbit.lastX = e.clientX;
      camOrbit.lastY = e.clientY;
      camOrbit.azimuth -= dx * 0.007;
      camOrbit.polar = Math.max(0.35, Math.min(1.38, camOrbit.polar - dy * 0.006));
    };

    const onPointerUp = () => {
      camOrbit.dragging = false;
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      camOrbit.distance = Math.max(7.2, Math.min(23, camOrbit.distance + e.deltaY * 0.01));
    };

    const domEl = renderer.domElement;
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    domEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    domEl.addEventListener('wheel', onWheel, { passive: false });

    const resize = () => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    /* ---------- 5. Preview Rebuilder ---------- */
    let lastPreviewKey = '';

    const rebuildVectorPreview = (
      origin: Vec3,
      v1: Vec3,
      v2: Vec3 | null,
      resultant: Vec3,
      preview: VectorPreviewResult | null,
      mode: MathToolMode
    ) => {
      while (previewGroup.children.length > 0) {
        const child = previewGroup.children[0];
        previewGroup.remove(child);
        disposeObject3D(child);
      }

      if (mode === 'matrix' || !preview || norm3(resultant) < 1e-4) return;

      const lift = 0.45;
      const oLifted = vec3(origin.x, origin.y + lift, origin.z);

      if (mode === 'vector-combo' && v2) {
        const mid = add3(origin, v1);
        const midLifted = vec3(mid.x, mid.y + lift, mid.z);
        const endLifted = vec3(preview.targetPos.x, preview.targetPos.y + lift, preview.targetPos.z);

        const a1 = buildArrowMesh(oLifted, midLifted, 0x00e5ff, 0.048, 0.92);
        const a2 = buildArrowMesh(midLifted, endLifted, 0xc084fc, 0.048, 0.92);
        const aRes = buildArrowMesh(
          oLifted,
          endLifted,
          preview.valid ? 0xfacc15 : 0xff4d4f,
          0.068,
          1
        );
        if (a1) previewGroup.add(a1);
        if (a2) previewGroup.add(a2);
        if (aRes) previewGroup.add(aRes);
      } else {
        const endLifted = vec3(preview.targetPos.x, preview.targetPos.y + lift, preview.targetPos.z);
        const mainArrow = buildArrowMesh(
          oLifted,
          endLifted,
          preview.valid ? 0x00e5ff : 0xff4d4f,
          0.065,
          1
        );
        if (mainArrow) previewGroup.add(mainArrow);
      }

      // Parabolic trajectory dotted arc
      const arcHeight = Math.min(1.1, 0.35 + norm3(resultant) * 0.12);
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 24; i++) {
        const t = i / 24;
        const p = lerp3(origin, preview.targetPos, t);
        pts.push(new THREE.Vector3(p.x, p.y + arcHeight * 4 * t * (1 - t) + 0.35, p.z));
      }
      const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
      const lineMat = new THREE.LineDashedMaterial({
        color: preview.valid ? 0x38bdf8 : 0xff4d4f,
        dashSize: 0.22,
        gapSize: 0.14,
      });
      const arcLine = new THREE.Line(lineGeo, lineMat);
      arcLine.computeLineDistances();
      previewGroup.add(arcLine);

      // Landing Ghost Ring
      const ringColor = preview.valid ? 0x10b981 : 0xff4d4f;
      const ghostRing = new THREE.Mesh(
        new THREE.RingGeometry(0.32, 0.48, 28),
        new THREE.MeshBasicMaterial({
          color: ringColor,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.9,
        })
      );
      ghostRing.rotation.x = -Math.PI / 2;
      ghostRing.position.set(preview.targetPos.x, preview.targetPos.y + 0.04, preview.targetPos.z);
      previewGroup.add(ghostRing);

      // Hit impact sphere if obstacle collision
      if (preview.hitPoint) {
        const hitMesh = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.24, 0),
          new THREE.MeshBasicMaterial({ color: 0xff4d4f })
        );
        hitMesh.position.set(preview.hitPoint.x, preview.hitPoint.y, preview.hitPoint.z);
        previewGroup.add(hitMesh);
      }
    };

    const rebuildMatrixPreview = (
      currentMat: Mat2XZ,
      stagedMat: Mat2XZ | null,
      mode: MathToolMode
    ) => {
      while (matrixPreviewGroup.children.length > 0) {
        const child = matrixPreviewGroup.children[0];
        matrixPreviewGroup.remove(child);
        disposeObject3D(child);
      }

      if (mode !== 'matrix' || !stagedMat) return;
      const composed = mulMat2XZ(stagedMat, currentMat);
      const m4 = makeXZMatrix4(composed);

      for (const tile of stage.tiles) {
        if (tile.kind !== 'matrix') continue;
        const thickness = tile.thickness ?? 0.36;
        const geom = new THREE.BoxGeometry(tile.sizeX, thickness, tile.sizeZ);

        const ghostGroup = new THREE.Group();
        const mesh = new THREE.Mesh(
          geom,
          new THREE.MeshBasicMaterial({
            color: 0x10b981,
            transparent: true,
            opacity: 0.22,
            side: THREE.DoubleSide,
          })
        );
        mesh.position.set(tile.center.x, tile.center.y - thickness / 2 + 0.02, tile.center.z);
        ghostGroup.add(mesh);

        const wire = new THREE.LineSegments(
          new THREE.EdgesGeometry(geom),
          new THREE.LineBasicMaterial({ color: 0x34d399 })
        );
        wire.position.copy(mesh.position);
        ghostGroup.add(wire);

        ghostGroup.matrixAutoUpdate = false;
        ghostGroup.matrix.copy(m4);
        matrixPreviewGroup.add(ghostGroup);
      }
    };

    /* ---------- 6. Main 60fps Animation & Physics Loop ---------- */
    let rafId = 0;
    let lastTs = performance.now();
    let simClock = 0;
    let labelTimer = 0;

    const projectToScreen = (p: Vec3, width: number, height: number): { x: number; y: number; visible: boolean } => {
      const v = new THREE.Vector3(p.x, p.y, p.z).project(camera);
      return {
        x: (v.x * 0.5 + 0.5) * width,
        y: (-v.y * 0.5 + 0.5) * height,
        visible: v.z < 1 && v.x >= -1.05 && v.x <= 1.05 && v.y >= -1.05 && v.y <= 1.05,
      };
    };

    const animate = (now: number) => {
      const dt = Math.max(0, Math.min(0.05, (now - lastTs) / 1000));
      lastTs = now;
      const st = propsRef.current;

      if (!st.paused && !st.cleared) {
        simClock += dt;
      }

      // Smoothly interpolate displayed matrix towards st.matrixState
      const curM = animMatrixRef.current;
      const lerpFactor = Math.min(1, dt * 8.5);
      const nextM: Mat2XZ = {
        a: curM.a + (st.matrixState.a - curM.a) * lerpFactor,
        b: curM.b + (st.matrixState.b - curM.b) * lerpFactor,
        c: curM.c + (st.matrixState.c - curM.c) * lerpFactor,
        d: curM.d + (st.matrixState.d - curM.d) * lerpFactor,
      };
      animMatrixRef.current = nextM;

      // Resolve tiles for physics & visuals
      const resolvedTiles = st.stage.tiles.map((t) => resolveTileAt(t, simClock, st.matrixState));
      const activeObstacles = getActiveObstacles(st.stage, st.switchActive);

      // Update tile meshes
      for (let i = 0; i < tileMeshes.length; i++) {
        const tm = tileMeshes[i];
        const rt = resolvedTiles[i];
        if (tm.tile.kind === 'moving') {
          tm.group.position.set(
            rt.centerWorld.x - tm.tile.center.x,
            rt.centerWorld.y - tm.tile.center.y,
            rt.centerWorld.z - tm.tile.center.z
          );
        } else if (tm.tile.kind === 'disappearing') {
          tm.bodyMat.opacity = rt.active ? 0.96 : 0.14;
          tm.edgeMat.opacity = rt.active ? 0.95 : 0.2;
        } else if (tm.tile.kind === 'matrix') {
          tm.group.matrix.copy(makeXZMatrix4(nextM));
        }
      }

      // Update obstacle visibility (e.g. laser door unlocked by switch)
      for (const om of obstacleMeshes) {
        const unlocked = Boolean(om.obs.unlockBySwitchId && st.switchActive);
        om.group.visible = !unlocked;
      }

      // Animate backdrop & beacons
      outerRing1.rotation.z = simClock * 0.08;
      outerRing2.rotation.z = -simClock * 0.05;
      goalCrystal.rotation.y = simClock * 1.8;
      goalCrystal.position.y = 1.25 + Math.sin(simClock * 2.6) * 0.16;
      terminalRings.forEach((r) => {
        r.rotation.y = simClock * 2.2;
        r.rotation.x = Math.sin(simClock * 1.5) * 0.35;
      });
      if (switchRingMat) {
        switchRingMat.color.setHex(st.switchActive ? 0x10b981 : 0xff8c00);
      }

      // Handle active vector flight animation OR normal WASD + Space movement
      let displayCubePos = st.cubePos;

      if (st.flightAnim && activeFlightRef.current && activeFlightRef.current.id === st.flightAnim.id) {
        const af = activeFlightRef.current;
        af.elapsed += dt;
        const rawT = Math.min(1, af.elapsed / st.flightAnim.durationSec);
        const easeT = rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2;
        const baseP = lerp3(st.flightAnim.from, st.flightAnim.to, easeT);
        const arcY = baseP.y + st.flightAnim.arcHeight * 4 * easeT * (1 - easeT);
        const posNow = vec3(baseP.x, arcY, baseP.z);

        if (st.flightAnim.entity === 'player') {
          charRef.current.pos = posNow;
          charRef.current.vy = 0;
          charRef.current.grounded = rawT >= 1;
        } else {
          displayCubePos = posNow;
        }

        if (rawT >= 1 && !af.completed) {
          af.completed = true;
          if (st.flightAnim.entity === 'player') {
            charRef.current.pos = st.flightAnim.to;
            charRef.current.lastReactSyncPos = st.flightAnim.to;
          }
          callbacksRef.current.onFlightComplete(st.flightAnim);
        }
      } else if (!st.paused && !st.cleared) {
        // Normal WASD + Space character physics
        const ch = charRef.current;
        let moveForward = 0;
        let moveRight = 0;
        if (keys.has('KeyW') || keys.has('ArrowUp')) moveForward += 1;
        if (keys.has('KeyS') || keys.has('ArrowDown')) moveForward -= 1;
        if (keys.has('KeyD') || keys.has('ArrowRight')) moveRight += 1;
        if (keys.has('KeyA') || keys.has('ArrowLeft')) moveRight -= 1;

        let nx = ch.pos.x;
        let ny = ch.pos.y;
        let nz = ch.pos.z;

        if (moveForward !== 0 || moveRight !== 0) {
          // Camera-relative horizontal forward & right vectors
          const fwdX = -Math.sin(camOrbit.azimuth);
          const fwdZ = -Math.cos(camOrbit.azimuth);
          const rightX = Math.cos(camOrbit.azimuth);
          const rightZ = -Math.sin(camOrbit.azimuth);

          let vx = fwdX * moveForward + rightX * moveRight;
          let vz = fwdZ * moveForward + rightZ * moveRight;
          const vLen = Math.hypot(vx, vz);
          if (vLen > 1e-4) {
            vx /= vLen;
            vz /= vLen;
          }

          const speed = 4.3;
          const candX = nx + vx * speed * dt;
          const candZ = nz + vz * speed * dt;

          if (!collidesWithObstacles(vec3(candX, ny, nz), activeObstacles)) {
            nx = candX;
          }
          if (!collidesWithObstacles(vec3(nx, ny, candZ), activeObstacles)) {
            nz = candZ;
          }
          ch.facingAngle = Math.atan2(vx, vz);
        }

        // Gravity & vertical landing
        ch.vy -= 18.5 * dt;
        ny += ch.vy * dt;

        const support = findSupportingTile(vec3(nx, ch.pos.y, nz), resolvedTiles, 0.42, 0.22);
        if (support && ny <= support.topY && ch.vy <= 0) {
          ny = support.topY;
          ch.vy = 0;
          ch.grounded = true;
        } else {
          ch.grounded = false;
        }

        ch.pos = vec3(nx, ny, nz);

        // Sync back to React when moved noticeably
        if (
          Math.hypot(
            ch.pos.x - ch.lastReactSyncPos.x,
            ch.pos.y - ch.lastReactSyncPos.y,
            ch.pos.z - ch.lastReactSyncPos.z
          ) > 0.06
        ) {
          ch.lastReactSyncPos = ch.pos;
          callbacksRef.current.onSyncPlayerPos(ch.pos);
        }

        // Fall out of arena
        if (ch.pos.y < -3.4 && !ch.fallTriggered) {
          ch.fallTriggered = true;
          callbacksRef.current.onPlayerFall();
        }

        // Check Goal arrival via walking/jumping
        if (!ch.goalTriggered && isGoalReached(ch.pos, st.stage.goalPos)) {
          ch.goalTriggered = true;
          callbacksRef.current.onGoalReached();
        }

        // Check nearby interactive terminal for [E] prompt
        let nearTerm: TerminalDevice | null = null;
        if (st.stage.terminals) {
          for (const t of st.stage.terminals) {
            if (
              Math.hypot(ch.pos.x - t.pos.x, ch.pos.z - t.pos.z) < 1.35 &&
              Math.abs(ch.pos.y - t.pos.y) < 0.9
            ) {
              nearTerm = t;
              break;
            }
          }
        }
        const nextTermId = nearTerm?.id ?? null;
        if (nextTermId !== ch.nearTerminalId) {
          ch.nearTerminalId = nextTermId;
          callbacksRef.current.onNearTerminalChange(nearTerm);
        }
      }

      // Position player & cube meshes
      const pPos = charRef.current.pos;
      playerGroup.position.set(pPos.x, pPos.y, pPos.z);
      playerGroup.rotation.y = charRef.current.facingAngle;
      head.position.y = 0.84 + Math.sin(simClock * 3.5) * 0.035;

      if (cubeGroup && displayCubePos) {
        cubeGroup.position.set(displayCubePos.x, displayCubePos.y, displayCubePos.z);
      }

      // Update camera orbit position & horizontal view offset so 3D stage stays centered left of Math Panel
      const vpW = Math.max(1, container.clientWidth);
      const vpH = Math.max(1, container.clientHeight);
      const panelOffsetX = st.panelExpanded && vpW > 960 ? 175 : 0;
      camera.setViewOffset(vpW, vpH, panelOffsetX, 0, vpW, vpH);

      camOrbit.target.lerp(
        new THREE.Vector3(pPos.x * 0.2, Math.max(0.2, pPos.y * 0.35 + 0.35), pPos.z * 0.2),
        Math.min(1, dt * 4)
      );
      const sinP = Math.sin(camOrbit.polar);
      camera.position.set(
        camOrbit.target.x + camOrbit.distance * sinP * Math.sin(camOrbit.azimuth),
        camOrbit.target.y + camOrbit.distance * Math.cos(camOrbit.polar),
        camOrbit.target.z + camOrbit.distance * sinP * Math.cos(camOrbit.azimuth)
      );
      camera.lookAt(camOrbit.target);

      // Rebuild 3D vector/matrix previews only when values actually changed
      const originForPreview =
        st.targetEntity === 'cube' && displayCubePos ? displayCubePos : pPos;
      const previewKey = [
        st.mathMode,
        st.targetEntity,
        originForPreview.x.toFixed(2),
        originForPreview.y.toFixed(2),
        originForPreview.z.toFixed(2),
        st.previewVec1.x.toFixed(2),
        st.previewVec1.y.toFixed(2),
        st.previewVec1.z.toFixed(2),
        st.previewVec2
          ? `${st.previewVec2.x.toFixed(2)},${st.previewVec2.y.toFixed(2)},${st.previewVec2.z.toFixed(2)}`
          : 'none',
        st.vectorPreview?.valid ? '1' : '0',
        st.matrixState.a.toFixed(2),
        st.matrixState.b.toFixed(2),
        st.matrixState.c.toFixed(2),
        st.matrixState.d.toFixed(2),
        st.previewMatrix
          ? `${st.previewMatrix.a.toFixed(2)},${st.previewMatrix.b.toFixed(2)},${st.previewMatrix.c.toFixed(2)},${st.previewMatrix.d.toFixed(2)}`
          : 'nomat',
      ].join('|');

      if (previewKey !== lastPreviewKey) {
        lastPreviewKey = previewKey;
        rebuildVectorPreview(
          originForPreview,
          st.previewVec1,
          st.previewVec2,
          st.previewResultant,
          st.vectorPreview,
          st.mathMode
        );
        rebuildMatrixPreview(st.matrixState, st.previewMatrix, st.mathMode);
      }

      renderer.render(scene, camera);

      // Project crisp 3D labels ~15 times/sec
      labelTimer += dt;
      if (labelTimer >= 0.065) {
        labelTimer = 0;
        if (!st.showCoordLabels) {
          setLabels([]);
        } else {
          const w = container.clientWidth;
          const h = container.clientHeight;
          const nextLabels: ProjectedLabel[] = [];

          const pProj = projectToScreen(vec3(pPos.x, pPos.y + 1.48, pPos.z), w, h);
          if (pProj.visible) {
            nextLabels.push({
              id: 'player',
              text: `P ${formatVec3(pPos, 1)}`,
              x: pProj.x,
              y: pProj.y,
              variant: 'player',
            });
          }

          const gProj = projectToScreen(
            vec3(st.stage.goalPos.x, st.stage.goalPos.y + 2.15, st.stage.goalPos.z),
            w,
            h
          );
          if (gProj.visible) {
            nextLabels.push({
              id: 'goal',
              text: `GOAL ${formatVec3(st.stage.goalPos, 1)}`,
              x: gProj.x,
              y: gProj.y,
              variant: 'goal',
            });
          }

          if (st.stage.pushCube && displayCubePos) {
            const cProj = projectToScreen(
              vec3(displayCubePos.x, displayCubePos.y + 1.15, displayCubePos.z),
              w,
              h
            );
            if (cProj.visible) {
              nextLabels.push({
                id: 'cube',
                text: st.switchActive
                  ? `CUBE ✓ UNLOCKED ${formatVec3(displayCubePos, 1)}`
                  : `CUBE ${formatVec3(displayCubePos, 1)}`,
                x: cProj.x,
                y: cProj.y,
                variant: st.switchActive ? 'preview-ok' : 'cube',
              });
            }
            if (!st.switchActive) {
              const swProj = projectToScreen(
                vec3(
                  st.stage.pushCube.switchPos.x,
                  st.stage.pushCube.switchPos.y + 0.85,
                  st.stage.pushCube.switchPos.z
                ),
                w,
                h
              );
              if (swProj.visible) {
                nextLabels.push({
                  id: 'switch',
                  text: `SWITCH ${formatVec3(st.stage.pushCube.switchPos, 1)}`,
                  x: swProj.x,
                  y: swProj.y,
                  variant: 'switch',
                });
              }
            }
          }

          if (
            st.mathMode !== 'matrix' &&
            st.vectorPreview &&
            norm3(st.previewResultant) > 0.05 &&
            !st.cleared
          ) {
            const tp = st.vectorPreview.targetPos;
            const tProj = projectToScreen(vec3(tp.x, tp.y + 0.85, tp.z), w, h);
            if (tProj.visible) {
              nextLabels.push({
                id: 'preview',
                text: st.vectorPreview.valid
                  ? `着地 ${formatVec3(tp, 1)}`
                  : `× ${st.vectorPreview.blockedByObstacle ? '障害物衝突' : '足場なし'} ${formatVec3(tp, 1)}`,
                x: tProj.x,
                y: tProj.y,
                variant: st.vectorPreview.valid ? 'preview-ok' : 'preview-bad',
              });
            }
          }

          if (st.stage.terminals) {
            for (const term of st.stage.terminals) {
              const tp = projectToScreen(vec3(term.pos.x, term.pos.y + 0.95, term.pos.z + 0.35), w, h);
              if (tp.visible) {
                nextLabels.push({
                  id: term.id,
                  text: term.label,
                  x: tp.x,
                  y: tp.y,
                  variant: 'terminal',
                });
              }
            }
          }

          setLabels(nextLabels);
        }
      }

      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      domEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      domEl.removeEventListener('wheel', onWheel);
      disposeObject3D(scene);
      renderer.dispose();
      if (domEl.parentNode === container) {
        container.removeChild(domEl);
      }
    };
  }, [stage]);

  return (
    <div ref={mountRef} className="scene3d-mount" aria-label="3Dステージ空間">
      <div className="scene3d-labels" aria-hidden="true">
        {labels.map((lb) => (
          <div
            key={lb.id}
            className={`world-label wl-${lb.variant}`}
            style={{ transform: `translate(-50%, -50%) translate(${lb.x}px, ${lb.y}px)` }}
          >
            {lb.text}
          </div>
        ))}
      </div>
    </div>
  );
};
