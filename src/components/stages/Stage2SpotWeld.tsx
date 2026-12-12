import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Play, RotateCcw, Zap } from 'lucide-react';
import {
  computeHandleWeldStrength,
  createInitialSpotWelds,
  evaluateSpotWeld,
} from '../../engine/forging';
import { smithyAudio } from '../../engine/sound';
import { useCraft } from '../../engine/store';

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

const WELD_COORDS: Record<string, { x: number; y: number }> = {
  left_top: { x: 256, y: 146 },
  right_top: { x: 256, y: 170 },
  left_bot: { x: 256, y: 194 },
  right_bot: { x: 256, y: 218 },
};

export const Stage2SpotWeld: React.FC = () => {
  const { state, dispatch } = useCraft();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [amperage, setAmperage] = useState(140);
  const [activeWeldId, setActiveWeldId] = useState<string | null>(null);
  const [holdSec, setHoldSec] = useState(0);
  const [feedback, setFeedback] = useState(
    'Hold the mouse button on each of the 4 seam points to tack-weld the forge handle rod to the billet.'
  );

  const holdStartRef = useRef<number | null>(null);
  const sparksRef = useRef<Spark[]>([]);
  const effectiveActiveWeldId = state.isPaused ? null : activeWeldId;

  // Live welding timer & canvas animation
  useEffect(() => {
    let raf = 0;
    const render = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const W = canvas.width;
      const H = canvas.height;
      ctx.clearRect(0, 0, W, H);

      // Steel welding table background
      ctx.fillStyle = '#141210';
      ctx.fillRect(0, 0, W, H);

      // Subtle table seam & clamps
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 290);
      ctx.lineTo(W, 290);
      ctx.stroke();

      // Mild steel rebar handle (left side)
      const rodGrad = ctx.createLinearGradient(40, 168, 40, 196);
      rodGrad.addColorStop(0, '#787e87');
      rodGrad.addColorStop(0.5, '#4b5058');
      rodGrad.addColorStop(1, '#2b2e33');
      ctx.fillStyle = rodGrad;
      ctx.fillRect(36, 170, 218, 24);
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.strokeRect(36, 170, 218, 24);

      // Rebar ridges
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      for (let rx = 50; rx < 245; rx += 16) {
        ctx.beginPath();
        ctx.moveTo(rx, 170);
        ctx.lineTo(rx + 6, 194);
        ctx.stroke();
      }

      // Billet block (right side)
      const layers = Math.min(state.totalLayers, 9);
      const billetY = 140;
      const billetH = 84;
      const layerH = billetH / layers;
      for (let i = 0; i < layers; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#4d535c' : '#858d99';
        ctx.fillRect(256, billetY + i * layerH, 360, layerH - 0.5);
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(256, billetY, 360, billetH);

      // Clamp jaws holding billet
      ctx.fillStyle = '#332d28';
      ctx.fillRect(420, 118, 36, 22);
      ctx.fillRect(420, 224, 36, 22);

      // Labels
      ctx.fillStyle = '#b4a99a';
      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.fillText('FORGE HANDLE ROD (MILD STEEL)', 36, 134);
      ctx.fillText(`RAW BILLET (${state.metallurgy.construction.toUpperCase()})`, 284, 128);

      // Draw 4 weld seam targets
      for (const wp of state.handleWelds) {
        const pt = WELD_COORDS[wp.id];
        if (!pt) continue;
        const isCurrent = effectiveActiveWeldId === wp.id;

        if (wp.welded) {
          // Rendered weld bead
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, wp.burnedThrough ? 11 : 9, 0, Math.PI * 2);
          ctx.fillStyle = wp.burnedThrough
            ? '#7c3323'
            : wp.quality >= 80
              ? '#c9b38c'
              : '#7a7f86';
          ctx.fill();
          ctx.strokeStyle = wp.burnedThrough ? '#e0523d' : '#f2d9a8';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 10, 0, Math.PI * 2);
          ctx.fillStyle = isCurrent ? 'rgba(255,160,60,0.4)' : 'rgba(255,170,70,0.12)';
          ctx.fill();
          ctx.strokeStyle = isCurrent ? '#ffd166' : '#e08e36';
          ctx.lineWidth = 2;
          ctx.setLineDash([3, 3]);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Active arc flash
        if (isCurrent && holdStartRef.current !== null && !state.isPaused) {
          const elapsed = (performance.now() - holdStartRef.current) / 1000;
          setHoldSec(elapsed);

          const arcGrad = ctx.createRadialGradient(pt.x, pt.y, 2, pt.x, pt.y, 44);
          arcGrad.addColorStop(0, 'rgba(255,255,255,0.98)');
          arcGrad.addColorStop(0.3, 'rgba(180,225,255,0.85)');
          arcGrad.addColorStop(0.7, 'rgba(255,150,40,0.35)');
          arcGrad.addColorStop(1, 'rgba(255,100,20,0)');
          ctx.fillStyle = arcGrad;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 44, 0, Math.PI * 2);
          ctx.fill();

          // Spawn welding sparks
          for (let s = 0; s < 3; s++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 1.5 + Math.random() * 5.2;
            sparksRef.current.push({
              x: pt.x,
              y: pt.y,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed - 1.2,
              life: 1,
            });
          }
        }
      }

      // Update and render sparks
      sparksRef.current = sparksRef.current.filter((sp) => sp.life > 0);
      for (const sp of sparksRef.current) {
        if (!state.isPaused) {
          sp.x += sp.vx;
          sp.y += sp.vy;
          sp.vy += 0.16;
          sp.life -= 0.045;
        }
        ctx.fillStyle = `rgba(255, ${Math.round(160 + sp.life * 95)}, 80, ${sp.life})`;
        ctx.fillRect(sp.x, sp.y, 2.5, 2.5);
      }

      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [effectiveActiveWeldId, state.handleWelds, state.isPaused, state.metallurgy.construction, state.totalLayers]);

  const findNearestWeld = (e: React.PointerEvent<HTMLCanvasElement>): string | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    for (const wp of state.handleWelds) {
      const pt = WELD_COORDS[wp.id];
      const dist = Math.hypot(x - pt.x, y - pt.y);
      if (dist <= 22) return wp.id;
    }
    return null;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (state.isPaused) {
      setFeedback('Simulation is paused — press Resume (or P) to tack-weld.');
      return;
    }
    const targetId = findNearestWeld(e);
    if (!targetId) return;
    setActiveWeldId(targetId);
    holdStartRef.current = performance.now();
    setHoldSec(0);
    smithyAudio.playWeldBuzz();
  };

  const finishWeld = () => {
    if (!activeWeldId || holdStartRef.current === null) return;
    if (state.isPaused) {
      setActiveWeldId(null);
      holdStartRef.current = null;
      setHoldSec(0);
      return;
    }
    const duration = Math.max(0.15, (performance.now() - holdStartRef.current) / 1000);
    const result = evaluateSpotWeld(amperage, duration);

    const nextWelds = state.handleWelds.map((w) =>
      w.id === activeWeldId
        ? { ...w, welded: true, quality: result.quality, burnedThrough: result.burnedThrough }
        : w
    );
    const strength = computeHandleWeldStrength(nextWelds);
    const weldedCount = nextWelds.filter((w) => w.welded).length;

    dispatch({
      type: 'SET_HANDLE_WELDS',
      welds: nextWelds,
      strength,
      attached: weldedCount >= 2 && strength >= 35,
    });

    setFeedback(`${result.feedback} (${Math.round(duration * 10) / 10}s @ ${amperage}A → ${result.quality}% fusion)`);
    setActiveWeldId(null);
    holdStartRef.current = null;
    setHoldSec(0);
  };

  const handleResetWelds = () => {
    dispatch({
      type: 'SET_HANDLE_WELDS',
      welds: createInitialSpotWelds(),
      strength: 0,
      attached: false,
    });
    setFeedback('Ground off old tacks. Ready to re-weld all 4 seam points.');
  };

  const liveHeatRatio = (amperage / 140) * (holdSec / 1.25);

  return (
    <div>
      <div className="stage-header-bar">
        <div>
          <h2 className="stage-heading">Stage 2 — Attach Forge Handle (Spot Welding)</h2>
          <p className="stage-desc">
            Weld a steel handling rod onto the billet butt so you can maneuver it safely in the 1200°C forge.
            Weak tacks will snap under forge heat and hammer shock; overheating burns through the seam.
          </p>
        </div>
        <button
          id="btn-stage2-next"
          className="btn btn-primary"
          disabled={!state.handleAttached}
          onClick={() => dispatch({ type: 'GO_TO_STAGE', stage: 3 })}
        >
          Proceed to Forge <ArrowRight size={16} />
        </button>
      </div>

      <div className="workbench-grid">
        <div className="surface-panel">
          <div className="panel-section-title">
            <span>MIG / Stick Tack-Welding Table</span>
            <span className="metric-mono">Click &amp; Hold Dashed Seam Targets</span>
          </div>

          <div className="canvas-frame">
            <canvas
              ref={canvasRef}
              id="canvas-spot-weld"
              width={660}
              height={340}
              style={{ cursor: state.isPaused ? 'not-allowed' : 'crosshair' }}
              onPointerDown={handlePointerDown}
              onPointerUp={finishWeld}
              onPointerLeave={finishWeld}
            />
            {state.isPaused && (
              <div className="canvas-pause-overlay">
                <div className="canvas-pause-pill">
                  <span>PAUSED</span>
                  <button
                    className="btn btn-sm btn-primary"
                    onClick={() => dispatch({ type: 'SET_PAUSED', paused: false })}
                  >
                    <Play size={12} /> Resume
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Live Heat Input Gauge */}
          <div style={{ marginTop: '0.85rem' }}>
            <div className="metric-row">
              <span>Live Arc Heat Input (Sweet Spot: 0.75 – 1.25)</span>
              <span className="metric-mono">
                {activeWeldId ? `${holdSec.toFixed(2)}s · ${liveHeatRatio.toFixed(2)}x` : 'Idle'}
              </span>
            </div>
            <div className="bar-track" style={{ height: 11, position: 'relative' }}>
              <div
                style={{
                  position: 'absolute',
                  left: '40%',
                  width: '28%',
                  top: 0,
                  bottom: 0,
                  background: 'rgba(65, 180, 110, 0.25)',
                  borderLeft: '1px solid var(--good-green)',
                  borderRight: '1px solid var(--good-green)',
                }}
              />
              <div
                className={`bar-fill ${
                  liveHeatRatio > 1.45 ? 'danger' : liveHeatRatio >= 0.7 ? 'good' : 'ember'
                }`}
                style={{ width: `${Math.min(100, liveHeatRatio * 55)}%` }}
              />
            </div>
          </div>

          <div className="status-banner">{feedback}</div>
        </div>

        <div className="surface-panel">
          <div className="panel-section-title">
            <span>Welder Controls</span>
            <Zap size={15} />
          </div>

          <div className="control-group">
            <div className="control-label">
              <span>Welding Amperage</span>
              <span className="metric-mono">{amperage} A</span>
            </div>
            <input
              id="slider-amperage"
              type="range"
              min={70}
              max={220}
              step={5}
              value={amperage}
              onChange={(e) => setAmperage(Number(e.target.value))}
            />
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              Recommended: 125–155A held for ~1.1–1.4 seconds per seam point.
            </div>
          </div>

          <div className="divider" />

          <div className="panel-section-title">
            <span>Joint Integrity</span>
            <span className="metric-mono">{state.handleWeldStrength}%</span>
          </div>
          <div className="bar-track">
            <div
              className={`bar-fill ${
                state.handleWeldStrength >= 75
                  ? 'good'
                  : state.handleWeldStrength >= 45
                    ? 'ember'
                    : 'danger'
              }`}
              style={{ width: `${state.handleWeldStrength}%` }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', marginBottom: '1rem' }}>
            {state.handleWelds.map((wp) => (
              <div
                key={wp.id}
                className="metric-row"
                style={{
                  padding: '0.45rem 0.65rem',
                  background: 'var(--bg-inset)',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-iron)',
                }}
              >
                <span>{wp.label}</span>
                <span className="metric-mono">
                  {!wp.welded
                    ? 'Unwelded'
                    : wp.burnedThrough
                      ? `Burned (${wp.quality}%)`
                      : `${wp.quality}%`}
                </span>
              </div>
            ))}
          </div>

          <button className="btn btn-sm btn-block" onClick={handleResetWelds}>
            <RotateCcw size={14} /> Grind &amp; Re-Weld Seam
          </button>

          <div className="hint-list" style={{ marginTop: '1rem' }}>
            <div className="hint-item tip">
              <div className="hint-title">Why All 4 Points Matter</div>
              <div className="hint-detail">
                Forge heat above 850°C and repeated hammer blows fatigue the handle weld. Aim for 75%+ joint strength so it won&apos;t snap mid-heat.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
