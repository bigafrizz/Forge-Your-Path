import { describe, expect, it } from 'vitest';
import {
  computeCompositeAlloy,
  generateMetallurgicalHints,
  isArrowArchetype,
} from '../alloys';
import {
  applySketchStroke,
  createDesignFromArchetype,
  defaultSymmetryForArchetype,
  designToSilhouette,
  evaluateDesignMetrics,
  smoothDesign,
} from '../design';
import {
  applyHammerStrike,
  applyPressCycle,
  computeBilletMetrics,
  createInitialSegments,
  evaluateSpotWeld,
  foldBillet,
} from '../forging';
import {
  computeArrowPhysics,
  computeCraftReport,
  evaluateProofTests,
} from '../grading';
import { evaluateQuench, evaluateTemper } from '../heatTreat';
import { craftReducer, createInitialCraftState } from '../store';
import {
  getForgeZoneTemp,
  isMagnetic,
  stepAirCooling,
  stepForgeThermal,
  temperatureToRgb,
} from '../thermal';
import type { MetallurgyConfig } from '../types';

describe('Metallurgy & Contextual Hints', () => {
  it('warns when 1018 mild steel is used as cutting core', () => {
    const cfg: MetallurgyConfig = {
      archetypeId: 'chef_knife',
      construction: 'mono',
      coreAlloy: '1018',
      secondaryAlloy: '15N20',
      initialLayers: 1,
      useBoraxFlux: false,
      useAntiScale: false,
    };
    const hints = generateMetallurgicalHints(cfg);
    expect(hints.some((h) => h.severity === 'warning' && h.title.includes('1018'))).toBe(true);
  });

  it('produces high Damascus contrast for 1095 + 15N20 and warns if borax is missing', () => {
    const cfg: MetallurgyConfig = {
      archetypeId: 'shortsword',
      construction: 'damascus',
      coreAlloy: '1095',
      secondaryAlloy: '15N20',
      initialLayers: 9,
      useBoraxFlux: false,
      useAntiScale: false,
    };
    const composite = computeCompositeAlloy(cfg);
    expect(composite.etchContrastPotential).toBeGreaterThanOrEqual(80);
    const hints = generateMetallurgicalHints(cfg);
    expect(hints.some((h) => h.title.includes('Borax'))).toBe(true);
  });

  it('rewards 5160 spring steel on a Longsword', () => {
    const cfg: MetallurgyConfig = {
      archetypeId: 'longsword',
      construction: 'mono',
      coreAlloy: '5160',
      secondaryAlloy: '15N20',
      initialLayers: 1,
      useBoraxFlux: false,
      useAntiScale: false,
    };
    const hints = generateMetallurgicalHints(cfg);
    expect(hints.some((h) => h.severity === 'good')).toBe(true);
  });
});

describe('Thermal Physics', () => {
  it('maps ambient steel to grey and incandescent steel to bright yellow-white', () => {
    const cold = temperatureToRgb(25);
    const hot = temperatureToRgb(1260);
    expect(cold.r).toBeLessThan(100);
    expect(hot.r).toBe(255);
    expect(hot.g).toBeGreaterThan(240);
  });

  it('detects Curie magnetic transition at 770°C', () => {
    expect(isMagnetic(720)).toBe(true);
    expect(isMagnetic(800)).toBe(false);
  });

  it('heats billet segments inside the forge hot zone and cools them in air', () => {
    const cfg: MetallurgyConfig = {
      archetypeId: 'chef_knife',
      construction: 'mono',
      coreAlloy: '1084',
      secondaryAlloy: '15N20',
      initialLayers: 1,
      useBoraxFlux: false,
      useAntiScale: true,
    };
    const hotZoneTemp = getForgeZoneTemp(0.56, 80);
    const doorTemp = getForgeZoneTemp(0.05, 80);
    expect(hotZoneTemp).toBeGreaterThan(doorTemp + 200);

    let segments = createInitialSegments(cfg);
    for (let i = 0; i < 40; i++) {
      segments = stepForgeThermal(segments, 0.72, 80, 0.2, cfg, 0).segments;
    }
    const maxAfterHeat = Math.max(...segments.map((s) => s.temperatureC));
    expect(maxAfterHeat).toBeGreaterThan(950);

    const cooled = stepAirCooling(segments, 5, 1.0);
    const maxAfterCool = Math.max(...cooled.map((s) => s.temperatureC));
    expect(maxAfterCool).toBeLessThan(maxAfterHeat);
  });
});

describe('Spot Welding & Forging Mechanics', () => {
  it('distinguishes cold tack, optimal weld, and burn-through', () => {
    const cold = evaluateSpotWeld(70, 0.4);
    const good = evaluateSpotWeld(140, 1.25);
    const burn = evaluateSpotWeld(210, 2.2);

    expect(cold.quality).toBeLessThan(55);
    expect(good.quality).toBeGreaterThanOrEqual(90);
    expect(good.burnedThrough).toBe(false);
    expect(burn.burnedThrough).toBe(true);
  });

  it('sets Damascus forge welds at welding heat with flux and draws length/width', () => {
    const cfg: MetallurgyConfig = {
      archetypeId: 'shortsword',
      construction: 'damascus',
      coreAlloy: '1095',
      secondaryAlloy: '15N20',
      initialLayers: 9,
      useBoraxFlux: true,
      useAntiScale: false,
    };
    const segments = createInitialSegments(cfg).map((s) => ({ ...s, temperatureC: 1180 }));
    const initialMetrics = computeBilletMetrics(segments, cfg);
    expect(initialMetrics.avgWeldIntegrity).toBe(0);

    const pressed = applyPressCycle(segments, 6, cfg, 1);
    expect(pressed.event).toBe('forge_welded');
    expect(pressed.segments[6].weldIntegrity).toBeGreaterThan(0.4);

    const hammered = applyHammerStrike(pressed.segments, 6, 'flat', 0.9, cfg, 1);
    expect(hammered.segments[6].lengthMm).toBeGreaterThan(segments[6].lengthMm);
    expect(hammered.segments[6].thicknessMm).toBeLessThan(segments[6].thicknessMm);

    const folded = foldBillet(hammered.segments);
    expect(folded[6].thicknessMm).toBeGreaterThan(hammered.segments[6].thicknessMm);
  });

  it('penalizes cold forging below 560°C', () => {
    const cfg: MetallurgyConfig = {
      archetypeId: 'dagger',
      construction: 'mono',
      coreAlloy: '1095',
      secondaryAlloy: '15N20',
      initialLayers: 1,
      useBoraxFlux: false,
      useAntiScale: false,
    };
    const coldSegs = createInitialSegments(cfg).map((s) => ({ ...s, temperatureC: 300 }));
    const res = applyHammerStrike(coldSegs, 5, 'flat', 0.8, cfg, 0);
    expect(res.event).toBe('too_cold');
    expect(res.segments[5].crackDamage).toBeGreaterThan(0);
  });
});

describe('Heat Treatment & Grading', () => {
  it('hardens 1095 properly in oil at critical temp and softens in air', () => {
    const cfg: MetallurgyConfig = {
      archetypeId: 'chef_knife',
      construction: 'mono',
      coreAlloy: '1095',
      secondaryAlloy: '15N20',
      initialLayers: 1,
      useBoraxFlux: false,
      useAntiScale: false,
    };
    const hotSegs = createInitialSegments(cfg).map((s) => ({ ...s, temperatureC: 825 }));

    const oilRes = evaluateQuench(hotSegs, cfg, 'oil', true, 1, () => 0.99);
    const airRes = evaluateQuench(hotSegs, cfg, 'air', false, 0, () => 0.99);

    expect(oilRes.asQuenchedHrc).toBeGreaterThan(60);
    expect(oilRes.hamonVisibility).toBeGreaterThan(50);
    expect(airRes.asQuenchedHrc).toBeLessThan(35);

    const tempered = evaluateTemper(
      {
        ...createInitialCraftState().heatTreat,
        asQuenchedHrc: oilRes.asQuenchedHrc,
        clayApplied: true,
        quenched: true,
      },
      cfg,
      200,
      2
    );
    expect(tempered.finalHrc).toBeLessThan(oilRes.asQuenchedHrc);
    expect(tempered.finalHrc).toBeGreaterThan(58);
    expect(tempered.finalToughness).toBeGreaterThan(45);
  });

  it('produces a high grade and passing proof tests for a well-crafted blade', () => {
    const state = createInitialCraftState();
    state.segments = state.segments.map((s) => ({ ...s, weldIntegrity: 0.98, grainHealth: 0.96 }));
    state.shaping.profileAccuracy = 92;
    state.heatTreat = {
      ...state.heatTreat,
      quenched: true,
      tempered: true,
      asQuenchedHrc: 63,
      finalHrc: 57.5,
      finalToughness: 84,
      martensitePct: 95,
    };
    state.sharpening.edgeKeenness = 94;
    state.handle.fitQuality = 92;
    state.polish.finishLevel = 'mirror';
    state.polish.acidEtched = true;
    state.polish.etchContrast = 90;

    const report = computeCraftReport(state);
    expect(report.overallScore).toBeGreaterThanOrEqual(85);
    expect(['S+', 'S', 'A']).toContain(report.grade);

    const tests = evaluateProofTests(state, report);
    expect(tests.flexPassed).toBe(true);
    expect(tests.impactPassed).toBe(true);
    expect(tests.cutScore).toBeGreaterThan(80);
  });
});

describe('Pause Controls', () => {
  it('toggles and sets paused state and auto-unpauses on stage change or checkpoint retry', () => {
    let state = createInitialCraftState();
    expect(state.isPaused).toBe(false);

    state = craftReducer(state, { type: 'TOGGLE_PAUSE' });
    expect(state.isPaused).toBe(true);

    state = craftReducer(state, { type: 'GO_TO_STAGE', stage: 3 });
    expect(state.stage).toBe(3);
    expect(state.isPaused).toBe(false);

    state = craftReducer(state, { type: 'SET_PAUSED', paused: true });
    expect(state.isPaused).toBe(true);

    state = craftReducer(state, { type: 'RETRY_CURRENT_STAGE' });
    expect(state.isPaused).toBe(false);
  });
});

describe('Forged Arrows & FOC Balance Physics', () => {
  it('identifies arrow archetypes and surfaces tailored broadhead/bodkin hints', () => {
    expect(isArrowArchetype('broadhead_arrow')).toBe(true);
    expect(isArrowArchetype('bodkin_arrow')).toBe(true);
    expect(isArrowArchetype('longsword')).toBe(false);

    const broadheadHints = generateMetallurgicalHints({
      archetypeId: 'broadhead_arrow',
      construction: 'mono',
      coreAlloy: '1095',
      secondaryAlloy: '15N20',
      initialLayers: 1,
      useBoraxFlux: false,
      useAntiScale: false,
    });
    expect(broadheadHints.some((h) => h.severity === 'good' && h.title.includes('Broadhead'))).toBe(true);

    const bodkinHints = generateMetallurgicalHints({
      archetypeId: 'bodkin_arrow',
      construction: 'mono',
      coreAlloy: '1095',
      secondaryAlloy: '15N20',
      initialLayers: 1,
      useBoraxFlux: false,
      useAntiScale: false,
    });
    expect(bodkinHints.some((h) => h.severity === 'warning' && h.title.includes('Tip-Snapping'))).toBe(true);
  });

  it('reaches target dimensions via forging for both Broadhead and Bodkin mono-steel arrows', () => {
    for (const archetypeId of ['broadhead_arrow', 'bodkin_arrow'] as const) {
      const cfg: MetallurgyConfig = {
        archetypeId,
        construction: 'mono',
        coreAlloy: '1084',
        secondaryAlloy: '15N20',
        initialLayers: 1,
        useBoraxFlux: false,
        useAntiScale: false,
      };
      let segs = createInitialSegments(cfg);
      for (let round = 0; round < 6; round++) {
        segs = segs.map((s) => ({ ...s, temperatureC: 1080 }));
        for (let i = 1; i < segs.length; i += 2) {
          segs = applyHammerStrike(segs, i, 'flat', 0.9, cfg, 0).segments;
          segs = applyHammerStrike(segs, i, 'cross_peen', 0.9, cfg, 0).segments;
        }
      }
      const metrics = computeBilletMetrics(segs, cfg);
      expect(metrics.readyForShaping).toBe(true);
    }
  });

  it('computes realistic FOC % and flight stability across shaft and fletching choices', () => {
    let state = createInitialCraftState();
    state = craftReducer(state, {
      type: 'UPDATE_METALLURGY',
      patch: { archetypeId: 'broadhead_arrow', construction: 'mono', coreAlloy: '1095' },
    });

    const cedarHelical = computeArrowPhysics(state, {
      mountType: 'socket',
      shaftMaterial: 'cedar',
      shaftLengthMm: 760,
      fletchingMaterial: 'turkey',
      fletchingStyle: 'helical',
      fletchingCount: 3,
    });
    expect(cedarHelical.focPercent).toBeGreaterThanOrEqual(11);
    expect(cedarHelical.focPercent).toBeLessThanOrEqual(16);

    const carbonHelical = computeArrowPhysics(state, {
      mountType: 'socket',
      shaftMaterial: 'carbon',
      shaftLengthMm: 760,
      fletchingMaterial: 'turkey',
      fletchingStyle: 'helical',
      fletchingCount: 3,
    });
    const ashHelical = computeArrowPhysics(state, {
      mountType: 'socket',
      shaftMaterial: 'ash',
      shaftLengthMm: 760,
      fletchingMaterial: 'turkey',
      fletchingStyle: 'helical',
      fletchingCount: 3,
    });
    expect(carbonHelical.focPercent).toBeGreaterThan(ashHelical.focPercent);

    const cedarStraight = computeArrowPhysics(state, {
      mountType: 'socket',
      shaftMaterial: 'cedar',
      shaftLengthMm: 760,
      fletchingMaterial: 'turkey',
      fletchingStyle: 'straight',
      fletchingCount: 3,
    });
    expect(cedarHelical.flightStability).toBeGreaterThan(cedarStraight.flightStability);

    // Grade & proof-test a finished Broadhead arrow
    state = craftReducer(state, {
      type: 'UPDATE_ARROW',
      patch: {
        mountType: 'socket',
        shaftMaterial: 'cedar',
        shaftLengthMm: 760,
        fletchingMaterial: 'turkey',
        fletchingStyle: 'helical',
        fletchingCount: 3,
        headMounted: true,
        fletchingSeating: [100, 100, 100],
        fitQuality: 100,
      },
    });
    state.segments = state.segments.map((s) => ({ ...s, weldIntegrity: 1, grainHealth: 0.96 }));
    state.shaping.profileAccuracy = 92;
    state.heatTreat = {
      ...state.heatTreat,
      quenched: true,
      tempered: true,
      asQuenchedHrc: 64,
      finalHrc: 60.5,
      finalToughness: 78,
      martensitePct: 96,
    };
    state.sharpening.edgeKeenness = 92;
    state.polish.finishLevel = 'mirror';

    const report = computeCraftReport(state);
    expect(report.overallScore).toBeGreaterThanOrEqual(85);
    expect(report.diagnostics.some((d) => d.label === 'FOC Balance & Fletching')).toBe(true);

    const tests = evaluateProofTests(state, report);
    expect(tests.flexPassed).toBe(true);
    expect(tests.impactPassed).toBe(true);
    expect(tests.cutScore).toBeGreaterThan(80);
  });
});

describe('Blueprint Design Sketching (Stage 1A)', () => {
  it('sets sensible default symmetry per weapon archetype', () => {
    expect(defaultSymmetryForArchetype('dagger')).toBe(true);
    expect(defaultSymmetryForArchetype('broadhead_arrow')).toBe(true);
    expect(defaultSymmetryForArchetype('chef_knife')).toBe(false);
    expect(defaultSymmetryForArchetype('hatchet')).toBe(false);
  });

  it('applies sketch strokes with positive thickness clamping and mirror symmetry', () => {
    let design = createDesignFromArchetype('dagger');
    expect(design.isCustomized).toBe(false);

    design = applySketchStroke(design, 0.4, -0.35, 0.7, -0.4);
    expect(design.isCustomized).toBe(true);
    for (let i = 0; i < design.topProfile.length - 1; i++) {
      expect(design.bottomProfile[i] - design.topProfile[i]).toBeGreaterThanOrEqual(0.079);
      expect(design.bottomProfile[i]).toBeCloseTo(-design.topProfile[i], 3);
    }

    // Extreme stroke pushing edge past spine stays strictly above minimum thickness
    let asym = createDesignFromArchetype('chef_knife');
    asym = applySketchStroke(asym, 0.5, 0.45, 0.5, -0.45);
    asym = applySketchStroke(asym, 0.5, 0.0, 0.5, 0.02);
    const midIdx = Math.round(0.5 * (asym.topProfile.length - 1));
    expect(asym.bottomProfile[midIdx] - asym.topProfile[midIdx]).toBeGreaterThanOrEqual(0.079);
  });

  it('smooths harsh sketch jaggedness while preserving valid silhouettes and metrics', () => {
    let design = createDesignFromArchetype('chef_knife');
    design = applySketchStroke(design, 0.5, -0.48, 0.5, -0.48);
    const spikedTop = design.topProfile[12];
    const smoothed = smoothDesign(design);
    expect(Math.abs(smoothed.topProfile[12])).toBeLessThan(Math.abs(spikedTop));

    // Narrow tang shoulder near u = 0..0.16 triggers thin-neck warning
    let narrowNeck = createDesignFromArchetype('dagger');
    narrowNeck = applySketchStroke(narrowNeck, 0.02, -0.05, 0.14, -0.05);
    const metrics = evaluateDesignMetrics(narrowNeck);
    expect(metrics.neckWidthPct).toBeLessThan(16);
    expect(metrics.feedback.some((f) => f.severity === 'warning')).toBe(true);

    const sil = designToSilhouette(narrowNeck);
    expect(sil.top).toHaveLength(25);
    expect(sil.bottom).toHaveLength(25);
    expect(sil.top[0][0]).toBe(0);
    expect(sil.top[24][0]).toBe(1);
  });

  it('starts at Stage 1A (stage 0), unlocks 1B (stage 1), and resets custom design when switching archetype', () => {
    let state = createInitialCraftState();
    expect(state.stage).toBe(0);
    expect(state.highestStageReached).toBe(0);
    expect(state.design.archetypeId).toBe('shortsword');

    const custom = applySketchStroke(state.design, 0.4, -0.42, 0.75, -0.42);
    state = craftReducer(state, { type: 'SET_DESIGN', design: custom });
    expect(state.design.isCustomized).toBe(true);

    state = craftReducer(state, { type: 'GO_TO_STAGE', stage: 1 });
    expect(state.stage).toBe(1);
    expect(state.highestStageReached).toBe(1);

    state = craftReducer(state, { type: 'UPDATE_METALLURGY', patch: { archetypeId: 'dagger' } });
    expect(state.design.archetypeId).toBe('dagger');
    expect(state.design.isCustomized).toBe(false);
    expect(state.design.mirrorSymmetry).toBe(true);
  });
});
