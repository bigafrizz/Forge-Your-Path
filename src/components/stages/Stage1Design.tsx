import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Compass,
  Eye,
  FlipVertical2,
  Pencil,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { ARCHETYPE_LIST, ARCHETYPES, isArrowArchetype } from '../../engine/alloys';
import {
  applyDesignPreset,
  applySketchStroke,
  designToSilhouette,
  evaluateDesignMetrics,
  smoothDesign,
  traceSilhouetteCanvasPath,
} from '../../engine/design';
import { useCraft } from '../../engine/store';
import type { BlueprintDesign } from '../../engine/types';

const BLANK_X = 65;
const BLANK_Y = 54;
const BLANK_W = 530;
const BLANK_H = 192;
const MID_Y = BLANK_Y + BLANK_H / 2;

export const Stage1Design: React.FC = () => {
  const { state, dispatch } = useCraft();
  const design = state.design;
  const arch = ARCHETYPES[design.archetypeId];
  const isArrow = isArrowArchetype(design.archetypeId);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingRef = useRef(false);
  const lastPtRef = useRef<{ u: number; v: number } | null>(null);
  const designRef = useRef<BlueprintDesign>(design);
  const [showGuide, setShowGuide] = useState(true);

  useEffect(() => {
    designRef.current = design;
  }, [design]);

  const metrics = useMemo(() => evaluateDesignMetrics(design), [design]);
  const silhouette = useMemo(() => designToSilhouette(design), [design]);

  const commitDesign = (next: BlueprintDesign) => {
    designRef.current = next;
    dispatch({ type: 'SET_DESIGN', design: next });
  };

  const clientToNormalized = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const px = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const py = ((e.clientY - rect.top) / rect.height) * canvas.height;
    const u = Math.max(0, Math.min(1, (px - BLANK_X) / BLANK_W));
    const v = Math.max(-0.49, Math.min(0.49, (py - MID_Y) / BLANK_H));
    return { u, v };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = clientToNormalized(e);
    if (!pt) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingRef.current = true;
    lastPtRef.current = pt;
    const next = applySketchStroke(designRef.current, pt.u, pt.v, pt.u, pt.v);
    commitDesign(next);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingRef.current) return;
    const pt = clientToNormalized(e);
    if (!pt) return;
    const prev = lastPtRef.current ?? pt;
    lastPtRef.current = pt;
    const next = applySketchStroke(designRef.current, prev.u, prev.v, pt.u, pt.v);
    commitDesign(next);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    lastPtRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  // Render Dykem steel blank + soapstone sketch canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    // Drafting bench background
    ctx.fillStyle = '#0e1014';
    ctx.fillRect(0, 0, W, H);

    // Subtle drafting grid
    ctx.strokeStyle = 'rgba(130, 155, 195, 0.06)';
    ctx.lineWidth = 1;
    for (let gx = 25; gx < W; gx += 25) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, H);
      ctx.stroke();
    }
    for (let gy = 25; gy < H; gy += 25) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(W, gy);
      ctx.stroke();
    }

    // Dykem layout-blue steel blank plate
    const dykemGrad = ctx.createLinearGradient(BLANK_X, BLANK_Y, BLANK_X, BLANK_Y + BLANK_H);
    dykemGrad.addColorStop(0, '#162d4c');
    dykemGrad.addColorStop(0.5, '#1d3c63');
    dykemGrad.addColorStop(1, '#122640');
    ctx.fillStyle = dykemGrad;
    ctx.fillRect(BLANK_X, BLANK_Y, BLANK_W, BLANK_H);

    // Subtle brushed grain across steel blank
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
    ctx.lineWidth = 1;
    for (let sy = BLANK_Y + 6; sy < BLANK_Y + BLANK_H; sy += 7) {
      ctx.beginPath();
      ctx.moveTo(BLANK_X, sy);
      ctx.lineTo(BLANK_X + BLANK_W, sy);
      ctx.stroke();
    }

    // Steel blank border
    ctx.strokeStyle = 'rgba(214, 174, 96, 0.42)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(BLANK_X, BLANK_Y, BLANK_W, BLANK_H);

    // Centerline & shoulder reference
    const shoulderU = isArrow ? 0.24 : 0.22;
    const shoulderX = BLANK_X + shoulderU * BLANK_W;

    ctx.save();
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = 'rgba(148, 178, 218, 0.26)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(BLANK_X, MID_Y);
    ctx.lineTo(BLANK_X + BLANK_W, MID_Y);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(214, 174, 96, 0.24)';
    ctx.beginPath();
    ctx.moveTo(shoulderX, BLANK_Y);
    ctx.lineTo(shoulderX, BLANK_Y + BLANK_H);
    ctx.stroke();
    ctx.restore();

    // Optional reference classic archetype outline
    if (showGuide) {
      ctx.save();
      traceSilhouetteCanvasPath(
        ctx,
        arch.silhouetteTop,
        arch.silhouetteBottom,
        BLANK_X,
        BLANK_Y,
        BLANK_W,
        BLANK_H,
        0
      );
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = 'rgba(235, 180, 92, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }

    // Sketched steel silhouette
    ctx.save();
    traceSilhouetteCanvasPath(
      ctx,
      silhouette.top,
      silhouette.bottom,
      BLANK_X,
      BLANK_Y,
      BLANK_W,
      BLANK_H,
      0
    );
    const steelGrad = ctx.createLinearGradient(0, BLANK_Y, 0, BLANK_Y + BLANK_H);
    steelGrad.addColorStop(0, 'rgba(205, 214, 224, 0.42)');
    steelGrad.addColorStop(0.5, 'rgba(136, 148, 162, 0.34)');
    steelGrad.addColorStop(1, 'rgba(84, 94, 108, 0.44)');
    ctx.fillStyle = steelGrad;
    ctx.fill();

    // Crisp soapstone scribe line
    ctx.strokeStyle = '#f2ede0';
    ctx.lineWidth = 2.4;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();

    // Station scribe nodes along spine & edge
    const n = design.topProfile.length;
    for (let i = 0; i < n; i += 2) {
      const u = i / (n - 1);
      const sx = BLANK_X + u * BLANK_W;
      const topY = MID_Y + design.topProfile[i] * BLANK_H;
      const botY = MID_Y + design.bottomProfile[i] * BLANK_H;

      ctx.fillStyle = design.isCustomized ? '#f4b266' : 'rgba(242, 237, 224, 0.65)';
      ctx.beginPath();
      ctx.arc(sx, topY, 2.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(sx, botY, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Canvas labels & blank dimensions
    ctx.fillStyle = 'rgba(220, 214, 200, 0.72)';
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.fillText(
      `STOCK BLANK: ${arch.targetLengthMm.ideal}mm × ${arch.targetWidthMm.ideal}mm`,
      BLANK_X,
      BLANK_Y - 14
    );
    ctx.fillStyle = 'rgba(214, 174, 96, 0.75)';
    ctx.fillText(isArrow ? 'SOCKET / TANG' : 'TANG', BLANK_X + 6, BLANK_Y + 16);
    ctx.fillText(isArrow ? 'ARROWHEAD PROFILE →' : 'BLADE & TIP →', shoulderX + 10, BLANK_Y + 16);
    ctx.fillStyle = 'rgba(195, 208, 228, 0.68)';
    ctx.fillText(
      'Drag over the Dykem blank with soapstone to sketch top spine or bottom edge',
      BLANK_X,
      BLANK_Y + BLANK_H + 22
    );
  }, [arch, design, isArrow, showGuide, silhouette]);

  return (
    <div>
      <div className="stage-header-bar">
        <div>
          <h2 className="stage-heading">Stage 1A — Weapon Archetype &amp; Blueprint Sketch</h2>
          <p className="stage-desc">
            Choose your target weapon archetype, then scribe your custom rough pattern onto the
            archetype-sized Dykem steel blank before selecting alloys and forge layering in Stage 1B.
          </p>
        </div>
        <button
          id="btn-stage1a-next"
          className="btn btn-primary"
          onClick={() => dispatch({ type: 'GO_TO_STAGE', stage: 1 })}
        >
          Choose Alloys &amp; Layers <ArrowRight size={16} />
        </button>
      </div>

      <div className="workbench-grid">
        {/* Left: Archetype selector & soapstone blueprint sketchpad */}
        <div className="surface-panel">
          <div className="panel-section-title">
            <span>1. Target Weapon Archetype</span>
            <span className="metric-mono">
              Target: {arch.targetLengthMm.ideal}mm × {arch.targetWidthMm.ideal}mm
            </span>
          </div>
          <div className="option-grid" style={{ marginBottom: '1.1rem' }}>
            {ARCHETYPE_LIST.map((a) => (
              <button
                key={a.id}
                id={`arch-${a.id}`}
                className={`option-tile ${design.archetypeId === a.id ? 'selected' : ''}`}
                onClick={() =>
                  dispatch({ type: 'UPDATE_METALLURGY', patch: { archetypeId: a.id } })
                }
              >
                <div className="option-tile-title">{a.name}</div>
                <div className="option-tile-meta">
                  {a.idealHrc.min}–{a.idealHrc.max} HRC · {a.targetLengthMm.ideal}mm
                </div>
              </button>
            ))}
          </div>

          <div className="divider" />

          <div className="panel-section-title">
            <span>
              2. Soapstone Blueprint Sketch ({design.isCustomized ? 'Custom Pattern' : 'Classic Template'})
            </span>
            <span className="metric-mono">
              {design.mirrorSymmetry ? 'Mirror Symmetry: ON' : 'Asymmetric Spine / Edge'}
            </span>
          </div>

          <div className="canvas-frame" style={{ marginBottom: '0.85rem' }}>
            <canvas
              id="canvas-design-sketch"
              ref={canvasRef}
              width={660}
              height={300}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              style={{ cursor: 'crosshair' }}
            />
          </div>

          <div className="stack-row">
            <button
              id="btn-toggle-mirror"
              className={`btn btn-sm ${design.mirrorSymmetry ? 'btn-brass' : ''}`}
              onClick={() =>
                dispatch({
                  type: 'UPDATE_DESIGN',
                  patch: { mirrorSymmetry: !design.mirrorSymmetry },
                })
              }
            >
              <FlipVertical2 size={14} /> Mirror Symmetry: {design.mirrorSymmetry ? 'ON' : 'OFF'}
            </button>

            <button
              id="btn-toggle-guide"
              className={`btn btn-sm ${showGuide ? 'btn-brass' : ''}`}
              onClick={() => setShowGuide((g) => !g)}
            >
              <Eye size={14} /> Archetype Guide: {showGuide ? 'ON' : 'OFF'}
            </button>

            <button
              id="btn-smooth-sketch"
              className="btn btn-sm"
              onClick={() => commitDesign(smoothDesign(design))}
            >
              <Wand2 size={14} /> Smooth Curve
            </button>

            <button
              id="btn-preset-swept"
              className="btn btn-sm"
              onClick={() => commitDesign(applyDesignPreset(design, 'swept'))}
            >
              <Pencil size={14} /> Swept Preset
            </button>

            <button
              id="btn-preset-aggressive"
              className="btn btn-sm"
              onClick={() => commitDesign(applyDesignPreset(design, 'aggressive'))}
            >
              <Sparkles size={14} /> Aggressive Preset
            </button>

            <button
              id="btn-reset-sketch"
              className="btn btn-sm"
              onClick={() => commitDesign(applyDesignPreset(design, 'classic'))}
            >
              <RotateCcw size={14} /> Reset Classic
            </button>
          </div>
        </div>

        {/* Right: Archetype Specs & Blueprint Telemetry */}
        <div className="surface-panel">
          <div className="panel-section-title">
            <span>Archetype Blank Specs</span>
            <Compass size={14} />
          </div>

          <div style={{ marginBottom: '0.85rem' }}>
            <div style={{ fontWeight: 600, fontSize: '0.98rem', marginBottom: '0.2rem' }}>
              {arch.name}
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
              {arch.description}
            </div>
          </div>

          <div className="metric-row">
            <span>Stock Length × Width</span>
            <span className="metric-mono">
              {arch.targetLengthMm.ideal}mm × {arch.targetWidthMm.ideal}mm
            </span>
          </div>
          <div className="metric-row">
            <span>Target Thickness</span>
            <span className="metric-mono">{arch.targetThicknessMm.ideal}mm</span>
          </div>
          <div className="metric-row">
            <span>Hardness Target</span>
            <span className="metric-mono">
              {arch.idealHrc.min}–{arch.idealHrc.max} HRC
            </span>
          </div>
          <div className="metric-row">
            <span>Edge Bevel Angle</span>
            <span className="metric-mono">
              {arch.idealBevelAngleDeg.min}–{arch.idealBevelAngleDeg.max}°
            </span>
          </div>
          <div className="metric-row">
            <span>{isArrow ? 'Ideal Arrow FOC' : 'Ideal Balance Point'}</span>
            <span className="metric-mono">
              {isArrow && arch.idealFocPct
                ? `${arch.idealFocPct.min}–${arch.idealFocPct.max}% FOC`
                : `${arch.idealBalanceMm}mm fwd`}
            </span>
          </div>

          <div className="divider" />

          <div className="panel-section-title">
            <span>Pattern Telemetry</span>
            <span className="metric-mono">
              {design.isCustomized ? 'Custom' : 'Classic'}
            </span>
          </div>

          <div className="metric-row">
            <span>Blank Utilization</span>
            <span className="metric-mono">{metrics.coveragePct}%</span>
          </div>
          <div className="bar-track">
            <div className="bar-fill" style={{ width: `${metrics.coveragePct}%` }} />
          </div>

          <div className="metric-row">
            <span>{isArrow ? 'Socket / Tang Neck' : 'Tang Shoulder Width'}</span>
            <span className="metric-mono">{metrics.neckWidthPct}%</span>
          </div>
          <div className="bar-track">
            <div
              className={`bar-fill ${metrics.neckWidthPct < 16 ? 'danger' : 'good'}`}
              style={{ width: `${metrics.neckWidthPct}%` }}
            />
          </div>

          <div className="metric-row">
            <span>Max Belly / Flare Width</span>
            <span className="metric-mono">{metrics.maxWidthPct}%</span>
          </div>
          <div className="bar-track">
            <div className="bar-fill ember" style={{ width: `${metrics.maxWidthPct}%` }} />
          </div>

          <div className="divider" />

          <div className="panel-section-title">
            <span>Blueprint Feedback</span>
            <ShieldAlert size={14} />
          </div>
          <div className="hint-list">
            {metrics.feedback.map((item, idx) => (
              <div key={idx} className={`hint-item ${item.severity}`}>
                <div className="hint-title">{item.title}</div>
                <div className="hint-detail">{item.detail}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
