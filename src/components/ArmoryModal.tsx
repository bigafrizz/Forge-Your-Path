import React from 'react';
import { Trash2, X } from 'lucide-react';
import {
  ARCHETYPES,
  FLETCHING_MATERIALS,
  getConstructionLabel,
  SHAFT_MATERIALS,
} from '../engine/alloys';
import { buildSilhouetteSvgPath } from '../engine/design';
import { useCraft } from '../engine/store';

export const ArmoryModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { armory, deleteFromArmory } = useCraft();

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-label="Local Armory Gallery"
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
          <div>
            <h2 className="stage-heading" style={{ fontSize: '1.25rem' }}>
              Local Armory Gallery
            </h2>
            <p className="stage-desc" style={{ fontSize: '0.82rem' }}>
              Compare metallurgical performance across your forged weapons ({armory.length} saved).
            </p>
          </div>
          <button className="btn btn-sm" onClick={onClose} aria-label="Close Armory">
            <X size={16} /> Close
          </button>
        </div>

        {armory.length === 0 ? (
          <div className="status-banner">
            No weapons archived yet. Complete all stages and save your weapon from the Proof-Testing Bench!
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
            {armory.map((item) => {
              const arch = ARCHETYPES[item.archetypeId];
              const arrow = item.arrowSpec;
              const sil = item.customSilhouette ?? {
                top: arch.silhouetteTop,
                bottom: arch.silhouetteBottom,
              };
              const miniPath = buildSilhouetteSvgPath(sil.top, sil.bottom, 88, 24, 0);
              return (
                <div
                  key={item.id}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '56px 96px 1fr auto',
                    gap: '0.85rem',
                    alignItems: 'center',
                    padding: '0.85rem',
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--bg-inset)',
                    border: '1px solid var(--border-iron)',
                  }}
                >
                  <div className="grade-badge" style={{ width: 52, height: 52, fontSize: '1.35rem' }}>
                    {item.report.grade}
                  </div>
                  <svg
                    viewBox="0 0 88 24"
                    width={88}
                    height={24}
                    aria-label={`${item.name} silhouette`}
                    style={{
                      background: 'rgba(20, 24, 30, 0.7)',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border-iron)',
                      padding: '2px',
                    }}
                  >
                    <path
                      d={miniPath}
                      fill="rgba(186, 196, 208, 0.72)"
                      stroke="rgba(255, 245, 225, 0.45)"
                      strokeWidth="1"
                    />
                  </svg>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.98rem' }}>
                      {item.name}{' '}
                      <span style={{ color: 'var(--text-muted)', fontWeight: 400, fontSize: '0.78rem' }}>
                        · {arch.name} · {item.createdAt}
                      </span>
                    </div>
                    <div className="metric-mono" style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                      {getConstructionLabel(item.construction)} ({item.coreAlloy}
                      {item.construction !== 'mono' ? `/${item.secondaryAlloy}` : ''} · {item.totalLayers}L) ·{' '}
                      {item.report.hrc} HRC · Tough {item.report.toughness} · Edge {item.report.edgeRetention} · Score{' '}
                      {item.report.overallScore}
                    </div>
                    {arrow && (
                      <div className="metric-mono" style={{ fontSize: '0.72rem', color: 'var(--brass)', marginTop: 3 }}>
                        {SHAFT_MATERIALS[arrow.shaftMaterial].name} · {arrow.fletchingCount}x{' '}
                        {arrow.fletchingStyle} {FLETCHING_MATERIALS[arrow.fletchingMaterial].name} ·{' '}
                        {arrow.focPercent}% FOC · {arrow.totalWeightGrams}g ({Math.round(arrow.totalWeightGrams * 15.432)} gr)
                      </div>
                    )}
                  </div>
                  <button
                    className="btn btn-sm btn-danger"
                    onClick={() => deleteFromArmory(item.id)}
                    title="Delete from Armory"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
