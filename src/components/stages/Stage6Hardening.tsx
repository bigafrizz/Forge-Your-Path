import React, { useEffect, useState } from 'react';
import { ArrowRight, Flame, Magnet, Pause, Play, ShieldCheck, Thermometer, Waves } from 'lucide-react';
import { ARCHETYPES, computeCompositeAlloy, isArrowArchetype } from '../../engine/alloys';
import { buildSilhouetteSvgPath, designToSilhouette } from '../../engine/design';
import { evaluateQuench, evaluateTemper } from '../../engine/heatTreat';
import { smithyAudio } from '../../engine/sound';
import { useCraft } from '../../engine/store';
import { getHeatColorName, isMagnetic, temperatureToRgb } from '../../engine/thermal';
import type { QuenchMedium } from '../../engine/types';

export const Stage6Hardening: React.FC = () => {
  const { state, dispatch } = useCraft();
  const ht = state.heatTreat;
  const arch = ARCHETYPES[state.metallurgy.archetypeId];
  const isArrow = isArrowArchetype(state.metallurgy.archetypeId);
  const itemLabel = isArrow ? 'arrowhead' : 'blade';
  const composite = computeCompositeAlloy(state.metallurgy);
  const sil = designToSilhouette(state.design);
  const svgBladePath = buildSilhouetteSvgPath(sil.top, sil.bottom, 520, 84, 0);

  const [heating, setHeating] = useState(false);
  const [bladeTempC, setBladeTempC] = useState(25);
  const [quenchFeedback, setQuenchFeedback] = useState(
    isArrow
      ? 'Optional: coat the socket/neck with clay to keep it tough while hardening the point, normalize grain, then heat to critical temperature and quench.'
      : 'Optional: paint refractory clay on the spine for a differential hamon, normalize grain, then heat to critical temperature and quench.'
  );

  // Smooth critical-temp reheat furnace (frozen while paused)
  useEffect(() => {
    if (!heating || ht.quenched || state.isPaused) return;
    const t = window.setInterval(() => {
      setBladeTempC((prev) => Math.min(980, prev + 16));
    }, 120);
    return () => window.clearInterval(t);
  }, [heating, ht.quenched, state.isPaused]);

  // Cool slowly when burner is off (frozen while paused)
  useEffect(() => {
    if (heating || ht.quenched || state.isPaused || bladeTempC <= 26) return;
    const t = window.setInterval(() => {
      setBladeTempC((prev) => Math.max(25, prev - 9));
    }, 200);
    return () => window.clearInterval(t);
  }, [heating, ht.quenched, state.isPaused, bladeTempC]);

  const handleNormalize = () => {
    setHeating(false);
    setBladeTempC(320);
    const refined = state.segments.map((s) => ({
      ...s,
      grainHealth: Math.min(1, s.grainHealth + 0.14),
    }));
    dispatch({ type: 'UPDATE_FORGE_STATE', patch: { segments: refined } });
    dispatch({
      type: 'UPDATE_HEAT_TREAT',
      patch: { normalizedCount: ht.normalizedCount + 1 },
    });
    setQuenchFeedback(
      `Normalization cycle #${ht.normalizedCount + 1} complete — refined steel grain and reduced quench crack risk.`
    );
  };

  const handleQuench = () => {
    setHeating(false);
    smithyAudio.playQuenchHiss();

    // Sync segment temperatures with slight realistic tip/heel variance
    const quenchSegs = state.segments.map((s, idx) => ({
      ...s,
      temperatureC: bladeTempC + (idx === 0 || idx === state.segments.length - 1 ? -18 : 6),
      clayCoated: ht.clayApplied,
    }));

    const outcome = evaluateQuench(
      quenchSegs,
      state.metallurgy,
      ht.quenchMedium,
      ht.clayApplied,
      ht.normalizedCount
    );

    if (outcome.cracked) {
      dispatch({
        type: 'RECORD_FAILURE',
        failure: {
          stage: 6,
          type: 'quench_crack',
          title: 'Quench Crack (PING!)',
          description: `Thermal shock in ${ht.quenchMedium} fractured the blade.`,
          recovered: false,
          qualityPenalty: 14,
        },
      });
    } else if (outcome.warped) {
      dispatch({
        type: 'RECORD_FAILURE',
        failure: {
          stage: 6,
          type: 'quench_warp',
          title: 'Quench Warp',
          description: `Blade pulled out of true during ${ht.quenchMedium} quench.`,
          recovered: false,
          qualityPenalty: 5,
        },
      });
    }

    dispatch({
      type: 'UPDATE_HEAT_TREAT',
      patch: {
        quenched: true,
        quenchEntryTempC: Math.round(bladeTempC),
        quenchEvenness: outcome.quenchEvenness,
        martensitePct: outcome.martensitePct,
        asQuenchedHrc: outcome.asQuenchedHrc,
        warped: outcome.warped,
        cracked: outcome.cracked,
        hamonVisibility: outcome.hamonVisibility,
      },
    });
    setBladeTempC(45);
    setQuenchFeedback(outcome.feedback);
  };

  const handleTemper = () => {
    const res = evaluateTemper(ht, state.metallurgy, ht.temperTempC, ht.temperCycles);
    dispatch({
      type: 'UPDATE_HEAT_TREAT',
      patch: {
        tempered: true,
        finalHrc: res.finalHrc,
        finalToughness: res.finalToughness,
      },
    });
    setQuenchFeedback(res.feedback);
  };

  const glowRgb = temperatureToRgb(bladeTempC);
  const readyForNext =
    ht.quenched &&
    ht.tempered &&
    (!ht.warped || ht.warpRepaired) &&
    (!ht.cracked || ht.crackSalvaged);

  return (
    <div>
      <div className="stage-header-bar">
        <div>
          <h2 className="stage-heading">Stage 6 — Reheat, Hardening &amp; Tempering</h2>
          <p className="stage-desc">
            Bring the {itemLabel} evenly to critical austenitizing heat (~{composite.criticalTempC}°C), plunge into the right
            quench medium to lock in martensite, then temper in the oven to balance HRC ({arch.idealHrc.min}–{arch.idealHrc.max}) and toughness.
          </p>
        </div>
        <div className="stack-row">
          <button
            id="btn-stage6-pause"
            className={`btn ${state.isPaused ? 'btn-primary' : 'btn-brass'}`}
            onClick={() => dispatch({ type: 'TOGGLE_PAUSE' })}
          >
            {state.isPaused ? (
              <>
                <Play size={15} /> Resume Furnace
              </>
            ) : (
              <>
                <Pause size={15} /> Pause Furnace
              </>
            )}
          </button>
          <button
            id="btn-stage6-next"
            className="btn btn-primary"
            disabled={!readyForNext}
            onClick={() => dispatch({ type: 'GO_TO_STAGE', stage: 7 })}
          >
            Proceed to Sharpening <ArrowRight size={16} />
          </button>
        </div>
      </div>

      <div className="workbench-grid">
        {/* Left: Visual Blade Heater & Quench Tank */}
        <div className="surface-panel">
          <div className="panel-section-title">
            <span>Heat-Treat Furnace &amp; Quench Tank</span>
            <span className="metric-mono">
              {state.showPyrometer ? `${Math.round(bladeTempC)}°C` : getHeatColorName(bladeTempC)}
            </span>
          </div>

          {/* Visual Blade Glow Preview */}
          <div
            style={{
              background: '#110f0d',
              border: '1px solid var(--border-iron-strong)',
              borderRadius: 'var(--radius-md)',
              padding: '2rem 1.25rem',
              marginBottom: '1rem',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '1rem',
            }}
          >
            <div
              style={{
                width: '100%',
                maxWidth: 540,
                display: 'flex',
                justifyContent: 'center',
                transform: ht.warped && !ht.warpRepaired ? 'skewX(-12deg) rotate(-2deg)' : 'none',
                transition: 'transform 250ms ease',
              }}
            >
              <svg
                viewBox="0 0 540 96"
                width={540}
                height={96}
                aria-label="Heat-treated blueprint silhouette preview"
                style={{
                  width: '100%',
                  height: 'auto',
                  overflow: 'visible',
                  filter:
                    bladeTempC > 620
                      ? `drop-shadow(0 0 ${Math.min(20, (bladeTempC - 600) * 0.08)}px ${glowRgb.css})`
                      : 'none',
                }}
              >
                <defs>
                  <clipPath id="stage6-blade-clip">
                    <path d={svgBladePath} transform="translate(10, 6)" />
                  </clipPath>
                  <pattern
                    id="stage6-clay-hatch"
                    width="12"
                    height="12"
                    patternUnits="userSpaceOnUse"
                    patternTransform="rotate(25)"
                  >
                    <rect width="6" height="12" fill="#6d655c" />
                    <rect x="6" width="6" height="12" fill="#5c544c" />
                  </pattern>
                </defs>
                <g clipPath="url(#stage6-blade-clip)">
                  <path d={svgBladePath} transform="translate(10, 6)" fill={glowRgb.css} />
                  {ht.clayApplied && (
                    <rect
                      x={10}
                      y={6}
                      width={475}
                      height={42}
                      fill="url(#stage6-clay-hatch)"
                      opacity={ht.quenched ? 0.25 : 0.88}
                    />
                  )}
                  {ht.cracked && (
                    <line
                      x1={310}
                      y1={42}
                      x2={326}
                      y2={90}
                      stroke="#110a08"
                      strokeWidth={3.5}
                    />
                  )}
                </g>
                <path
                  d={svgBladePath}
                  transform="translate(10, 6)"
                  fill="none"
                  stroke="rgba(255,255,255,0.28)"
                  strokeWidth={1.5}
                />
              </svg>
            </div>

            <div className="stack-row">
              {!ht.quenched && (
                <>
                  <button
                    id="btn-heat-toggle"
                    className={`btn ${heating ? 'btn-danger' : 'btn-primary'}`}
                    disabled={state.isPaused}
                    onClick={() => setHeating((h) => !h)}
                  >
                    <Flame size={15} /> {heating ? 'Hold / Stop Heating' : `Heat ${isArrow ? 'Arrowhead' : 'Blade'} in Furnace`}
                  </button>
                  <button
                    id="btn-ht-magnet"
                    className="btn btn-sm"
                    onClick={() =>
                      setQuenchFeedback(
                        isMagnetic(bladeTempC)
                          ? 'Magnet STICKS — steel is still below 770°C Curie point.'
                          : 'NON-MAGNETIC! Steel passed 770°C — soak slightly higher (~815°C) then quench!'
                      )
                    }
                  >
                    <Magnet size={14} /> Magnet Check
                  </button>
                  <button
                    id="btn-quench-plunge"
                    className="btn btn-brass"
                    disabled={state.isPaused || bladeTempC < 500}
                    onClick={handleQuench}
                  >
                    <Waves size={15} /> Plunge into {ht.quenchMedium.toUpperCase()}
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Warp / Crack Recovery Actions */}
          {ht.quenched && ht.warped && !ht.warpRepaired && (
            <div className="status-banner danger" style={{ marginBottom: '0.75rem' }}>
              <strong>Quench Warp Detected:</strong> Straighten the {itemLabel} carefully in a 3-point vise shim before tempering.
              <div style={{ marginTop: '0.5rem' }}>
                <button
                  id="btn-repair-warp"
                  className="btn btn-sm btn-brass"
                  onClick={() => {
                    dispatch({ type: 'UPDATE_HEAT_TREAT', patch: { warpRepaired: true } });
                    setQuenchFeedback('Straightened warp in the vise shim! Ready for tempering.');
                  }}
                >
                  Straighten Warp in Vise
                </button>
              </div>
            </div>
          )}

          {ht.quenched && ht.cracked && !ht.crackSalvaged && (
            <div className="status-banner danger" style={{ marginBottom: '0.75rem' }}>
              <strong>Quench Crack Detected:</strong> You can grind out the crack (salvage with quality penalty) or retry Stage 6 from checkpoint.
              <div className="stack-row" style={{ marginTop: '0.5rem' }}>
                <button
                  className="btn btn-sm btn-brass"
                  onClick={() => {
                    dispatch({ type: 'UPDATE_HEAT_TREAT', patch: { crackSalvaged: true } });
                    setQuenchFeedback(`Salvaged ${itemLabel} past the hairline crack. Proceed to tempering.`);
                  }}
                >
                  Salvage {isArrow ? 'Point' : 'Blade'} (Penalty)
                </button>
                <button
                  className="btn btn-sm btn-danger"
                  onClick={() => {
                    dispatch({ type: 'RETRY_CURRENT_STAGE' });
                    setBladeTempC(25);
                    setQuenchFeedback('Restored Stage 6 checkpoint. Try normalizing or using Fast Oil.');
                  }}
                >
                  Retry Stage 6 Checkpoint
                </button>
              </div>
            </div>
          )}

          <div className={`status-banner ${ht.cracked ? 'danger' : ht.tempered ? 'good' : ''}`}>
            {quenchFeedback}
          </div>
        </div>

        {/* Right: Prep, Quench Medium & Tempering Oven */}
        <div className="surface-panel">
          <div className="panel-section-title">
            <span>1. Pre-Quench Prep</span>
            <ShieldCheck size={15} />
          </div>

          <label className="checkbox-row" htmlFor="chk-clay">
            <input
              id="chk-clay"
              type="checkbox"
              disabled={ht.quenched}
              checked={ht.clayApplied}
              onChange={(e) =>
                dispatch({ type: 'UPDATE_HEAT_TREAT', patch: { clayApplied: e.target.checked } })
              }
            />
            <div>
              <div style={{ fontWeight: 600, fontSize: '0.84rem' }}>
                {isArrow ? 'Refractory Clay Socket Coat (Differential)' : 'Refractory Clay Spine Coat (Hamon)'}
              </div>
              <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                {isArrow
                  ? 'Insulates socket/neck during quench so the base stays tough while the point stays razor hard (+toughness).'
                  : 'Insulates spine during quench for differential hardness & active hamon line (+toughness).'}
              </div>
            </div>
          </label>

          <button
            id="btn-normalize"
            className="btn btn-sm btn-block"
            style={{ marginBottom: '0.9rem' }}
            disabled={ht.quenched || ht.normalizedCount >= 2}
            onClick={handleNormalize}
          >
            Run Normalization Cycle ({ht.normalizedCount}/2)
          </button>

          <div className="panel-section-title">
            <span>2. Quench Medium</span>
            <span className="metric-mono">
              Best: {composite.preferredQuench.join(' / ')}
            </span>
          </div>
          <div className="option-grid" style={{ marginBottom: '0.95rem' }}>
            {(
              [
                { id: 'oil', title: 'Fast Quench Oil', meta: 'Safe · Parks 50 / Canola' },
                { id: 'water', title: 'Warm Water', meta: 'Ultra-fast · High crack risk' },
                { id: 'brine', title: 'Salt Brine', meta: 'Max hamon · Extreme shock' },
                { id: 'air', title: 'Still Air', meta: 'Too slow for carbon steel' },
              ] as Array<{ id: QuenchMedium; title: string; meta: string }>
            ).map((m) => (
              <button
                key={m.id}
                id={`quench-${m.id}`}
                disabled={ht.quenched}
                className={`option-tile ${ht.quenchMedium === m.id ? 'selected' : ''}`}
                onClick={() => dispatch({ type: 'UPDATE_HEAT_TREAT', patch: { quenchMedium: m.id } })}
              >
                <div className="option-tile-title">{m.title}</div>
                <div className="option-tile-meta">{m.meta}</div>
              </button>
            ))}
          </div>

          <div className="divider" />

          <div className="panel-section-title">
            <span>3. Tempering Oven</span>
            <Thermometer size={15} />
          </div>

          <div className="control-group">
            <div className="control-label">
              <span>Temper Temperature</span>
              <span className="metric-mono">{ht.temperTempC}°C</span>
            </div>
            <input
              id="slider-temper-temp"
              type="range"
              min={170}
              max={265}
              step={5}
              disabled={!ht.quenched}
              value={ht.temperTempC}
              onChange={(e) =>
                dispatch({
                  type: 'UPDATE_HEAT_TREAT',
                  patch: { temperTempC: Number(e.target.value), tempered: false },
                })
              }
            />
            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
              Lower (180–200°C): higher HRC for knives · Higher (225–255°C): spring toughness for swords/axes.
            </div>
          </div>

          <div className="stack-row" style={{ marginBottom: '0.75rem' }}>
            <button
              className={`btn btn-sm ${ht.temperCycles === 1 ? 'btn-brass' : ''}`}
              disabled={!ht.quenched}
              onClick={() => dispatch({ type: 'UPDATE_HEAT_TREAT', patch: { temperCycles: 1, tempered: false } })}
            >
              1x 2-Hour Cycle
            </button>
            <button
              className={`btn btn-sm ${ht.temperCycles === 2 ? 'btn-brass' : ''}`}
              disabled={!ht.quenched}
              onClick={() => dispatch({ type: 'UPDATE_HEAT_TREAT', patch: { temperCycles: 2, tempered: false } })}
            >
              2x 2-Hour Cycles (Rec)
            </button>
          </div>

          <button
            id="btn-run-temper"
            className="btn btn-primary btn-block"
            disabled={!ht.quenched}
            onClick={handleTemper}
          >
            Run Tempering Cycle
          </button>

          {ht.quenched && (
            <div style={{ marginTop: '0.85rem' }}>
              <div className="metric-row">
                <span>As-Quenched / Final HRC</span>
                <span className="metric-mono">
                  {ht.asQuenchedHrc} → {ht.tempered ? `${ht.finalHrc} HRC` : 'Untempered!'}
                </span>
              </div>
              <div className="metric-row">
                <span>Martensite Conversion</span>
                <span className="metric-mono">{ht.martensitePct}%</span>
              </div>
              {ht.clayApplied && (
                <div className="metric-row">
                  <span>Hamon Activity</span>
                  <span className="metric-mono">{ht.hamonVisibility}%</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
