import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Droplets, Play, Scissors, Sparkles } from 'lucide-react';
import { ARCHETYPES, isArrowArchetype } from '../../engine/alloys';
import { smithyAudio } from '../../engine/sound';
import { useCraft } from '../../engine/store';
import type { BevelGrind } from '../../engine/types';

type ShapingTool = 'bandsaw' | 'belt_sander';

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

export const Stage5Shaping: React.FC = () => {
  const { state, dispatch } = useCraft();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [tool, setTool] = useState<ShapingTool>('bandsaw');
  const [feedback, setFeedback] = useState(
    'Use the Metal Bandsaw to trim excess stock down to the dotted blueprint silhouette, then grind your primary bevels on the Belt/Disk Sander.'
  );
  const draggingRef = useRef(false);
  const sparksRef = useRef<Spark[]>([]);

  const arch = ARCHETYPES[state.metallurgy.archetypeId];
  const isArrow = isArrowArchetype(state.metallurgy.archetypeId);
  const itemLabel = isArrow ? 'arrowhead' : 'blade';
  const sh = state.shaping;

  // Cool grinding heat slightly over time (paused when simulation paused)
  useEffect(() => {
    const t = window.setInterval(() => {
      if (state.isPaused) return;
      if (state.shaping.grindHeatC > 26) {
        dispatch({
          type: 'UPDATE_SHAPING',
          patch: { grindHeatC: Math.max(25, state.shaping.grindHeatC - 5) },
        });
      }
    }, 350);
    return () => window.clearInterval(t);
  }, [dispatch, state.isPaused, state.shaping.grindHeatC]);

  // Draw blade silhouette & excess stock
  useEffect(() => {
    let raf = 0;
    const draw = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const W = canvas.width;
      const H = canvas.height;
      ctx.clearRect(0, 0, W, H);

      ctx.fillStyle = '#131210';
      ctx.fillRect(0, 0, W, H);

      const startX = 65;
      const bladeW = 530;
      const midY = H / 2;
      const halfH = 88;
      const n = sh.topProfile.length;

      // Helper to sample silhouette Y at normalized u (0..1)
      const samplePoly = (pts: Array<[number, number]>, u: number) => {
        for (let i = 0; i < pts.length - 1; i++) {
          const [x1, y1] = pts[i];
          const [x2, y2] = pts[i + 1];
          if (u >= x1 && u <= x2) {
            const f = (u - x1) / Math.max(0.0001, x2 - x1);
            return y1 + (y2 - y1) * f;
          }
        }
        return pts[pts.length - 1][1];
      };

      // Draw current steel bar polygon (interpolated between rectangular raw billet and target silhouette)
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1);
        const targetY = samplePoly(arch.silhouetteTop, u) * halfH * 2;
        const rawY = -halfH * 0.92;
        const curY = targetY + (rawY - targetY) * sh.topProfile[i];
        const x = startX + u * bladeW;
        if (i === 0) ctx.moveTo(x, midY + curY);
        else ctx.lineTo(x, midY + curY);
      }
      for (let i = n - 1; i >= 0; i--) {
        const u = i / (n - 1);
        const targetY = samplePoly(arch.silhouetteBottom, u) * halfH * 2;
        const rawY = halfH * 0.92;
        const curY = targetY + (rawY - targetY) * sh.bottomProfile[i];
        const x = startX + u * bladeW;
        ctx.lineTo(x, midY + curY);
      }
      ctx.closePath();

      // Metallic steel fill + bevel sheen
      const steelGrad = ctx.createLinearGradient(0, midY - halfH, 0, midY + halfH);
      steelGrad.addColorStop(0, '#7c848e');
      steelGrad.addColorStop(0.5, sh.bevelProgress > 40 ? '#aeb6c0' : '#5e656e');
      steelGrad.addColorStop(1, '#444a52');
      ctx.fillStyle = steelGrad;
      ctx.fill();

      // Heat temper tint if grinding got too hot
      if (sh.grindHeatC > 180) {
        const alpha = Math.min(0.55, (sh.grindHeatC - 180) / 180);
        ctx.fillStyle = sh.grindHeatC > 240 ? `rgba(75, 110, 220, ${alpha})` : `rgba(215, 160, 65, ${alpha})`;
        ctx.fill();
      }

      ctx.strokeStyle = 'rgba(255,255,255,0.32)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Primary bevel centerline if grinding
      if (sh.bevelProgress > 5) {
        ctx.strokeStyle = `rgba(255, 245, 220, ${Math.min(0.6, sh.bevelProgress / 120)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(startX + bladeW * 0.22, midY);
        ctx.lineTo(startX + bladeW * 0.97, midY);
        ctx.stroke();
      }

      // Target Archetype Dotted Guide Overlay
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = 'rgba(235, 175, 85, 0.85)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      arch.silhouetteTop.forEach(([u, v], idx) => {
        const x = startX + u * bladeW;
        const y = midY + v * halfH * 2;
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      for (let i = arch.silhouetteBottom.length - 1; i >= 0; i--) {
        const [u, v] = arch.silhouetteBottom[i];
        ctx.lineTo(startX + u * bladeW, midY + v * halfH * 2);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();

      // Sparks
      sparksRef.current = sparksRef.current.filter((sp) => sp.life > 0);
      for (const sp of sparksRef.current) {
        if (!state.isPaused) {
          sp.x += sp.vx;
          sp.y += sp.vy;
          sp.vy += 0.14;
          sp.life -= 0.05;
        }
        ctx.fillStyle = `rgba(255, 195, 75, ${sp.life})`;
        ctx.fillRect(sp.x, sp.y, 2, 2);
      }

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [arch, sh, state.isPaused]);

  const applyShapingAt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (state.isPaused) {
      setFeedback('Simulation paused — resume to grind or cut.');
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;

    const startX = 65;
    const bladeW = 530;
    const u = (x - startX) / bladeW;
    if (u < 0 || u > 1) return;

    const segIdx = Math.min(sh.topProfile.length - 1, Math.max(0, Math.floor(u * sh.topProfile.length)));
    const isTop = y < canvas.height / 2;

    // Emit sparks
    for (let i = 0; i < (tool === 'belt_sander' ? 5 : 2); i++) {
      sparksRef.current.push({
        x,
        y,
        vx: -2 - Math.random() * 4,
        vy: (Math.random() - 0.5) * 3.5,
        life: 1,
      });
    }

    if (tool === 'bandsaw') {
      const nextTop = [...sh.topProfile];
      const nextBot = [...sh.bottomProfile];
      const arr = isTop ? nextTop : nextBot;
      // Trim segment + immediate neighbor smoothly toward 0 (target guide)
      arr[segIdx] = Math.max(0, Number((arr[segIdx] - 0.24).toFixed(2)));
      if (segIdx > 0) arr[segIdx - 1] = Math.max(0, Number((arr[segIdx - 1] - 0.1).toFixed(2)));
      if (segIdx < arr.length - 1) arr[segIdx + 1] = Math.max(0, Number((arr[segIdx + 1] - 0.1).toFixed(2)));

      const avgRemaining =
        (nextTop.reduce((a, b) => a + b, 0) + nextBot.reduce((a, b) => a + b, 0)) / (arr.length * 2);
      const bandsawProgress = Math.round((1 - avgRemaining) * 100);
      const profileAccuracy = Math.round(45 + bandsawProgress * 0.52);

      dispatch({
        type: 'UPDATE_SHAPING',
        patch: {
          topProfile: nextTop,
          bottomProfile: nextBot,
          bandsawProgress,
          profileAccuracy,
        },
      });
      setFeedback(`Bandsaw trimming stock (${bandsawProgress}% profile cut).`);
    } else {
      // Belt / Disk Sander: grinds bevels & cleans profile, builds friction heat
      const nextHeat = Math.min(310, sh.grindHeatC + 10);
      const nextBevel = Math.min(100, sh.bevelProgress + 5);
      const nextOverheat = nextHeat > 235 ? sh.overheatPenalty + 2 : sh.overheatPenalty;

      // Also gently refine profile if slightly untrimmed
      const nextTop = sh.topProfile.map((v, i) => (i === segIdx ? Math.max(0, v - 0.08) : v));
      const nextBot = sh.bottomProfile.map((v, i) => (i === segIdx ? Math.max(0, v - 0.08) : v));
      const avgRem =
        (nextTop.reduce((a, b) => a + b, 0) + nextBot.reduce((a, b) => a + b, 0)) / (nextTop.length * 2);
      const profileAccuracy = Math.min(100, Math.round(45 + (1 - avgRem) * 45 + nextBevel * 0.12));

      dispatch({
        type: 'UPDATE_SHAPING',
        patch: {
          topProfile: nextTop,
          bottomProfile: nextBot,
          bevelProgress: nextBevel,
          grindHeatC: nextHeat,
          overheatPenalty: nextOverheat,
          profileAccuracy,
        },
      });

      if (nextHeat > 235) {
        setFeedback(`HOT! Blue temper colors appearing — dip the ${itemLabel} in the water bucket!`);
      } else {
        setFeedback(`Belt/Disk sander establishing ${sh.bevelGrind} bevel (${nextBevel}%).`);
      }
    }
    smithyAudio.playSwish();
  };

  const canAdvance = sh.bandsawProgress >= 75 && sh.bevelProgress >= 75;

  return (
    <div>
      <div className="stage-header-bar">
        <div>
          <h2 className="stage-heading">Stage 5 — Initial Shaping (Bandsaw &amp; Belt/Disk Sander)</h2>
          <p className="stage-desc">
            Drag along the steel edges to trim excess material to the dotted {arch.name} silhouette with the
            metal bandsaw, then grind your primary bevels while keeping friction heat cool.
          </p>
        </div>
        <button
          id="btn-stage5-next"
          className="btn btn-primary"
          disabled={!canAdvance}
          onClick={() => dispatch({ type: 'GO_TO_STAGE', stage: 6 })}
        >
          Proceed to Hardening <ArrowRight size={16} />
        </button>
      </div>

      <div className="workbench-grid">
        <div className="surface-panel">
          <div className="panel-section-title">
            <span>Stock Removal &amp; Bevel Grinding Table</span>
            <span className="metric-mono">Click &amp; Drag Across {isArrow ? 'Point' : 'Blade'} Edges</span>
          </div>

          <div className="stack-row" style={{ marginBottom: '0.75rem' }}>
            <button
              id="tool-bandsaw"
              className={`btn btn-sm ${tool === 'bandsaw' ? 'btn-primary' : ''}`}
              onClick={() => setTool('bandsaw')}
            >
              <Scissors size={14} /> Metal Bandsaw (Trim Profile)
            </button>
            <button
              id="tool-sander"
              className={`btn btn-sm ${tool === 'belt_sander' ? 'btn-primary' : ''}`}
              onClick={() => setTool('belt_sander')}
            >
              <Sparkles size={14} /> Belt / Disk Sander (Grind Bevels)
            </button>
            <button
              id="btn-water-dip"
              className="btn btn-sm btn-brass"
              onClick={() => {
                dispatch({ type: 'UPDATE_SHAPING', patch: { grindHeatC: 24 } });
                setFeedback(`Dipped ${itemLabel} in water tank — cooled back to 24°C.`);
                smithyAudio.playQuenchHiss();
              }}
            >
              <Droplets size={14} /> Dip in Water Bucket
            </button>
          </div>

          <div className="canvas-frame">
            <canvas
              ref={canvasRef}
              id="canvas-shaping"
              width={660}
              height={290}
              style={{ cursor: state.isPaused ? 'not-allowed' : 'crosshair' }}
              onPointerDown={(e) => {
                draggingRef.current = true;
                applyShapingAt(e);
              }}
              onPointerMove={(e) => {
                if (draggingRef.current) applyShapingAt(e);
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

          <div className={`status-banner ${sh.grindHeatC > 235 ? 'danger' : ''}`}>{feedback}</div>
        </div>

        <div className="surface-panel">
          <div className="panel-section-title">
            <span>Bevel Geometry</span>
            <span className="metric-mono">Rec: {arch.recommendedBevel}</span>
          </div>
          <div className="option-grid" style={{ marginBottom: '1rem' }}>
            {(
              [
                { id: 'flat', title: 'Full Flat', meta: 'Clean slicing geometry' },
                { id: 'hollow', title: 'Hollow Grind', meta: 'Razor-thin edge' },
                { id: 'convex', title: 'Convex', meta: 'Strong impact support' },
                { id: 'scandi', title: 'Scandi', meta: 'Woodcraft zero-bevel' },
              ] as Array<{ id: BevelGrind; title: string; meta: string }>
            ).map((b) => (
              <button
                key={b.id}
                className={`option-tile ${sh.bevelGrind === b.id ? 'selected' : ''}`}
                onClick={() => dispatch({ type: 'UPDATE_SHAPING', patch: { bevelGrind: b.id } })}
              >
                <div className="option-tile-title">{b.title}</div>
                <div className="option-tile-meta">{b.meta}</div>
              </button>
            ))}
          </div>

          <div className="divider" />

          <div className="metric-row">
            <span>Profile Trim (Bandsaw)</span>
            <span className="metric-mono">{sh.bandsawProgress}% (need 75%+)</span>
          </div>
          <div className="bar-track">
            <div className={`bar-fill ${sh.bandsawProgress >= 75 ? 'good' : 'ember'}`} style={{ width: `${sh.bandsawProgress}%` }} />
          </div>

          <div className="metric-row">
            <span>Bevel Grind (Belt/Disk)</span>
            <span className="metric-mono">{sh.bevelProgress}% (need 75%+)</span>
          </div>
          <div className="bar-track">
            <div className={`bar-fill ${sh.bevelProgress >= 75 ? 'good' : 'ember'}`} style={{ width: `${sh.bevelProgress}%` }} />
          </div>

          <div className="metric-row">
            <span>Grinding Friction Heat</span>
            <span className="metric-mono">{sh.grindHeatC}°C</span>
          </div>
          <div className="bar-track">
            <div
              className={`bar-fill ${sh.grindHeatC > 230 ? 'danger' : sh.grindHeatC > 150 ? 'ember' : 'teal'}`}
              style={{ width: `${Math.min(100, (sh.grindHeatC / 300) * 100)}%` }}
            />
          </div>

          <div className="metric-row">
            <span>Silhouette Accuracy</span>
            <span className="metric-mono">{sh.profileAccuracy}%</span>
          </div>
        </div>
      </div>
    </div>
  );
};
