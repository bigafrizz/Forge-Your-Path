import React, { createContext, useContext, useEffect, useReducer, useState } from 'react';
import { ARCHETYPES } from './alloys';
import { createInitialSegments, createInitialSpotWelds, SEGMENT_COUNT } from './forging';
import { computeHandlePhysics } from './grading';
import { smithyAudio } from './sound';
import type {
  ArmoryEntry,
  CraftState,
  FailureEvent,
  HandleState,
  HeatTreatState,
  MetallurgyConfig,
  PolishState,
  ProofTestResults,
  ShapingState,
  SharpeningState,
  SpotWeldPoint,
  StageId,
} from './types';

const ARMORY_STORAGE_KEY = 'forge_your_path_armory_v1';

export function createInitialCraftState(): CraftState {
  const metallurgy: MetallurgyConfig = {
    archetypeId: 'shortsword',
    construction: 'damascus',
    coreAlloy: '1095',
    secondaryAlloy: '15N20',
    initialLayers: 9,
    useBoraxFlux: true,
    useAntiScale: false,
  };

  const segments = createInitialSegments(metallurgy);
  const arch = ARCHETYPES[metallurgy.archetypeId];

  const base: CraftState = {
    weaponName: 'Untitled Blade',
    stage: 1,
    highestStageReached: 1,
    showPyrometer: true,
    soundEnabled: true,
    metallurgy,
    handleWelds: createInitialSpotWelds(),
    handleWeldStrength: 0,
    handleAttached: false,
    segments,
    forgeAirflow: 65,
    billetForgeX: 0.2,
    fluxAppliedCount: 0,
    foldCount: 0,
    totalLayers: metallurgy.initialLayers,
    heatCycles: 0,
    strikeCount: 0,
    shaping: {
      profileAccuracy: 45,
      bandsawProgress: 0,
      bevelProgress: 0,
      bevelGrind: arch.recommendedBevel,
      topProfile: Array(SEGMENT_COUNT).fill(1),
      bottomProfile: Array(SEGMENT_COUNT).fill(1),
      grindHeatC: 25,
      overheatPenalty: 0,
    },
    heatTreat: {
      normalizedCount: 0,
      clayApplied: false,
      quenched: false,
      quenchMedium: 'oil',
      quenchEntryTempC: 0,
      quenchEvenness: 0,
      martensitePct: 0,
      asQuenchedHrc: 0,
      warped: false,
      warpRepaired: false,
      cracked: false,
      crackSalvaged: false,
      tempered: false,
      temperTempC: 205,
      temperCycles: 2,
      finalHrc: 0,
      finalToughness: 0,
      hamonVisibility: 0,
    },
    sharpening: {
      currentGrit: 400,
      targetAngleDeg: Math.round((arch.idealBevelAngleDeg.min + arch.idealBevelAngleDeg.max) / 2),
      gritProgress: { 400: 0, 1000: 0, 3000: 0, 8000: 0 },
      angleConsistency: 85,
      burrFormed: false,
      burrRemoved: false,
      edgeKeenness: 15,
    },
    handle: {
      tangType: 'full',
      guardMaterial: 'brass',
      handleMaterial: 'walnut',
      pinCount: 3,
      pinSeating: [0, 0, 0],
      epoxyApplied: false,
      fitQuality: 0,
      totalWeightGrams: 750,
      balancePointMm: 80,
    },
    polish: {
      buffProgress: 0,
      finishLevel: 'raw',
      acidEtched: false,
      etchDurationSec: 0,
      etchContrast: 0,
      surfacePitting: 0,
    },
    failures: [],
    proofTests: {
      flexTested: false,
      flexPassed: false,
      flexNote: '',
      cutTested: false,
      cutScore: 0,
      cutNote: '',
      impactTested: false,
      impactPassed: false,
      impactNote: '',
    },
    checkpoints: {},
  };

  const handlePhys = computeHandlePhysics(
    base,
    base.handle.tangType,
    base.handle.guardMaterial,
    base.handle.handleMaterial
  );
  base.handle.totalWeightGrams = handlePhys.totalWeightGrams;
  base.handle.balancePointMm = handlePhys.balancePointMm;

  return base;
}

function serializeForCheckpoint(state: CraftState): string {
  const { checkpoints: _omit, ...rest } = state;
  return JSON.stringify(rest);
}

export type CraftAction =
  | { type: 'RESET_ALL' }
  | { type: 'SET_WEAPON_NAME'; name: string }
  | { type: 'TOGGLE_PYROMETER' }
  | { type: 'TOGGLE_SOUND' }
  | { type: 'UPDATE_METALLURGY'; patch: Partial<MetallurgyConfig> }
  | { type: 'GO_TO_STAGE'; stage: StageId; saveCheckpoint?: boolean }
  | { type: 'RETRY_CURRENT_STAGE' }
  | { type: 'SET_HANDLE_WELDS'; welds: SpotWeldPoint[]; strength: number; attached: boolean }
  | { type: 'UPDATE_FORGE_STATE'; patch: Partial<Pick<CraftState, 'segments' | 'forgeAirflow' | 'billetForgeX' | 'fluxAppliedCount' | 'foldCount' | 'totalLayers' | 'heatCycles' | 'strikeCount' | 'handleWeldStrength' | 'handleAttached'>> }
  | { type: 'UPDATE_SHAPING'; patch: Partial<ShapingState> }
  | { type: 'UPDATE_HEAT_TREAT'; patch: Partial<HeatTreatState> }
  | { type: 'UPDATE_SHARPENING'; patch: Partial<SharpeningState> }
  | { type: 'UPDATE_HANDLE'; patch: Partial<HandleState> }
  | { type: 'UPDATE_POLISH'; patch: Partial<PolishState> }
  | { type: 'UPDATE_PROOF_TESTS'; patch: Partial<ProofTestResults> }
  | { type: 'RECORD_FAILURE'; failure: Omit<FailureEvent, 'id'> };

export function craftReducer(state: CraftState, action: CraftAction): CraftState {
  switch (action.type) {
    case 'RESET_ALL':
      return createInitialCraftState();

    case 'SET_WEAPON_NAME':
      return { ...state, weaponName: action.name };

    case 'TOGGLE_PYROMETER':
      return { ...state, showPyrometer: !state.showPyrometer };

    case 'TOGGLE_SOUND': {
      const next = !state.soundEnabled;
      smithyAudio.enabled = next;
      return { ...state, soundEnabled: next };
    }

    case 'UPDATE_METALLURGY': {
      const nextMet: MetallurgyConfig = { ...state.metallurgy, ...action.patch };
      if (nextMet.construction === 'mono') {
        nextMet.initialLayers = 1;
      } else if (nextMet.construction === 'san_mai') {
        nextMet.initialLayers = 3;
      } else if (nextMet.initialLayers < 5) {
        nextMet.initialLayers = 9;
      }
      const nextSegments = createInitialSegments(nextMet);
      const arch = ARCHETYPES[nextMet.archetypeId];
      return {
        ...state,
        metallurgy: nextMet,
        segments: nextSegments,
        totalLayers: nextMet.initialLayers,
        shaping: {
          ...state.shaping,
          bevelGrind: arch.recommendedBevel,
        },
        sharpening: {
          ...state.sharpening,
          targetAngleDeg: Math.round((arch.idealBevelAngleDeg.min + arch.idealBevelAngleDeg.max) / 2),
        },
      };
    }

    case 'GO_TO_STAGE': {
      const nextHighest = Math.max(state.highestStageReached, action.stage) as StageId;
      const nextCheckpoints = { ...state.checkpoints };

      // Recompute handle physics when entering stage 8
      let nextHandle = state.handle;
      if (action.stage === 8) {
        const phys = computeHandlePhysics(
          state,
          state.handle.tangType,
          state.handle.guardMaterial,
          state.handle.handleMaterial
        );
        nextHandle = { ...state.handle, ...phys };
      }

      const nextState: CraftState = {
        ...state,
        stage: action.stage,
        highestStageReached: nextHighest,
        handle: nextHandle,
        heatCycles:
          action.stage === 3 && state.stage === 4 ? state.heatCycles + 1 : state.heatCycles,
      };

      if (action.saveCheckpoint !== false && !nextCheckpoints[action.stage]) {
        nextCheckpoints[action.stage] = serializeForCheckpoint(nextState);
      }

      return { ...nextState, checkpoints: nextCheckpoints };
    }

    case 'RETRY_CURRENT_STAGE': {
      const snap = state.checkpoints[state.stage];
      if (!snap) return state;
      const restored = JSON.parse(snap) as Omit<CraftState, 'checkpoints'>;
      return {
        ...restored,
        checkpoints: state.checkpoints,
      };
    }

    case 'SET_HANDLE_WELDS':
      return {
        ...state,
        handleWelds: action.welds,
        handleWeldStrength: action.strength,
        handleAttached: action.attached,
      };

    case 'UPDATE_FORGE_STATE':
      return { ...state, ...action.patch };

    case 'UPDATE_SHAPING':
      return { ...state, shaping: { ...state.shaping, ...action.patch } };

    case 'UPDATE_HEAT_TREAT':
      return { ...state, heatTreat: { ...state.heatTreat, ...action.patch } };

    case 'UPDATE_SHARPENING':
      return { ...state, sharpening: { ...state.sharpening, ...action.patch } };

    case 'UPDATE_HANDLE': {
      const merged = { ...state.handle, ...action.patch };
      const phys = computeHandlePhysics(
        state,
        merged.tangType,
        merged.guardMaterial,
        merged.handleMaterial
      );
      return { ...state, handle: { ...merged, ...phys } };
    }

    case 'UPDATE_POLISH':
      return { ...state, polish: { ...state.polish, ...action.patch } };

    case 'UPDATE_PROOF_TESTS':
      return { ...state, proofTests: { ...state.proofTests, ...action.patch } };

    case 'RECORD_FAILURE': {
      const id = `fail_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      return {
        ...state,
        failures: [...state.failures, { ...action.failure, id }],
      };
    }

    default:
      return state;
  }
}

interface CraftContextValue {
  state: CraftState;
  dispatch: React.Dispatch<CraftAction>;
  armory: ArmoryEntry[];
  saveToArmory: (entry: ArmoryEntry) => void;
  deleteFromArmory: (id: string) => void;
}

const CraftContext = createContext<CraftContextValue | null>(null);

export const CraftProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(craftReducer, undefined, createInitialCraftState);
  const [armory, setArmory] = useState<ArmoryEntry[]>(() => {
    try {
      const raw = localStorage.getItem(ARMORY_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as ArmoryEntry[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(ARMORY_STORAGE_KEY, JSON.stringify(armory));
    } catch {
      // Ignore storage quota errors
    }
  }, [armory]);

  const saveToArmory = (entry: ArmoryEntry) => {
    setArmory((prev) => [entry, ...prev.filter((e) => e.id !== entry.id)]);
  };

  const deleteFromArmory = (id: string) => {
    setArmory((prev) => prev.filter((e) => e.id !== id));
  };

  return (
    <CraftContext.Provider value={{ state, dispatch, armory, saveToArmory, deleteFromArmory }}>
      {children}
    </CraftContext.Provider>
  );
};

export function useCraft(): CraftContextValue {
  const ctx = useContext(CraftContext);
  if (!ctx) throw new Error('useCraft must be used inside CraftProvider');
  return ctx;
}
