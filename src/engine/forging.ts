import { ARCHETYPES, computeCompositeAlloy } from './alloys';
import { AMBIENT_TEMP_C } from './thermal';
import type { BilletSegment, MetallurgyConfig, SpotWeldPoint } from './types';

export const SEGMENT_COUNT = 12;

export function createInitialSpotWelds(): SpotWeldPoint[] {
  return [
    { id: 'left_top', label: 'Left Seam (Top)', quality: 0, burnedThrough: false, welded: false },
    { id: 'right_top', label: 'Right Seam (Top)', quality: 0, burnedThrough: false, welded: false },
    { id: 'left_bot', label: 'Left Seam (Bottom)', quality: 0, burnedThrough: false, welded: false },
    { id: 'right_bot', label: 'Right Seam (Bottom)', quality: 0, burnedThrough: false, welded: false },
  ];
}

/**
 * Evaluates a single spot weld based on amperage (60..220A) and trigger hold duration (0.2..3.0s).
 * Sweet spot is ~125-155A for 1.0-1.6s.
 */
export function evaluateSpotWeld(amperage: number, durationSec: number): {
  quality: number;
  burnedThrough: boolean;
  feedback: string;
} {
  const heatInput = (amperage / 140) * (durationSec / 1.25);

  if (heatInput < 0.55) {
    const quality = Math.round(Math.max(15, heatInput * 80));
    return {
      quality,
      burnedThrough: false,
      feedback: 'Cold tack — weak fusion; likely to snap under hammer shock.',
    };
  }

  if (heatInput > 1.45) {
    const excess = heatInput - 1.45;
    const quality = Math.round(Math.max(20, 72 - excess * 45));
    return {
      quality,
      burnedThrough: true,
      feedback: 'Burn-through! Excessive heat undercut the seam and weakened the joint.',
    };
  }

  // Optimal fusion zone around heatInput === 1.0
  const distFromIdeal = Math.abs(heatInput - 1.0);
  const quality = Math.round(Math.max(68, 100 - distFromIdeal * 70));
  return {
    quality,
    burnedThrough: false,
    feedback: quality >= 90 ? 'Clean, deep fusion weld!' : 'Solid tack weld.',
  };
}

export function computeHandleWeldStrength(welds: SpotWeldPoint[]): number {
  const welded = welds.filter((w) => w.welded);
  if (welded.length === 0) return 0;
  const total = welds.reduce((sum, w) => sum + (w.welded ? w.quality : 0), 0);
  return Math.round(total / welds.length);
}

/**
 * Creates 12 initial billet segments sized sensibly for the chosen archetype so forging takes 2–4 heats.
 */
export function createInitialSegments(config: MetallurgyConfig): BilletSegment[] {
  const arch = ARCHETYPES[config.archetypeId];
  const startTotalLength = arch.targetLengthMm.ideal * 0.56;
  const segLen = startTotalLength / SEGMENT_COUNT;
  const startWidth = arch.targetWidthMm.ideal * 0.72;
  const startThickness =
    config.construction === 'mono'
      ? arch.targetThicknessMm.ideal * 2.2
      : config.construction === 'san_mai'
        ? arch.targetThicknessMm.ideal * 2.7
        : arch.targetThicknessMm.ideal * 3.1;

  const initialWeldIntegrity = config.construction === 'mono' ? 1 : 0;

  return Array.from({ length: SEGMENT_COUNT }, (_, index) => ({
    index,
    temperatureC: AMBIENT_TEMP_C,
    lengthMm: Number(segLen.toFixed(2)),
    widthMm: Number(startWidth.toFixed(2)),
    thicknessMm: Number(startThickness.toFixed(2)),
    weldIntegrity: initialWeldIntegrity,
    grainHealth: 1,
    decarbDepth: 0,
    crackDamage: 0,
    clayCoated: false,
  }));
}

export type HammerMode = 'flat' | 'cross_peen';

export interface ForgingActionResult {
  segments: BilletSegment[];
  handleWeldDelta: number;
  event: 'ok' | 'forge_welded' | 'cold_shut' | 'delamination' | 'too_cold';
  message: string;
}

/**
 * Applies a manual hammer strike centered on segmentIndex.
 * Flat face draws length; cross-peen spreads width.
 */
export function applyHammerStrike(
  segments: BilletSegment[],
  segmentIndex: number,
  mode: HammerMode,
  power: number, // 0.2..1.0
  config: MetallurgyConfig,
  fluxAppliedCount: number
): ForgingActionResult {
  const next = segments.map((s) => ({ ...s }));
  const composite = computeCompositeAlloy(config);
  const center = next[segmentIndex];
  const temp = center.temperatureC;

  // Shock transmitted to forge handle weld
  const handleWeldDelta = (1.1 + power * 1.4) * (temp < 760 ? 2.2 : 1.0);

  if (temp < 560) {
    center.crackDamage = Math.min(1, center.crackDamage + 0.14);
    center.grainHealth = Math.max(0.2, center.grainHealth - 0.08);
    return {
      segments: next,
      handleWeldDelta,
      event: 'too_cold',
      message: 'Steel is black/cold! Reheat in the forge or risk cracking the billet.',
    };
  }

  let event: ForgingActionResult['event'] = 'ok';
  let message = mode === 'flat' ? 'Drew length smoothly.' : 'Spread billet width with cross-peen.';

  // Cold forging zone (560-720°C)
  if (temp < 720) {
    center.crackDamage = Math.min(1, center.crackDamage + 0.09);
    if (config.construction !== 'mono' && center.weldIntegrity < 0.8) {
      center.weldIntegrity = Math.max(0, center.weldIntegrity - 0.12);
      event = 'delamination';
      message = 'Too cold for multi-layer steel — layers began to delaminate!';
    } else {
      event = 'cold_shut';
      message = 'Forging below dull-red heat introduced cold-shut stress!';
    }
  }

  // Plasticity increases smoothly between 720°C and 1150°C
  const plasticity = Math.max(0.15, Math.min(1.15, (temp - 620) / 460));
  const impactRadius = [-1, 0, 1];

  for (const offset of impactRadius) {
    const idx = segmentIndex + offset;
    if (idx < 0 || idx >= next.length) continue;
    const seg = next[idx];
    const falloff = offset === 0 ? 1.0 : 0.42;
    const effPower = power * plasticity * falloff;

    // Forge-welding logic for multi-layer billets
    if (config.construction !== 'mono' && seg.weldIntegrity < 1) {
      const inWeldWindow =
        seg.temperatureC >= composite.weldTempMinC - 30 &&
        seg.temperatureC <= composite.weldTempMaxC + 45;
      if (inWeldWindow) {
        const fluxFactor = config.useBoraxFlux && fluxAppliedCount > 0 ? 1.0 : 0.35;
        const easeFactor = 0.65 + (composite.forgeWeldEase / 100) * 0.45;
        const weldGain = 0.28 * falloff * fluxFactor * easeFactor;
        seg.weldIntegrity = Math.min(1, seg.weldIntegrity + weldGain);
        if (offset === 0 && seg.weldIntegrity >= 0.85 && event === 'ok') {
          event = 'forge_welded';
          message =
            fluxFactor < 0.5
              ? 'Layers tacked, but missing borax flux left scale inclusions!'
              : 'Clean forge weld set across layers!';
        }
      } else if (seg.temperatureC < composite.weldTempMinC - 80 && offset === 0) {
        seg.weldIntegrity = Math.max(0, seg.weldIntegrity - 0.05);
        event = 'delamination';
        message = 'Below forge-welding heat (~1150°C) — layers sheared instead of fusing!';
      }
    }

    // Volume-conserving deformation (thinning pushes steel into length or width)
    const minThick = 2.0;
    if (seg.thicknessMm > minThick) {
      const thinRatio = Math.min(0.14, 0.075 * effPower);
      const newThick = Math.max(minThick, seg.thicknessMm * (1 - thinRatio));
      const actualRatio = seg.thicknessMm / newThick;
      seg.thicknessMm = Number(newThick.toFixed(2));

      if (mode === 'flat') {
        seg.lengthMm = Number((seg.lengthMm * (1 + (actualRatio - 1) * 0.78)).toFixed(2));
        seg.widthMm = Number((seg.widthMm * (1 + (actualRatio - 1) * 0.22)).toFixed(2));
      } else {
        seg.widthMm = Number((seg.widthMm * (1 + (actualRatio - 1) * 0.74)).toFixed(2));
        seg.lengthMm = Number((seg.lengthMm * (1 + (actualRatio - 1) * 0.26)).toFixed(2));
      }
    }

    // Anvil heat sink on contact
    seg.temperatureC = Math.max(AMBIENT_TEMP_C, seg.temperatureC - 14 * falloff);
  }

  return { segments: next, handleWeldDelta, event, message };
}

/**
 * Applies a Hydraulic Press squeeze across a 4-segment zone.
 * Superior for setting Damascus/San Mai forge welds and drawing rapidly, but chills steel faster.
 */
export function applyPressCycle(
  segments: BilletSegment[],
  centerIndex: number,
  config: MetallurgyConfig,
  fluxAppliedCount: number
): ForgingActionResult {
  const next = segments.map((s) => ({ ...s }));
  const composite = computeCompositeAlloy(config);
  const centerTemp = next[centerIndex].temperatureC;
  const handleWeldDelta = centerTemp < 780 ? 2.5 : 0.9;

  if (centerTemp < 620) {
    next[centerIndex].crackDamage = Math.min(1, next[centerIndex].crackDamage + 0.18);
    return {
      segments: next,
      handleWeldDelta,
      event: 'too_cold',
      message: 'Pressing cold steel risks snapping the billet! Reheat first.',
    };
  }

  let event: ForgingActionResult['event'] = 'ok';
  let message = 'Hydraulic press drew billet evenly.';

  const offsets = [-2, -1, 0, 1, 2];
  for (const offset of offsets) {
    const idx = centerIndex + offset;
    if (idx < 0 || idx >= next.length) continue;
    const seg = next[idx];
    const falloff = Math.abs(offset) <= 1 ? 1.0 : 0.55;
    const plasticity = Math.max(0.2, Math.min(1.2, (seg.temperatureC - 620) / 440));

    // Press excels at uniform forge welding
    if (config.construction !== 'mono' && seg.weldIntegrity < 1) {
      const inWeldWindow =
        seg.temperatureC >= composite.weldTempMinC - 40 &&
        seg.temperatureC <= composite.weldTempMaxC + 45;
      if (inWeldWindow) {
        const fluxFactor = config.useBoraxFlux && fluxAppliedCount > 0 ? 1.0 : 0.4;
        const easeFactor = 0.72 + (composite.forgeWeldEase / 100) * 0.4;
        seg.weldIntegrity = Math.min(1, seg.weldIntegrity + 0.52 * falloff * fluxFactor * easeFactor);
        if (offset === 0) {
          event = 'forge_welded';
          message =
            fluxFactor < 0.5
              ? 'Hydraulic press fused layers partially, but unfluxed scale weakened the weld.'
              : 'Hydraulic press set a rock-solid forge weld!';
        }
      } else if (offset === 0 && seg.temperatureC < composite.weldTempMinC - 70) {
        event = 'delamination';
        message = 'Pressing un-welded layers below welding heat caused shearing!';
      }
    }

    const minThick = 2.2;
    if (seg.thicknessMm > minThick) {
      const thinRatio = Math.min(0.18, 0.11 * plasticity * falloff);
      const newThick = Math.max(minThick, seg.thicknessMm * (1 - thinRatio));
      const actualRatio = seg.thicknessMm / newThick;
      seg.thicknessMm = Number(newThick.toFixed(2));
      seg.lengthMm = Number((seg.lengthMm * (1 + (actualRatio - 1) * 0.68)).toFixed(2));
      seg.widthMm = Number((seg.widthMm * (1 + (actualRatio - 1) * 0.32)).toFixed(2));
    }

    // Heavy press dies act as a strong heat sink
    seg.temperatureC = Math.max(AMBIENT_TEMP_C, seg.temperatureC - 34 * falloff);
  }

  return { segments: next, handleWeldDelta, event, message };
}

/**
 * Folds a welded Damascus billet to double layer count.
 */
export function foldBillet(segments: BilletSegment[]): BilletSegment[] {
  return segments.map((seg) => ({
    ...seg,
    lengthMm: Number((seg.lengthMm * 0.55).toFixed(2)),
    thicknessMm: Number((seg.thicknessMm * 1.85).toFixed(2)),
    // New fold seam needs to be re-fluxed and forge-welded
    weldIntegrity: Math.min(seg.weldIntegrity, 0.28),
  }));
}

export interface BilletMetrics {
  totalLengthMm: number;
  avgWidthMm: number;
  avgThicknessMm: number;
  avgTempC: number;
  minTempC: number;
  maxTempC: number;
  avgWeldIntegrity: number; // 0..100
  avgGrainHealth: number; // 0..100
  avgDecarb: number; // 0..100
  avgCrackDamage: number; // 0..100
  lengthReady: boolean;
  widthReady: boolean;
  weldReady: boolean;
  readyForShaping: boolean;
}

export function computeBilletMetrics(
  segments: BilletSegment[],
  config: MetallurgyConfig
): BilletMetrics {
  const arch = ARCHETYPES[config.archetypeId];
  const n = segments.length;
  const totalLengthMm = segments.reduce((s, seg) => s + seg.lengthMm, 0);
  const avgWidthMm = segments.reduce((s, seg) => s + seg.widthMm, 0) / n;
  const avgThicknessMm = segments.reduce((s, seg) => s + seg.thicknessMm, 0) / n;
  const avgTempC = segments.reduce((s, seg) => s + seg.temperatureC, 0) / n;
  const minTempC = Math.min(...segments.map((s) => s.temperatureC));
  const maxTempC = Math.max(...segments.map((s) => s.temperatureC));
  const avgWeldIntegrity = (segments.reduce((s, seg) => s + seg.weldIntegrity, 0) / n) * 100;
  const avgGrainHealth = (segments.reduce((s, seg) => s + seg.grainHealth, 0) / n) * 100;
  const avgDecarb = (segments.reduce((s, seg) => s + seg.decarbDepth, 0) / n) * 100;
  const avgCrackDamage = (segments.reduce((s, seg) => s + seg.crackDamage, 0) / n) * 100;

  const lengthReady = totalLengthMm >= arch.targetLengthMm.min;
  const widthReady = avgWidthMm >= arch.targetWidthMm.min * 0.9;
  const weldReady = config.construction === 'mono' || avgWeldIntegrity >= 78;

  return {
    totalLengthMm: Math.round(totalLengthMm),
    avgWidthMm: Number(avgWidthMm.toFixed(1)),
    avgThicknessMm: Number(avgThicknessMm.toFixed(1)),
    avgTempC: Math.round(avgTempC),
    minTempC: Math.round(minTempC),
    maxTempC: Math.round(maxTempC),
    avgWeldIntegrity: Math.round(avgWeldIntegrity),
    avgGrainHealth: Math.round(avgGrainHealth),
    avgDecarb: Math.round(avgDecarb),
    avgCrackDamage: Math.round(avgCrackDamage),
    lengthReady,
    widthReady,
    weldReady,
    readyForShaping: lengthReady && widthReady && weldReady,
  };
}
