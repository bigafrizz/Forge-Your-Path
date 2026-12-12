export type StageId =
  | 0 // Target Weapon Archetype & Blueprint Design Sketch
  | 1 // Alloys, Additives & Layering
  | 2 // Forge Handle Spot Welding
  | 3 // Forge Temperature, Timing & Placement
  | 4 // Initial Joining & Drawing Out (Anvil / Press)
  | 5 // Initial Shaping (Bandsaw & Belt/Disk Sander)
  | 6 // Reheat, Hardening & Tempering
  | 7 // Final Blade Sharpening
  | 8 // Handle Design & Joining / Arrow Shaft & Fletching
  | 9 // Final Polish & Etch
  | 10; // Proof-Testing Bench & Report Card

export type WeaponArchetypeId =
  | 'chef_knife'
  | 'dagger'
  | 'shortsword'
  | 'longsword'
  | 'hatchet'
  | 'broadhead_arrow'
  | 'bodkin_arrow';

export type WeaponClass = 'blade' | 'arrow';

export type AlloyId = '1084' | '1095' | '15N20' | '5160' | 'W2' | 'O1' | '1018';

export type BilletConstruction = 'mono' | 'san_mai' | 'damascus';

export type QuenchMedium = 'oil' | 'water' | 'brine' | 'air';

export type BevelGrind = 'flat' | 'hollow' | 'convex' | 'scandi';

export type TangType = 'full' | 'hidden';

export type GuardMaterialId = 'brass' | 'mild_steel' | 'copper' | 'bronze';

export type HandleMaterialId =
  | 'walnut'
  | 'bog_oak'
  | 'maple'
  | 'micarta'
  | 'g10'
  | 'antler';

export type ArrowMountType = 'socket' | 'tanged';

export type ShaftMaterialId = 'ash' | 'cedar' | 'birch' | 'bamboo' | 'carbon';

export type FletchingMaterialId = 'goose' | 'turkey' | 'flu_flu' | 'vane';

export type FletchingStyle = 'straight' | 'offset' | 'helical';

export interface AlloySpec {
  id: AlloyId;
  name: string;
  shortLabel: string;
  carbonPct: number;
  nickelPct: number;
  chromiumPct: number;
  vanadiumPct: number;
  /** 0..100 intrinsic properties */
  maxHrc: number;
  toughness: number;
  edgeRetention: number;
  flexibility: number;
  forgeWeldEase: number; // 0..100
  /** Optimal austenitizing / critical temperature in °C */
  criticalTempC: number;
  /** Forge welding temperature window in °C */
  weldTempMinC: number;
  weldTempMaxC: number;
  /** Preferred quench medium */
  preferredQuench: QuenchMedium[];
  /** Visual base tone for Damascus/San Mai layering */
  etchBrightness: number; // 0 (dark) to 1 (bright silver, e.g., 15N20)
  colorHex: string;
  summary: string;
  bestFor: string;
}

export interface WeaponArchetype {
  id: WeaponArchetypeId;
  weaponClass: WeaponClass;
  name: string;
  category: string;
  description: string;
  /** Target billet dimensions at end of Stage 4 (forging) */
  targetLengthMm: { min: number; ideal: number; max: number };
  targetWidthMm: { min: number; ideal: number; max: number };
  targetThicknessMm: { min: number; ideal: number; max: number };
  /** Ideal mechanical targets */
  idealHrc: { min: number; max: number };
  idealBevelAngleDeg: { min: number; max: number };
  /** Weighting of attributes for grading */
  weights: {
    hardness: number;
    toughness: number;
    edgeRetention: number;
    flexibility: number;
    balance: number;
  };
  /** Ideal Point of Balance in mm forward of guard */
  idealBalanceMm: number;
  /** Ideal Front-of-Center % for arrows */
  idealFocPct?: { min: number; max: number };
  recommendedBevel: BevelGrind;
  /** Normalized 2D silhouette points (0..1 x along length, -0.5..0.5 y half-width) */
  silhouetteTop: Array<[number, number]>;
  silhouetteBottom: Array<[number, number]>;
}

export interface MetallurgicalHint {
  severity: 'good' | 'tip' | 'warning';
  title: string;
  detail: string;
}

export interface BilletSegment {
  index: number;
  temperatureC: number;
  lengthMm: number;
  widthMm: number;
  thicknessMm: number;
  /** 0..1: 1 for mono-steel; starts at 0 for multi-layer until forge-welded */
  weldIntegrity: number;
  /** 0..1: degrades with overheating or cold forging */
  grainHealth: number;
  /** 0..1: accumulated surface carbon loss from unfluxed high heat */
  decarbDepth: number;
  /** 0..1: micro-crack / cold-shut damage */
  crackDamage: number;
  /** True if refractory clay is painted on this segment's spine in Stage 6 */
  clayCoated: boolean;
}

export interface SpotWeldPoint {
  id: string;
  label: string;
  quality: number; // 0..100
  burnedThrough: boolean;
  welded: boolean;
}

export interface FailureEvent {
  id: string;
  stage: StageId;
  type:
    | 'weld_snap'
    | 'delamination'
    | 'cold_shut'
    | 'overheat_burn'
    | 'quench_warp'
    | 'quench_crack'
    | 'grind_overheat';
  title: string;
  description: string;
  recovered: boolean;
  qualityPenalty: number;
}

export interface MetallurgyConfig {
  archetypeId: WeaponArchetypeId;
  construction: BilletConstruction;
  coreAlloy: AlloyId;
  secondaryAlloy: AlloyId; // Cladding for San Mai, alternating steel for Damascus
  initialLayers: number; // 1 for mono, 3 for san_mai, 5..15 for damascus
  useBoraxFlux: boolean;
  useAntiScale: boolean;
}

export interface ShapingState {
  /** 0..100 match to target silhouette */
  profileAccuracy: number;
  /** 0..100 stock removal completion */
  bandsawProgress: number;
  /** 0..100 bevel grinding progress */
  bevelProgress: number;
  bevelGrind: BevelGrind;
  /** Per-segment profile trim factor 0..1 (1 = unground, 0 = trimmed to guide) */
  topProfile: number[];
  bottomProfile: number[];
  grindHeatC: number;
  overheatPenalty: number;
}

export interface HeatTreatState {
  normalizedCount: number;
  clayApplied: boolean;
  quenched: boolean;
  quenchMedium: QuenchMedium;
  quenchEntryTempC: number;
  quenchEvenness: number; // 0..100
  martensitePct: number; // 0..100
  asQuenchedHrc: number;
  warped: boolean;
  warpRepaired: boolean;
  cracked: boolean;
  crackSalvaged: boolean;
  tempered: boolean;
  temperTempC: number;
  temperCycles: number;
  finalHrc: number;
  finalToughness: number;
  hamonVisibility: number; // 0..100
}

export interface SharpeningState {
  currentGrit: 400 | 1000 | 3000 | 8000;
  targetAngleDeg: number;
  /** 0..100 progress per grit */
  gritProgress: Record<400 | 1000 | 3000 | 8000, number>;
  angleConsistency: number; // 0..100
  burrFormed: boolean;
  burrRemoved: boolean;
  edgeKeenness: number; // 0..100
}

export interface HandleState {
  tangType: TangType;
  guardMaterial: GuardMaterialId;
  handleMaterial: HandleMaterialId;
  pinCount: number;
  /** 0..100 per pin seated quality */
  pinSeating: number[];
  epoxyApplied: boolean;
  fitQuality: number; // 0..100
  totalWeightGrams: number;
  balancePointMm: number;
}

export interface ArrowAssemblyState {
  mountType: ArrowMountType;
  shaftMaterial: ShaftMaterialId;
  shaftLengthMm: number; // 680..860
  fletchingMaterial: FletchingMaterialId;
  fletchingStyle: FletchingStyle;
  fletchingCount: 3 | 4;
  headMounted: boolean;
  /** 0..100 binding/seating progress per fletch vane */
  fletchingSeating: number[];
  fitQuality: number; // 0..100
  headMassGrams: number;
  totalWeightGrams: number;
  focPercent: number; // Front-of-Center %
  flightStability: number; // 0..100
}

export interface PolishState {
  buffProgress: number; // 0..100
  finishLevel: 'raw' | 'satin' | 'mirror';
  acidEtched: boolean;
  etchDurationSec: number;
  etchContrast: number; // 0..100 (optimal around 45-75s, over-etching pits)
  surfacePitting: number; // 0..100
}

export interface ProofTestResults {
  flexTested: boolean;
  flexPassed: boolean;
  flexNote: string;
  cutTested: boolean;
  cutScore: number; // 0..100
  cutNote: string;
  impactTested: boolean;
  impactPassed: boolean;
  impactNote: string;
}

export interface CraftReport {
  overallScore: number; // 0..100
  grade: 'S+' | 'S' | 'A' | 'B' | 'C' | 'D' | 'F';
  hrc: number;
  edgeRetention: number;
  toughness: number;
  flexibility: number;
  weldIntegrity: number;
  edgeKeenness: number;
  balanceScore: number;
  aesthetics: number;
  diagnostics: Array<{ label: string; status: 'great' | 'ok' | 'issue'; detail: string }>;
}

export interface BlueprintDesign {
  archetypeId: WeaponArchetypeId;
  /** 25 evenly-spaced stations along u = 0..1; normalized Y in [-0.49, -0.03] (tip up to 0) */
  topProfile: number[];
  /** 25 evenly-spaced stations along u = 0..1; normalized Y in [0.03, 0.49] (tip down to 0) */
  bottomProfile: number[];
  mirrorSymmetry: boolean;
  isCustomized: boolean;
}

export interface CraftState {
  weaponName: string;
  stage: StageId;
  highestStageReached: StageId;
  isPaused: boolean;
  showPyrometer: boolean;
  soundEnabled: boolean;
  design: BlueprintDesign;
  metallurgy: MetallurgyConfig;
  /** Stage 2 */
  handleWelds: SpotWeldPoint[];
  handleWeldStrength: number; // 0..100
  handleAttached: boolean;
  /** Stage 3 & 4 */
  segments: BilletSegment[];
  forgeAirflow: number; // 0..100
  billetForgeX: number; // 0..1 position inside forge
  fluxAppliedCount: number;
  foldCount: number;
  totalLayers: number;
  heatCycles: number;
  strikeCount: number;
  /** Stage 5..9 */
  shaping: ShapingState;
  heatTreat: HeatTreatState;
  sharpening: SharpeningState;
  handle: HandleState;
  arrow: ArrowAssemblyState;
  polish: PolishState;
  /** Failures & Proof Testing */
  failures: FailureEvent[];
  proofTests: ProofTestResults;
  /** Checkpoints keyed by StageId for clean stage-level retry */
  checkpoints: Partial<Record<StageId, string>>;
}

export interface ArmoryEntry {
  id: string;
  name: string;
  createdAt: string;
  archetypeId: WeaponArchetypeId;
  construction: BilletConstruction;
  coreAlloy: AlloyId;
  secondaryAlloy: AlloyId;
  totalLayers: number;
  finishLevel: PolishState['finishLevel'];
  acidEtched: boolean;
  hamonVisibility: number;
  guardMaterial: GuardMaterialId;
  handleMaterial: HandleMaterialId;
  customSilhouette?: {
    top: Array<[number, number]>;
    bottom: Array<[number, number]>;
  };
  arrowSpec?: {
    shaftMaterial: ShaftMaterialId;
    fletchingMaterial: FletchingMaterialId;
    fletchingStyle: FletchingStyle;
    fletchingCount: 3 | 4;
    focPercent: number;
    totalWeightGrams: number;
  };
  report: CraftReport;
}
