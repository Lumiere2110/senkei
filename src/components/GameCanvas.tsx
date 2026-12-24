import React, { useEffect, useRef } from 'react';
import {
  BASIS_E1,
  BASIS_E2,
  add,
  decompose,
  distance,
  formatNum,
  formatVec,
  isWithinTolerance,
  mulMatVec,
  norm,
  scale,
  segmentRectHitT,
  type TransformId,
  type Vec2,
} from '../math/linalg';
import { isTimedGateOpen, sampleWindAt } from '../game/stages';
import type { Particle, QueuedVectorStep, StageDefinition } from '../game/types';

export interface GameCanvasProps {
  stage: StageDefinition;
  primaryPos: Vec2;
  coupledPos: Vec2 | null;
  trailPrimary: readonly Vec2[];
  trailCoupled: readonly Vec2[];
  stagedRawVector: Vec2;
  stagedEffectiveVector: Vec2;
  stagedTransformId: TransformId;
  queuedSteps: readonly QueuedVectorStep[];
  simTime: number;
  isRunning: boolean;
  isCleared: boolean;
  showGridLabels: boolean;
  showDecomposition: boolean;
  particlesRef: React.MutableRefObject<Particle[]>;
  failurePoint?: Vec2;
}

interface ViewportTransform {
  scalePx: number;
  originX: number;
  originY: number;
  width: number;
  height: number;
}

function computeViewport(width: number, height: number, stage: StageDefinition): ViewportTransform {
  const worldW = stage.bounds.maxX - stage.bounds.minX;
  const worldH = stage.bounds.maxY - stage.bounds.minY;
  const pad = 34;
  const scalePx = Math.min((width - pad * 2) / worldW, (height - pad * 2) / worldH);
  const centerWorldX = (stage.bounds.minX + stage.bounds.maxX) / 2;
  const centerWorldY = (stage.bounds.minY + stage.bounds.maxY) / 2;
  return {
    scalePx,
    originX: width / 2 - centerWorldX * scalePx,
    originY: height / 2 + centerWorldY * scalePx,
    width,
    height,
  };
}

function toScreen(p: Vec2, vp: ViewportTransform): { x: number; y: number } {
  return {
    x: vp.originX + p.x * vp.scalePx,
    y: vp.originY - p.y * vp.scalePx,
  };
}

function drawArrow(
  ctx: CanvasRenderingContext2D,
  from: { x: number; y: number },
  to: { x: number; y: number },
  color: string,
  lineWidth = 2.5,
  dashed = false,
  headSize = 9
): void {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy);
  if (len < 2) return;

  const angle = Math.atan2(dy, dx);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  if (dashed) ctx.setLineDash([6, 5]);

  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x - Math.cos(angle) * (headSize * 0.65), to.y - Math.sin(angle) * (headSize * 0.65));
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(to.x, to.y);
  ctx.lineTo(
    to.x - headSize * Math.cos(angle - Math.PI / 6),
    to.y - headSize * Math.sin(angle - Math.PI / 6)
  );
  ctx.lineTo(
    to.x - headSize * Math.cos(angle + Math.PI / 6),
    to.y - headSize * Math.sin(angle + Math.PI / 6)
  );
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawHatchedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  ctx.save();
  ctx.fillStyle = '#263142';
  ctx.fillRect(x, y, w, h);

  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1.25;
  const step = 10;
  for (let d = -h; d < w + h; d += step) {
    ctx.beginPath();
    ctx.moveTo(x + d, y);
    ctx.lineTo(x + d - h, y + h);
    ctx.stroke();
  }

  ctx.strokeStyle = '#151D29';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 0.75, y + 0.75, w - 1.5, h - 1.5);
  ctx.restore();
}

function drawLabelPill(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  bg = 'rgba(252, 251, 248, 0.92)',
  fg = '#1E293B',
  border = '#D5D0C3'
): void {
  ctx.save();
  ctx.font = '600 11px "JetBrains Mono", ui-monospace, SFMono-Regular, monospace';
  const metrics = ctx.measureText(text);
  const padX = 6;
  const boxW = metrics.width + padX * 2;
  const boxH = 18;
  const bx = x - boxW / 2;
  const by = y - boxH / 2;

  ctx.fillStyle = bg;
  ctx.strokeStyle = border;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(bx, by, boxW, boxH, 4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 0.5);
  ctx.restore();
}

export const GameCanvas: React.FC<GameCanvasProps> = ({
  stage,
  primaryPos,
  coupledPos,
  trailPrimary,
  trailCoupled,
  stagedRawVector,
  stagedEffectiveVector,
  stagedTransformId,
  queuedSteps,
  simTime,
  isRunning,
  isCleared,
  showGridLabels,
  showDecomposition,
  particlesRef,
  failurePoint,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const latestPropsRef = useRef({
    stage,
    primaryPos,
    coupledPos,
    trailPrimary,
    trailCoupled,
    stagedRawVector,
    stagedEffectiveVector,
    stagedTransformId,
    queuedSteps,
    simTime,
    isRunning,
    isCleared,
    showGridLabels,
    showDecomposition,
    failurePoint,
  });

  useEffect(() => {
    latestPropsRef.current = {
      stage,
      primaryPos,
      coupledPos,
      trailPrimary,
      trailCoupled,
      stagedRawVector,
      stagedEffectiveVector,
      stagedTransformId,
      queuedSteps,
      simTime,
      isRunning,
      isCleared,
      showGridLabels,
      showDecomposition,
      failurePoint,
    };
  }, [
    stage,
    primaryPos,
    coupledPos,
    trailPrimary,
    trailCoupled,
    stagedRawVector,
    stagedEffectiveVector,
    stagedTransformId,
    queuedSteps,
    simTime,
    isRunning,
    isCleared,
    showGridLabels,
    showDecomposition,
    failurePoint,
  ]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    let rafId = 0;
    let lastTimestamp = performance.now();

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const w = Math.max(320, Math.floor(rect.width));
      const h = Math.max(260, Math.floor(rect.height));
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const renderFrame = (now: number) => {
      const dt = Math.max(0, Math.min(0.05, (now - lastTimestamp) / 1000));
      lastTimestamp = now;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = window.devicePixelRatio || 1;
      const width = canvas.width / dpr;
      const height = canvas.height / dpr;
      const state = latestPropsRef.current;
      const vp = computeViewport(width, height, state.stage);

      ctx.save();
      ctx.scale(dpr, dpr);

      // 1. Drafting paper background
      ctx.fillStyle = '#FCFBF8';
      ctx.fillRect(0, 0, width, height);

      // Bounds frame
      const tl = toScreen({ x: state.stage.bounds.minX, y: state.stage.bounds.maxY }, vp);
      const br = toScreen({ x: state.stage.bounds.maxX, y: state.stage.bounds.minY }, vp);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(tl.x, tl.y, br.x - tl.x, br.y - tl.y);

      // 2. Wind zones (Stage 1)
      if (state.stage.windZones) {
        for (const zone of state.stage.windZones) {
          const ztl = toScreen({ x: zone.rect.minX, y: zone.rect.maxY }, vp);
          const zbr = toScreen({ x: zone.rect.maxX, y: zone.rect.minY }, vp);
          const wVec = zone.vectorAt(state.simTime);

          ctx.save();
          ctx.fillStyle = 'rgba(14, 165, 233, 0.09)';
          ctx.fillRect(ztl.x, ztl.y, zbr.x - ztl.x, zbr.y - ztl.y);
          ctx.strokeStyle = 'rgba(2, 132, 199, 0.35)';
          ctx.lineWidth = 1.2;
          ctx.setLineDash([4, 4]);
          ctx.strokeRect(ztl.x, ztl.y, zbr.x - ztl.x, zbr.y - ztl.y);
          ctx.setLineDash([]);

          // Flowing wind vector lattice
          const phase = (now * 0.0012) % 1;
          for (let gx = Math.ceil(zone.rect.minX); gx <= Math.floor(zone.rect.maxX); gx += 1) {
            for (let gy = Math.ceil(zone.rect.minY); gy <= Math.floor(zone.rect.maxY); gy += 1.5) {
              const base = { x: gx + wVec.x * 0.25 * phase, y: gy + wVec.y * 0.25 * phase };
              if (
                base.x < zone.rect.minX + 0.1 ||
                base.x > zone.rect.maxX - 0.1 ||
                base.y < zone.rect.minY + 0.1 ||
                base.y > zone.rect.maxY - 0.1
              ) {
                continue;
              }
              const sFrom = toScreen(base, vp);
              const sTo = toScreen(add(base, scale(wVec, 0.38)), vp);
              drawArrow(ctx, sFrom, sTo, 'rgba(2, 132, 199, 0.48)', 1.5, false, 5.5);
            }
          }
          ctx.restore();
        }
      }

      // 3. Coordinate grid
      ctx.save();
      for (let gx = state.stage.bounds.minX; gx <= state.stage.bounds.maxX; gx += 1) {
        const pTop = toScreen({ x: gx, y: state.stage.bounds.maxY }, vp);
        const pBot = toScreen({ x: gx, y: state.stage.bounds.minY }, vp);
        ctx.strokeStyle = gx === 0 ? '#334155' : '#EAE6DC';
        ctx.lineWidth = gx === 0 ? 1.8 : 1;
        ctx.beginPath();
        ctx.moveTo(pTop.x, pTop.y);
        ctx.lineTo(pBot.x, pBot.y);
        ctx.stroke();

        if (state.showGridLabels && gx !== 0) {
          ctx.fillStyle = '#64748B';
          ctx.font = '500 10px "JetBrains Mono", ui-monospace, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.fillText(String(gx), pTop.x, vp.originY + 5);
        }
      }

      for (let gy = state.stage.bounds.minY; gy <= state.stage.bounds.maxY; gy += 1) {
        const pLeft = toScreen({ x: state.stage.bounds.minX, y: gy }, vp);
        const pRight = toScreen({ x: state.stage.bounds.maxX, y: gy }, vp);
        ctx.strokeStyle = gy === 0 ? '#334155' : '#EAE6DC';
        ctx.lineWidth = gy === 0 ? 1.8 : 1;
        ctx.beginPath();
        ctx.moveTo(pLeft.x, pLeft.y);
        ctx.lineTo(pRight.x, pRight.y);
        ctx.stroke();

        if (state.showGridLabels && gy !== 0) {
          ctx.fillStyle = '#64748B';
          ctx.font = '500 10px "JetBrains Mono", ui-monospace, monospace';
          ctx.textAlign = 'right';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(gy), vp.originX - 6, pLeft.y);
        }
      }

      // Axis labels & Basis vectors e1, e2
      const originS = toScreen({ x: 0, y: 0 }, vp);
      const xAxisEnd = toScreen({ x: state.stage.bounds.maxX, y: 0 }, vp);
      const yAxisEnd = toScreen({ x: 0, y: state.stage.bounds.maxY }, vp);
      ctx.fillStyle = '#334155';
      ctx.font = '700 12px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('x', xAxisEnd.x + 6, xAxisEnd.y);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText('y', yAxisEnd.x, yAxisEnd.y - 6);

      if (state.showGridLabels) {
        ctx.fillStyle = '#475569';
        ctx.font = '600 10px "JetBrains Mono", ui-monospace, monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText('O(0,0)', originS.x + 5, originS.y + 5);
      }

      // Standard basis arrows e1, e2
      const e1Tip = toScreen(BASIS_E1, vp);
      const e2Tip = toScreen(BASIS_E2, vp);
      drawArrow(ctx, originS, e1Tip, '#D94E34', 2.4, false, 7);
      drawArrow(ctx, originS, e2Tip, '#2563EB', 2.4, false, 7);
      ctx.font = '700 11px "JetBrains Mono", ui-monospace, monospace';
      ctx.fillStyle = '#D94E34';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText('e₁', (originS.x + e1Tip.x) / 2 + 4, originS.y - 5);
      ctx.fillStyle = '#2563EB';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('e₂', originS.x + 7, (originS.y + e2Tip.y) / 2);

      // Outer border of coordinate plane
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(tl.x, tl.y, br.x - tl.x, br.y - tl.y);
      ctx.restore();

      // 4. Walls
      for (const wall of state.stage.walls) {
        const wtl = toScreen({ x: wall.minX, y: wall.maxY }, vp);
        const wbr = toScreen({ x: wall.maxX, y: wall.minY }, vp);
        drawHatchedRect(ctx, wtl.x, wtl.y, wbr.x - wtl.x, wbr.y - wtl.y);
      }

      // Draw Wind Zone labels above walls so they are never occluded
      if (state.stage.windZones) {
        for (const zone of state.stage.windZones) {
          const ztl = toScreen({ x: zone.rect.minX, y: zone.rect.maxY }, vp);
          const zbr = toScreen({ x: zone.rect.maxX, y: zone.rect.minY }, vp);
          const wVec = zone.vectorAt(state.simTime);
          drawLabelPill(
            ctx,
            `${zone.label} ${formatVec(wVec, 1)}`,
            (ztl.x + zbr.x) / 2,
            ztl.y + 16,
            'rgba(240, 249, 255, 0.96)',
            '#0369A1',
            '#7DD3FC'
          );
        }
      }

      // 5. Timed Gate (Stage 3)
      if (state.stage.timedGate) {
        const gate = state.stage.timedGate;
        const open = isTimedGateOpen(gate, state.simTime);
        const phase = ((state.simTime % gate.period) + gate.period) % gate.period;
        const gtl = toScreen({ x: gate.rect.minX, y: gate.rect.maxY }, vp);
        const gbr = toScreen({ x: gate.rect.maxX, y: gate.rect.minY }, vp);

        ctx.save();
        if (open) {
          ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
          ctx.fillRect(gtl.x, gtl.y, gbr.x - gtl.x, gbr.y - gtl.y);
          ctx.strokeStyle = '#059669';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([5, 5]);
          ctx.strokeRect(gtl.x, gtl.y, gbr.x - gtl.x, gbr.y - gtl.y);
          ctx.setLineDash([]);
        } else {
          const pulse = 0.65 + 0.35 * Math.sin(now * 0.012);
          ctx.fillStyle = `rgba(220, 38, 38, ${0.24 * pulse})`;
          ctx.fillRect(gtl.x, gtl.y, gbr.x - gtl.x, gbr.y - gtl.y);
          ctx.strokeStyle = '#DC2626';
          ctx.lineWidth = 2.5;
          const midX = (gtl.x + gbr.x) / 2;
          ctx.beginPath();
          ctx.moveTo(midX, gtl.y);
          ctx.lineTo(midX, gbr.y);
          ctx.stroke();
        }
        drawLabelPill(
          ctx,
          `${open ? 'OPEN' : 'LOCK'} ${phase.toFixed(1)}s/${gate.period.toFixed(0)}s`,
          (gtl.x + gbr.x) / 2,
          gbr.y + 15,
          open ? '#ECFDF5' : '#FEF2F2',
          open ? '#047857' : '#B91C1C',
          open ? '#6EE7B7' : '#FCA5A5'
        );
        ctx.restore();
      }

      // 6. Goal (Stage 1 & Stage 3)
      if (state.stage.goal) {
        const gScreen = toScreen(state.stage.goal, vp);
        const tolRadius = Math.max(12, state.stage.goalTolerance * vp.scalePx);
        const exactMatch = isWithinTolerance(
          state.primaryPos,
          state.stage.goal,
          state.stage.goalTolerance
        );

        ctx.save();
        ctx.fillStyle = exactMatch ? 'rgba(16, 185, 129, 0.25)' : 'rgba(15, 118, 110, 0.10)';
        ctx.strokeStyle = exactMatch ? '#059669' : '#0F766E';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(gScreen.x, gScreen.y, tolRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Crosshair inside goal
        ctx.beginPath();
        ctx.moveTo(gScreen.x - 8, gScreen.y);
        ctx.lineTo(gScreen.x + 8, gScreen.y);
        ctx.moveTo(gScreen.x, gScreen.y - 8);
        ctx.lineTo(gScreen.x, gScreen.y + 8);
        ctx.stroke();

        drawLabelPill(
          ctx,
          `GOAL ${formatVec(state.stage.goal, 1)}`,
          gScreen.x,
          gScreen.y - tolRadius - 14,
          '#F0FDFA',
          '#0F766E',
          '#5EEAD4'
        );
        ctx.restore();
      }

      // 7. Switches (Stage 2)
      if (state.stage.switches) {
        for (const sw of state.stage.switches) {
          const swScreen = toScreen(sw.pos, vp);
          const refPos = sw.owner === 'primary' ? state.primaryPos : state.coupledPos;
          const active =
            refPos !== null && isWithinTolerance(refPos, sw.pos, state.stage.goalTolerance);
          const color = sw.owner === 'primary' ? '#0F766E' : '#D97706';

          ctx.save();
          ctx.translate(swScreen.x, swScreen.y);
          ctx.rotate(Math.PI / 4);
          ctx.fillStyle = active ? color : '#FFFFFF';
          ctx.strokeStyle = color;
          ctx.lineWidth = active ? 3 : 2.2;
          ctx.fillRect(-10, -10, 20, 20);
          ctx.strokeRect(-10, -10, 20, 20);
          ctx.restore();

          if (active) {
            ctx.save();
            ctx.strokeStyle = color;
            ctx.lineWidth = 1.5;
            ctx.setLineDash([3, 3]);
            ctx.beginPath();
            ctx.arc(swScreen.x, swScreen.y, 19, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          drawLabelPill(
            ctx,
            `${sw.label} ${formatVec(sw.pos, 0)}`,
            swScreen.x,
            swScreen.y + (sw.owner === 'primary' ? -24 : 24),
            active ? '#ECFDF5' : '#FFFFFF',
            active ? '#047857' : color,
            active ? '#34D399' : color
          );
        }
      }

      // 8. Executed Trails
      const drawTrail = (trail: readonly Vec2[], color: string) => {
        if (trail.length < 2) return;
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.4;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        trail.forEach((pt, idx) => {
          const s = toScreen(pt, vp);
          if (idx === 0) ctx.moveTo(s.x, s.y);
          else ctx.lineTo(s.x, s.y);
        });
        ctx.stroke();

        // Trail node markers (skip for very dense realtime trail)
        if (trail.length <= 24) {
          for (let i = 0; i < trail.length - 1; i++) {
            const s = toScreen(trail[i], vp);
            ctx.fillStyle = '#FFFFFF';
            ctx.strokeStyle = color;
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.arc(s.x, s.y, 3.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        }
        ctx.restore();
      };

      drawTrail(state.trailPrimary, 'rgba(15, 118, 110, 0.72)');
      if (state.stage.coupledProbe) {
        drawTrail(state.trailCoupled, 'rgba(217, 119, 6, 0.72)');
      }

      // 9. Vector Decomposition helper
      const drawDecomp = (origin: Vec2, v: Vec2) => {
        if (!state.showDecomposition || norm(v) < 1e-4) return;
        const { vx } = decompose(v);
        const corner = add(origin, vx);
        const target = add(origin, v);
        const s0 = toScreen(origin, vp);
        const sCorner = toScreen(corner, vp);
        const sTarget = toScreen(target, vp);

        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.8;

        if (Math.abs(v.x) > 1e-4) {
          ctx.strokeStyle = '#D94E34';
          ctx.beginPath();
          ctx.moveTo(s0.x, s0.y);
          ctx.lineTo(sCorner.x, sCorner.y);
          ctx.stroke();

          ctx.fillStyle = '#B91C1C';
          ctx.font = '600 10px "JetBrains Mono", ui-monospace, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = v.y >= 0 ? 'top' : 'bottom';
          ctx.fillText(
            `Δx=${formatNum(v.x, 1)}`,
            (s0.x + sCorner.x) / 2,
            s0.y + (v.y >= 0 ? 5 : -5)
          );
        }

        if (Math.abs(v.y) > 1e-4) {
          ctx.strokeStyle = '#2563EB';
          ctx.beginPath();
          ctx.moveTo(sCorner.x, sCorner.y);
          ctx.lineTo(sTarget.x, sTarget.y);
          ctx.stroke();

          ctx.fillStyle = '#1D4ED8';
          ctx.font = '600 10px "JetBrains Mono", ui-monospace, monospace';
          ctx.textAlign = v.x >= 0 ? 'left' : 'right';
          ctx.textBaseline = 'middle';
          ctx.fillText(
            `Δy=${formatNum(v.y, 1)}`,
            sCorner.x + (v.x >= 0 ? 5 : -5),
            (sCorner.y + sTarget.y) / 2
          );
        }
        ctx.restore();
      };

      // 10. Mode-Specific Ghost Previews
      if (state.stage.mode === 'ACTION') {
        const pScreen = toScreen(state.primaryPos, vp);
        const wNow = sampleWindAt(state.stage, state.primaryPos, state.simTime);
        const vNetNow = add(state.stagedEffectiveVector, wNow);

        // Player thrust vector arrow
        drawArrow(
          ctx,
          pScreen,
          toScreen(add(state.primaryPos, state.stagedEffectiveVector), vp),
          '#0F766E',
          2.6,
          false,
          8
        );
        drawDecomp(state.primaryPos, state.stagedEffectiveVector);

        // Local wind vector arrow (if non-zero)
        if (norm(wNow) > 0.05) {
          drawArrow(
            ctx,
            pScreen,
            toScreen(add(state.primaryPos, wNow), vp),
            '#0284C7',
            2,
            true,
            7
          );
          // Resultant v_net arrow
          drawArrow(
            ctx,
            pScreen,
            toScreen(add(state.primaryPos, vNetNow), vp),
            '#059669',
            2.2,
            true,
            8
          );
        }

        // Predicted ghost trajectory curve (next 1.6s)
        ctx.save();
        ctx.strokeStyle = 'rgba(15, 118, 110, 0.55)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        let simP = state.primaryPos;
        let simT = state.simTime;
        const startS = toScreen(simP, vp);
        ctx.moveTo(startS.x, startS.y);
        const ghostDots: Vec2[] = [];
        for (let i = 1; i <= 32; i++) {
          const stepDt = 0.05;
          const w = sampleWindAt(state.stage, simP, simT);
          const nextP = add(simP, scale(add(state.stagedEffectiveVector, w), stepDt));
          const hitWall = state.stage.walls.some(
            (wall) => segmentRectHitT(simP, nextP, wall, 0.06) !== null
          );
          if (hitWall) {
            const hitS = toScreen(nextP, vp);
            ctx.lineTo(hitS.x, hitS.y);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.strokeStyle = '#DC2626';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(hitS.x - 5, hitS.y - 5);
            ctx.lineTo(hitS.x + 5, hitS.y + 5);
            ctx.moveTo(hitS.x + 5, hitS.y - 5);
            ctx.lineTo(hitS.x - 5, hitS.y + 5);
            ctx.stroke();
            break;
          }
          simP = nextP;
          simT += stepDt;
          const ptS = toScreen(simP, vp);
          ctx.lineTo(ptS.x, ptS.y);
          if (i % 8 === 0) ghostDots.push(simP);
        }
        ctx.stroke();
        ctx.setLineDash([]);
        for (const gd of ghostDots) {
          const s = toScreen(gd, vp);
          ctx.fillStyle = 'rgba(15, 118, 110, 0.35)';
          ctx.beginPath();
          ctx.arc(s.x, s.y, 4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (state.stage.mode === 'PUZZLE') {
        // Ghost preview for P1 and coupled P2
        const nextP1 = add(state.primaryPos, state.stagedEffectiveVector);
        const p1WallHit = state.stage.walls.some(
          (w) => segmentRectHitT(state.primaryPos, nextP1, w, 0.04) !== null
        );
        drawDecomp(state.primaryPos, state.stagedEffectiveVector);
        drawArrow(
          ctx,
          toScreen(state.primaryPos, vp),
          toScreen(nextP1, vp),
          p1WallHit ? '#DC2626' : '#0F766E',
          2.6,
          true,
          9
        );

        // Ghost target node P1'
        const nextP1S = toScreen(nextP1, vp);
        ctx.save();
        ctx.strokeStyle = p1WallHit ? '#DC2626' : '#0F766E';
        ctx.setLineDash([3, 3]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(nextP1S.x, nextP1S.y, 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        if (state.stage.coupledProbe && state.coupledPos) {
          const coupledStep = mulMatVec(
            state.stage.coupledProbe.couplingMatrix,
            state.stagedEffectiveVector
          );
          const nextP2 = add(state.coupledPos, coupledStep);
          const p2WallHit = state.stage.walls.some(
            (w) => segmentRectHitT(state.coupledPos!, nextP2, w, 0.04) !== null
          );
          drawArrow(
            ctx,
            toScreen(state.coupledPos, vp),
            toScreen(nextP2, vp),
            p2WallHit ? '#DC2626' : '#D97706',
            2.4,
            true,
            9
          );

          const nextP2S = toScreen(nextP2, vp);
          ctx.save();
          ctx.strokeStyle = p2WallHit ? '#DC2626' : '#D97706';
          ctx.setLineDash([3, 3]);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(nextP2S.x, nextP2S.y, 7, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      } else if (state.stage.mode === 'HYBRID') {
        // Draw queued steps as dashed blueprint path from stage.start
        let cursor = state.stage.start;
        const stepDur = state.stage.stepDurationSec ?? 1.0;

        state.queuedSteps.forEach((step, idx) => {
          const nextPt = add(cursor, step.effectiveVector);
          const hitWall = state.stage.walls.some(
            (w) => segmentRectHitT(cursor, nextPt, w, 0.04) !== null
          );
          drawArrow(
            ctx,
            toScreen(cursor, vp),
            toScreen(nextPt, vp),
            hitWall ? '#DC2626' : '#0F766E',
            2.5,
            true,
            8.5
          );
          const nextS = toScreen(nextPt, vp);
          ctx.save();
          ctx.fillStyle = '#FFFFFF';
          ctx.strokeStyle = hitWall ? '#DC2626' : '#0F766E';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(nextS.x, nextS.y, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();

          const nearGoal =
            state.stage.goal !== undefined && distance(nextPt, state.stage.goal) < 0.85;
          drawLabelPill(
            ctx,
            `#${idx + 1} (${((idx + 1) * stepDur).toFixed(0)}s)`,
            nextS.x,
            nearGoal ? nextS.y + 20 : nextS.y - 16,
            'rgba(255,255,255,0.92)',
            '#0F766E',
            '#99F6E4'
          );
          cursor = nextPt;
        });

        // Show currently staged vector preview from end of queue (when designing & not already at goal)
        const queueEndsAtGoal =
          state.stage.goal !== undefined &&
          state.queuedSteps.length > 0 &&
          isWithinTolerance(cursor, state.stage.goal, state.stage.goalTolerance);

        if (
          !state.isRunning &&
          !state.isCleared &&
          !queueEndsAtGoal &&
          norm(state.stagedEffectiveVector) > 1e-4
        ) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(tl.x, tl.y, br.x - tl.x, br.y - tl.y);
          ctx.clip();

          if (state.stagedTransformId !== 'identity') {
            // Original pre-transform ghost vector
            const rawTarget = add(cursor, state.stagedRawVector);
            drawArrow(
              ctx,
              toScreen(cursor, vp),
              toScreen(rawTarget, vp),
              'rgba(217, 119, 6, 0.55)',
              1.8,
              true,
              7
            );
          }

          drawDecomp(cursor, state.stagedEffectiveVector);
          const effTarget = add(cursor, state.stagedEffectiveVector);
          const hitWall = state.stage.walls.some(
            (w) => segmentRectHitT(cursor, effTarget, w, 0.04) !== null
          );
          drawArrow(
            ctx,
            toScreen(cursor, vp),
            toScreen(effTarget, vp),
            hitWall ? '#DC2626' : '#059669',
            2.8,
            true,
            9.5
          );

          const effS = toScreen(effTarget, vp);
          ctx.strokeStyle = hitWall ? '#DC2626' : '#059669';
          ctx.setLineDash([3, 3]);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(effS.x, effS.y, 7.5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      // 11. Draw Probes (Primary & Coupled)
      const drawProbe = (pos: Vec2, color: string, label: string) => {
        const s = toScreen(pos, vp);
        ctx.save();
        ctx.fillStyle = color;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 12, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        drawLabelPill(
          ctx,
          `${label} ${formatVec(pos, 1)}`,
          s.x,
          s.y + 22,
          '#FFFFFF',
          color,
          color
        );
      };

      drawProbe(state.primaryPos, '#0F766E', state.coupledPos ? 'P₁' : 'p');
      if (state.coupledPos) {
        drawProbe(state.coupledPos, '#D97706', 'P₂');
      }

      // Failure impact marker
      if (state.failurePoint) {
        const fs = toScreen(state.failurePoint, vp);
        ctx.save();
        ctx.strokeStyle = '#DC2626';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(fs.x - 9, fs.y - 9);
        ctx.lineTo(fs.x + 9, fs.y + 9);
        ctx.moveTo(fs.x + 9, fs.y - 9);
        ctx.lineTo(fs.x - 9, fs.y + 9);
        ctx.stroke();
        ctx.restore();
      }

      // 12. Update & draw particles
      const particles = particlesRef.current;
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.life -= dt;
        if (pt.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= 0.94;
        pt.vy *= 0.94;
        const alpha = Math.max(0, pt.life / pt.maxLife);
        const sp = toScreen({ x: pt.x, y: pt.y }, vp);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [particlesRef]);

  return (
    <div ref={containerRef} className="canvas-wrapper">
      <canvas ref={canvasRef} className="game-canvas" aria-label="座標平面キャンバス" />
    </div>
  );
};
