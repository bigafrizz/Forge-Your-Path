import { describe, expect, it } from 'vitest';
import { computeCompositeAlloy, generateMetallurgicalHints } from '../alloys';
import {
  applyHammerStrike,
  applyPressCycle,
  computeBilletMetrics,
  createInitialSegments,
  evaluateSpotWeld,
  foldBillet,
} from '../forging';
import { computeCraftReport, evaluateProofTests } from '../grading';
import { evaluateQuench, evaluateTemper } from '../heatTreat';
import { createInitialCraftState } from '../store';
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
