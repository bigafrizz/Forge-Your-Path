import React from 'react';
import { Trash2, X } from 'lucide-react';
import { ARCHETYPES, getConstructionLabel } from '../engine/alloys';
import { useCraft } from '../engine/store';

export const ArmoryModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { armory, deleteFromArmory } = useCraft();

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
          <div>
            <h2 className="stage-heading" style={{ fontSize: '1.25rem' }}>
              Local Armory Gallery
            </h2>
            <p className="stage-desc" style={{ fontSize: '0.82rem' }}>
              Compare metallurgical performance across your forged blades ({armory.length} saved).
            </p>
          </div>
          <button className="btn btn-sm" onClick={onClose} aria-label="Close Armory">
            <X size={16} /> Close
          </button>
        </div>

        {armory.length === 0 ? (
          <div className="status-banner">
            No blades archived yet. Complete all 9 stages and save your weapon from the Proof-Testing Bench!
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
            {armory.map((item) => {
              const arch = ARCHETYPES[item.archetypeId];
              return (
                <div
                  key={item.id}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '64px 1fr auto',
                    gap: '0.9rem',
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
