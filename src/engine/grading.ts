import {
  ARCHETYPES,
  computeCompositeAlloy,
  GUARD_MATERIALS,
  HANDLE_MATERIALS,
} from './alloys';
import { computeBilletMetrics } from './forging';
import type {
  CraftReport,
  CraftState,
  GuardMaterialId,
  HandleMaterialId,
  ProofTestResults,
  TangType,
} from './types';

/**
 * Estimates weapon mass (g) and Point of Balance (mm forward of the guard).
 */
export function computeHandlePhysics(
  state: CraftState,
  tangType: TangType,
  guardMaterial: GuardMaterialId,
  handleMaterial: HandleMaterialId
): { totalWeightGrams: number; balancePointMm: number } {
  const metrics = computeBilletMetrics(state.segments, state.metallurgy);
  // Steel density ~ 7.85 g/cm^3; blade tapering reduces solid volume to ~58% of bounding box
  const bladeVolCm3 =
    (metrics.totalLengthMm * metrics.avgWidthMm * metrics.avgThicknessMm * 0.58) / 1000;
  const bladeMass = Math.max(120, Math.round(bladeVolCm3 * 7.85));

  const guardMass = GUARD_MATERIALS[guardMaterial].massGrams;
  const handleBase = HANDLE_MATERIALS[handleMaterial].massGrams;
  const tangMass = tangType === 'full' ? Math.round(bladeMass * 0.24) : Math.round(bladeMass * 0.11);
  const pommelCounterweight =
    state.metallurgy.archetypeId === 'longsword'
      ? 240
      : state.metallurgy.archetypeId === 'shortsword'
        ? 145
        : 35;

  const totalWeightGrams = bladeMass + guardMass + handleBase + tangMass + pommelCounterweight;

  // Torque balance around guard (x = 0)
  const bladeCoM = metrics.totalLengthMm * 0.42;
  const handleCoM = -85;
  const pommelCoM = -160;
  const netMoment =
    bladeMass * bladeCoM + (handleBase + tangMass) * handleCoM + pommelCounterweight * pommelCoM;

  const balancePointMm = Math.round(netMoment / totalWeightGrams);
  return { totalWeightGrams, balancePointMm };
}

/**
 * Computes the comprehensive Metallurgical & Craftsmanship Report Card from all 9 stages.
 */
export function computeCraftReport(state: CraftState): CraftReport {
  const arch = ARCHETYPES[state.metallurgy.archetypeId];
  const composite = computeCompositeAlloy(state.metallurgy);
  const metrics = computeBilletMetrics(state.segments, state.metallurgy);
  const ht = state.heatTreat;

  const hrc = ht.tempered ? ht.finalHrc : ht.quenched ? ht.asQuenchedHrc : 22;

  // 1. Hardness score relative to archetype ideal HRC window
  let hardnessScore = 100;
  if (hrc < arch.idealHrc.min) {
    hardnessScore = Math.max(10, 100 - (arch.idealHrc.min - hrc) * 7.5);
  } else if (hrc > arch.idealHrc.max) {
    // Too hard for a sword/hatchet causes brittleness penalty
    hardnessScore = Math.max(35, 100 - (hrc - arch.idealHrc.max) * 9);
  }
  hardnessScore = Math.max(0, Math.round(hardnessScore - state.shaping.overheatPenalty * 0.6));

  // 2. Toughness & Flexibility
  const untemperedPenalty = ht.quenched && !ht.tempered ? 42 : 0;
  const grainFactor = 0.5 + 0.5 * (metrics.avgGrainHealth / 100);
  const crackPenalty = metrics.avgCrackDamage * 0.6 + (ht.cracked ? 24 : 0);
  const toughness = Math.max(
    5,
    Math.min(
      100,
      Math.round(
        (ht.tempered ? ht.finalToughness : composite.toughness * 0.75) * grainFactor -
          untemperedPenalty -
          crackPenalty
      )
    )
  );

  const flexibility = Math.max(
    5,
    Math.min(
      100,
      Math.round(
        composite.flexibility * (ht.tempered ? 1.0 : 0.6) * grainFactor -
          Math.max(0, (hrc - 58) * 3.5) -
          crackPenalty * 0.5
      )
    )
  );

  // 3. Edge Retention
  const decarbPenalty = metrics.avgDecarb * 0.35;
  const edgeRetention = Math.max(
    5,
    Math.min(
      100,
      Math.round(
        composite.edgeRetention * (0.45 + 0.55 * Math.min(1, hrc / Math.max(1, arch.idealHrc.min))) -
          decarbPenalty -
          state.shaping.overheatPenalty * 0.5
      )
    )
  );

  // 4. Weld & Structural Integrity
  const warpPenalty = ht.warped && !ht.warpRepaired ? 18 : 0;
  const weldIntegrity = Math.max(
    10,
    Math.min(100, Math.round(metrics.avgWeldIntegrity - crackPenalty * 0.5 - warpPenalty))
  );

  // 5. Edge Keenness (Stage 7)
  const edgeKeenness = Math.round(state.sharpening.edgeKeenness);

  // 6. Balance & Ergonomics (Stage 8)
  const pobDiff = Math.abs(state.handle.balancePointMm - arch.idealBalanceMm);
  const pobScore = Math.max(30, 100 - pobDiff * 0.65);
  const balanceScore = Math.round(pobScore * 0.55 + state.handle.fitQuality * 0.45);

  // 7. Aesthetics / Finish (Stages 5, 8, 9)
  const polishBase =
    state.polish.finishLevel === 'mirror' ? 96 : state.polish.finishLevel === 'satin' ? 84 : 58;
  const etchBonus =
    state.metallurgy.construction !== 'mono' && state.polish.acidEtched
      ? Math.round(state.polish.etchContrast * 0.14)
      : ht.hamonVisibility > 50 && state.polish.acidEtched
        ? 10
        : 0;
  const pittingPenalty = state.polish.surfacePitting * 0.45;
  const aesthetics = Math.max(
    15,
    Math.min(
      100,
      Math.round(
        polishBase * 0.55 +
          state.shaping.profileAccuracy * 0.3 +
          state.handle.fitQuality * 0.15 +
          etchBonus -
          pittingPenalty
      )
    )
  );

  // Weighted overall score
  const w = arch.weights;
  const mechanicalCore =
    hardnessScore * w.hardness +
    toughness * w.toughness +
    edgeRetention * w.edgeRetention +
    flexibility * w.flexibility +
    balanceScore * w.balance;

  const failurePenalty = state.failures.reduce((s, f) => s + f.qualityPenalty, 0);
  const overallScore = Math.max(
    0,
    Math.min(
      100,
      Math.round(
        mechanicalCore * 0.55 +
          weldIntegrity * 0.15 +
          edgeKeenness * 0.15 +
          aesthetics * 0.15 -
          failurePenalty * 0.35
      )
    )
  );

  const grade: CraftReport['grade'] =
    overallScore >= 94
      ? 'S+'
      : overallScore >= 88
        ? 'S'
        : overallScore >= 80
          ? 'A'
          : overallScore >= 70
            ? 'B'
            : overallScore >= 58
              ? 'C'
              : overallScore >= 45
                ? 'D'
                : 'F';

  // Build diagnostics
  const diagnostics: CraftReport['diagnostics'] = [];

  if (hrc >= arch.idealHrc.min && hrc <= arch.idealHrc.max) {
    diagnostics.push({
      label: 'Heat Treatment',
      status: 'great',
      detail: `${hrc} HRC hits the sweet spot (${arch.idealHrc.min}–${arch.idealHrc.max} HRC) for a ${arch.name}.`,
    });
  } else if (hrc < arch.idealHrc.min) {
    diagnostics.push({
      label: 'Under-Hardened Blade',
      status: 'issue',
      detail: `${hrc} HRC is softer than ideal (${arch.idealHrc.min}–${arch.idealHrc.max} HRC). Check alloy carbon, quench temp, or medium.`,
    });
  } else {
    diagnostics.push({
      label: 'Over-Hard / Brittle',
      status: 'issue',
      detail: `${hrc} HRC exceeds ideal toughness range; temper higher to avoid chipping or snapping.`,
    });
  }

  if (state.metallurgy.construction !== 'mono') {
    diagnostics.push({
      label: 'Forge Welding',
      status: weldIntegrity >= 85 ? 'great' : weldIntegrity >= 65 ? 'ok' : 'issue',
      detail:
        weldIntegrity >= 85
          ? `Solid ${state.totalLayers}-layer fusion with minimal scale inclusions.`
          : `Weld integrity (${weldIntegrity}%) shows partial delamination or unfluxed seams.`,
    });
  }

  if (edgeKeenness >= 85) {
    diagnostics.push({
      label: 'Edge Geometry',
      status: 'great',
      detail: `Razor apex (${edgeKeenness}/100) with clean burr removal.`,
    });
  } else {
    diagnostics.push({
      label: 'Edge Sharpening',
      status: edgeKeenness >= 65 ? 'ok' : 'issue',
      detail: `Edge keenness (${edgeKeenness}/100) could be improved with finer whetstones and steadier angle.`,
    });
  }

  if (metrics.avgGrainHealth < 75) {
    diagnostics.push({
      label: 'Grain Structure',
      status: 'issue',
      detail: `Overheating or cold forging coarsened the grain (${metrics.avgGrainHealth}% health).`,
    });
  }

  if (ht.hamonVisibility >= 65) {
    diagnostics.push({
      label: 'Differential Hamon',
      status: 'great',
      detail: `Clay-quenched hamon line stands out clearly (${ht.hamonVisibility}% contrast).`,
    });
  }

  return {
    overallScore,
    grade,
    hrc,
    edgeRetention,
    toughness,
    flexibility,
    weldIntegrity,
    edgeKeenness,
    balanceScore,
    aesthetics,
    diagnostics,
  };
}

export function evaluateProofTests(
  state: CraftState,
  report: CraftReport
): Pick<ProofTestResults, 'flexPassed' | 'flexNote' | 'cutScore' | 'cutNote' | 'impactPassed' | 'impactNote'> {
  const flexPassed = report.flexibility >= 52 && report.toughness >= 50 && !state.heatTreat.cracked;
  const flexNote = flexPassed
    ? `Blade flexed cleanly and returned true without taking a permanent set (${report.flexibility}/100 flex).`
    : report.hrc > 62 && !state.heatTreat.tempered
      ? 'Untempered martensite snapped under lateral bend!'
      : 'Blade took a slight permanent bend or micro-fractured under lateral load.';

  const cutScore = Math.round(report.edgeKeenness * 0.55 + report.edgeRetention * 0.3 + report.balanceScore * 0.15);
  const cutNote =
    cutScore >= 85
      ? 'Effortless, whisper-clean slice through rolled tatami and hemp rope!'
      : cutScore >= 65
        ? 'Clean cut with minor drag through heavy rope.'
        : 'Edge wedged and tore rather than slicing cleanly.';

  const impactPassed =
    report.toughness >= 58 && report.weldIntegrity >= 68 && state.handle.fitQuality >= 60;
  const impactNote = impactPassed
    ? 'Zero edge rolling, zero delamination, and rock-solid handle after hardwood impact!'
    : report.weldIntegrity < 68
      ? 'Impact shock exposed a weak forge-weld seam!'
      : state.handle.fitQuality < 60
        ? 'Handle pins rattled loose under impact shock.'
        : 'Edge micro-chipped against dense hardwood.';

  return {
    flexPassed,
    flexNote,
    cutScore,
    cutNote,
    impactPassed,
    impactNote,
  };
}
