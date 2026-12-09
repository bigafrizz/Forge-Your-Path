import React, { useState } from 'react';
import {
  Archive,
  Flame,
  RotateCcw,
  Thermometer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCraft } from '../engine/store';
import type { StageId } from '../engine/types';
import { ArmoryModal } from './ArmoryModal';
import { ProofBench } from './ProofBench';
import { Stage1Metallurgy } from './stages/Stage1Metallurgy';
import { Stage2SpotWeld } from './stages/Stage2SpotWeld';
import { Stage3Forge } from './stages/Stage3Forge';
import { Stage4Forging } from './stages/Stage4Forging';
import { Stage5Shaping } from './stages/Stage5Shaping';
import { Stage6Hardening } from './stages/Stage6Hardening';
import { Stage7Sharpening } from './stages/Stage7Sharpening';
import { Stage8Handle } from './stages/Stage8Handle';
import { Stage9Polish } from './stages/Stage9Polish';

const STAGES: Array<{ id: StageId; short: string }> = [
  { id: 1, short: 'Alloys & Layers' },
  { id: 2, short: 'Spot Weld' },
  { id: 3, short: 'Forge Heat' },
  { id: 4, short: 'Anvil / Press' },
  { id: 5, short: 'Shaping' },
  { id: 6, short: 'Hardening' },
  { id: 7, short: 'Sharpening' },
  { id: 8, short: 'Handle' },
  { id: 9, short: 'Polish & Etch' },
  { id: 10, short: 'Proof Bench' },
];

export const WorkshopShell: React.FC = () => {
  const { state, dispatch, armory } = useCraft();
  const [armoryOpen, setArmoryOpen] = useState(false);

  const renderStage = () => {
    switch (state.stage) {
      case 1:
        return <Stage1Metallurgy />;
      case 2:
        return <Stage2SpotWeld />;
      case 3:
        return <Stage3Forge />;
      case 4:
        return <Stage4Forging />;
      case 5:
        return <Stage5Shaping />;
      case 6:
        return <Stage6Hardening />;
      case 7:
        return <Stage7Sharpening />;
      case 8:
        return <Stage8Handle />;
      case 9:
        return <Stage9Polish />;
      case 10:
        return <ProofBench onOpenArmory={() => setArmoryOpen(true)} />;
    }
  };

  return (
    <div className="smithy-shell">
      <header className="smithy-header">
        <div className="brand-group">
          <div className="brand-mark">
            <Flame size={19} />
          </div>
          <div>
            <h1 className="brand-title">Forge Your Path</h1>
            <div className="brand-sub">Realistic Bladesmithing Simulation</div>
          </div>
        </div>

        <div className="header-actions">
          <button
            id="btn-toggle-pyrometer"
            className={`btn btn-sm ${state.showPyrometer ? 'btn-brass' : ''}`}
            onClick={() => dispatch({ type: 'TOGGLE_PYROMETER' })}
            title="Toggle numeric pyrometer readout vs purely by-eye glow color"
          >
            <Thermometer size={14} /> Pyrometer: {state.showPyrometer ? 'ON' : 'OFF'}
          </button>
          <button
            id="btn-toggle-sound"
            className="btn btn-sm"
            onClick={() => dispatch({ type: 'TOGGLE_SOUND' })}
            title="Toggle workshop audio"
          >
            {state.soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
          </button>
          {state.checkpoints[state.stage] && state.stage > 1 && state.stage < 10 && (
            <button
              id="btn-retry-stage"
              className="btn btn-sm"
              onClick={() => dispatch({ type: 'RETRY_CURRENT_STAGE' })}
              title="Reset current stage back to its entry checkpoint"
            >
              <RotateCcw size={14} /> Retry Stage
            </button>
          )}
          <button
            id="btn-open-armory"
            className="btn btn-sm btn-brass"
            onClick={() => setArmoryOpen(true)}
          >
            <Archive size={14} /> Armory ({armory.length})
          </button>
        </div>
      </header>

      <nav className="stage-rail" aria-label="Crafting stages">
        {STAGES.map((st) => {
          const unlocked = st.id <= state.highestStageReached;
          const active = state.stage === st.id;
          const completed = st.id < state.highestStageReached;
          return (
            <button
              key={st.id}
              id={`stage-nav-${st.id}`}
              className={`stage-step ${active ? 'active' : ''} ${completed ? 'completed' : ''}`}
              disabled={!unlocked}
              onClick={() => dispatch({ type: 'GO_TO_STAGE', stage: st.id, saveCheckpoint: false })}
            >
              <span className="stage-num">{st.id === 10 ? '★' : st.id}</span>
              <span>{st.short}</span>
            </button>
          );
        })}
      </nav>

      <main className="workbench-main">{renderStage()}</main>

      {armoryOpen && <ArmoryModal onClose={() => setArmoryOpen(false)} />}
    </div>
  );
};
