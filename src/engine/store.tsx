import React, { createContext, useContext, useEffect, useReducer, useState } from 'react';
import { ARCHETYPES, isArrowArchetype } from './alloys';
import { createDesignFromArchetype } from './design';
import { createInitialSegments, createInitialSpotWelds, SEGMENT_COUNT } from './forging';
import { computeArrowPhysics, computeHandlePhysics } from './grading';
import { smithyAudio } from './sound';
import type {
  ArmoryEntry,
  ArrowAssemblyState,
  BlueprintDesign,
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

function buildInitialArrowState(): ArrowAssemblyState {
  return {
    mountType: 'socket',
    shaftMaterial: 'cedar',
    shaftLengthMm: 760,
    fletchingMaterial: 'turkey',
    fletchingStyle: 'helical',
    fletchingCount: 3,
    headMounted: false,
    fletchingSeating: [0, 0, 0],
    fitQuality: 0,
    headMassGrams: 16,
    totalWeightGrams: 40,
    focPercent: 12.5,
    flightStability: 80,
  };
}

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
    stage: 0,
    highestStageReached: 0,
    isPaused: false,
    showPyrometer: true,
    soundEnabled: true,
    design: createDesignFromArchetype(metallurgy.archetypeId),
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
    arrow: buildInitialArrowState(),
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

  const arrowPhys = computeArrowPhysics(base, base.arrow);
  base.arrow = { ...base.arrow, ...arrowPhys };

  return base;
}

function serializeForCheckpoint(state: CraftState): string {
  const { checkpoints: _omit, ...rest } = state;
  return JSON.stringify(rest);
}

export type CraftAction =
  | { type: 'RESET_ALL' }
  | { type: 'SET_WEAPON_NAME'; name: string }
  | { type: 'TOGGLE_PAUSE' }
  | { type: 'SET_PAUSED'; paused: boolean }
  | { type: 'TOGGLE_PYROMETER' }
  | { type: 'TOGGLE_SOUND' }
  | { type: 'UPDATE_DESIGN'; patch: Partial<BlueprintDesign> }
  | { type: 'SET_DESIGN'; design: BlueprintDesign }
  | { type: 'UPDATE_METALLURGY'; patch: Partial<MetallurgyConfig> }
  | { type: 'GO_TO_STAGE'; stage: StageId; saveCheckpoint?: boolean }
  | { type: 'RETRY_CURRENT_STAGE' }
  | { type: 'SET_HANDLE_WELDS'; welds: SpotWeldPoint[]; strength: number; attached: boolean }
  | { type: 'UPDATE_FORGE_STATE'; patch: Partial<Pick<CraftState, 'segments' | 'forgeAirflow' | 'billetForgeX' | 'fluxAppliedCount' | 'foldCount' | 'totalLayers' | 'heatCycles' | 'strikeCount' | 'handleWeldStrength' | 'handleAttached'>> }
  | { type: 'UPDATE_SHAPING'; patch: Partial<ShapingState> }
  | { type: 'UPDATE_HEAT_TREAT'; patch: Partial<HeatTreatState> }
  | { type: 'UPDATE_SHARPENING'; patch: Partial<SharpeningState> }
  | { type: 'UPDATE_HANDLE'; patch: Partial<HandleState> }
  | { type: 'UPDATE_ARROW'; patch: Partial<ArrowAssemblyState> }
  | { type: 'UPDATE_POLISH'; patch: Partial<PolishState> }
  | { type: 'UPDATE_PROOF_TESTS'; patch: Partial<ProofTestResults> }
  | { type: 'RECORD_FAILURE'; failure: Omit<FailureEvent, 'id'> };

export function craftReducer(state: CraftState, action: CraftAction): CraftState {
  switch (action.type) {
    case 'RESET_ALL':
      return createInitialCraftState();

    case 'SET_WEAPON_NAME':
      return { ...state, weaponName: action.name };

    case 'TOGGLE_PAUSE':
      return { ...state, isPaused: !state.isPaused };

    case 'SET_PAUSED':
      return { ...state, isPaused: action.paused };

    case 'TOGGLE_PYROMETER':
      return { ...state, showPyrometer: !state.showPyrometer };

    case 'TOGGLE_SOUND': {
      const next = !state.soundEnabled;
      smithyAudio.enabled = next;
      return { ...state, soundEnabled: next };
    }

    case 'UPDATE_DESIGN': {
      const merged: BlueprintDesign = { ...state.design, ...action.patch };
      if (action.patch.mirrorSymmetry === true) {
        merged.bottomProfile = merged.topProfile.map((v) => Number((-v).toFixed(3)));
      }
      return { ...state, design: merged };
    }

    case 'SET_DESIGN':
      return { ...state, design: action.design };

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
      const nextIsArrow = isArrowArchetype(nextMet.archetypeId);
      const archetypeChanged =
        action.patch.archetypeId !== undefined &&
        action.patch.archetypeId !== state.metallurgy.archetypeId;

      let nextWeaponName = state.weaponName;
      if (nextWeaponName === 'Untitled Blade' && nextIsArrow) {
        nextWeaponName = 'Untitled Arrow';
      } else if (nextWeaponName === 'Untitled Arrow' && !nextIsArrow) {
        nextWeaponName = 'Untitled Blade';
      }

      const nextArrowBase: ArrowAssemblyState = nextIsArrow
        ? {
            ...state.arrow,
            fletchingStyle:
              nextMet.archetypeId === 'broadhead_arrow'
                ? 'helical'
                : nextMet.archetypeId === 'bodkin_arrow'
                  ? 'offset'
                  : state.arrow.fletchingStyle,
          }
        : state.arrow;

      const draft: CraftState = {
        ...state,
        weaponName: nextWeaponName,
        design: archetypeChanged ? createDesignFromArchetype(nextMet.archetypeId) : state.design,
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
        arrow: nextArrowBase,
      };

      const arrowPhys = computeArrowPhysics(draft, draft.arrow);
      return {
        ...draft,
        arrow: { ...draft.arrow, ...arrowPhys },
      };
    }

    case 'GO_TO_STAGE': {
      const nextHighest = Math.max(state.highestStageReached, action.stage) as StageId;
      const nextCheckpoints = { ...state.checkpoints };

      let nextHandle = state.handle;
      let nextArrow = state.arrow;
      if (action.stage === 8) {
        if (isArrowArchetype(state.metallurgy.archetypeId)) {
          const arrowPhys = computeArrowPhysics(state, state.arrow);
          nextArrow = { ...state.arrow, ...arrowPhys };
        } else {
          const phys = computeHandlePhysics(
            state,
            state.handle.tangType,
            state.handle.guardMaterial,
            state.handle.handleMaterial
          );
          nextHandle = { ...state.handle, ...phys };
        }
      }

      const nextState: CraftState = {
        ...state,
        stage: action.stage,
        highestStageReached: nextHighest,
        isPaused: false,
        handle: nextHandle,
        arrow: nextArrow,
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
        isPaused: false,
        design: restored.design ?? createDesignFromArchetype(restored.metallurgy.archetypeId),
        arrow: restored.arrow ?? buildInitialArrowState(),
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

    case 'UPDATE_ARROW': {
      const merged: ArrowAssemblyState = { ...state.arrow, ...action.patch };
      if (action.patch.fletchingCount && !action.patch.fletchingSeating) {
        const count = action.patch.fletchingCount;
        merged.fletchingSeating = Array.from({ length: count }, (_, idx) =>
          idx < state.arrow.fletchingSeating.length ? state.arrow.fletchingSeating[idx] : 0
        );
        const avgFletch =
          merged.fletchingSeating.reduce((a, b) => a + b, 0) / Math.max(1, merged.fletchingSeating.length);
        merged.fitQuality = Math.round(avgFletch * 0.8 + (merged.headMounted ? 20 : 0));
      }
      const arrowPhys = computeArrowPhysics(state, merged);
      return { ...state, arrow: { ...merged, ...arrowPhys } };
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
