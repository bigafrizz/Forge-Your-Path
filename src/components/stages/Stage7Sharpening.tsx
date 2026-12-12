import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, Compass, Play, Sparkles } from 'lucide-react';
import { ARCHETYPES, isArrowArchetype } from '../../engine/alloys';
import { smithyAudio } from '../../engine/sound';
import { useCraft } from '../../engine/store';

const GRITS: Array<{ grit: 400 | 1000 | 3000 | 8000; label: string; color: string; role: string }> = [
  { grit: 400, label: '400 Coarse', color: '#4c5259', role: 'Establish apex & raise burr' },
  { grit: 1000, label: '1000 Medium', color: '#8a5243', role: 'Refine bevel scratches' },
  { grit: 3000, label: '3000 Fine', color: '#c4a668', role: 'Hone keen edge' },
  { grit: 8000, label: '8000 Mirror', color: '#d8d5cc', role: 'De-burr & mirror strop' },
];

export const Stage7Sharpening: React.FC = () => {
  const { state, dispatch } = useCraft();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingRef = useRef(false);
  const lastXRef = useRef<number | null>(null);
  const [bladePos, setBladePos] = useState({ x: 330, y: 155 });

  const arch = ARCHETYPES[state.metallurgy.archetypeId];
  const isArrow = isArrowArchetype(state.metallurgy.archetypeId);
  const isBroadhead = state.metallurgy.archetypeId === 'broadhead_arrow';
  const sp = state.sharpening;
  const activeStone = GRITS.find((g) => g.grit === sp.currentGrit) ?? GRITS[0];

  const [feedback, setFeedback] = useState(
    isArrow
      ? 'Set your honing angle within the point sweet spot, then sweep the arrowhead steadily across the wet stone.'
      : 'Set your sharpening angle within the archetype sweet spot, then sweep the blade steadily across the wet stone.'
  );

  // Render Whetstone Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    // Wet bench background
    ctx.fillStyle = '#141311';
    ctx.fillRect(0, 0, W, H);

    // Stone holder base
    ctx.fillStyle = '#25211d';
    ctx.fillRect(105, 84, 450, 142);

    // Whetstone surface
    ctx.fillStyle = activeStone.color;
    ctx.fillRect(120, 96, 420, 118);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.strokeRect(120, 96, 420, 118);

    // Wet slurry sheen
    const slurry = ctx.createLinearGradient(120, 96, 540, 214);
    slurry.addColorStop(0, 'rgba(255,255,255,0.16)');
    slurry.addColorStop(0.5, 'rgba(180,220,235,0.08)');
    slurry.addColorStop(1, 'rgba(0,0,0,0.18)');
    ctx.fillStyle = slurry;
    ctx.fillRect(120, 96, 420, 118);

    // Stone label
    ctx.fillStyle = 'rgba(20,16,14,0.75)';
    ctx.font = 'bold 13px "JetBrains Mono", monospace';
    ctx.fillText(`WATERSTONE #${activeStone.grit}`, 138, 122);

    // Draw moving blade or arrowhead angled on stone
    ctx.save();
    ctx.translate(bladePos.x, bladePos.y);
    ctx.rotate(-0.36);

    const bladeGrad = ctx.createLinearGradient(-115, -18, 115, 18);
    bladeGrad.addColorStop(0, '#7c848e');
    bladeGrad.addColorStop(0.5, '#d5dce3');
    bladeGrad.addColorStop(1, '#8c959f');
    ctx.fillStyle = bladeGrad;

    if (isArrow) {
      if (isBroadhead) {
        // Flared broadhead triangular wings
        ctx.beginPath();
        ctx.moveTo(-45, -8);
        ctx.lineTo(-10, -28);
        ctx.lineTo(78, 0);
        ctx.lineTo(-10, 28);
        ctx.lineTo(-45, 8);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Central ridge
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.beginPath();
        ctx.moveTo(-45, 0);
        ctx.lineTo(76, 0);
        ctx.stroke();
      } else {
        // Narrow faceted bodkin spike
        ctx.beginPath();
        ctx.moveTo(-48, -9);
        ctx.lineTo(4, -14);
        ctx.lineTo(86, 0);
        ctx.lineTo(4, 14);
        ctx.lineTo(-48, 9);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.beginPath();
        ctx.moveTo(-46, 0);
        ctx.lineTo(84, 0);
        ctx.stroke();
      }

      // Socket / tang collar
      ctx.fillStyle = '#3b3530';
      ctx.fillRect(-92, -8, 47, 16);
    } else {
      ctx.beginPath();
      ctx.moveTo(-115, -14);
      ctx.lineTo(95, -14);
      ctx.lineTo(128, 0);
      ctx.lineTo(95, 16);
      ctx.lineTo(-115, 16);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Tang stub
      ctx.fillStyle = '#3b3530';
      ctx.fillRect(-155, -7, 40, 14);
    }
    ctx.restore();

    // Angle indicator arc
    ctx.fillStyle = '#e7c578';
    ctx.font = '12px "JetBrains Mono", monospace';
    ctx.fillText(`HOLD ANGLE: ${sp.targetAngleDeg}°`, 20, 28);
  }, [activeStone, bladePos, isArrow, isBroadhead, sp.targetAngleDeg]);

  const handleMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingRef.current) return;
    if (state.isPaused) {
      setFeedback('Simulation paused — resume to sharpen.');
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    setBladePos({ x: Math.max(130, Math.min(530, x)), y: Math.max(105, Math.min(205, y)) });

    if (lastXRef.current !== null) {
      const dist = Math.abs(x - lastXRef.current);
      if (dist >= 18) {
        lastXRef.current = x;
        const inIdealAngle =
          sp.targetAngleDeg >= arch.idealBevelAngleDeg.min &&
          sp.targetAngleDeg <= arch.idealBevelAngleDeg.max;

        const nextProg = Math.min(100, sp.gritProgress[sp.currentGrit] + 8);
        const nextMap = { ...sp.gritProgress, [sp.currentGrit]: nextProg };
        const nextAngleCons = Math.max(
          45,
          Math.min(100, sp.angleConsistency + (inIdealAngle ? 1.5 : -1.5))
        );
        const burrFormed = sp.burrFormed || nextMap[400] >= 75 || nextMap[1000] >= 75;
        const burrRemoved = burrFormed && (nextMap[3000] >= 65 || nextMap[8000] >= 50);

        const weightedGrit =
          nextMap[400] * 0.25 +
          nextMap[1000] * 0.28 +
          nextMap[3000] * 0.27 +
          nextMap[8000] * 0.2;
        const keenness = Math.min(
          100,
          Math.round(weightedGrit * (0.65 + 0.35 * (nextAngleCons / 100)) + (burrRemoved ? 8 : 0))
        );

        dispatch({
          type: 'UPDATE_SHARPENING',
          patch: {
            gritProgress: nextMap,
            angleConsistency: Math.round(nextAngleCons),
            burrFormed,
            burrRemoved,
            edgeKeenness: keenness,
          },
        });

        smithyAudio.playSwish();
        if (!inIdealAngle) {
          setFeedback(
            `Angle ${sp.targetAngleDeg}° is outside the ideal ${arch.idealBevelAngleDeg.min}–${arch.idealBevelAngleDeg.max}° range for a ${arch.name}.`
          );
        } else if (nextProg >= 100) {
          setFeedback(`#${sp.currentGrit} stone complete! Step up to the next finer grit.`);
        } else {
          setFeedback(`Honing on #${sp.currentGrit} stone (${nextProg}%) — steady bevel angle!`);
        }
      }
    } else {
      lastXRef.current = x;
    }
  };

  const canAdvance = sp.edgeKeenness >= 60;

  return (
    <div>
      <div className="stage-header-bar">
        <div>
          <h2 className="stage-heading">
            Stage 7 — Final {isArrow ? 'Point & Edge' : 'Blade'} Sharpening
          </h2>
          <p className="stage-desc">
            Progress through coarse to mirror whetstones at {arch.idealBevelAngleDeg.min}–{arch.idealBevelAngleDeg.max}°
            to raise a clean burr and polish a razor {isArrow ? 'point apex' : 'edge apex'}.
          </p>
        </div>
        <button
          id="btn-stage7-next"
          className="btn btn-primary"
          disabled={!canAdvance}
          onClick={() => dispatch({ type: 'GO_TO_STAGE', stage: 8 })}
        >
          {isArrow ? 'Proceed to Shaft & Fletching' : 'Proceed to Handle Assembly'} <ArrowRight size={16} />
        </button>
      </div>

      <div className="workbench-grid">
        <div className="surface-panel">
          <div className="panel-section-title">
            <span>Japanese Waterstone Bench</span>
            <span className="metric-mono">
              Drag {isArrow ? 'Arrowhead' : 'Blade'} Left ↔ Right Across Stone
            </span>
          </div>

          <div className="stack-row" style={{ marginBottom: '0.75rem' }}>
            {GRITS.map((g) => (
              <button
                key={g.grit}
                id={`grit-${g.grit}`}
                className={`btn btn-sm ${sp.currentGrit === g.grit ? 'btn-primary' : ''}`}
                onClick={() => dispatch({ type: 'UPDATE_SHARPENING', patch: { currentGrit: g.grit } })}
              >
                {g.label} ({sp.gritProgress[g.grit]}%)
              </button>
            ))}
          </div>

          <div className="canvas-frame">
            <canvas
              ref={canvasRef}
              id="canvas-sharpening"
              width={660}
              height={300}
              style={{ cursor: state.isPaused ? 'not-allowed' : 'grab' }}
              onPointerDown={(e) => {
                draggingRef.current = true;
                lastXRef.current = null;
                handleMove(e);
              }}
              onPointerMove={handleMove}
              onPointerUp={() => {
                draggingRef.current = false;
                lastXRef.current = null;
              }}
              onPointerLeave={() => {
                draggingRef.current = false;
                lastXRef.current = null;
              }}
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

          <div className="status-banner">{feedback}</div>
        </div>

        <div className="surface-panel">
          <div className="panel-section-title">
            <span>Bevel Hold Angle</span>
            <Compass size={15} />
          </div>

          <div className="control-group">
            <div className="control-label">
              <span>Spine Elevation Angle</span>
              <span className="metric-mono">{sp.targetAngleDeg}°</span>
            </div>
            <input
              id="slider-sharpen-angle"
              type="range"
              min={12}
              max={30}
              value={sp.targetAngleDeg}
              onChange={(e) =>
                dispatch({
                  type: 'UPDATE_SHARPENING',
                  patch: { targetAngleDeg: Number(e.target.value) },
                })
              }
            />
            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
              Optimal for {arch.name}: {arch.idealBevelAngleDeg.min}° – {arch.idealBevelAngleDeg.max}° per side.
            </div>
          </div>

          <div className="divider" />

          <div className="panel-section-title">
            <span>Edge Telemetry</span>
            <Sparkles size={15} />
          </div>

          <div className="metric-row">
            <span>Edge Keenness</span>
            <span className="metric-mono">{sp.edgeKeenness}/100 (need 60+)</span>
          </div>
          <div className="bar-track">
            <div className={`bar-fill ${sp.edgeKeenness >= 80 ? 'good' : 'ember'}`} style={{ width: `${sp.edgeKeenness}%` }} />
          </div>

          <div className="metric-row">
            <span>Angle Consistency</span>
            <span className="metric-mono">{sp.angleConsistency}%</span>
          </div>
          <div className="bar-track">
            <div className="bar-fill teal" style={{ width: `${sp.angleConsistency}%` }} />
          </div>

          <div className="metric-row" style={{ marginTop: '0.6rem' }}>
            <span>Apex Burr Raised (400/1000)</span>
            <span className="metric-mono" style={{ color: sp.burrFormed ? 'var(--good-green)' : 'var(--text-muted)' }}>
              {sp.burrFormed ? 'Yes ✓' : 'Not yet'}
            </span>
          </div>
          <div className="metric-row">
            <span>Burr Stropped Clean (3000/8000)</span>
            <span className="metric-mono" style={{ color: sp.burrRemoved ? 'var(--good-green)' : 'var(--text-muted)' }}>
              {sp.burrRemoved ? 'Yes ✓' : 'Pending'}
            </span>
          </div>

          {sp.edgeKeenness >= 85 && (
            <div className="hint-item good" style={{ marginTop: '0.8rem' }}>
              <div className="hint-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <CheckCircle2 size={14} /> Hair-Popping Sharp
              </div>
              <div className="hint-detail">
                Your edge apex is cleanly refined and ready for handle assembly.
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
