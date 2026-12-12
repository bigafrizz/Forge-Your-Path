import type {
  AlloyId,
  AlloySpec,
  BilletConstruction,
  FletchingMaterialId,
  GuardMaterialId,
  HandleMaterialId,
  MetallurgicalHint,
  MetallurgyConfig,
  ShaftMaterialId,
  WeaponArchetype,
  WeaponArchetypeId,
} from './types';

export const ALLOYS: Record<AlloyId, AlloySpec> = {
  '1084': {
    id: '1084',
    name: '1084 High-Carbon',
    shortLabel: '1084',
    carbonPct: 0.84,
    nickelPct: 0,
    chromiumPct: 0,
    vanadiumPct: 0,
    maxHrc: 64,
    toughness: 74,
    edgeRetention: 76,
    flexibility: 68,
    forgeWeldEase: 90,
    criticalTempC: 815,
    weldTempMinC: 1140,
    weldTempMaxC: 1230,
    preferredQuench: ['oil'],
    etchBrightness: 0.28,
    colorHex: '#596068',
    summary: 'Eutectoid plain carbon steel. Forgiving heat-treat window with fine grain.',
    bestFor: 'All-around blades, knives, and beginner-friendly Damascus cores.',
  },
  '1095': {
    id: '1095',
    name: '1095 High-Carbon',
    shortLabel: '1095',
    carbonPct: 0.95,
    nickelPct: 0,
    chromiumPct: 0,
    vanadiumPct: 0,
    maxHrc: 66,
    toughness: 54,
    edgeRetention: 88,
    flexibility: 50,
    forgeWeldEase: 76,
    criticalTempC: 810,
    weldTempMinC: 1130,
    weldTempMaxC: 1215,
    preferredQuench: ['oil', 'brine'],
    etchBrightness: 0.2,
    colorHex: '#42474e',
    summary: 'High carbon content yields a razor, long-lasting edge but shallow hardenability.',
    bestFor: 'Chef knives, daggers, and dark-etching Damascus layers.',
  },
  '15N20': {
    id: '15N20',
    name: '15N20 Nickel Steel',
    shortLabel: '15N20',
    carbonPct: 0.75,
    nickelPct: 2.0,
    chromiumPct: 0,
    vanadiumPct: 0,
    maxHrc: 62,
    toughness: 86,
    edgeRetention: 70,
    flexibility: 82,
    forgeWeldEase: 92,
    criticalTempC: 815,
    weldTempMinC: 1140,
    weldTempMaxC: 1235,
    preferredQuench: ['oil'],
    etchBrightness: 0.92,
    colorHex: '#cfd6de',
    summary: '2% nickel boosts impact toughness and resists ferric chloride acid for bright silver contrast.',
    bestFor: 'Partner steel with 1095/1084 in pattern-welded Damascus and resilient blades.',
  },
  '5160': {
    id: '5160',
    name: '5160 Spring Steel',
    shortLabel: '5160',
    carbonPct: 0.6,
    nickelPct: 0,
    chromiumPct: 0.8,
    vanadiumPct: 0,
    maxHrc: 60,
    toughness: 95,
    edgeRetention: 66,
    flexibility: 96,
    forgeWeldEase: 58,
    criticalTempC: 830,
    weldTempMinC: 1160,
    weldTempMaxC: 1230,
    preferredQuench: ['oil'],
    etchBrightness: 0.48,
    colorHex: '#6c737c',
    summary: 'Chromium-alloyed leaf-spring steel. Legendary shock absorption and elastic flex.',
    bestFor: 'Longswords, heavy choppers, and hatchets; chromium makes forge-welding trickier.',
  },
  W2: {
    id: 'W2',
    name: 'W2 Tool Steel',
    shortLabel: 'W2',
    carbonPct: 0.95,
    nickelPct: 0,
    chromiumPct: 0,
    vanadiumPct: 0.2,
    maxHrc: 66,
    toughness: 60,
    edgeRetention: 92,
    flexibility: 54,
    forgeWeldEase: 78,
    criticalTempC: 805,
    weldTempMinC: 1130,
    weldTempMaxC: 1210,
    preferredQuench: ['oil', 'water', 'brine'],
    etchBrightness: 0.25,
    colorHex: '#4c525a',
    summary: 'Vanadium refines carbide grain for extreme keenness and dramatic clay-quenched hamon lines.',
    bestFor: 'Japanese-style knives, daggers, and differential-hardened showpieces.',
  },
  O1: {
    id: 'O1',
    name: 'O1 Oil-Hardening Tool',
    shortLabel: 'O1',
    carbonPct: 0.9,
    nickelPct: 0,
    chromiumPct: 0.5,
    vanadiumPct: 0.2,
    maxHrc: 65,
    toughness: 68,
    edgeRetention: 86,
    flexibility: 60,
    forgeWeldEase: 68,
    criticalTempC: 815,
    weldTempMinC: 1140,
    weldTempMaxC: 1220,
    preferredQuench: ['oil'],
    etchBrightness: 0.35,
    colorHex: '#5d6268',
    summary: 'Deep-hardening oil tool steel with tungsten/chromium for wear resistance.',
    bestFor: 'Bushcraft knives, cleavers, and deep-hardening monocore blades.',
  },
  '1018': {
    id: '1018',
    name: '1018 Mild Steel',
    shortLabel: '1018 Mild',
    carbonPct: 0.18,
    nickelPct: 0,
    chromiumPct: 0,
    vanadiumPct: 0,
    maxHrc: 28,
    toughness: 98,
    edgeRetention: 15,
    flexibility: 88,
    forgeWeldEase: 95,
    criticalTempC: 870,
    weldTempMinC: 1160,
    weldTempMaxC: 1260,
    preferredQuench: ['water', 'oil'],
    etchBrightness: 0.72,
    colorHex: '#9ba3ad',
    summary: 'Low-carbon ductile iron/steel. Will not harden on its own—ideal as protective San Mai cladding.',
    bestFor: 'Outer jacket in San Mai blades to cushion a brittle high-carbon core.',
  },
};

export const ALLOY_LIST: AlloySpec[] = Object.values(ALLOYS);

export const ARCHETYPES: Record<WeaponArchetypeId, WeaponArchetype> = {
  chef_knife: {
    id: 'chef_knife',
    weaponClass: 'blade',
    name: 'Camp / Chef Knife',
    category: 'Utility Blade',
    description: 'Thin, laser-keen slicing geometry demanding high edge retention and fine grain.',
    targetLengthMm: { min: 190, ideal: 220, max: 260 },
    targetWidthMm: { min: 40, ideal: 48, max: 58 },
    targetThicknessMm: { min: 2.2, ideal: 3.0, max: 4.2 },
    idealHrc: { min: 60, max: 63 },
    idealBevelAngleDeg: { min: 14, max: 18 },
    weights: { hardness: 0.25, toughness: 0.15, edgeRetention: 0.35, flexibility: 0.05, balance: 0.2 },
    idealBalanceMm: 18,
    recommendedBevel: 'flat',
    silhouetteTop: [
      [0, -0.18],
      [0.18, -0.18],
      [0.22, -0.45],
      [0.75, -0.42],
      [0.92, -0.22],
      [1, 0],
    ],
    silhouetteBottom: [
      [0, 0.18],
      [0.18, 0.18],
      [0.24, 0.48],
      [0.72, 0.44],
      [0.9, 0.24],
      [1, 0],
    ],
  },
  dagger: {
    id: 'dagger',
    weaponClass: 'blade',
    name: 'Stiletto Dagger',
    category: 'Thrusting Blade',
    description: 'Symmetrical double-edged blade needing rigidity, crisp central ridge, and high hardness.',
    targetLengthMm: { min: 240, ideal: 280, max: 330 },
    targetWidthMm: { min: 24, ideal: 30, max: 38 },
    targetThicknessMm: { min: 3.8, ideal: 4.8, max: 6.0 },
    idealHrc: { min: 58, max: 61 },
    idealBevelAngleDeg: { min: 18, max: 22 },
    weights: { hardness: 0.3, toughness: 0.2, edgeRetention: 0.25, flexibility: 0.05, balance: 0.2 },
    idealBalanceMm: 10,
    recommendedBevel: 'hollow',
    silhouetteTop: [
      [0, -0.16],
      [0.22, -0.16],
      [0.25, -0.44],
      [0.65, -0.34],
      [0.88, -0.16],
      [1, 0],
    ],
    silhouetteBottom: [
      [0, 0.16],
      [0.22, 0.16],
      [0.25, 0.44],
      [0.65, 0.34],
      [0.88, 0.16],
      [1, 0],
    ],
  },
  shortsword: {
    id: 'shortsword',
    weaponClass: 'blade',
    name: 'Gladius Shortsword',
    category: 'One-Handed Sword',
    description: 'Compact war blade balancing keen cut performance with reliable impact toughness.',
    targetLengthMm: { min: 480, ideal: 560, max: 640 },
    targetWidthMm: { min: 42, ideal: 50, max: 60 },
    targetThicknessMm: { min: 4.5, ideal: 5.5, max: 7.0 },
    idealHrc: { min: 55, max: 59 },
    idealBevelAngleDeg: { min: 20, max: 25 },
    weights: { hardness: 0.2, toughness: 0.3, edgeRetention: 0.2, flexibility: 0.15, balance: 0.15 },
    idealBalanceMm: 75,
    recommendedBevel: 'convex',
    silhouetteTop: [
      [0, -0.18],
      [0.18, -0.18],
      [0.2, -0.46],
      [0.78, -0.42],
      [0.9, -0.28],
      [1, 0],
    ],
    silhouetteBottom: [
      [0, 0.18],
      [0.18, 0.18],
      [0.2, 0.46],
      [0.78, 0.42],
      [0.9, 0.28],
      [1, 0],
    ],
  },
  longsword: {
    id: 'longsword',
    weaponClass: 'blade',
    name: 'Bastard Longsword',
    category: 'Two-Handed Sword',
    description: 'Long, tapered blade that must flex elastically under heavy parries without snapping.',
    targetLengthMm: { min: 760, ideal: 860, max: 960 },
    targetWidthMm: { min: 38, ideal: 46, max: 56 },
    targetThicknessMm: { min: 4.8, ideal: 5.8, max: 7.2 },
    idealHrc: { min: 52, max: 56 },
    idealBevelAngleDeg: { min: 22, max: 27 },
    weights: { hardness: 0.15, toughness: 0.32, edgeRetention: 0.13, flexibility: 0.25, balance: 0.15 },
    idealBalanceMm: 105,
    recommendedBevel: 'convex',
    silhouetteTop: [
      [0, -0.16],
      [0.22, -0.16],
      [0.24, -0.46],
      [0.7, -0.34],
      [0.9, -0.18],
      [1, 0],
    ],
    silhouetteBottom: [
      [0, 0.16],
      [0.22, 0.16],
      [0.24, 0.46],
      [0.7, 0.34],
      [0.9, 0.18],
      [1, 0],
    ],
  },
  hatchet: {
    id: 'hatchet',
    weaponClass: 'blade',
    name: 'Bearded Hatchet / Cleaver',
    category: 'Heavy Chopper',
    description: 'Thick-spined chopping head built to absorb massive shock without chipping the edge.',
    targetLengthMm: { min: 170, ideal: 210, max: 250 },
    targetWidthMm: { min: 72, ideal: 88, max: 105 },
    targetThicknessMm: { min: 5.5, ideal: 7.0, max: 9.0 },
    idealHrc: { min: 55, max: 58 },
    idealBevelAngleDeg: { min: 24, max: 30 },
    weights: { hardness: 0.18, toughness: 0.4, edgeRetention: 0.2, flexibility: 0.07, balance: 0.15 },
    idealBalanceMm: 65,
    recommendedBevel: 'convex',
    silhouetteTop: [
      [0, -0.22],
      [0.22, -0.22],
      [0.35, -0.35],
      [0.85, -0.48],
      [0.98, -0.4],
      [1, -0.1],
    ],
    silhouetteBottom: [
      [0, 0.22],
      [0.22, 0.22],
      [0.35, 0.36],
      [0.82, 0.5],
      [0.98, 0.44],
      [1, 0.1],
    ],
  },
  broadhead_arrow: {
    id: 'broadhead_arrow',
    weaponClass: 'arrow',
    name: 'Broadhead Arrow',
    category: 'Hunting / War Arrow',
    description:
      'Wide, razor-edged cutting arrowhead paired with a balanced shaft and high-spin fletching for flat flight and deep cuts.',
    targetLengthMm: { min: 75, ideal: 95, max: 118 },
    targetWidthMm: { min: 24, ideal: 32, max: 40 },
    targetThicknessMm: { min: 2.8, ideal: 3.6, max: 4.8 },
    idealHrc: { min: 59, max: 62 },
    idealBevelAngleDeg: { min: 15, max: 19 },
    weights: { hardness: 0.22, toughness: 0.18, edgeRetention: 0.25, flexibility: 0.05, balance: 0.3 },
    idealBalanceMm: 13,
    idealFocPct: { min: 11, max: 16 },
    recommendedBevel: 'flat',
    silhouetteTop: [
      [0, -0.1],
      [0.3, -0.1],
      [0.34, -0.16],
      [0.44, -0.48],
      [0.68, -0.3],
      [0.88, -0.12],
      [1, 0],
    ],
    silhouetteBottom: [
      [0, 0.1],
      [0.3, 0.1],
      [0.34, 0.16],
      [0.44, 0.48],
      [0.68, 0.3],
      [0.88, 0.12],
      [1, 0],
    ],
  },
  bodkin_arrow: {
    id: 'bodkin_arrow',
    weaponClass: 'arrow',
    name: 'Bodkin War Arrow',
    category: 'Armor-Piercing Arrow',
    description:
      'Narrow quadrangular needle point forged to punch through mail and plate without bending or snapping.',
    targetLengthMm: { min: 85, ideal: 108, max: 130 },
    targetWidthMm: { min: 14, ideal: 18, max: 24 },
    targetThicknessMm: { min: 3.6, ideal: 4.6, max: 6.0 },
    idealHrc: { min: 57, max: 61 },
    idealBevelAngleDeg: { min: 24, max: 28 },
    weights: { hardness: 0.28, toughness: 0.28, edgeRetention: 0.12, flexibility: 0.04, balance: 0.28 },
    idealBalanceMm: 10,
    idealFocPct: { min: 8, max: 13 },
    recommendedBevel: 'convex',
    silhouetteTop: [
      [0, -0.14],
      [0.32, -0.12],
      [0.42, -0.28],
      [0.62, -0.2],
      [0.85, -0.09],
      [1, 0],
    ],
    silhouetteBottom: [
      [0, 0.14],
      [0.32, 0.12],
      [0.42, 0.28],
      [0.62, 0.2],
      [0.85, 0.09],
      [1, 0],
    ],
  },
};

export const ARCHETYPE_LIST: WeaponArchetype[] = Object.values(ARCHETYPES);

export function isArrowArchetype(id: WeaponArchetypeId): boolean {
  return ARCHETYPES[id].weaponClass === 'arrow';
}

export interface GuardMaterialSpec {
  id: GuardMaterialId;
  name: string;
  massGrams: number;
  colorHex: string;
  accentHex: string;
}

export const GUARD_MATERIALS: Record<GuardMaterialId, GuardMaterialSpec> = {
  brass: { id: 'brass', name: 'Brushed Brass', massGrams: 115, colorHex: '#c69a47', accentHex: '#e7c578' },
  mild_steel: { id: 'mild_steel', name: 'Forged Iron', massGrams: 105, colorHex: '#6e7681', accentHex: '#9da5b0' },
  copper: { id: 'copper', name: 'Hammered Copper', massGrams: 125, colorHex: '#b86c45', accentHex: '#de966f' },
  bronze: { id: 'bronze', name: 'Cast Bronze', massGrams: 120, colorHex: '#9d7c4a', accentHex: '#c7a772' },
};

export interface HandleMaterialSpec {
  id: HandleMaterialId;
  name: string;
  massGrams: number;
  gripScore: number;
  colorHex: string;
  grainHex: string;
}

export const HANDLE_MATERIALS: Record<HandleMaterialId, HandleMaterialSpec> = {
  walnut: { id: 'walnut', name: 'American Walnut', massGrams: 95, gripScore: 88, colorHex: '#5c3c24', grainHex: '#3f2716' },
  bog_oak: { id: 'bog_oak', name: 'Ancient Bog Oak', massGrams: 115, gripScore: 86, colorHex: '#2c2724', grainHex: '#1b1715' },
  maple: { id: 'maple', name: 'Curly Stabilized Maple', massGrams: 105, gripScore: 84, colorHex: '#9e6b3b', grainHex: '#734a24' },
  micarta: { id: 'micarta', name: 'Canvas Micarta', massGrams: 125, gripScore: 96, colorHex: '#4f5547', grainHex: '#393e33' },
  g10: { id: 'g10', name: 'Textured G10', massGrams: 140, gripScore: 94, colorHex: '#2d3740', grainHex: '#1f262d' },
  antler: { id: 'antler', name: 'Stag Antler', massGrams: 130, gripScore: 90, colorHex: '#c8bea8', grainHex: '#8c806a' },
};

export interface ShaftMaterialSpec {
  id: ShaftMaterialId;
  name: string;
  massAt760MmGrams: number;
  spineStiffness: number;
  comFactor: number;
  colorHex: string;
  grainHex: string;
  summary: string;
}

export const SHAFT_MATERIALS: Record<ShaftMaterialId, ShaftMaterialSpec> = {
  ash: {
    id: 'ash',
    name: 'European Ash',
    massAt760MmGrams: 26,
    spineStiffness: 92,
    comFactor: 0.5,
    colorHex: '#b59a72',
    grainHex: '#8d724e',
    summary: 'Heavy, stiff war-arrow wood',
  },
  cedar: {
    id: 'cedar',
    name: 'Port Orford Cedar',
    massAt760MmGrams: 20,
    spineStiffness: 82,
    comFactor: 0.5,
    colorHex: '#c48d59',
    grainHex: '#9c6b3d',
    summary: 'Classic balanced hunting shaft',
  },
  birch: {
    id: 'birch',
    name: 'Nordic Birch',
    massAt760MmGrams: 23,
    spineStiffness: 86,
    comFactor: 0.5,
    colorHex: '#d3c19e',
    grainHex: '#ae9b79',
    summary: 'Tough, impact-resistant timber',
  },
  bamboo: {
    id: 'bamboo',
    name: 'Tonkin Bamboo',
    massAt760MmGrams: 19,
    spineStiffness: 90,
    comFactor: 0.52,
    colorHex: '#b99c4d',
    grainHex: '#876f2e',
    summary: 'Naturally tapered, lively flex recovery',
  },
  carbon: {
    id: 'carbon',
    name: 'Woven Carbon',
    massAt760MmGrams: 14,
    spineStiffness: 96,
    comFactor: 0.5,
    colorHex: '#2f343a',
    grainHex: '#1f2328',
    summary: 'Ultra-light, drives high Front-of-Center',
  },
};

export interface FletchingMaterialSpec {
  id: FletchingMaterialId;
  name: string;
  massPerVaneGrams: number;
  dragRating: number;
  colorHex: string;
  accentHex: string;
  summary: string;
}

export const FLETCHING_MATERIALS: Record<FletchingMaterialId, FletchingMaterialSpec> = {
  goose: {
    id: 'goose',
    name: 'Goose Feather',
    massPerVaneGrams: 1.0,
    dragRating: 65,
    colorHex: '#e6e2d8',
    accentHex: '#b8b1a3',
    summary: 'Historic medieval standard',
  },
  turkey: {
    id: 'turkey',
    name: 'Barred Turkey',
    massPerVaneGrams: 1.1,
    dragRating: 75,
    colorHex: '#8f5d38',
    accentHex: '#3f2718',
    summary: 'Stiff quill, steers heavy broadheads',
  },
  flu_flu: {
    id: 'flu_flu',
    name: 'Flu-Flu Plume',
    massPerVaneGrams: 1.6,
    dragRating: 98,
    colorHex: '#b84232',
    accentHex: '#e4b363',
    summary: 'High drag for short-range shots',
  },
  vane: {
    id: 'vane',
    name: 'Polymer Vane',
    massPerVaneGrams: 0.8,
    dragRating: 48,
    colorHex: '#3e8e7e',
    accentHex: '#7bd3c2',
    summary: 'Sleek, weatherproof, low drag',
  },
};

export interface CompositeAlloyProfile {
  effectiveCarbonPct: number;
  maxHrc: number;
  toughness: number;
  edgeRetention: number;
  flexibility: number;
  forgeWeldEase: number;
  criticalTempC: number;
  weldTempMinC: number;
  weldTempMaxC: number;
  etchContrastPotential: number; // 0..100
  preferredQuench: AlloySpec['preferredQuench'];
}

/**
 * Computes effective metallurgical properties from the chosen construction, core steel, and secondary steel.
 */
export function computeCompositeAlloy(config: MetallurgyConfig): CompositeAlloyProfile {
  const core = ALLOYS[config.coreAlloy];
  const sec = ALLOYS[config.secondaryAlloy];

  if (config.construction === 'mono') {
    return {
      effectiveCarbonPct: core.carbonPct,
      maxHrc: core.maxHrc,
      toughness: core.toughness,
      edgeRetention: core.edgeRetention,
      flexibility: core.flexibility,
      forgeWeldEase: 100,
      criticalTempC: core.criticalTempC,
      weldTempMinC: core.weldTempMinC,
      weldTempMaxC: core.weldTempMaxC,
      etchContrastPotential: core.id === 'W2' || core.id === '1095' ? 65 : 25,
      preferredQuench: core.preferredQuench,
    };
  }

  if (config.construction === 'san_mai') {
    // Core defines edge hardness/retention; outer jacket dominates toughness & flex
    const contrast = Math.min(100, Math.round(Math.abs(core.etchBrightness - sec.etchBrightness) * 125));
    return {
      effectiveCarbonPct: Number((core.carbonPct * 0.7 + sec.carbonPct * 0.3).toFixed(2)),
      maxHrc: core.maxHrc, // Cutting edge is exposed core
      toughness: Math.min(100, Math.round(core.toughness * 0.3 + sec.toughness * 0.75 + 6)),
      edgeRetention: Math.round(core.edgeRetention * 0.95),
      flexibility: Math.min(100, Math.round(core.flexibility * 0.35 + sec.flexibility * 0.65 + 5)),
      forgeWeldEase: Math.round((core.forgeWeldEase + sec.forgeWeldEase) / 2),
      criticalTempC: core.criticalTempC,
      weldTempMinC: Math.max(core.weldTempMinC, sec.weldTempMinC),
      weldTempMaxC: Math.min(core.weldTempMaxC, sec.weldTempMaxC),
      etchContrastPotential: contrast,
      preferredQuench: core.preferredQuench,
    };
  }

  // Pattern-welded Damascus: alternating layers blend mechanical properties + carbon migration
  const contrast = Math.min(100, Math.round(Math.abs(core.etchBrightness - sec.etchBrightness) * 140));
  return {
    effectiveCarbonPct: Number(((core.carbonPct + sec.carbonPct) / 2).toFixed(2)),
    maxHrc: Math.round((core.maxHrc * 0.55 + sec.maxHrc * 0.45) * 10) / 10,
    toughness: Math.min(100, Math.round((core.toughness + sec.toughness) / 2 + 5)),
    edgeRetention: Math.round(core.edgeRetention * 0.58 + sec.edgeRetention * 0.42),
    flexibility: Math.min(100, Math.round((core.flexibility + sec.flexibility) / 2 + 4)),
    forgeWeldEase: Math.round((core.forgeWeldEase + sec.forgeWeldEase) / 2),
    criticalTempC: Math.round((core.criticalTempC + sec.criticalTempC) / 2),
    weldTempMinC: Math.max(core.weldTempMinC, sec.weldTempMinC),
    weldTempMaxC: Math.min(core.weldTempMaxC, sec.weldTempMaxC),
    etchContrastPotential: contrast,
    preferredQuench: core.preferredQuench,
  };
}

/**
 * Generates contextual metallurgical hints based on weapon archetype, steels, layering, and additives.
 */
export function generateMetallurgicalHints(config: MetallurgyConfig): MetallurgicalHint[] {
  const hints: MetallurgicalHint[] = [];
  const arch = ARCHETYPES[config.archetypeId];
  const core = ALLOYS[config.coreAlloy];
  const sec = ALLOYS[config.secondaryAlloy];
  const composite = computeCompositeAlloy(config);

  // 1. Mild steel used as cutting edge
  if (config.coreAlloy === '1018') {
    hints.push({
      severity: 'warning',
      title: '1018 Mild Steel Cannot Hold an Edge',
      detail:
        '1018 has only 0.18% carbon and will not form hard martensite on quench. Use it only as the outer jacket in a San Mai billet, never as the cutting core.',
    });
  }

  // 2. Longsword / Hatchet flexibility & toughness checks
  if (config.archetypeId === 'longsword') {
    if (composite.flexibility < 65 || composite.toughness < 68) {
      hints.push({
        severity: 'warning',
        title: 'Brittle Choice for a Longsword',
        detail:
          'Longswords experience high lateral bending and parry shock. Consider 5160 spring steel, a 15N20 Damascus blend, or San Mai cladding over a hard core.',
      });
    } else {
      hints.push({
        severity: 'good',
        title: 'Strong Spring & Shock Profile',
        detail: `${arch.name} blades thrive on toughness and elastic flex—this alloy setup handles parries well.`,
      });
    }
  }

  if (config.archetypeId === 'hatchet') {
    if (composite.toughness < 70) {
      hints.push({
        severity: 'warning',
        title: 'Edge Chipping Risk on Heavy Chops',
        detail:
          'Hatchets strike dense wood and bone. 5160, 1084, or a San Mai construction prevents edge chipping.',
      });
    } else {
      hints.push({
        severity: 'good',
        title: 'Built for Heavy Impact',
        detail: 'High toughness protects the chopping edge from micro-fractures.',
      });
    }
  }

  if (config.archetypeId === 'chef_knife' || config.archetypeId === 'dagger') {
    if (composite.edgeRetention >= 80 && composite.maxHrc >= 63) {
      hints.push({
        severity: 'good',
        title: 'Keen Edge Potential',
        detail: `High carbon (${composite.effectiveCarbonPct}% C) supports fine carbide geometry and lasting sharpness for a ${arch.name}.`,
      });
    } else if (config.coreAlloy === '5160') {
      hints.push({
        severity: 'tip',
        title: 'Softer Edge Trade-off',
        detail:
          '5160 is ultra-tough, but 1095, W2, or O1 will hold a noticeably sharper edge on slicing blades.',
      });
    }
  }

  if (config.archetypeId === 'broadhead_arrow') {
    if (composite.edgeRetention >= 76 && composite.maxHrc >= 62) {
      hints.push({
        severity: 'good',
        title: 'Razor Cutting Broadhead Profile',
        detail: `High carbon (${composite.effectiveCarbonPct}% C) supports acute cutting wings that slice cleanly through hide and bone.`,
      });
    } else if (config.coreAlloy === '5160') {
      hints.push({
        severity: 'tip',
        title: 'Tough Broadhead, Softer Bevel',
        detail:
          '5160 resists bone impact, though 1095, W2, O1, or a 1095/15N20 Damascus blend takes a keener broadhead edge.',
      });
    }
  }

  if (config.archetypeId === 'bodkin_arrow') {
    if (composite.toughness < 60) {
      hints.push({
        severity: 'warning',
        title: 'Tip-Snapping Risk on Armor Impact',
        detail:
          'Needle-thin bodkin points concentrate massive energy on impact. Consider 1084, 5160, O1, or a 15N20 Damascus/San Mai blend so the tip punches mail without snapping.',
      });
    } else {
      hints.push({
        severity: 'good',
        title: 'Armor-Piercing Toughness',
        detail:
          'Strong core toughness keeps the slender bodkin tip from bending or shattering against iron plate.',
      });
    }
  }

  // 3. Layering & flux checks
  if (config.construction !== 'mono') {
    if (!config.useBoraxFlux) {
      hints.push({
        severity: 'warning',
        title: 'Borax Flux Strongly Recommended',
        detail:
          'Without anhydrous borax flux, iron oxide scale forms between layers in the forge and causes delamination during forge welding.',
      });
    }

    if (config.construction === 'damascus') {
      if (config.coreAlloy === config.secondaryAlloy) {
        hints.push({
          severity: 'warning',
          title: 'Identical Damascus Steels',
          detail:
            'Using the same steel for both layers will produce no visual pattern after acid etching. Pair a dark high-carbon steel (1095/1084) with bright nickel steel (15N20).',
        });
      } else if (composite.etchContrastPotential >= 75) {
        hints.push({
          severity: 'good',
          title: 'High-Contrast Damascus Pairing',
          detail: `${core.shortLabel} + ${sec.shortLabel} creates crisp silver-and-charcoal topography when etched in ferric chloride.`,
        });
      }
      if (config.secondaryAlloy === '1018') {
        hints.push({
          severity: 'tip',
          title: 'Carbon Dilution in Damascus',
          detail:
            'Alternating 1018 mild steel in Damascus dilutes edge carbon. 15N20 gives bright contrast while keeping high hardenability.',
        });
      }
    }

    if (config.coreAlloy === '5160' || config.secondaryAlloy === '5160') {
      hints.push({
        severity: 'tip',
        title: 'Chromium Forge-Weld Caution',
        detail:
          '5160 contains chromium, which forms stubborn oxides. Keep your forge atmosphere reducing, flux generously, and set welds firmly with the press.',
      });
    }
  }

  // 4. W2 Hamon hint
  if (config.coreAlloy === 'W2' && config.construction === 'mono') {
    hints.push({
      severity: 'tip',
      title: 'Hamon Ready (Stage 6)',
      detail:
        'W2 is famous for dramatic differential hardening—apply refractory clay to the spine in Stage 6 for an active hamon line.',
    });
  }

  return hints;
}

export function getConstructionLabel(construction: BilletConstruction): string {
  switch (construction) {
    case 'mono':
      return 'Mono-Steel';
    case 'san_mai':
      return 'San Mai (3-Layer)';
    case 'damascus':
      return 'Pattern-Welded Damascus';
  }
}
