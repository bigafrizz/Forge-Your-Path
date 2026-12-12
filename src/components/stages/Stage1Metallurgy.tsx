import React from 'react';
import { ArrowLeft, ArrowRight, Flame, Layers, ShieldAlert, Sparkles } from 'lucide-react';
import {
  ALLOY_LIST,
  ALLOYS,
  ARCHETYPES,
  computeCompositeAlloy,
  generateMetallurgicalHints,
} from '../../engine/alloys';
import { buildSilhouetteSvgPath, designToSilhouette } from '../../engine/design';
import { useCraft } from '../../engine/store';
import type { AlloyId, BilletConstruction } from '../../engine/types';

export const Stage1Metallurgy: React.FC = () => {
  const { state, dispatch } = useCraft();
  const cfg = state.metallurgy;
  const arch = ARCHETYPES[cfg.archetypeId];
  const composite = computeCompositeAlloy(cfg);
  const hints = generateMetallurgicalHints(cfg);
  const sil = designToSilhouette(state.design);
  const blueprintPath = buildSilhouetteSvgPath(sil.top, sil.bottom, 220, 48, 0);

  const renderLayerStack = () => {
    const coreColor = ALLOYS[cfg.coreAlloy].colorHex;
    const secColor = ALLOYS[cfg.secondaryAlloy].colorHex;

    if (cfg.construction === 'mono') {
      return [
        { label: ALLOYS[cfg.coreAlloy].shortLabel, color: coreColor, height: 64 },
      ];
    }
    if (cfg.construction === 'san_mai') {
      return [
        { label: `${ALLOYS[cfg.secondaryAlloy].shortLabel} Jacket`, color: secColor, height: 22 },
        { label: `${ALLOYS[cfg.coreAlloy].shortLabel} Core`, color: coreColor, height: 24 },
        { label: `${ALLOYS[cfg.secondaryAlloy].shortLabel} Jacket`, color: secColor, height: 22 },
      ];
    }
    const layers = [];
    for (let i = 0; i < cfg.initialLayers; i++) {
      const isCore = i % 2 === 0;
      layers.push({
        label: isCore ? ALLOYS[cfg.coreAlloy].shortLabel : ALLOYS[cfg.secondaryAlloy].shortLabel,
        color: isCore ? coreColor : secColor,
        height: Math.max(6, Math.floor(84 / cfg.initialLayers)),
      });
    }
    return layers;
  };

  const stack = renderLayerStack();

  return (
    <div>
      <div className="stage-header-bar">
        <div>
          <h2 className="stage-heading">Stage 1B — Alloys, Additives &amp; Billet Layering</h2>
          <p className="stage-desc">
            Select steel stock, layering architecture, and forge additives matched to your{' '}
            {arch.name} blueprint. Metallurgical hints update live to guide hardness, flex, and edge
            retention trade-offs.
          </p>
        </div>
        <div className="stack-row">
          <button
            id="btn-stage1b-back"
            className="btn"
            onClick={() => dispatch({ type: 'GO_TO_STAGE', stage: 0 })}
          >
            <ArrowLeft size={16} /> Edit Blueprint
          </button>
          <button
            id="btn-stage1-next"
            className="btn btn-primary"
            onClick={() => dispatch({ type: 'GO_TO_STAGE', stage: 2 })}
          >
            Lock Billet &amp; Weld Handle <ArrowRight size={16} />
          </button>
        </div>
      </div>

      <div className="workbench-grid">
        {/* Left: Primary Configurator */}
        <div className="surface-panel">
          <div className="panel-section-title">
            <span>Locked Blueprint Summary</span>
            <span className="metric-mono">
              {state.design.isCustomized ? 'Custom Sketch' : 'Classic Template'}
            </span>
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.9rem',
              flexWrap: 'wrap',
              padding: '0.75rem 0.9rem',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-iron-strong)',
              background: 'var(--bg-inset)',
              marginBottom: '1.1rem',
            }}
          >
            <div>
              <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>{arch.name}</div>
              <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
                {arch.targetLengthMm.ideal}mm × {arch.targetWidthMm.ideal}mm · {arch.idealHrc.min}–{arch.idealHrc.max} HRC
              </div>
            </div>
            <svg
              viewBox="0 0 220 48"
              width={220}
              height={48}
              aria-label="Locked blueprint silhouette preview"
              style={{
                background: 'rgba(18, 36, 62, 0.45)',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid rgba(214, 174, 96, 0.25)',
                padding: '2px',
              }}
            >
              <path
                d={blueprintPath}
                fill="rgba(188, 198, 210, 0.36)"
                stroke="#ede6d6"
                strokeWidth="1.5"
              />
            </svg>
            <button
              className="btn btn-sm"
              onClick={() => dispatch({ type: 'GO_TO_STAGE', stage: 0 })}
            >
              Change Archetype / Sketch
            </button>
          </div>

          <div className="divider" />

          <div className="panel-section-title">
            <span>1. Billet Construction</span>
            <Layers size={15} />
          </div>
          <div className="option-grid" style={{ marginBottom: '1.1rem' }}>
            {(
              [
                { id: 'mono', title: 'Mono-Steel', meta: 'Single solid bar · No forge welding' },
                { id: 'san_mai', title: 'San Mai (3-Layer)', meta: 'Hard core + tough outer jacket' },
                { id: 'damascus', title: 'Damascus Stack', meta: 'Alternating layers · Foldable' },
              ] as Array<{ id: BilletConstruction; title: string; meta: string }>
            ).map((mode) => (
              <button
                key={mode.id}
                id={`construction-${mode.id}`}
                className={`option-tile ${cfg.construction === mode.id ? 'selected' : ''}`}
                onClick={() =>
                  dispatch({ type: 'UPDATE_METALLURGY', patch: { construction: mode.id } })
                }
              >
                <div className="option-tile-title">{mode.title}</div>
                <div className="option-tile-meta">{mode.meta}</div>
              </button>
            ))}
          </div>

          {cfg.construction === 'damascus' && (
            <div className="control-group">
              <div className="control-label">
                <span>Initial Stacked Billet Layers (Foldable in Stage 4)</span>
                <span className="metric-mono">{cfg.initialLayers} layers</span>
              </div>
              <input
                id="slider-initial-layers"
                type="range"
                min={5}
                max={15}
                step={2}
                value={cfg.initialLayers}
                onChange={(e) =>
                  dispatch({
                    type: 'UPDATE_METALLURGY',
                    patch: { initialLayers: Number(e.target.value) },
                  })
                }
              />
            </div>
          )}

          <div className="divider" />

          <div className="panel-section-title">
            <span>
              2. {cfg.construction === 'mono' ? 'Primary Blade Steel' : 'Core / Primary Steel'}
            </span>
          </div>
          <div className="option-grid" style={{ marginBottom: '1rem' }}>
            {ALLOY_LIST.map((alloy) => (
              <button
                key={alloy.id}
                id={`core-alloy-${alloy.id}`}
                className={`option-tile ${cfg.coreAlloy === alloy.id ? 'selected' : ''}`}
                onClick={() =>
                  dispatch({
                    type: 'UPDATE_METALLURGY',
                    patch: { coreAlloy: alloy.id as AlloyId },
                  })
                }
              >
                <div className="option-tile-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 2,
                      background: alloy.colorHex,
                      border: '1px solid rgba(255,255,255,0.25)',
                    }}
                  />
                  {alloy.shortLabel}
                </div>
                <div className="option-tile-meta">
                  {alloy.carbonPct}% C · Max {alloy.maxHrc} HRC
                </div>
              </button>
            ))}
          </div>

          {cfg.construction !== 'mono' && (
            <>
              <div className="panel-section-title">
                <span>
                  3. {cfg.construction === 'san_mai' ? 'Outer Cladding Steel' : 'Alternating Partner Steel'}
                </span>
              </div>
              <div className="option-grid" style={{ marginBottom: '1rem' }}>
                {ALLOY_LIST.map((alloy) => (
                  <button
                    key={alloy.id}
                    id={`sec-alloy-${alloy.id}`}
                    className={`option-tile ${cfg.secondaryAlloy === alloy.id ? 'selected' : ''}`}
                    onClick={() =>
                      dispatch({
                        type: 'UPDATE_METALLURGY',
                        patch: { secondaryAlloy: alloy.id as AlloyId },
                      })
                    }
                  >
                    <div className="option-tile-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span
                        style={{
                          width: 10,
                          height: 10,
                          borderRadius: 2,
                          background: alloy.colorHex,
                          border: '1px solid rgba(255,255,255,0.25)',
                        }}
                      />
                      {alloy.shortLabel}
                    </div>
                    <div className="option-tile-meta">
                      {alloy.nickelPct > 0 ? `${alloy.nickelPct}% Ni · Bright` : `${alloy.carbonPct}% C · Tough ${alloy.toughness}`}
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}

          <div className="divider" />

          <div className="panel-section-title">
            <span>Forge Additives &amp; Flux</span>
            <Flame size={15} />
          </div>
          <label className="checkbox-row" htmlFor="chk-borax">
            <input
              id="chk-borax"
              type="checkbox"
              checked={cfg.useBoraxFlux}
              onChange={(e) =>
                dispatch({ type: 'UPDATE_METALLURGY', patch: { useBoraxFlux: e.target.checked } })
              }
            />
            <div>
              <div style={{ fontWeight: 600, fontSize: '0.86rem' }}>Anhydrous Borax Flux</div>
              <div style={{ fontSize: '0.77rem', color: 'var(--text-secondary)' }}>
                Liquefies at ~740°C to seal oxygen out of billet seams during forge welding. Essential for San Mai and Damascus.
              </div>
            </div>
          </label>
          <label className="checkbox-row" htmlFor="chk-antiscale">
            <input
              id="chk-antiscale"
              type="checkbox"
              checked={cfg.useAntiScale}
              onChange={(e) =>
                dispatch({ type: 'UPDATE_METALLURGY', patch: { useAntiScale: e.target.checked } })
              }
            />
            <div>
              <div style={{ fontWeight: 600, fontSize: '0.86rem' }}>Anti-Scale Surface Coat</div>
              <div style={{ fontSize: '0.77rem', color: 'var(--text-secondary)' }}>
                Cuts surface decarburization in half during prolonged high-heat soaks.
              </div>
            </div>
          </label>
        </div>

        {/* Right: Billet Preview, Composite Stats & Contextual Hints */}
        <div className="surface-panel">
          <div className="panel-section-title">
            <span>Billet Cross-Section Preview</span>
            <span className="metric-mono">{cfg.initialLayers}L</span>
          </div>

          <div
            style={{
              background: 'var(--bg-inset)',
              border: '1px solid var(--border-iron-strong)',
              borderRadius: 'var(--radius-md)',
              padding: '1.1rem',
              marginBottom: '1rem',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '0.6rem',
            }}
          >
            <div
              style={{
                width: '100%',
                maxWidth: 240,
                display: 'flex',
                flexDirection: 'column',
                gap: cfg.construction === 'mono' ? 0 : 2,
                border: '1px solid rgba(255,255,255,0.2)',
                borderRadius: 4,
                overflow: 'hidden',
              }}
            >
              {stack.map((layer, idx) => (
                <div
                  key={idx}
                  style={{
                    height: layer.height,
                    background: `linear-gradient(90deg, ${layer.color}, ${layer.color}dd 55%, ${layer.color})`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '0.68rem',
                    fontFamily: 'var(--font-mono)',
                    color: '#fff',
                    textShadow: '0 1px 2px rgba(0,0,0,0.85)',
                  }}
                >
                  {stack.length <= 5 ? layer.label : ''}
                </div>
              ))}
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', textAlign: 'center' }}>
              {arch.description}
            </div>
          </div>

          <div className="panel-section-title">
            <span>Predicted Billet Metallurgy</span>
            <Sparkles size={14} />
          </div>

          <div className="metric-row">
            <span>Max Hardness Potential</span>
            <span className="metric-mono">{composite.maxHrc} HRC</span>
          </div>
          <div className="bar-track">
            <div className="bar-fill ember" style={{ width: `${(composite.maxHrc / 68) * 100}%` }} />
          </div>

          <div className="metric-row">
            <span>Edge Retention</span>
            <span className="metric-mono">{composite.edgeRetention}/100</span>
          </div>
          <div className="bar-track">
            <div className="bar-fill" style={{ width: `${composite.edgeRetention}%` }} />
          </div>

          <div className="metric-row">
            <span>Impact Toughness</span>
            <span className="metric-mono">{composite.toughness}/100</span>
          </div>
          <div className="bar-track">
            <div className="bar-fill good" style={{ width: `${composite.toughness}%` }} />
          </div>

          <div className="metric-row">
            <span>Elastic Flexibility</span>
            <span className="metric-mono">{composite.flexibility}/100</span>
          </div>
          <div className="bar-track">
            <div className="bar-fill teal" style={{ width: `${composite.flexibility}%` }} />
          </div>

          <div className="metric-row" style={{ marginTop: '0.5rem', color: 'var(--text-secondary)' }}>
            <span>Critical Quench Temp</span>
            <span className="metric-mono">{composite.criticalTempC}°C</span>
          </div>
          {cfg.construction !== 'mono' && (
            <div className="metric-row" style={{ color: 'var(--text-secondary)' }}>
              <span>Forge-Weld Window</span>
              <span className="metric-mono">
                {composite.weldTempMinC}–{composite.weldTempMaxC}°C
              </span>
            </div>
          )}

          <div className="divider" />

          <div className="panel-section-title">
            <span>Smith&apos;s Metallurgical Hints</span>
            <ShieldAlert size={14} />
          </div>
          <div className="hint-list">
            {hints.map((hint, idx) => (
              <div key={idx} className={`hint-item ${hint.severity}`}>
                <div className="hint-title">{hint.title}</div>
                <div className="hint-detail">{hint.detail}</div>
              </div>
            ))}
            {hints.length === 0 && (
              <div className="hint-item good">
                <div className="hint-title">Balanced Setup</div>
                <div className="hint-detail">
                  Solid steel selection for a {arch.name}. Ready to weld the forge handle.
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
