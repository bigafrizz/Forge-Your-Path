import React, { useState } from 'react';
import { ArrowRight, Hammer, Scale } from 'lucide-react';
import { ARCHETYPES, GUARD_MATERIALS, HANDLE_MATERIALS } from '../../engine/alloys';
import { buildSilhouetteSvgPath, designToSilhouette } from '../../engine/design';
import { smithyAudio } from '../../engine/sound';
import { useCraft } from '../../engine/store';
import type { GuardMaterialId, HandleMaterialId, TangType } from '../../engine/types';

export const Stage8Handle: React.FC = () => {
  const { state, dispatch } = useCraft();
  const h = state.handle;
  const arch = ARCHETYPES[state.metallurgy.archetypeId];
  const guardSpec = GUARD_MATERIALS[h.guardMaterial];
  const handleSpec = HANDLE_MATERIALS[h.handleMaterial];
  const sil = designToSilhouette(state.design);
  const bladePath = buildSilhouetteSvgPath(sil.top, sil.bottom, 360, 64, 0.2);
  const [feedback, setFeedback] = useState(
    'Choose tang architecture, guard, and handle scales, apply 2-part epoxy, then tap each brass pin to peen and seat it flush.'
  );

  const handleSeatPin = (idx: number) => {
    if (!h.epoxyApplied) {
      setFeedback('Apply 2-part structural epoxy to the tang before seating pins!');
      return;
    }
    const nextPins = h.pinSeating.map((val, i) => (i === idx ? Math.min(100, val + 34) : val));
    const avgPin = nextPins.reduce((a, b) => a + b, 0) / nextPins.length;
    const fitQuality = Math.round(avgPin * 0.8 + (h.epoxyApplied ? 20 : 0));

    dispatch({
      type: 'UPDATE_HANDLE',
      patch: { pinSeating: nextPins, fitQuality },
    });
    smithyAudio.playHammerClang(false);
    setFeedback(
      nextPins[idx] >= 100
        ? `Pin #${idx + 1} peened flush with zero gap!`
        : `Tapped Pin #${idx + 1} deeper (${nextPins[idx]}%).`
    );
  };

  const pobDiff = Math.abs(h.balancePointMm - arch.idealBalanceMm);
  const canAdvance = h.epoxyApplied && h.fitQuality >= 80;

  return (
    <div>
      <div className="stage-header-bar">
        <div>
          <h2 className="stage-heading">Stage 8 — Handle Design &amp; Joining</h2>
          <p className="stage-desc">
            Select tang construction, guard/bolster, and handle material to dial in total weight and Point of Balance,
            then bond with epoxy and peen the pins flush.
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
        {/* Left: Interactive Handle & Pin Assembly */}
        <div className="surface-panel">
          <div className="panel-section-title">
            <span>Tang, Guard &amp; Pin Assembly Jig</span>
            <span className="metric-mono">Click Pins to Peen Flush</span>
          </div>

          <div
            style={{
              background: '#13110f',
              border: '1px solid var(--border-iron-strong)',
              borderRadius: 'var(--radius-md)',
              padding: '2.2rem 1.25rem',
              marginBottom: '1rem',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '1.25rem',
            }}
          >
            {/* Visual Weapon Assembly */}
            <div style={{ display: 'flex', alignItems: 'center', width: '100%', maxWidth: 580, position: 'relative' }}>
              {/* Pommel */}
              <div
                style={{
                  width: 18,
                  height: 44,
                  borderRadius: '8px 2px 2px 8px',
                  background: `linear-gradient(180deg, ${guardSpec.accentHex}, ${guardSpec.colorHex})`,
                  border: '1px solid rgba(255,255,255,0.2)',
                }}
              />
              {/* Handle Scales */}
              <div
                style={{
                  width: 175,
                  height: 38,
                  background: `repeating-linear-gradient(8deg, ${handleSpec.colorHex}, ${handleSpec.colorHex} 10px, ${handleSpec.grainHex} 10px, ${handleSpec.grainHex} 16px)`,
                  borderTop: h.tangType === 'full' ? '3px solid #9aa2ac' : '1px solid rgba(255,255,255,0.18)',
                  borderBottom: h.tangType === 'full' ? '3px solid #9aa2ac' : '1px solid rgba(255,255,255,0.18)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-evenly',
                  position: 'relative',
                }}
              >
                {h.pinSeating.map((seated, idx) => (
                  <button
                    key={idx}
                    id={`pin-btn-${idx}`}
                    title={`Tap Pin #${idx + 1} (${seated}%)`}
                    onClick={() => handleSeatPin(idx)}
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: '50%',
                      border: seated >= 100 ? '2px solid #f2d9a8' : '2px dashed #ffae42',
                      background: seated >= 100 ? guardSpec.accentHex : 'rgba(220,165,70,0.25)',
                      cursor: 'pointer',
                      transform: `scale(${0.85 + (seated / 100) * 0.2})`,
                      transition: 'transform 140ms ease, background 140ms ease',
                    }}
                  />
                ))}
              </div>
              {/* Guard / Bolster */}
              <div
                style={{
                  width: 16,
                  height: state.metallurgy.archetypeId === 'longsword' || state.metallurgy.archetypeId === 'shortsword' ? 88 : 54,
                  borderRadius: 4,
                  background: `linear-gradient(180deg, ${guardSpec.accentHex}, ${guardSpec.colorHex})`,
                  border: '1px solid rgba(255,255,255,0.25)',
                }}
              />
              {/* Blade */}
              <svg
                viewBox="0 0 360 64"
                preserveAspectRatio="none"
                style={{ flex: 1, height: 48, overflow: 'visible' }}
                aria-label="Forged blade silhouette preview"
              >
                <defs>
                  <linearGradient id="stage8-blade-grad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#b8c0c9" />
                    <stop offset="50%" stopColor="#7d858f" />
                    <stop offset="100%" stopColor="#525860" />
                  </linearGradient>
                </defs>
                <path
                  d={bladePath}
                  fill="url(#stage8-blade-grad)"
                  stroke="rgba(255,255,255,0.28)"
                  strokeWidth="1.2"
                />
              </svg>
            </div>

            {/* Balance Point Indicator */}
            <div style={{ width: '100%', maxWidth: 580 }}>
              <div className="metric-row">
                <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Scale size={14} /> Point of Balance (Forward of Guard)
                </span>
                <span className="metric-mono">
                  {h.balancePointMm} mm (Ideal: ~{arch.idealBalanceMm} mm) · Total {h.totalWeightGrams} g
                </span>
              </div>
              <div className="bar-track">
                <div
                  className={`bar-fill ${pobDiff <= 25 ? 'good' : 'ember'}`}
                  style={{ width: `${Math.min(100, Math.max(8, (h.balancePointMm / 180) * 100))}%` }}
                />
              </div>
            </div>

            <div className="stack-row">
              <button
                id="btn-apply-epoxy"
                className={`btn ${h.epoxyApplied ? 'btn-brass' : 'btn-primary'}`}
                onClick={() => {
                  dispatch({
                    type: 'UPDATE_HANDLE',
                    patch: { epoxyApplied: true, fitQuality: Math.max(20, h.fitQuality) },
                  });
                  setFeedback('2-part structural epoxy applied to tang and guard shoulder. Now click each pin to peen it flush!');
                }}
              >
                {h.epoxyApplied ? 'Epoxy Bond Applied ✓' : '1. Apply 2-Part Epoxy'}
              </button>
              <button
                id="btn-peen-all"
                className="btn btn-sm"
                disabled={!h.epoxyApplied}
                onClick={() => {
                  const nextPins = h.pinSeating.map(() => 100);
                  dispatch({ type: 'UPDATE_HANDLE', patch: { pinSeating: nextPins, fitQuality: 100 } });
                  smithyAudio.playHammerClang(false);
                  setFeedback('All pins peened flush and clamped tight!');
                }}
              >
                <Hammer size={14} /> Peen All Pins Flush
              </button>
            </div>
          </div>

          <div className="metric-row">
            <span>Handle Fit &amp; Pin Security</span>
            <span className="metric-mono">{h.fitQuality}% (need 80%+)</span>
          </div>
          <div className="bar-track">
            <div className={`bar-fill ${h.fitQuality >= 80 ? 'good' : 'ember'}`} style={{ width: `${h.fitQuality}%` }} />
          </div>

          <div className="status-banner">{feedback}</div>
        </div>

        {/* Right: Tang, Guard & Scale Material Selectors */}
        <div className="surface-panel">
          <div className="panel-section-title">
            <span>Tang Construction</span>
          </div>
          <div className="option-grid" style={{ marginBottom: '0.95rem' }}>
            {(
              [
                { id: 'full', title: 'Full Tang', meta: 'Heavier, rugged, shifts PoB back' },
                { id: 'hidden', title: 'Hidden Tang', meta: 'Lighter, agile, classic sword fit' },
              ] as Array<{ id: TangType; title: string; meta: string }>
            ).map((t) => (
              <button
                key={t.id}
                className={`option-tile ${h.tangType === t.id ? 'selected' : ''}`}
                onClick={() => dispatch({ type: 'UPDATE_HANDLE', patch: { tangType: t.id } })}
              >
                <div className="option-tile-title">{t.title}</div>
                <div className="option-tile-meta">{t.meta}</div>
              </button>
            ))}
          </div>

          <div className="panel-section-title">
            <span>Guard / Bolster Material</span>
          </div>
          <div className="option-grid" style={{ marginBottom: '0.95rem' }}>
            {Object.values(GUARD_MATERIALS).map((g) => (
              <button
                key={g.id}
                className={`option-tile ${h.guardMaterial === g.id ? 'selected' : ''}`}
                onClick={() =>
                  dispatch({ type: 'UPDATE_HANDLE', patch: { guardMaterial: g.id as GuardMaterialId } })
                }
              >
                <div className="option-tile-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ width: 10, height: 10, borderRadius: 2, background: g.colorHex }} />
                  {g.name}
                </div>
                <div className="option-tile-meta">{g.massGrams}g</div>
              </button>
            ))}
          </div>

          <div className="panel-section-title">
            <span>Handle Scales / Grip</span>
          </div>
          <div className="option-grid">
            {Object.values(HANDLE_MATERIALS).map((m) => (
              <button
                key={m.id}
                className={`option-tile ${h.handleMaterial === m.id ? 'selected' : ''}`}
                onClick={() =>
                  dispatch({ type: 'UPDATE_HANDLE', patch: { handleMaterial: m.id as HandleMaterialId } })
                }
              >
                <div className="option-tile-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ width: 10, height: 10, borderRadius: 2, background: m.colorHex }} />
                  {m.name}
                </div>
                <div className="option-tile-meta">
                  {m.massGrams}g · Grip {m.gripScore}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
