import { computeCompositeAlloy } from './alloys';
import type {
  BilletSegment,
  HeatTreatState,
  MetallurgyConfig,
  QuenchMedium,
} from './types';

export interface QuenchOutcome {
  martensitePct: number;
  asQuenchedHrc: number;
  quenchEvenness: number;
  warped: boolean;
  cracked: boolean;
  hamonVisibility: number;
  feedback: string;
}

/**
 * Evaluates quenching physics based on billet segment temperatures, alloy critical temp,
 * quench medium cooling rate, clay coating, and grain health.
 */
export function evaluateQuench(
  segments: BilletSegment[],
  config: MetallurgyConfig,
  medium: QuenchMedium,
  clayApplied: boolean,
  normalizedCount: number,
  roll: () => number = Math.random
): QuenchOutcome {
  const composite = computeCompositeAlloy(config);
  const avgTemp = segments.reduce((s, seg) => s + seg.temperatureC, 0) / segments.length;
  const minTemp = Math.min(...segments.map((s) => s.temperatureC));
  const maxTemp = Math.max(...segments.map((s) => s.temperatureC));
  const spread = maxTemp - minTemp;
  const quenchEvenness = Math.max(20, Math.min(100, Math.round(100 - spread * 0.45)));

  const avgGrain =
    segments.reduce((s, seg) => s + seg.grainHealth, 0) / segments.length;
  const normBonus = Math.min(0.18, normalizedCount * 0.09);
  const effectiveGrain = Math.min(1, avgGrain + normBonus);

  // 1. Austenitization readiness (must be at or slightly above criticalTempC, not wildly overheated)
  let austenitizeFactor = 0;
  if (avgTemp < composite.criticalTempC - 65) {
    austenitizeFactor = 0.1;
  } else if (avgTemp < composite.criticalTempC - 15) {
    austenitizeFactor = 0.55;
  } else if (avgTemp <= composite.criticalTempC + 65) {
    austenitizeFactor = 1.0;
  } else if (avgTemp <= composite.criticalTempC + 140) {
    austenitizeFactor = 0.92; // Overheated: coarse grain & retained austenite
  } else {
    austenitizeFactor = 0.78;
  }

  // 2. Cooling rate vs steel hardenability
  const isPreferred = composite.preferredQuench.includes(medium);
  let coolingEfficiency = 0.25;
  if (medium === 'air') {
    coolingEfficiency = 0.18; // Simple carbon steels pearlite-out in air
  } else if (medium === 'oil') {
    coolingEfficiency = isPreferred ? 0.96 : 0.88;
  } else {
    // Water / Brine cools ultra-fast
    coolingEfficiency = 1.0;
  }

  // 3. Martensite conversion & As-Quenched HRC
  const martensitePct = Math.round(
    Math.max(5, Math.min(100, austenitizeFactor * coolingEfficiency * (0.75 + 0.25 * (quenchEvenness / 100)) * 100))
  );

  // Mild steel (1018) maxes out at ~28 HRC regardless of quench
  const baseSoftHrc = 18;
  const asQuenchedHrc = Number(
    (baseSoftHrc + (composite.maxHrc - baseSoftHrc) * (martensitePct / 100)).toFixed(1)
  );

  // 4. Thermal shock: Warp & Crack probability
  const overheatStress = Math.max(0, (avgTemp - (composite.criticalTempC + 60)) / 180);
  const unevennessStress = Math.max(0, (spread - 65) / 180);
  const mediumShock =
    medium === 'brine' ? 0.34 : medium === 'water' ? 0.28 : medium === 'oil' ? 0.04 : 0;
  const alloyCrackSensitivity =
    config.coreAlloy === 'O1' || config.coreAlloy === '5160'
      ? medium === 'water' || medium === 'brine'
        ? 0.42
        : 0.02
      : config.coreAlloy === '1095' || config.coreAlloy === 'W2'
        ? medium === 'water'
          ? 0.22
          : 0.04
        : 0.05;

  const warpProb = Math.min(
    0.85,
    (mediumShock * 0.7 + unevennessStress * 0.65 + overheatStress * 0.4) * (1.25 - effectiveGrain * 0.45)
  );
  const crackProb = Math.min(
    0.85,
    Math.max(
      0,
      (mediumShock * 0.55 + alloyCrackSensitivity + overheatStress * 0.5 - normBonus * 0.5) *
        (1.3 - effectiveGrain * 0.5)
    )
  );

  const warped = medium !== 'air' && avgTemp > 720 && roll() < warpProb;
  const cracked =
    medium !== 'air' &&
    avgTemp > 760 &&
    config.coreAlloy !== '1018' &&
    roll() < crackProb;

  // 5. Hamon visibility if clay-coated & quenched properly
  let hamonVisibility = 0;
  if (clayApplied && martensitePct >= 75) {
    const steelHamonBonus =
      config.coreAlloy === 'W2' ? 1.0 : config.coreAlloy === '1095' ? 0.9 : config.coreAlloy === '1084' ? 0.72 : 0.4;
    const quenchHamonBonus = medium === 'water' || medium === 'brine' ? 1.0 : medium === 'oil' ? 0.78 : 0;
    hamonVisibility = Math.round(100 * steelHamonBonus * quenchHamonBonus * (quenchEvenness / 100));
  }

  let feedback = `Quenched in ${medium} from ${Math.round(avgTemp)}°C → ${asQuenchedHrc} HRC (${martensitePct}% martensite).`;
  if (cracked) {
    feedback = `PING! Thermal shock in ${medium} cracked the blade! You can salvage it (with a penalty) or retry Stage 6.`;
  } else if (warped) {
    feedback = `The blade warped during the ${medium} quench! Straighten it before tempering.`;
  } else if (medium === 'air') {
    feedback = `Air cooling was too slow for ${config.coreAlloy} — blade stayed soft (${asQuenchedHrc} HRC).`;
  } else if (avgTemp < composite.criticalTempC - 40) {
    feedback = `Quenched too cold (${Math.round(avgTemp)}°C vs ${composite.criticalTempC}°C critical) — incomplete hardening.`;
  } else if (hamonVisibility >= 65) {
    feedback += ' Crisp differential hamon line formed along the clay border!';
  }

  return {
    martensitePct,
    asQuenchedHrc,
    quenchEvenness,
    warped,
    cracked,
    hamonVisibility,
    feedback,
  };
}

/**
 * Evaluates oven tempering: lowers as-quenched brittleness while trading a few HRC points for toughness.
 */
export function evaluateTemper(
  heatTreat: HeatTreatState,
  config: MetallurgyConfig,
  temperTempC: number,
  temperCycles: number
): { finalHrc: number; finalToughness: number; feedback: string } {
  const composite = computeCompositeAlloy(config);
  const clampedTemp = Math.max(150, Math.min(280, temperTempC));
  const cycles = Math.max(1, Math.min(2, temperCycles));

  // HRC drops roughly 0.055 HRC per °C above 160°C
  const hrcDrop = Math.max(0, (clampedTemp - 160) * 0.055) + (cycles === 2 ? 0.5 : 0);
  const finalHrc = Number(Math.max(20, heatTreat.asQuenchedHrc - hrcDrop).toFixed(1));

  // Toughness jumps dramatically once tempered above 180°C; 2 cycles stabilize retained austenite
  const temperFactor = Math.min(1.08, 0.45 + ((clampedTemp - 150) / 110) * 0.55 + (cycles === 2 ? 0.08 : 0));
  const claySpineBonus = heatTreat.clayApplied ? 9 : 0;
  const finalToughness = Math.min(
    100,
    Math.round(composite.toughness * temperFactor + claySpineBonus)
  );

  let feedback = `Tempered at ${clampedTemp}°C (${cycles}x) → ${finalHrc} HRC, Toughness ${finalToughness}/100.`;
  if (clampedTemp < 180) {
    feedback += ' Very hard edge, though slightly brittle under impact.';
  } else if (clampedTemp > 240) {
    feedback += ' Spring temper — exceptional flex and shock resistance.';
  } else {
    feedback += ' Balanced straw-bronze temper.';
  }

  return { finalHrc, finalToughness, feedback };
}
