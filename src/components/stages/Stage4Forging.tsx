import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Flame, Hammer, Layers, Pause, Play, Wrench } from 'lucide-react';
import { ARCHETYPES, computeCompositeAlloy } from '../../engine/alloys';
import {
  applyHammerStrike,
  applyPressCycle,
  computeBilletMetrics,
  foldBillet,
  type HammerMode,
} from '../../engine/forging';
import { smithyAudio } from '../../engine/sound';
import { useCraft } from '../../engine/store';
import { getHeatColorName, stepAirCooling, temperatureToRgb } from '../../engine/thermal';

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

type ForgingTool = 'hammer_flat' | 'hammer_peen' | 'press';

function getBilletScaleX(totalLen: number): number {
  return Math.min(3.4, 450 / Math.max(70, totalLen));
}

export const Stage4Forging: React.FC = () => {
  const { state, dispatch } = useCraft();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  const [tool, setTool] = useState<ForgingTool>(
    state.metallurgy.construction !== 'mono' ? 'press' : 'hammer_flat'
  );
  const [power, setPower] = useState(0.85);
  const [hoveredSeg, setHoveredSeg] = useState<number | null>(null);
  const [feedback, setFeedback] = useState(
    state.metallurgy.construction !== 'mono'
      ? 'Click glowing billet segments to set the forge weld with the Hydraulic Press or Hammer, then draw to target length & width.'
      : 'Click glowing billet segments on the anvil to draw length (Flat Face) or spread width (Cross-Peen).'
  );
  const [alertDanger, setAlertDanger] = useState(false);

  const sparksRef = useRef<Spark[]>([]);
  const pressFlashRef = useRef<number>(0);

  const arch = ARCHETYPES[state.metallurgy.archetypeId];
  const composite = computeCompositeAlloy(state.metallurgy);
  const metrics = computeBilletMetrics(state.segments, state.metallurgy);

  // Continuous cooling on the anvil (frozen while paused)
  useEffect(() => {
    const timer = window.setInterval(() => {
      const cur = stateRef.current;
      if (cur.isPaused) return;
      const cooled = stepAirCooling(cur.segments, 0.16, 1.0);
      dispatch({ type: 'UPDATE_FORGE_STATE', patch: { segments: cooled } });
    }, 160);
    return () => window.clearInterval(timer);
  }, [dispatch]);

  // Render Anvil / Press Canvas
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
      ctx.fillStyle = '#12100e';
      ctx.fillRect(0, 0, W, H);

      // Anvil face or Hydraulic Press lower die
      if (tool === 'press') {
        ctx.fillStyle = '#2b2826';
        ctx.fillRect(90, 215, 480, 62);
        ctx.strokeStyle = 'rgba(255,255,255,0.14)';
        ctx.strokeRect(90, 215, 480, 62);

        // Upper press ram
        const ramOffset = pressFlashRef.current > 0 ? 52 * pressFlashRef.current : 0;
        ctx.fillStyle = '#36322f';
        ctx.fillRect(190, 18 + ramOffset, 280, 64);
        ctx.fillStyle = '#755331';
        ctx.fillRect(295, 0, 70, 22 + ramOffset);
        ctx.fillStyle = 'rgba(255,230,190,0.6)';
        ctx.font = '11px "JetBrains Mono", monospace';
        ctx.fillText('25-TON HYDRAULIC FORGING PRESS', 230, 54 + ramOffset);
      } else {
        // Classic London-pattern Anvil silhouette
        ctx.fillStyle = '#292726';
        ctx.beginPath();
        ctx.moveTo(75, 222);
        ctx.lineTo(545, 222);
        ctx.lineTo(620, 240); // horn
        ctx.lineTo(545, 260);
        ctx.lineTo(130, 260);
        ctx.lineTo(100, 290);
        ctx.lineTo(520, 290);
        ctx.lineTo(485, 260);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.16)';
        ctx.stroke();

        ctx.fillStyle = 'rgba(255,230,190,0.45)';
        ctx.font = '11px "JetBrains Mono", monospace';
        ctx.fillText(
          tool === 'hammer_flat' ? 'ANVIL — FLAT FACE (DRAWS LENGTH)' : 'ANVIL — CROSS-PEEN (SPREADS WIDTH)',
          175,
          280
        );
      }

      if (!cur.isPaused && pressFlashRef.current > 0) {
        pressFlashRef.current = Math.max(0, pressFlashRef.current - 0.1);
      }

      // Render 12 Billet segments scaled proportionally to their real length & width
      const totalLen = cur.segments.reduce((s, seg) => s + seg.lengthMm, 0);
      const scaleX = getBilletScaleX(totalLen);
      const drawTotalW = totalLen * scaleX;
      let cursorX = (W - drawTotalW) / 2;
      const baseY = 178;

      // Forge handle extending left
      if (cur.handleAttached) {
        ctx.fillStyle = '#5c626b';
        ctx.fillRect(Math.max(10, cursorX - 95), baseY - 5, Math.min(95, cursorX - 10), 10);
      }

      for (let i = 0; i < cur.segments.length; i++) {
        const seg = cur.segments[i];
        const sw = seg.lengthMm * scaleX;
        const sh = Math.max(20, Math.min(68, seg.widthMm * 0.72));
        const rgb = temperatureToRgb(seg.temperatureC);

        if (seg.temperatureC > 640) {
          ctx.shadowColor = rgb.css;
          ctx.shadowBlur = Math.min(26, (seg.temperatureC - 600) * 0.04);
        } else {
          ctx.shadowBlur = 0;
        }

        ctx.fillStyle = rgb.css;
        ctx.fillRect(cursorX, baseY - sh / 2, sw + 0.8, sh);
        ctx.shadowBlur = 0;

        // Subtle seam lines if multi-layer and not yet fully welded
        if (cur.metallurgy.construction !== 'mono' && seg.weldIntegrity < 0.85) {
          ctx.strokeStyle = `rgba(15, 10, 8, ${0.75 * (1 - seg.weldIntegrity)})`;
          ctx.lineWidth = 1;
          for (let l = 1; l <= 3; l++) {
            const ly = baseY - sh / 2 + (sh / 4) * l;
            ctx.beginPath();
            ctx.moveTo(cursorX, ly);
            ctx.lineTo(cursorX + sw, ly);
            ctx.stroke();
          }
        }

        // Hover highlight (shows hammer/press footprint)
        const inFootprint =
          hoveredSeg !== null &&
          (tool === 'press' ? Math.abs(i - hoveredSeg) <= 2 : Math.abs(i - hoveredSeg) <= 1);
        if (inFootprint) {
          ctx.strokeStyle = i === hoveredSeg ? '#ffffff' : 'rgba(255,210,120,0.6)';
          ctx.lineWidth = i === hoveredSeg ? 2 : 1;
          ctx.strokeRect(cursorX, baseY - sh / 2, sw, sh);
        }

        cursorX += sw;
      }

      // Sparks
      sparksRef.current = sparksRef.current.filter((sp) => sp.life > 0);
      for (const sp of sparksRef.current) {
        if (!cur.isPaused) {
          sp.x += sp.vx;
          sp.y += sp.vy;
          sp.vy += 0.22;
          sp.life -= 0.04;
        }
        ctx.fillStyle = `rgba(255, ${Math.round(145 + sp.life * 105)}, 60, ${sp.life})`;
        ctx.fillRect(sp.x, sp.y, 2.5, 2.5);
      }

      // Live hovered segment tooltip on canvas
      if (hoveredSeg !== null && cur.segments[hoveredSeg]) {
        const seg = cur.segments[hoveredSeg];
        const label = cur.showPyrometer
          ? `Seg #${hoveredSeg + 1}: ${Math.round(seg.temperatureC)}°C`
          : `Seg #${hoveredSeg + 1}: ${getHeatColorName(seg.temperatureC)}`;
        const tx = Math.min(W - 190, Math.max(12, (W - drawTotalW) / 2 + hoveredSeg * (drawTotalW / cur.segments.length) - 24));
        const ty = baseY - 56;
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
  }, [hoveredSeg, tool]);

  const getSegmentAtClientX = (e: React.PointerEvent<HTMLCanvasElement>): number | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const totalLen = state.segments.reduce((s, seg) => s + seg.lengthMm, 0);
    const scaleX = getBilletScaleX(totalLen);
    const drawTotalW = totalLen * scaleX;
    let cursorX = (canvas.width - drawTotalW) / 2;

    for (let i = 0; i < state.segments.length; i++) {
      const sw = state.segments[i].lengthMm * scaleX;
      if (x >= cursorX && x <= cursorX + sw) return i;
      cursorX += sw;
    }
    return null;
  };

  const handleStrike = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (state.isPaused) {
      setFeedback('Simulation paused — resume to strike or fold.');
      setAlertDanger(false);
      return;
    }
    if (!state.handleAttached) {
      setFeedback('Forge handle snapped! Re-weld it in Stage 2 before forging.');
      setAlertDanger(true);
      return;
    }
    const segIdx = getSegmentAtClientX(e);
    if (segIdx === null) return;

    const canvas = canvasRef.current;
    if (canvas) {
      const rect = canvas.getBoundingClientRect();
      const sx = ((e.clientX - rect.left) / rect.width) * canvas.width;
      const sy = ((e.clientY - rect.top) / rect.height) * canvas.height;
      const hot = state.segments[segIdx].temperatureC > 750;
      const sparkCount = hot ? (tool === 'press' ? 16 : 12) : 3;
      for (let i = 0; i < sparkCount; i++) {
        const angle = -Math.PI + Math.random() * Math.PI;
        const speed = 2 + Math.random() * 5.5;
        sparksRef.current.push({
          x: sx,
          y: sy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.5,
          life: 1,
        });
      }
    }

    const res =
      tool === 'press'
        ? applyPressCycle(state.segments, segIdx, state.metallurgy, state.fluxAppliedCount)
        : applyHammerStrike(
            state.segments,
            segIdx,
            (tool === 'hammer_flat' ? 'flat' : 'cross_peen') as HammerMode,
            power,
            state.metallurgy,
            state.fluxAppliedCount
          );

    if (tool === 'press') {
      pressFlashRef.current = 1;
      smithyAudio.playPressThump();
    } else {
      smithyAudio.playHammerClang(state.segments[segIdx].temperatureC > 760);
    }

    const nextWeldStrength = Math.max(0, Number((state.handleWeldStrength - res.handleWeldDelta).toFixed(1)));
    const handleSnapped = state.handleAttached && nextWeldStrength <= 0;

    if (handleSnapped) {
      dispatch({
        type: 'RECORD_FAILURE',
        failure: {
          stage: 4,
          type: 'weld_snap',
          title: 'Forge Handle Snapped Under Impact',
          description: 'Hammer shock broke the handle weld. Re-weld it in Stage 2 to continue.',
          recovered: false,
          qualityPenalty: 5,
        },
      });
    } else if (res.event === 'delamination' || res.event === 'cold_shut') {
      dispatch({
        type: 'RECORD_FAILURE',
        failure: {
          stage: 4,
          type: res.event,
          title: res.event === 'delamination' ? 'Layer Delamination' : 'Cold-Shut Stress',
          description: res.message,
          recovered: true,
          qualityPenalty: 4,
        },
      });
    }

    dispatch({
      type: 'UPDATE_FORGE_STATE',
      patch: {
        segments: res.segments,
        handleWeldStrength: nextWeldStrength,
        handleAttached: !handleSnapped,
        strikeCount: state.strikeCount + 1,
      },
    });

    setFeedback(handleSnapped ? 'SNAP! The forge handle broke off — return to Stage 2 to re-weld!' : res.message);
    setAlertDanger(handleSnapped || res.event === 'too_cold' || res.event === 'delamination' || res.event === 'cold_shut');
  };

  const handleFold = () => {
    if (state.isPaused) {
      setFeedback('Simulation paused — resume before folding the billet.');
      setAlertDanger(false);
      return;
    }
    if (state.metallurgy.construction !== 'damascus') return;
    if (metrics.avgWeldIntegrity < 78) {
      setFeedback('Set your current forge weld above 78% integrity before folding!');
      setAlertDanger(true);
      return;
    }
    const folded = foldBillet(state.segments);
    dispatch({
      type: 'UPDATE_FORGE_STATE',
      patch: {
        segments: folded,
        foldCount: state.foldCount + 1,
        totalLayers: state.totalLayers * 2,
        fluxAppliedCount: 0, // Must re-flux the new fold seam
      },
    });
    setFeedback(
      `Folded billet to ${state.totalLayers * 2} layers! Return to the forge (Stage 3), sprinkle borax, and re-weld.`
    );
    setAlertDanger(false);
  };

  const lenPct = Math.min(100, (metrics.totalLengthMm / arch.targetLengthMm.ideal) * 100);
  const widPct = Math.min(100, (metrics.avgWidthMm / arch.targetWidthMm.ideal) * 100);

  return (
    <div>
      <div className="stage-header-bar">
        <div>
          <h2 className="stage-heading">Stage 4 — Forge Welding &amp; Drawing Out</h2>
          <p className="stage-desc">
            Join layers at welding heat (~{composite.weldTempMinC}°C) and draw the billet to target length and width.
            Loop back to the Forge (Stage 3) whenever the steel cools below cherry red.
          </p>
        </div>
        <div className="stack-row">
          <button
            id="btn-stage4-pause"
            className={`btn ${state.isPaused ? 'btn-primary' : 'btn-brass'}`}
            onClick={() => dispatch({ type: 'TOGGLE_PAUSE' })}
          >
            {state.isPaused ? (
              <>
                <Play size={15} /> Resume Cooling
              </>
            ) : (
              <>
                <Pause size={15} /> Pause Cooling
              </>
            )}
          </button>
          <button
            id="btn-return-forge"
            className="btn btn-brass"
            onClick={() => dispatch({ type: 'GO_TO_STAGE', stage: 3, saveCheckpoint: false })}
          >
            <ArrowLeft size={15} /> Reheat in Forge (Stage 3)
          </button>
          <button
            id="btn-stage4-next"
            className="btn btn-primary"
            disabled={!metrics.readyForShaping}
            onClick={() => dispatch({ type: 'GO_TO_STAGE', stage: 5 })}
          >
            Proceed to Shaping <ArrowRight size={16} />
          </button>
        </div>
      </div>

      <div className="workbench-grid">
        <div className="surface-panel">
          <div className="panel-section-title">
            <span>{tool === 'press' ? 'Hydraulic Forging Press' : 'Anvil & Hammer Station'}</span>
            <span className="metric-mono">
              {state.showPyrometer
                ? hoveredSeg !== null
                  ? `Seg #${hoveredSeg + 1}: ${Math.round(state.segments[hoveredSeg].temperatureC)}°C`
                  : `Avg ${metrics.avgTempC}°C`
                : getHeatColorName(
                    hoveredSeg !== null ? state.segments[hoveredSeg].temperatureC : metrics.avgTempC
                  )}
            </span>
          </div>

          <div className="stack-row" style={{ marginBottom: '0.75rem' }}>
            <button
              id="tool-hammer-flat"
              className={`btn btn-sm ${tool === 'hammer_flat' ? 'btn-primary' : ''}`}
              onClick={() => setTool('hammer_flat')}
            >
              <Hammer size={14} /> Hammer: Flat (Length)
            </button>
            <button
              id="tool-hammer-peen"
              className={`btn btn-sm ${tool === 'hammer_peen' ? 'btn-primary' : ''}`}
              onClick={() => setTool('hammer_peen')}
            >
              <Hammer size={14} /> Hammer: Cross-Peen (Width)
            </button>
            <button
              id="tool-press"
              className={`btn btn-sm ${tool === 'press' ? 'btn-primary' : ''}`}
              onClick={() => setTool('press')}
            >
              <Wrench size={14} /> Hydraulic Press (Weld &amp; Draw)
            </button>
          </div>

          <div className="canvas-frame">
            <canvas
              ref={canvasRef}
              id="canvas-forging"
              width={660}
              height={310}
              style={{ cursor: state.isPaused ? 'not-allowed' : 'pointer' }}
              onPointerMove={(e) => setHoveredSeg(getSegmentAtClientX(e))}
              onPointerLeave={() => setHoveredSeg(null)}
              onPointerDown={handleStrike}
            />
            {state.isPaused && (
              <div className="canvas-pause-overlay">
                <div className="canvas-pause-pill">
                  <span>COOLING PAUSED · HOVER TO INSPECT TEMP</span>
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

          {tool !== 'press' && (
            <div className="control-group" style={{ marginTop: '0.8rem' }}>
              <div className="control-label">
                <span>Hammer Strike Power</span>
                <span className="metric-mono">{Math.round(power * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.35}
                max={1}
                step={0.05}
                value={power}
                onChange={(e) => setPower(Number(e.target.value))}
              />
            </div>
          )}

          <div className={`status-banner ${alertDanger ? 'danger' : ''}`}>{feedback}</div>
        </div>

        <div className="surface-panel">
          <div className="panel-section-title">
            <span>Target Dimensions ({arch.name})</span>
            <Flame size={15} />
          </div>

          <div className="metric-row">
            <span>Length {metrics.lengthReady ? '✓' : ''}</span>
            <span className="metric-mono">
              {metrics.totalLengthMm} / {arch.targetLengthMm.min}–{arch.targetLengthMm.max} mm
            </span>
          </div>
          <div className="bar-track">
            <div className={`bar-fill ${metrics.lengthReady ? 'good' : 'ember'}`} style={{ width: `${lenPct}%` }} />
          </div>

          <div className="metric-row">
            <span>Width {metrics.widthReady ? '✓' : ''}</span>
            <span className="metric-mono">
              {metrics.avgWidthMm} / {arch.targetWidthMm.min}–{arch.targetWidthMm.max} mm
            </span>
          </div>
          <div className="bar-track">
            <div className={`bar-fill ${metrics.widthReady ? 'good' : 'ember'}`} style={{ width: `${widPct}%` }} />
          </div>

          <div className="metric-row">
            <span>Avg Thickness</span>
            <span className="metric-mono">
              {metrics.avgThicknessMm} mm (ideal ~{arch.targetThicknessMm.ideal} mm)
            </span>
          </div>

          {state.metallurgy.construction !== 'mono' && (
            <>
              <div className="divider" />
              <div className="metric-row">
                <span>Forge Weld Integrity {metrics.weldReady ? '✓' : ''}</span>
                <span className="metric-mono">{metrics.avgWeldIntegrity}% (need 78%+)</span>
              </div>
              <div className="bar-track">
                <div
                  className={`bar-fill ${metrics.weldReady ? 'good' : 'ember'}`}
                  style={{ width: `${metrics.avgWeldIntegrity}%` }}
                />
              </div>
            </>
          )}

          {state.metallurgy.construction === 'damascus' && (
            <button
              id="btn-fold-damascus"
              className="btn btn-brass btn-sm btn-block"
              style={{ marginBottom: '0.85rem' }}
              disabled={metrics.avgWeldIntegrity < 78 || state.totalLayers >= 288}
              onClick={handleFold}
            >
              <Layers size={14} /> Cut &amp; Fold Billet ({state.totalLayers}L → {state.totalLayers * 2}L)
            </button>
          )}

          <div className="divider" />

          <div className="metric-row">
            <span>Handle Weld Remaining</span>
            <span className="metric-mono">{Math.round(state.handleWeldStrength)}%</span>
          </div>
          <div className="bar-track">
            <div
              className={`bar-fill ${state.handleWeldStrength > 40 ? 'good' : 'danger'}`}
              style={{ width: `${state.handleWeldStrength}%` }}
            />
          </div>

          {!state.handleAttached && (
            <button
              className="btn btn-danger btn-sm btn-block"
              onClick={() => dispatch({ type: 'GO_TO_STAGE', stage: 2, saveCheckpoint: false })}
            >
              Return to Stage 2 to Re-Weld Handle
            </button>
          )}

          <div className="hint-list" style={{ marginTop: '0.8rem' }}>
            <div className="hint-item tip">
              <div className="hint-title">Cycle Heats Like a Real Smith</div>
              <div className="hint-detail">
                Stop hammering when the glow drops to dark cherry (~700°C) and reheat in Stage 3. Heats completed: {state.heatCycles}.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
