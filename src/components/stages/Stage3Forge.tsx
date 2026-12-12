import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Flame, Magnet, Pause, Play, Sparkles, Thermometer } from 'lucide-react';
import { computeCompositeAlloy } from '../../engine/alloys';
import { computeBilletMetrics } from '../../engine/forging';
import { useCraft } from '../../engine/store';
import {
  BURN_TEMP_C,
  getForgeZoneTemp,
  getHeatColorName,
  isMagnetic,
  stepForgeThermal,
  temperatureToRgb,
} from '../../engine/thermal';

export const Stage3Forge: React.FC = () => {
  const { state, dispatch } = useCraft();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  const [hoveredSeg, setHoveredSeg] = useState<number | null>(null);
  const [magnetActive, setMagnetActive] = useState(false);
  const [magnetResult, setMagnetResult] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState(
    'Slide the billet into the hot burner zone. Watch the blackbody glow color (or toggle the pyrometer).'
  );
  const draggingRef = useRef(false);
  const burnNotifiedRef = useRef(false);

  const composite = computeCompositeAlloy(state.metallurgy);
  const metrics = computeBilletMetrics(state.segments, state.metallurgy);

  // Real-time forge thermal simulation loop (~15Hz state updates + 60fps canvas render)
  useEffect(() => {
    const interval = window.setInterval(() => {
      const cur = stateRef.current;
      if (cur.isPaused) return;
      const res = stepForgeThermal(
        cur.segments,
        cur.billetForgeX,
        cur.forgeAirflow,
        0.12,
        cur.metallurgy,
        cur.fluxAppliedCount
      );

      let nextWeldStr = Math.max(0, cur.handleWeldStrength - res.weldFatigueDelta);
      let attached = cur.handleAttached;

      if (res.burned && !burnNotifiedRef.current) {
        burnNotifiedRef.current = true;
        setStatusMsg('WARNING: Steel is sparking/burning above 1275°C! Pull it back immediately!');
        dispatch({
          type: 'RECORD_FAILURE',
          failure: {
            stage: 3,
            type: 'overheat_burn',
            title: 'Overheated / Burned Steel',
            description: 'Billet crossed 1275°C in the forge, coarsening grain and burning carbon.',
            recovered: true,
            qualityPenalty: 10,
          },
        });
      } else if (!res.burned) {
        burnNotifiedRef.current = false;
      }

      if (attached && nextWeldStr <= 0) {
        attached = false;
        nextWeldStr = 0;
        dispatch({
          type: 'RECORD_FAILURE',
          failure: {
            stage: 3,
            type: 'weld_snap',
            title: 'Forge Handle Weld Failed',
            description: 'Intense forge heat broke the weakened tack weld. Re-weld in Stage 2.',
            recovered: false,
            qualityPenalty: 6,
          },
        });
      }

      dispatch({
        type: 'UPDATE_FORGE_STATE',
        patch: {
          segments: res.segments,
          handleWeldStrength: Number(nextWeldStr.toFixed(1)),
          handleAttached: attached,
        },
      });
    }, 120);

    return () => window.clearInterval(interval);
  }, [dispatch]);

  // Render Forge Canvas
  useEffect(() => {
    let raf = 0;
    const draw = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const cur = stateRef.current;
      const W = canvas.width;
      const H = canvas.height;
      ctx.clearRect(0, 0, W, H);

      // Background
      ctx.fillStyle = '#110e0c';
      ctx.fillRect(0, 0, W, H);

      // Forge chamber box (x: 180..620, y: 50..270)
      const fx = 180;
      const fy = 48;
      const fw = 440;
      const fh = 224;

      // Refractory brick shell
      ctx.fillStyle = '#251e1a';
      ctx.fillRect(fx - 14, fy - 14, fw + 28, fh + 28);
      ctx.strokeStyle = 'rgba(255,210,160,0.18)';
      ctx.lineWidth = 2;
      ctx.strokeRect(fx - 14, fy - 14, fw + 28, fh + 28);

      // Chamber interior heat gradient based on airflow
      const heatAlpha = 0.22 + (cur.forgeAirflow / 100) * 0.65;
      const chamberGrad = ctx.createRadialGradient(
        fx + fw * 0.56,
        fy + fh * 0.5,
        15,
        fx + fw * 0.56,
        fy + fh * 0.5,
        fw * 0.6
      );
      chamberGrad.addColorStop(0, `rgba(255, 220, 110, ${heatAlpha})`);
      chamberGrad.addColorStop(0.45, `rgba(235, 95, 24, ${heatAlpha * 0.8})`);
      chamberGrad.addColorStop(1, 'rgba(32, 16, 12, 0.95)');
      ctx.fillStyle = chamberGrad;
      ctx.fillRect(fx, fy, fw, fh);

      // Burner jet flame from top center-right
      const burnerX = fx + fw * 0.56;
      const flicker = cur.isPaused ? 0 : Math.sin(performance.now() * 0.02) * 6;
      const flameGrad = ctx.createLinearGradient(burnerX, fy, burnerX, fy + 85 + cur.forgeAirflow * 0.7);
      flameGrad.addColorStop(0, 'rgba(130, 195, 255, 0.85)');
      flameGrad.addColorStop(0.35, 'rgba(255, 210, 90, 0.65)');
      flameGrad.addColorStop(1, 'rgba(255, 90, 20, 0)');
      ctx.fillStyle = flameGrad;
      ctx.beginPath();
      ctx.moveTo(burnerX - 18, fy);
      ctx.lineTo(burnerX + 18, fy);
      ctx.lineTo(burnerX + 34 + flicker, fy + 75 + cur.forgeAirflow * 0.75);
      ctx.lineTo(burnerX - 34 - flicker, fy + 75 + cur.forgeAirflow * 0.75);
      ctx.closePath();
      ctx.fill();

      // Zone markers
      ctx.fillStyle = 'rgba(255,235,205,0.65)';
      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.fillText(`DOOR ~${Math.round(getForgeZoneTemp(0.1, cur.forgeAirflow))}°C`, fx + 10, fy + fh - 10);
      ctx.fillText(
        `HOT SPOT ~${Math.round(getForgeZoneTemp(0.56, cur.forgeAirflow))}°C`,
        burnerX - 62,
        fy + fh - 10
      );

      // Draw Billet + Forge Handle
      const billetSpanPx = fw * 0.52;
      const startPx = fx + (cur.billetForgeX * 0.85 - 0.3) * fw;
      const centerY = fy + fh * 0.56;
      const segW = billetSpanPx / cur.segments.length;

      // Handle rod extending left from segment 0
      if (cur.handleAttached) {
        ctx.fillStyle = '#5b616a';
        ctx.fillRect(Math.max(8, startPx - 150), centerY - 6, Math.min(150, startPx - 8), 12);
      }

      // 12 Billet segments with blackbody glow
      for (let i = 0; i < cur.segments.length; i++) {
        const seg = cur.segments[i];
        const sx = startPx + i * segW;
        const sh = Math.max(20, Math.min(54, seg.widthMm * 0.72));
        const rgb = temperatureToRgb(seg.temperatureC);

        // Glow halo when hot
        if (seg.temperatureC > 620) {
          ctx.shadowColor = rgb.css;
          ctx.shadowBlur = Math.min(28, (seg.temperatureC - 600) * 0.045);
        } else {
          ctx.shadowBlur = 0;
        }

        ctx.fillStyle = rgb.css;
        ctx.fillRect(sx, centerY - sh / 2, segW + 0.8, sh);
        ctx.shadowBlur = 0;

        // Burning sparks if over 1275°C
        if (!cur.isPaused && seg.temperatureC > BURN_TEMP_C) {
          ctx.fillStyle = '#ffffff';
          for (let sp = 0; sp < 2; sp++) {
            const ox = sx + Math.random() * segW;
            const oy = centerY - sh / 2 - Math.random() * 26;
            ctx.fillRect(ox, oy, 2.5, 2.5);
          }
        }

        if (hoveredSeg === i) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(sx, centerY - sh / 2, segW, sh);
        }
      }

      // Flux shimmer indicator
      if (cur.fluxAppliedCount > 0) {
        ctx.fillStyle = 'rgba(255, 240, 190, 0.75)';
        ctx.font = '11px "JetBrains Mono", monospace';
        ctx.fillText(`FLUX COATED (${cur.fluxAppliedCount}x)`, startPx + 4, centerY - 30);
      }

      // Live hovered segment tooltip on canvas
      if (hoveredSeg !== null && cur.segments[hoveredSeg]) {
        const seg = cur.segments[hoveredSeg];
        const label = cur.showPyrometer
          ? `Seg #${hoveredSeg + 1}: ${Math.round(seg.temperatureC)}°C`
          : `Seg #${hoveredSeg + 1}: ${getHeatColorName(seg.temperatureC)}`;
        const tx = Math.min(W - 190, Math.max(12, startPx + hoveredSeg * segW - 24));
        const ty = centerY + 38;
        ctx.fillStyle = 'rgba(18, 15, 13, 0.9)';
        ctx.fillRect(tx, ty, 176, 22);
        ctx.strokeStyle = 'rgba(255, 220, 150, 0.65)';
        ctx.lineWidth = 1;
        ctx.strokeRect(tx, ty, 176, 22);
        ctx.fillStyle = '#f5e6cc';
        ctx.font = '11px "JetBrains Mono", monospace';
        ctx.fillText(label, tx + 8, ty + 15);
      }

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [hoveredSeg]);

  const updatePointerPos = (e: React.PointerEvent<HTMLCanvasElement>, isDragging: boolean) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const fx = 180;
    const fw = 440;

    if (isDragging && state.handleAttached && !state.isPaused) {
      const nextX = Math.max(0.05, Math.min(1, (x - fx + 80) / fw));
      dispatch({ type: 'UPDATE_FORGE_STATE', patch: { billetForgeX: Number(nextX.toFixed(2)) } });
    }

    // Hover segment calculation stays active even while paused for inspection
    const billetSpanPx = fw * 0.52;
    const startPx = fx + (state.billetForgeX * 0.85 - 0.3) * fw;
    const segIdx = Math.floor(((x - startPx) / billetSpanPx) * state.segments.length);
    if (segIdx >= 0 && segIdx < state.segments.length) {
      setHoveredSeg(segIdx);
    } else {
      setHoveredSeg(null);
    }
  };

  const handleCanvasClick = () => {
    if (!magnetActive || hoveredSeg === null) return;
    const seg = state.segments[hoveredSeg];
    const sticks = isMagnetic(seg.temperatureC);
    setMagnetResult(
      sticks
        ? `Segment #${hoveredSeg + 1}: MAGNET STICKS — still below Curie point (770°C). Keep heating.`
        : `Segment #${hoveredSeg + 1}: NON-MAGNETIC! Steel has passed 770°C Curie point.`
    );
  };

  const handleApplyFlux = () => {
    if (state.isPaused) {
      setStatusMsg('Forge is paused — resume before sprinkling borax flux.');
      return;
    }
    if (!state.metallurgy.useBoraxFlux) {
      setStatusMsg('You did not select Borax Flux in Stage 1!');
      return;
    }
    if (metrics.avgTempC < 650) {
      setStatusMsg('Heat the billet to at least dull red (~700°C) so the borax melts and sticks!');
      return;
    }
    dispatch({
      type: 'UPDATE_FORGE_STATE',
      patch: { fluxAppliedCount: state.fluxAppliedCount + 1 },
    });
    setStatusMsg('Sprinkled anhydrous borax flux — it melted into a glassy oxygen barrier over the seams.');
  };

  const hoveredTemp = hoveredSeg !== null ? Math.round(state.segments[hoveredSeg].temperatureC) : metrics.avgTempC;

  return (
    <div>
      <div className="stage-header-bar">
        <div>
          <h2 className="stage-heading">Stage 3 — Forge Heating, Timing &amp; Placement</h2>
          <p className="stage-desc">
            Drag the billet into the hot burner zone to heat evenly.{' '}
            {state.metallurgy.construction !== 'mono'
              ? `For ${state.metallurgy.construction.replace('_', ' ')}, apply borax at dull red and soak to welding heat (~${composite.weldTempMinC}°C).`
              : 'Soak to bright orange (~1000–1120°C) before drawing out on the anvil or press.'}
          </p>
        </div>
        <div className="stack-row">
          <button
            id="btn-stage3-pause"
            className={`btn ${state.isPaused ? 'btn-primary' : 'btn-brass'}`}
            onClick={() => dispatch({ type: 'TOGGLE_PAUSE' })}
          >
            {state.isPaused ? (
              <>
                <Play size={15} /> Resume Forge
              </>
            ) : (
              <>
                <Pause size={15} /> Pause Forge
              </>
            )}
          </button>
          {!state.handleAttached && (
            <button
              className="btn btn-danger"
              onClick={() => dispatch({ type: 'GO_TO_STAGE', stage: 2, saveCheckpoint: false })}
            >
              Re-Weld Snapped Handle (Stage 2)
            </button>
          )}
          <button
            id="btn-stage3-next"
            className="btn btn-primary"
            disabled={!state.handleAttached || metrics.maxTempC < 720}
            onClick={() => dispatch({ type: 'GO_TO_STAGE', stage: 4 })}
          >
            Move to Anvil / Press <ArrowRight size={16} />
          </button>
        </div>
      </div>

      <div className="workbench-grid">
        <div className="surface-panel">
          <div className="panel-section-title">
            <span>Propane / Coal Forge Chamber</span>
            <span className="metric-mono">
              {magnetActive ? 'Magnet Mode: Click Billet' : 'Drag Billet Left / Right'}
            </span>
          </div>

          <div className="canvas-frame">
            <canvas
              ref={canvasRef}
              id="canvas-forge"
              width={660}
              height={320}
              style={{ cursor: magnetActive ? 'pointer' : state.isPaused ? 'default' : 'ew-resize' }}
              onPointerDown={(e) => {
                if (!magnetActive && !state.isPaused) {
                  draggingRef.current = true;
                  updatePointerPos(e, true);
                }
              }}
              onPointerMove={(e) => updatePointerPos(e, draggingRef.current)}
              onPointerUp={() => {
                draggingRef.current = false;
              }}
              onPointerLeave={() => {
                draggingRef.current = false;
                setHoveredSeg(null);
              }}
              onClick={handleCanvasClick}
            />
            {state.isPaused && (
              <div className="canvas-pause-overlay">
                <div className="canvas-pause-pill">
                  <span>FORGE PAUSED · HOVER TO INSPECT TEMP</span>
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

          <div className="control-group" style={{ marginTop: '0.85rem' }}>
            <div className="control-label">
              <span>Billet Placement in Forge</span>
              <span className="metric-mono">{Math.round(state.billetForgeX * 100)}% Depth</span>
            </div>
            <input
              id="slider-forge-depth"
              type="range"
              min={0.05}
              max={1}
              step={0.01}
              disabled={!state.handleAttached || state.isPaused}
              value={state.billetForgeX}
              onChange={(e) =>
                dispatch({
                  type: 'UPDATE_FORGE_STATE',
                  patch: { billetForgeX: Number(e.target.value) },
                })
              }
            />
          </div>

          <div className={`status-banner ${metrics.maxTempC > BURN_TEMP_C ? 'danger' : ''}`}>
            {magnetResult || statusMsg}
          </div>
        </div>

        <div className="surface-panel">
          <div className="panel-section-title">
            <span>Forge Controls &amp; Instruments</span>
            <Flame size={15} />
          </div>

          <div className="control-group">
            <div className="control-label">
              <span>Burner Gas / Airflow</span>
              <span className="metric-mono">{state.forgeAirflow}%</span>
            </div>
            <input
              id="slider-airflow"
              type="range"
              min={10}
              max={100}
              disabled={state.isPaused}
              value={state.forgeAirflow}
              onChange={(e) =>
                dispatch({
                  type: 'UPDATE_FORGE_STATE',
                  patch: { forgeAirflow: Number(e.target.value) },
                })
              }
            />
          </div>

          <div className="stack-row" style={{ marginBottom: '0.9rem' }}>
            <button
              id="btn-magnet-test"
              className={`btn btn-sm ${magnetActive ? 'btn-brass' : ''}`}
              onClick={() => {
                setMagnetActive((v) => !v);
                setMagnetResult(null);
              }}
            >
              <Magnet size={14} /> {magnetActive ? 'Magnet Active' : 'Curie Magnet Test'}
            </button>
            {state.metallurgy.construction !== 'mono' && (
              <button
                id="btn-apply-flux"
                className="btn btn-sm btn-brass"
                onClick={handleApplyFlux}
              >
                <Sparkles size={14} /> Sprinkle Borax ({state.fluxAppliedCount}x)
              </button>
            )}
          </div>

          <div className="divider" />

          <div className="panel-section-title">
            <span>Thermal Readout</span>
            <Thermometer size={15} />
          </div>

          <div className="metric-row">
            <span>Visual Glow</span>
            <span className="metric-mono">{getHeatColorName(hoveredTemp)}</span>
          </div>

          {state.showPyrometer ? (
            <>
              <div className="metric-row">
                <span>{hoveredSeg !== null ? `Segment #${hoveredSeg + 1}` : 'Average Temp'}</span>
                <span className="metric-mono">{hoveredTemp}°C</span>
              </div>
              <div className="metric-row">
                <span>Temp Range (Min – Max)</span>
                <span className="metric-mono">
                  {metrics.minTempC}°C – {metrics.maxTempC}°C
                </span>
              </div>
            </>
          ) : (
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>
              Pyrometer hidden — reading temperature strictly by steel glow color &amp; magnet test.
            </div>
          )}

          <div className="divider" />

          <div className="metric-row">
            <span>Forge Handle Weld Health</span>
            <span className="metric-mono">{Math.round(state.handleWeldStrength)}%</span>
          </div>
          <div className="bar-track">
            <div
              className={`bar-fill ${
                state.handleWeldStrength > 55 ? 'good' : state.handleWeldStrength > 25 ? 'ember' : 'danger'
              }`}
              style={{ width: `${state.handleWeldStrength}%` }}
            />
          </div>

          <div className="metric-row">
            <span>Grain Health</span>
            <span className="metric-mono">{metrics.avgGrainHealth}%</span>
          </div>
          <div className="bar-track">
            <div
              className={`bar-fill ${metrics.avgGrainHealth > 75 ? 'good' : 'danger'}`}
              style={{ width: `${metrics.avgGrainHealth}%` }}
            />
          </div>

          {state.metallurgy.construction !== 'mono' && (
            <>
              <div className="metric-row">
                <span>Layer Weld Integrity</span>
                <span className="metric-mono">{metrics.avgWeldIntegrity}%</span>
              </div>
              <div className="bar-track">
                <div className="bar-fill ember" style={{ width: `${metrics.avgWeldIntegrity}%` }} />
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
