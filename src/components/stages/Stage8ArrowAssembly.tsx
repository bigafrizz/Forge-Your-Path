import React, { useState } from 'react';
import { ArrowRight, Feather, Scale, Target, Wind } from 'lucide-react';
import {
  ARCHETYPES,
  FLETCHING_MATERIALS,
  SHAFT_MATERIALS,
} from '../../engine/alloys';
import { buildSilhouetteSvgPath, designToSilhouette } from '../../engine/design';
import { smithyAudio } from '../../engine/sound';
import { useCraft } from '../../engine/store';
import type {
  ArrowMountType,
  FletchingMaterialId,
  FletchingStyle,
  ShaftMaterialId,
} from '../../engine/types';

export const Stage8ArrowAssembly: React.FC = () => {
  const { state, dispatch } = useCraft();
  const a = state.arrow;
  const arch = ARCHETYPES[state.metallurgy.archetypeId];
  const shaftSpec = SHAFT_MATERIALS[a.shaftMaterial];
  const fletchSpec = FLETCHING_MATERIALS[a.fletchingMaterial];
  const isBroadhead = state.metallurgy.archetypeId === 'broadhead_arrow';
  const sil = designToSilhouette(state.design);
  const headPath = buildSilhouetteSvgPath(sil.top, sil.bottom, 84, 54, 0.24);

  const [feedback, setFeedback] = useState(
    'Select shaft timber/carbon, attachment style, and fletching spin to tune Front-of-Center (FOC) balance. Then pitch-mount the arrowhead and whip-bind every fletch.'
  );

  const idealFoc = arch.idealFocPct ?? { min: 10, max: 15 };
  const inFocWindow = a.focPercent >= idealFoc.min && a.focPercent <= idealFoc.max;
  const totalGrains = Math.round(a.totalWeightGrams * 15.432);
  const headGrains = Math.round(a.headMassGrams * 15.432);

  // Fulcrum visual coordinates: map FOC (-5%..+25%) onto 0..100% bar with midpoint at 50%
  const midpointPct = 50;
  const balanceMarkerPct = Math.max(8, Math.min(92, midpointPct + a.focPercent * 1.9));

  const handleBindFletch = (idx: number) => {
    if (!a.headMounted) {
      setFeedback('Heat pitch and mount the forged arrowhead onto the shaft before binding fletching!');
      return;
    }
    const nextSeating = a.fletchingSeating.map((val, i) =>
      i === idx ? Math.min(100, val + 34) : val
    );
    const avgFletch = nextSeating.reduce((sum, v) => sum + v, 0) / nextSeating.length;
    const fitQuality = Math.round(avgFletch * 0.8 + (a.headMounted ? 20 : 0));

    dispatch({
      type: 'UPDATE_ARROW',
      patch: { fletchingSeating: nextSeating, fitQuality },
    });
    smithyAudio.playSwish();
    setFeedback(
      nextSeating[idx] >= 100
        ? `Fletch #${idx + 1} glued and sinew-whipped flush!`
        : `Wrapping sinew around Fletch #${idx + 1} (${nextSeating[idx]}%).`
    );
  };

  const canAdvance = a.headMounted && a.fitQuality >= 80;

  return (
    <div>
      <div className="stage-header-bar">
        <div>
          <h2 className="stage-heading">Stage 8 — Arrow Shaft, Balance (FOC) &amp; Fletching</h2>
          <p className="stage-desc">
            Pair your forged {arch.name} point with a spine-matched shaft and fletching configuration to optimize
            Front-of-Center (FOC) balance and aerodynamic flight stability.
          </p>
        </div>
        <button
          id="btn-stage8-next"
          className="btn btn-primary"
          disabled={!canAdvance}
          onClick={() => dispatch({ type: 'GO_TO_STAGE', stage: 9 })}
        >
          Proceed to Final Polish <ArrowRight size={16} />
        </button>
      </div>

      <div className="workbench-grid">
        {/* Left: Interactive Arrow Assembly & Balance Jig */}
        <div className="surface-panel">
          <div className="panel-section-title">
            <span>Arrow Assembly &amp; Balance Jig</span>
            <span className="metric-mono">Click Fletch Vanes to Sinew-Bind</span>
          </div>

          <div
            style={{
              background: '#13110f',
              border: '1px solid var(--border-iron-strong)',
              borderRadius: 'var(--radius-md)',
              padding: '2rem 1.25rem',
              marginBottom: '1rem',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '1.25rem',
            }}
          >
            {/* Visual Horizontal Arrow */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                width: '100%',
                maxWidth: 600,
                position: 'relative',
                padding: '18px 0',
              }}
            >
              {/* Self-Nock */}
              <div
                style={{
                  width: 14,
                  height: 12,
                  borderRadius: '4px 0 0 4px',
                  background: '#e0d6c2',
                  border: '1px solid rgba(255,255,255,0.25)',
                }}
              />

              {/* Shaft Body */}
              <div
                style={{
                  flex: 1,
                  height: 11,
                  background: `repeating-linear-gradient(90deg, ${shaftSpec.colorHex}, ${shaftSpec.colorHex} 18px, ${shaftSpec.grainHex} 18px, ${shaftSpec.grainHex} 24px)`,
                  borderTop: '1px solid rgba(255,255,255,0.22)',
                  borderBottom: '1px solid rgba(0,0,0,0.55)',
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                {/* Clickable Fletching Cluster near the nock */}
                <div
                  style={{
                    position: 'absolute',
                    left: 16,
                    top: -22,
                    bottom: -22,
                    width: 118,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-around',
                  }}
                >
                  {a.fletchingSeating.map((seated, idx) => {
                    const angleDeg =
                      a.fletchingStyle === 'helical'
                        ? (idx % 2 === 0 ? -16 : 16)
                        : a.fletchingStyle === 'offset'
                          ? (idx % 2 === 0 ? -7 : 7)
                          : 0;
                    const isTop = idx % 2 === 0;
                    return (
                      <button
                        key={idx}
                        id={`fletch-btn-${idx}`}
                        title={`Bind Fletch #${idx + 1} (${seated}%)`}
                        onClick={() => handleBindFletch(idx)}
                        style={{
                          width: 28,
                          height: 18,
                          borderRadius: isTop ? '14px 4px 2px 0' : '0 2px 4px 14px',
                          transform: `translateY(${isTop ? -12 : 12}px) skewX(${angleDeg}deg)`,
                          border:
                            seated >= 100
                              ? `1.5px solid ${fletchSpec.accentHex}`
                              : '1.5px dashed #ffae42',
                          background:
                            seated >= 100
                              ? `linear-gradient(135deg, ${fletchSpec.colorHex}, ${fletchSpec.accentHex})`
                              : 'rgba(220,165,70,0.22)',
                          cursor: 'pointer',
                          transition: 'transform 140ms ease, background 140ms ease',
                        }}
                      />
                    );
                  })}
                </div>

                {/* Pitch / Sinew Collar at head junction */}
                <div
                  style={{
                    position: 'absolute',
                    right: 0,
                    width: a.mountType === 'socket' ? 24 : 18,
                    height: 15,
                    borderRadius: 2,
                    background: a.headMounted
                      ? '#3a2b1d'
                      : 'rgba(255, 174, 66, 0.25)',
                    border: a.headMounted
                      ? '1px solid rgba(255,230,190,0.35)'
                      : '1px dashed #ffae42',
                  }}
                />
              </div>

              {/* Forged Arrowhead */}
              <svg
                viewBox="0 0 84 54"
                width={84}
                height={54}
                aria-label="Forged arrowhead silhouette preview"
                style={{
                  opacity: a.headMounted ? 1 : 0.45,
                  transition: 'opacity 160ms ease',
                  overflow: 'visible',
                }}
              >
                <defs>
                  <linearGradient id="stage8-arrowhead-grad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#cfd6de" />
                    <stop offset="52%" stopColor="#838c96" />
                    <stop offset="100%" stopColor="#525861" />
                  </linearGradient>
                </defs>
                <path
                  d={headPath}
                  fill="url(#stage8-arrowhead-grad)"
                  stroke="rgba(255,255,255,0.32)"
                  strokeWidth="1.2"
                />
              </svg>
            </div>

            {/* Live FOC Balance Fulcrum Visualizer */}
            <div style={{ width: '100%', maxWidth: 580 }}>
              <div className="metric-row">
                <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Scale size={14} /> Front-of-Center (FOC) Fulcrum
                </span>
                <span className="metric-mono">
                  <strong style={{ color: inFocWindow ? 'var(--good-green)' : 'var(--ember-bright)' }}>
                    {a.focPercent}% FOC
                  </strong>{' '}
                  (Ideal {idealFoc.min}–{idealFoc.max}%) · {a.totalWeightGrams}g ({totalGrains} gr)
                </span>
              </div>
              <div
                style={{
                  position: 'relative',
                  height: 18,
                  background: 'var(--bg-inset)',
                  border: '1px solid var(--border-iron)',
                  borderRadius: 999,
                  marginBottom: '0.55rem',
                }}
              >
                {/* Ideal FOC zone highlight */}
                <div
                  style={{
                    position: 'absolute',
                    left: `${midpointPct + idealFoc.min * 1.9}%`,
                    width: `${(idealFoc.max - idealFoc.min) * 1.9}%`,
                    top: 0,
                    bottom: 0,
                    background: 'rgba(65, 180, 110, 0.22)',
                    borderLeft: '1px solid var(--good-green)',
                    borderRight: '1px solid var(--good-green)',
                  }}
                />
                {/* Geometric Center line */}
                <div
                  title="Geometric Midpoint (0% FOC)"
                  style={{
                    position: 'absolute',
                    left: `${midpointPct}%`,
                    top: 0,
                    bottom: 0,
                    width: 2,
                    background: 'rgba(255,255,255,0.28)',
                  }}
                />
                {/* Live Balance Fulcrum Marker */}
                <div
                  title={`Center of Mass (${a.focPercent}% FOC)`}
                  style={{
                    position: 'absolute',
                    left: `${balanceMarkerPct}%`,
                    top: 2,
                    width: 12,
                    height: 12,
                    borderRadius: '50%',
                    transform: 'translateX(-50%)',
                    background: inFocWindow ? 'var(--good-green)' : 'var(--ember)',
                    border: '2px solid #fff',
                    transition: 'left 180ms ease',
                  }}
                />
              </div>
              <div className="metric-row" style={{ color: 'var(--text-secondary)', fontSize: '0.76rem' }}>
                <span>Nock End · Head Mass: {a.headMassGrams}g ({headGrains} gr)</span>
                <span>Point End · Flight Stability: {a.flightStability}/100</span>
              </div>
            </div>

            <div className="stack-row">
              <button
                id="btn-mount-arrowhead"
                className={`btn ${a.headMounted ? 'btn-brass' : 'btn-primary'}`}
                onClick={() => {
                  dispatch({
                    type: 'UPDATE_ARROW',
                    patch: { headMounted: true, fitQuality: Math.max(25, a.fitQuality) },
                  });
                  setFeedback(
                    `Pine pitch melted and ${a.mountType} arrowhead seated true! Now click each fletch feather to bind with sinew.`
                  );
                }}
              >
                {a.headMounted ? 'Arrowhead Seated ✓' : '1. Heat Pitch & Seat Arrowhead'}
              </button>
              <button
                id="btn-bind-all-fletch"
                className="btn btn-sm"
                disabled={!a.headMounted}
                onClick={() => {
                  const nextSeating = a.fletchingSeating.map(() => 100);
                  dispatch({
                    type: 'UPDATE_ARROW',
                    patch: { fletchingSeating: nextSeating, fitQuality: 100 },
                  });
                  smithyAudio.playSwish();
                  setFeedback('All fletching feathers glued and sinew-whipped cleanly!');
                }}
              >
                <Feather size={14} /> Bind All Fletching Flush
              </button>
            </div>
          </div>

          <div className="metric-row">
            <span>Aerodynamic Flight Stability</span>
            <span className="metric-mono">{a.flightStability}/100</span>
          </div>
          <div className="bar-track">
            <div
              className={`bar-fill ${a.flightStability >= 80 ? 'good' : a.flightStability >= 60 ? 'ember' : 'danger'}`}
              style={{ width: `${a.flightStability}%` }}
            />
          </div>

          <div className="metric-row">
            <span>Assembly &amp; Binding Security</span>
            <span className="metric-mono">{a.fitQuality}% (need 80%+)</span>
          </div>
          <div className="bar-track">
            <div
              className={`bar-fill ${a.fitQuality >= 80 ? 'good' : 'ember'}`}
              style={{ width: `${a.fitQuality}%` }}
            />
          </div>

          <div className="status-banner">{feedback}</div>
        </div>

        {/* Right: Shaft, Mount & Fletching Configurator */}
        <div className="surface-panel">
          <div className="panel-section-title">
            <span>Head Attachment</span>
            <Target size={15} />
          </div>
          <div className="option-grid" style={{ marginBottom: '0.9rem' }}>
            {(
              [
                { id: 'socket', title: 'Tapered Socket', meta: '+3g nose weight · Boosts FOC' },
                { id: 'tanged', title: 'Inserted Tang', meta: 'Lighter joint · Needs sinew wrap' },
              ] as Array<{ id: ArrowMountType; title: string; meta: string }>
            ).map((m) => (
              <button
                key={m.id}
                id={`mount-${m.id}`}
                className={`option-tile ${a.mountType === m.id ? 'selected' : ''}`}
                onClick={() => dispatch({ type: 'UPDATE_ARROW', patch: { mountType: m.id } })}
              >
                <div className="option-tile-title">{m.title}</div>
                <div className="option-tile-meta">{m.meta}</div>
              </button>
            ))}
          </div>

          <div className="panel-section-title">
            <span>Shaft Material</span>
          </div>
          <div className="option-grid" style={{ marginBottom: '0.9rem' }}>
            {Object.values(SHAFT_MATERIALS).map((s) => (
              <button
                key={s.id}
                id={`shaft-${s.id}`}
                className={`option-tile ${a.shaftMaterial === s.id ? 'selected' : ''}`}
                onClick={() =>
                  dispatch({ type: 'UPDATE_ARROW', patch: { shaftMaterial: s.id as ShaftMaterialId } })
                }
              >
                <div className="option-tile-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ width: 10, height: 10, borderRadius: 2, background: s.colorHex }} />
                  {s.name}
                </div>
                <div className="option-tile-meta">
                  {s.massAt760MmGrams}g · Spine {s.spineStiffness}
                </div>
              </button>
            ))}
          </div>

          <div className="control-group">
            <div className="control-label">
              <span>Shaft Length</span>
              <span className="metric-mono">
                {a.shaftLengthMm} mm ({(a.shaftLengthMm / 25.4).toFixed(1)}&quot;)
              </span>
            </div>
            <input
              id="slider-shaft-length"
              type="range"
              min={680}
              max={860}
              step={10}
              value={a.shaftLengthMm}
              onChange={(e) =>
                dispatch({
                  type: 'UPDATE_ARROW',
                  patch: { shaftLengthMm: Number(e.target.value) },
                })
              }
            />
          </div>

          <div className="divider" />

          <div className="panel-section-title">
            <span>Fletching Material &amp; Spin</span>
            <Wind size={15} />
          </div>
          <div className="option-grid" style={{ marginBottom: '0.75rem' }}>
            {Object.values(FLETCHING_MATERIALS).map((f) => (
              <button
                key={f.id}
                id={`fletch-mat-${f.id}`}
                className={`option-tile ${a.fletchingMaterial === f.id ? 'selected' : ''}`}
                onClick={() =>
                  dispatch({
                    type: 'UPDATE_ARROW',
                    patch: { fletchingMaterial: f.id as FletchingMaterialId },
                  })
                }
              >
                <div className="option-tile-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ width: 10, height: 10, borderRadius: 2, background: f.colorHex }} />
                  {f.name}
                </div>
                <div className="option-tile-meta">{f.summary}</div>
              </button>
            ))}
          </div>

          <div className="stack-row" style={{ marginBottom: '0.75rem' }}>
            {(
              [
                { id: 'straight', label: 'Straight' },
                { id: 'offset', label: '2° Offset' },
                { id: 'helical', label: 'Helical Twist' },
              ] as Array<{ id: FletchingStyle; label: string }>
            ).map((st) => (
              <button
                key={st.id}
                id={`fletch-style-${st.id}`}
                className={`btn btn-sm ${a.fletchingStyle === st.id ? 'btn-primary' : ''}`}
                onClick={() => dispatch({ type: 'UPDATE_ARROW', patch: { fletchingStyle: st.id } })}
              >
                {st.label}
              </button>
            ))}
          </div>

          <div className="stack-row" style={{ marginBottom: '0.85rem' }}>
            <button
              id="btn-fletch-3"
              className={`btn btn-sm ${a.fletchingCount === 3 ? 'btn-brass' : ''}`}
              onClick={() => dispatch({ type: 'UPDATE_ARROW', patch: { fletchingCount: 3 } })}
            >
              3-Fletch (Faster)
            </button>
            <button
              id="btn-fletch-4"
              className={`btn btn-sm ${a.fletchingCount === 4 ? 'btn-brass' : ''}`}
              onClick={() => dispatch({ type: 'UPDATE_ARROW', patch: { fletchingCount: 4 } })}
            >
              4-Fletch (Max Steering)
            </button>
          </div>

          <div className="hint-list">
            <div className="hint-item tip">
              <div className="hint-title">
                {isBroadhead ? 'Broadhead Planing & FOC' : 'Bodkin Velocity & Penetration'}
              </div>
              <div className="hint-detail">
                {isBroadhead
                  ? 'Wide broadheads catch crosswinds and plane like wings—pair 11–16% FOC with Helical or Offset turkey feathers to spin-stabilize them.'
                  : 'Slender bodkins have low wind drag—8–13% FOC with Offset or Straight goose feathers keeps velocity high for armor punch.'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
