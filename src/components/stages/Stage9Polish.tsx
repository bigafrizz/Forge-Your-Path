import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, FlaskConical, Play, Sparkles } from 'lucide-react';
import {
  ALLOYS,
  computeCompositeAlloy,
  FLETCHING_MATERIALS,
  GUARD_MATERIALS,
  HANDLE_MATERIALS,
  isArrowArchetype,
  SHAFT_MATERIALS,
} from '../../engine/alloys';
import { smithyAudio } from '../../engine/sound';
import { useCraft } from '../../engine/store';

export const Stage9Polish: React.FC = () => {
  const { state, dispatch } = useCraft();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingRef = useRef(false);
  const [etching, setEtching] = useState(false);

  const isArrow = isArrowArchetype(state.metallurgy.archetypeId);
  const isBroadhead = state.metallurgy.archetypeId === 'broadhead_arrow';

  const [feedback, setFeedback] = useState(
    isArrow
      ? 'Drag across the arrowhead on the buffing wheel to polish it to Satin or Mirror sheen. Optionally dip in Ferric Chloride acid to reveal Damascus or Hamon patterns.'
      : 'Drag across the blade on the buffing wheel to polish out scratches to Satin or Mirror sheen. Optionally dip in Ferric Chloride acid to reveal Damascus or Hamon patterns.'
  );

  const p = state.polish;
  const composite = computeCompositeAlloy(state.metallurgy);
  const guardSpec = GUARD_MATERIALS[state.handle.guardMaterial];
  const handleSpec = HANDLE_MATERIALS[state.handle.handleMaterial];
  const shaftSpec = SHAFT_MATERIALS[state.arrow.shaftMaterial];
  const fletchSpec = FLETCHING_MATERIALS[state.arrow.fletchingMaterial];

  // Timed Ferric Chloride etch bath (paused when simulation paused)
  useEffect(() => {
    if (!etching || state.isPaused) return;
    const t = window.setInterval(() => {
      const nextSec = p.etchDurationSec + 5;
      // Optimal contrast peaks around 55-75s; beyond 85s acid starts pitting
      const optimalCurve = Math.max(0, 1 - Math.abs(nextSec - 65) / 70);
      const contrast = Math.round(
        Math.min(100, (composite.etchContrastPotential * 0.75 + 25) * optimalCurve)
      );
      const pitting = nextSec > 80 ? Math.min(100, (nextSec - 80) * 2.2) : p.surfacePitting;

      dispatch({
        type: 'UPDATE_POLISH',
        patch: {
          acidEtched: true,
          etchDurationSec: nextSec,
          etchContrast: Math.max(p.etchContrast, contrast),
          surfacePitting: Math.round(pitting),
        },
      });

      if (nextSec > 85) {
        setFeedback('Over-etching! Pull out of the Ferric Chloride bath before acid pits the surface!');
      } else if (nextSec >= 50) {
        setFeedback(`Deep etch contrast revealed (${nextSec}s) — pull out and neutralize when satisfied.`);
      }
    }, 300);
    return () => window.clearInterval(t);
  }, [
    composite.etchContrastPotential,
    dispatch,
    etching,
    p.etchContrast,
    p.etchDurationSec,
    p.surfacePitting,
    state.isPaused,
  ]);

  // Render Final Blade / Arrow Polish & Damascus/Hamon Reveal Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    ctx.fillStyle = '#12100e';
    ctx.fillRect(0, 0, W, H);

    const midY = H / 2;

    if (isArrow) {
      // Nock
      ctx.fillStyle = '#e0d6c2';
      ctx.fillRect(36, midY - 6, 14, 12);

      // Fletching feathers near nock
      const fletchCount = state.arrow.fletchingCount;
      for (let f = 0; f < fletchCount; f++) {
        const isTop = f % 2 === 0;
        const fx = 64 + f * 18;
        ctx.fillStyle = fletchSpec.colorHex;
        ctx.strokeStyle = fletchSpec.accentHex;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(fx, midY + (isTop ? -6 : 6));
        ctx.lineTo(fx + 14, midY + (isTop ? -30 : 30));
        ctx.lineTo(fx + 42, midY + (isTop ? -26 : 26));
        ctx.lineTo(fx + 32, midY + (isTop ? -6 : 6));
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Wood / Carbon Shaft
      ctx.fillStyle = shaftSpec.colorHex;
      ctx.fillRect(50, midY - 6, 370, 12);
      ctx.strokeStyle = shaftSpec.grainHex;
      ctx.lineWidth = 1;
      for (let gx = 65; gx < 410; gx += 22) {
        ctx.beginPath();
        ctx.moveTo(gx, midY - 3);
        ctx.lineTo(gx + 12, midY + 3);
        ctx.stroke();
      }

      // Pitch / Sinew collar
      ctx.fillStyle = '#3a2b1d';
      ctx.fillRect(408, midY - 9, 24, 18);
      ctx.strokeStyle = 'rgba(255,235,200,0.35)';
      ctx.strokeRect(408, midY - 9, 24, 18);
    } else {
      // Handle + Guard
      ctx.fillStyle = handleSpec.colorHex;
      ctx.fillRect(42, midY - 17, 128, 34);
      ctx.fillStyle = guardSpec.colorHex;
      ctx.fillRect(170, midY - 38, 14, 76);
    }

    const traceSteelPath = () => {
      ctx.beginPath();
      if (isArrow) {
        if (isBroadhead) {
          ctx.moveTo(432, midY - 10);
          ctx.lineTo(482, midY - 36);
          ctx.lineTo(612, midY);
          ctx.lineTo(482, midY + 36);
          ctx.lineTo(432, midY + 10);
        } else {
          ctx.moveTo(432, midY - 11);
          ctx.lineTo(488, midY - 16);
          ctx.lineTo(616, midY);
          ctx.lineTo(488, midY + 16);
          ctx.lineTo(432, midY + 11);
        }
      } else {
        ctx.moveTo(184, midY - 24);
        ctx.lineTo(545, midY - 20);
        ctx.lineTo(618, midY);
        ctx.lineTo(545, midY + 22);
        ctx.lineTo(184, midY + 24);
      }
      ctx.closePath();
    };

    const steelLeft = isArrow ? 432 : 184;
    const steelWidth = isArrow ? 190 : 440;
    const steelHalfH = isArrow ? 38 : 28;

    // Steel clipping path
    ctx.save();
    traceSteelPath();
    ctx.clip();

    // Base steel finish gradient (Raw -> Satin -> Mirror)
    const sheen = p.buffProgress / 100;
    const baseGrad = ctx.createLinearGradient(steelLeft, midY - steelHalfH, steelLeft, midY + steelHalfH);
    if (p.finishLevel === 'mirror') {
      baseGrad.addColorStop(0, '#eef2f6');
      baseGrad.addColorStop(0.45, '#b6bfc9');
      baseGrad.addColorStop(0.52, '#ffffff');
      baseGrad.addColorStop(1, '#7c8591');
    } else if (p.finishLevel === 'satin') {
      baseGrad.addColorStop(0, '#c6cdd6');
      baseGrad.addColorStop(0.5, '#969fa8');
      baseGrad.addColorStop(1, '#68707a');
    } else {
      baseGrad.addColorStop(0, '#747a82');
      baseGrad.addColorStop(0.5, '#595e66');
      baseGrad.addColorStop(1, '#3e4248');
    }
    ctx.fillStyle = baseGrad;
    ctx.fillRect(steelLeft, midY - steelHalfH, steelWidth, steelHalfH * 2);

    // Procedural Damascus / San Mai Etch Pattern
    if (p.acidEtched && state.metallurgy.construction !== 'mono') {
      const alpha = Math.min(0.88, (p.etchContrast / 100) * 0.9);
      const darkColor = ALLOYS[state.metallurgy.coreAlloy].etchBrightness < 0.4 ? '#23262b' : '#4a5058';
      const brightColor = ALLOYS[state.metallurgy.secondaryAlloy].etchBrightness > 0.65 ? '#e4eaf0' : '#9aa2ac';

      const waves = Math.min(18, Math.max(4, Math.floor(state.totalLayers / 2)));
      ctx.globalAlpha = alpha;
      for (let w = 0; w < waves; w++) {
        ctx.strokeStyle = w % 2 === 0 ? darkColor : brightColor;
        ctx.lineWidth = state.metallurgy.construction === 'san_mai' ? 7 : 2.2;
        ctx.beginPath();
        const baseOffset = -steelHalfH + 4 + ((steelHalfH * 2 - 8) / waves) * w;
        for (let x = steelLeft; x <= steelLeft + steelWidth; x += 8) {
          const yOff =
            baseOffset +
            Math.sin(x * 0.045 + w * 1.1) * (state.metallurgy.construction === 'san_mai' ? 4 : 5.5);
          if (x === steelLeft) ctx.moveTo(x, midY + yOff);
          else ctx.lineTo(x, midY + yOff);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    // Clay-quenched Hamon wavy line
    if (state.heatTreat.hamonVisibility > 30) {
      const hamonAlpha = Math.min(0.75, (state.heatTreat.hamonVisibility / 100) * (p.acidEtched ? 0.85 : 0.35));
      ctx.strokeStyle = `rgba(240, 245, 250, ${hamonAlpha})`;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      for (let x = steelLeft + 6; x <= steelLeft + steelWidth - 10; x += 10) {
        const y = midY + 4 + Math.sin(x * 0.06) * 5;
        if (x === steelLeft + 6) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Specular mirror gleam streak
    if (sheen > 0.3) {
      const gleamX = steelLeft + 15 + ((performance.now() * 0.06) % Math.max(80, steelWidth - 30));
      const gleam = ctx.createLinearGradient(gleamX - 30, midY - steelHalfH, gleamX + 30, midY + steelHalfH);
      gleam.addColorStop(0, 'rgba(255,255,255,0)');
      gleam.addColorStop(0.5, `rgba(255,255,255,${0.22 * sheen})`);
      gleam.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gleam;
      ctx.fillRect(steelLeft, midY - steelHalfH, steelWidth, steelHalfH * 2);
    }

    ctx.restore();

    // Steel outline
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.4;
    traceSteelPath();
    ctx.stroke();
  }, [
    fletchSpec.accentHex,
    fletchSpec.colorHex,
    guardSpec.colorHex,
    handleSpec.colorHex,
    isArrow,
    isBroadhead,
    p,
    shaftSpec.colorHex,
    shaftSpec.grainHex,
    state.arrow.fletchingCount,
    state.heatTreat.hamonVisibility,
    state.metallurgy,
    state.totalLayers,
  ]);

  const handleBuff = () => {
    if (state.isPaused) {
      setFeedback('Simulation paused — resume to buff.');
      return;
    }
    const nextBuff = Math.min(100, p.buffProgress + 6);
    const finishLevel = nextBuff >= 85 ? 'mirror' : nextBuff >= 40 ? 'satin' : 'raw';
    dispatch({ type: 'UPDATE_POLISH', patch: { buffProgress: nextBuff, finishLevel } });
    smithyAudio.playSwish();
    setFeedback(
      finishLevel === 'mirror'
        ? 'Mirror polish achieved! Ready for acid etch or Proof-Testing.'
        : `Buffing ${isArrow ? 'arrowhead' : 'blade'} surface (${nextBuff}% → ${finishLevel} finish).`
    );
  };

  return (
    <div>
      <div className="stage-header-bar">
        <div>
          <h2 className="stage-heading">Stage 9 — Final Polish &amp; Acid Etch</h2>
          <p className="stage-desc">
            Buff the {isArrow ? 'arrowhead' : 'blade'} to a Satin or Mirror finish, then optionally submerge it in Ferric Chloride to reveal
            Damascus layers or a clay-quenched hamon line.
          </p>
        </div>
        <button
          id="btn-stage9-next"
          className="btn btn-primary"
          disabled={p.buffProgress < 40}
          onClick={() => {
            setEtching(false);
            dispatch({ type: 'GO_TO_STAGE', stage: 10 });
          }}
        >
          {isArrow ? 'Finish & Proof-Test Arrow' : 'Finish & Proof-Test Blade'} <ArrowRight size={16} />
        </button>
      </div>

      <div className="workbench-grid">
        <div className="surface-panel">
          <div className="panel-section-title">
            <span>Buffing Wheel &amp; Finishing Bench</span>
            <span className="metric-mono">Drag Across {isArrow ? 'Arrowhead' : 'Blade'} to Buff</span>
          </div>

          <div className="canvas-frame">
            <canvas
              ref={canvasRef}
              id="canvas-polish"
              width={660}
              height={270}
              style={{ cursor: state.isPaused ? 'not-allowed' : 'ew-resize' }}
              onPointerDown={() => {
                draggingRef.current = true;
                handleBuff();
              }}
              onPointerMove={() => {
                if (draggingRef.current) handleBuff();
              }}
              onPointerUp={() => {
                draggingRef.current = false;
              }}
              onPointerLeave={() => {
                draggingRef.current = false;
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
            <span>Surface Finish</span>
            <Sparkles size={15} />
          </div>

          <div className="metric-row">
            <span>Polish Level</span>
            <span className="metric-mono">{p.finishLevel.toUpperCase()} ({p.buffProgress}%)</span>
          </div>
          <div className="bar-track">
            <div className={`bar-fill ${p.buffProgress >= 85 ? 'good' : 'ember'}`} style={{ width: `${p.buffProgress}%` }} />
          </div>

          <div className="divider" />

          <div className="panel-section-title">
            <span>Ferric Chloride Acid Etch (Optional)</span>
            <FlaskConical size={15} />
          </div>

          <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: 0 }}>
            Submerge for 50–75 seconds to darken high-carbon steel while nickel steel (15N20) stays bright silver.
            Pull out before 85s to avoid surface pitting.
          </p>

          <button
            id="btn-etch-toggle"
            className={`btn btn-block ${etching ? 'btn-danger' : 'btn-brass'}`}
            style={{ marginBottom: '0.85rem' }}
            onClick={() => setEtching((e) => !e)}
          >
            {etching ? `Pull Out & Neutralize (${p.etchDurationSec}s)` : 'Submerge in Ferric Chloride Bath'}
          </button>

          <div className="metric-row">
            <span>Etch Contrast</span>
            <span className="metric-mono">{p.etchContrast}%</span>
          </div>
          <div className="bar-track">
            <div className="bar-fill teal" style={{ width: `${p.etchContrast}%` }} />
          </div>

          {p.surfacePitting > 0 && (
            <div className="metric-row" style={{ color: 'var(--danger-red)' }}>
              <span>Over-Etch Pitting</span>
              <span className="metric-mono">{p.surfacePitting}%</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
