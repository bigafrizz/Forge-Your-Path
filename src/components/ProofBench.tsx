import React, { useState } from 'react';
import { Award, CheckCircle2, Hammer, PlusCircle, Save, Scissors, ShieldAlert, Waves } from 'lucide-react';
import { ARCHETYPES, getConstructionLabel, isArrowArchetype } from '../engine/alloys';
import { designToSilhouette } from '../engine/design';
import { computeCraftReport, evaluateProofTests } from '../engine/grading';
import { smithyAudio } from '../engine/sound';
import { useCraft } from '../engine/store';
import type { ArmoryEntry } from '../engine/types';

export const ProofBench: React.FC<{ onOpenArmory: () => void }> = ({ onOpenArmory }) => {
  const { state, dispatch, saveToArmory } = useCraft();
  const [savedNotice, setSavedNotice] = useState(false);

  const arch = ARCHETYPES[state.metallurgy.archetypeId];
  const isArrow = isArrowArchetype(state.metallurgy.archetypeId);
  const report = computeCraftReport(state);
  const outcomes = evaluateProofTests(state, report);
  const pt = state.proofTests;

  const handleSave = () => {
    const entry: ArmoryEntry = {
      id: `blade_${Date.now()}`,
      name: state.weaponName.trim() || `${arch.name} #${Math.floor(Math.random() * 900 + 100)}`,
      createdAt: new Date().toLocaleDateString(),
      archetypeId: state.metallurgy.archetypeId,
      construction: state.metallurgy.construction,
      coreAlloy: state.metallurgy.coreAlloy,
      secondaryAlloy: state.metallurgy.secondaryAlloy,
      totalLayers: state.totalLayers,
      finishLevel: state.polish.finishLevel,
      acidEtched: state.polish.acidEtched,
      hamonVisibility: state.heatTreat.hamonVisibility,
      guardMaterial: state.handle.guardMaterial,
      handleMaterial: state.handle.handleMaterial,
      customSilhouette: designToSilhouette(state.design),
      arrowSpec: isArrow
        ? {
            shaftMaterial: state.arrow.shaftMaterial,
            fletchingMaterial: state.arrow.fletchingMaterial,
            fletchingStyle: state.arrow.fletchingStyle,
            fletchingCount: state.arrow.fletchingCount,
            focPercent: state.arrow.focPercent,
            totalWeightGrams: state.arrow.totalWeightGrams,
          }
        : undefined,
      report,
    };
    saveToArmory(entry);
    setSavedNotice(true);
  };

  return (
    <div>
      <div className="stage-header-bar">
        <div>
          <h2 className="stage-heading">Proof-Testing Bench &amp; Metallurgical Report Card</h2>
          <p className="stage-desc">
            Inspect the final metallurgy of your {getConstructionLabel(state.metallurgy.construction)} {arch.name},
            subject it to real-world bench tests, and archive it in your Armory.
          </p>
        </div>
        <div className="stack-row">
          <button
            id="btn-forge-new"
            className="btn"
            onClick={() => dispatch({ type: 'RESET_ALL' })}
          >
            <PlusCircle size={15} /> Forge New Weapon
          </button>
          <button className="btn btn-brass" onClick={onOpenArmory}>
            View Armory
          </button>
        </div>
      </div>

      <div className="workbench-grid">
        {/* Left: Proof-Testing Bench & Diagnostics */}
        <div className="surface-panel">
          <div className="panel-section-title">
            <span>Interactive Proof-Testing Bench</span>
            <Award size={15} />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '1.1rem' }}>
            {/* Flex / Spine Test */}
            <div
              style={{
                padding: '0.85rem',
                borderRadius: 'var(--radius-md)',
                background: 'var(--bg-inset)',
                border: '1px solid var(--border-iron)',
              }}
            >
              <div className="metric-row">
                <strong style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Waves size={15} />{' '}
                  {isArrow ? "Launch Spine & Archer's Paradox Flex Test" : 'Lateral Flex & Spring-Back Test'}
                </strong>
                <button
                  id="btn-test-flex"
                  className="btn btn-sm btn-brass"
                  onClick={() => {
                    smithyAudio.playSwish();
                    dispatch({
                      type: 'UPDATE_PROOF_TESTS',
                      patch: {
                        flexTested: true,
                        flexPassed: outcomes.flexPassed,
                        flexNote: outcomes.flexNote,
                      },
                    });
                  }}
                >
                  {pt.flexTested
                    ? isArrow
                      ? 'Re-Run Spine Test'
                      : 'Re-Run Flex Test'
                    : isArrow
                      ? 'Run Spine Flex Test'
                      : 'Run Flex Test'}
                </button>
              </div>
              {pt.flexTested && (
                <div
                  className={`hint-item ${pt.flexPassed ? 'good' : 'warning'}`}
                  style={{ marginTop: '0.5rem' }}
                >
                  <div className="hint-title">
                    {pt.flexPassed ? 'PASSED — Clean Elastic Recovery' : 'FAILED — Spine / Joint Stress'}
                  </div>
                  <div className="hint-detail">{pt.flexNote}</div>
                </div>
              )}
            </div>

            {/* Cut / Flight & Penetration Test */}
            <div
              style={{
                padding: '0.85rem',
                borderRadius: 'var(--radius-md)',
                background: 'var(--bg-inset)',
                border: '1px solid var(--border-iron)',
              }}
            >
              <div className="metric-row">
                <strong style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Scissors size={15} />{' '}
                  {isArrow ? '40-Yard Flight & Target Penetration Test' : 'Tatami & Hemp Rope Cut Test'}
                </strong>
                <button
                  id="btn-test-cut"
                  className="btn btn-sm btn-brass"
                  onClick={() => {
                    smithyAudio.playSwish();
                    dispatch({
                      type: 'UPDATE_PROOF_TESTS',
                      patch: {
                        cutTested: true,
                        cutScore: outcomes.cutScore,
                        cutNote: outcomes.cutNote,
                      },
                    });
                  }}
                >
                  {pt.cutTested
                    ? isArrow
                      ? 'Re-Run Flight Test'
                      : 'Re-Run Cut Test'
                    : isArrow
                      ? 'Run Flight & Penetration Test'
                      : 'Run Cut Test'}
                </button>
              </div>
              {pt.cutTested && (
                <div
                  className={`hint-item ${pt.cutScore >= 70 ? 'good' : 'tip'}`}
                  style={{ marginTop: '0.5rem' }}
                >
                  <div className="hint-title">
                    {isArrow ? `Flight & Penetration: ${pt.cutScore}/100` : `Cut Performance: ${pt.cutScore}/100`}
                  </div>
                  <div className="hint-detail">{pt.cutNote}</div>
                </div>
              )}
            </div>

            {/* Impact Test */}
            <div
              style={{
                padding: '0.85rem',
                borderRadius: 'var(--radius-md)',
                background: 'var(--bg-inset)',
                border: '1px solid var(--border-iron)',
              }}
            >
              <div className="metric-row">
                <strong style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Hammer size={15} />{' '}
                  {isArrow ? 'Armor Plate & Hardwood Impact Test' : 'Hardwood & Antler Impact Shock Test'}
                </strong>
                <button
                  id="btn-test-impact"
                  className="btn btn-sm btn-brass"
                  onClick={() => {
                    smithyAudio.playHammerClang(false);
                    dispatch({
                      type: 'UPDATE_PROOF_TESTS',
                      patch: {
                        impactTested: true,
                        impactPassed: outcomes.impactPassed,
                        impactNote: outcomes.impactNote,
                      },
                    });
                  }}
                >
                  {pt.impactTested ? 'Re-Run Impact Test' : 'Run Impact Test'}
                </button>
              </div>
              {pt.impactTested && (
                <div
                  className={`hint-item ${pt.impactPassed ? 'good' : 'warning'}`}
                  style={{ marginTop: '0.5rem' }}
                >
                  <div className="hint-title">
                    {pt.impactPassed
                      ? isArrow
                        ? 'PASSED — Point & Binding Intact'
                        : 'PASSED — Edge & Welds Intact'
                      : 'ISSUE — Shock Stress Detected'}
                  </div>
                  <div className="hint-detail">{pt.impactNote}</div>
                </div>
              )}
            </div>
          </div>

          <div className="panel-section-title">
            <span>Metallurgical Diagnostics</span>
            <ShieldAlert size={14} />
          </div>
          <div className="hint-list">
            {report.diagnostics.map((d, idx) => (
              <div
                key={idx}
                className={`hint-item ${d.status === 'great' ? 'good' : d.status === 'issue' ? 'warning' : 'tip'}`}
              >
                <div className="hint-title">{d.label}</div>
                <div className="hint-detail">{d.detail}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Final Grade, Metrics & Save to Armory */}
        <div className="surface-panel">
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.1rem' }}>
            <div className="grade-badge">{report.grade}</div>
            <div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.1rem', fontWeight: 700 }}>
                Overall Score: {report.overallScore}/100
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                {state.metallurgy.coreAlloy}
                {state.metallurgy.construction !== 'mono' ? ` / ${state.metallurgy.secondaryAlloy}` : ''} ·{' '}
                {state.totalLayers}L · {report.hrc} HRC
                {isArrow ? ` · ${state.arrow.focPercent}% FOC · ${state.arrow.totalWeightGrams}g` : ''}
              </div>
            </div>
          </div>

          <div className="metric-row">
            <span>Rockwell Hardness</span>
            <span className="metric-mono">
              {report.hrc} HRC (Ideal {arch.idealHrc.min}–{arch.idealHrc.max})
            </span>
          </div>
          <div className="bar-track">
            <div className="bar-fill ember" style={{ width: `${Math.min(100, (report.hrc / 68) * 100)}%` }} />
          </div>

          <div className="metric-row">
            <span>Edge Retention</span>
            <span className="metric-mono">{report.edgeRetention}/100</span>
          </div>
          <div className="bar-track">
            <div className="bar-fill" style={{ width: `${report.edgeRetention}%` }} />
          </div>

          <div className="metric-row">
            <span>Toughness</span>
            <span className="metric-mono">{report.toughness}/100</span>
          </div>
          <div className="bar-track">
            <div className="bar-fill good" style={{ width: `${report.toughness}%` }} />
          </div>

          <div className="metric-row">
            <span>Flexibility</span>
            <span className="metric-mono">{report.flexibility}/100</span>
          </div>
          <div className="bar-track">
            <div className="bar-fill teal" style={{ width: `${report.flexibility}%` }} />
          </div>

          <div className="metric-row">
            <span>Weld &amp; Structural Integrity</span>
            <span className="metric-mono">{report.weldIntegrity}/100</span>
          </div>
          <div className="bar-track">
            <div className="bar-fill good" style={{ width: `${report.weldIntegrity}%` }} />
          </div>

          <div className="metric-row">
            <span>{isArrow ? 'Point & Edge Keenness' : 'Edge Keenness'}</span>
            <span className="metric-mono">{report.edgeKeenness}/100</span>
          </div>
          <div className="bar-track">
            <div className="bar-fill ember" style={{ width: `${report.edgeKeenness}%` }} />
          </div>

          <div className="metric-row">
            <span>{isArrow ? 'FOC Balance & Flight' : 'Balance & Ergonomics'}</span>
            <span className="metric-mono">{report.balanceScore}/100</span>
          </div>
          <div className="bar-track">
            <div className="bar-fill" style={{ width: `${report.balanceScore}%` }} />
          </div>

          <div className="metric-row">
            <span>Aesthetics &amp; Finish</span>
            <span className="metric-mono">{report.aesthetics}/100</span>
          </div>
          <div className="bar-track">
            <div className="bar-fill teal" style={{ width: `${report.aesthetics}%` }} />
          </div>

          <div className="divider" />

          <div className="control-group">
            <div className="control-label">
              <span>Name Your Weapon</span>
            </div>
            <input
              id="input-weapon-name"
              className="text-input"
              value={state.weaponName}
              onChange={(e) => {
                setSavedNotice(false);
                dispatch({ type: 'SET_WEAPON_NAME', name: e.target.value });
              }}
              placeholder={
                isArrow ? 'e.g., Agincourt Helical Broadhead' : 'e.g., Dawnbreaker Damascus Gladius'
              }
            />
          </div>

          <button id="btn-save-armory" className="btn btn-primary btn-block" onClick={handleSave}>
            {savedNotice ? (
              <>
                <CheckCircle2 size={15} /> Saved to Local Armory!
              </>
            ) : (
              <>
                <Save size={15} /> Save Weapon to Armory
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
