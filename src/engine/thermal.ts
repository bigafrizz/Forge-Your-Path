import type { BilletSegment, MetallurgyConfig } from './types';

export const AMBIENT_TEMP_C = 22;
export const CURIE_TEMP_C = 770;
export const BURN_TEMP_C = 1275;

interface ColorStop {
  temp: number;
  r: number;
  g: number;
  b: number;
}

const BLACKBODY_STOPS: ColorStop[] = [
  { temp: 20, r: 74, g: 80, b: 88 },
  { temp: 480, r: 84, g: 76, b: 78 },
  { temp: 560, r: 122, g: 42, b: 36 },
  { temp: 660, r: 176, g: 36, b: 24 },
  { temp: 760, r: 222, g: 58, b: 22 },
  { temp: 880, r: 245, g: 112, b: 24 },
  { temp: 1020, r: 255, g: 170, b: 38 },
  { temp: 1150, r: 255, g: 224, b: 92 },
  { temp: 1260, r: 255, g: 248, b: 196 },
  { temp: 1380, r: 255, g: 255, b: 248 },
];

export function temperatureToRgb(tempC: number): { r: number; g: number; b: number; css: string } {
  const t = Math.max(20, Math.min(1400, tempC));
  for (let i = 0; i < BLACKBODY_STOPS.length - 1; i++) {
    const a = BLACKBODY_STOPS[i];
    const b = BLACKBODY_STOPS[i + 1];
    if (t >= a.temp && t <= b.temp) {
      const f = (t - a.temp) / (b.temp - a.temp);
      const r = Math.round(a.r + (b.r - a.r) * f);
      const g = Math.round(a.g + (b.g - a.g) * f);
      const bl = Math.round(a.b + (b.b - a.b) * f);
      return { r, g, b: bl, css: `rgb(${r}, ${g}, ${bl})` };
    }
  }
  const last = BLACKBODY_STOPS[BLACKBODY_STOPS.length - 1];
  return { r: last.r, g: last.g, b: last.b, css: `rgb(${last.r}, ${last.g}, ${last.b})` };
}

export function getHeatColorName(tempC: number): string {
  if (tempC < 480) return 'Black / Cold';
  if (tempC < 580) return 'Faint Blood Red';
  if (tempC < 700) return 'Dark Cherry';
  if (tempC < 800) return 'Bright Cherry';
  if (tempC < 940) return 'Red-Orange';
  if (tempC < 1080) return 'Bright Orange';
  if (tempC < 1200) return 'Lemon Yellow (Weld Heat)';
  if (tempC < 1275) return 'Incandescent Yellow-White';
  return 'White-Hot / Sparking (Burning!)';
}

export function isMagnetic(tempC: number): boolean {
  return tempC < CURIE_TEMP_C;
}

/**
 * Returns chamber temperature (°C) at normalized forge coordinate x (0 = door, 0.55 = burner hot spot, 1 = back wall).
 */
export function getForgeZoneTemp(zoneX: number, airflow: number): number {
  const clampedAir = Math.max(0, Math.min(100, airflow));
  const peakTemp = 720 + clampedAir * 6.4; // 720°C at idle up to 1360°C at 100% blast
  if (zoneX < 0 || zoneX > 1) {
    return AMBIENT_TEMP_C;
  }
  // Gaussian hot spot centered around x = 0.56
  const dist = zoneX - 0.56;
  const profile = Math.exp(-(dist * dist) / (2 * 0.28 * 0.28));
  const doorCooling = zoneX < 0.14 ? (0.14 - zoneX) * 1.8 : 0;
  return Math.max(AMBIENT_TEMP_C, peakTemp * (0.58 + 0.42 * profile) - doorCooling * 220);
}

export interface ForgeStepResult {
  segments: BilletSegment[];
  burned: boolean;
  weldFatigueDelta: number;
}

/**
 * Advances thermal state of all 12 billet segments inside the forge by dt seconds.
 * billetForgeX (0..1) represents how deep the billet is pushed into the forge.
 */
export function stepForgeThermal(
  segments: BilletSegment[],
  billetForgeX: number,
  airflow: number,
  dt: number,
  config: MetallurgyConfig,
  fluxAppliedCount: number
): ForgeStepResult {
  const n = segments.length;
  const next = segments.map((s) => ({ ...s }));
  let burned = false;
  let weldFatigueDelta = 0;

  // Billet spans ~0.52 of the forge width. billetForgeX = 0 means mostly outside; 0.5 means centered in hot spot; 1.0 means pushed to back wall.
  const billetSpan = 0.52;
  const startX = billetForgeX * 0.85 - 0.3;

  // 1. Direct radiative/convective heat transfer per segment
  for (let i = 0; i < n; i++) {
    const seg = next[i];
    const segX = startX + (i / (n - 1)) * billetSpan;
    const insideForge = segX >= 0 && segX <= 1;
    const envTemp = insideForge ? getForgeZoneTemp(segX, airflow) : AMBIENT_TEMP_C;

    // Thinner segments heat and cool slightly faster
    const massFactor = Math.max(0.55, Math.min(1.45, 10 / Math.max(3, seg.thicknessMm)));
    const rate = insideForge ? 0.46 * massFactor : 0.12 * massFactor;
    seg.temperatureC += (envTemp - seg.temperatureC) * (1 - Math.exp(-rate * dt));

    // Overheating / burning checks
    if (seg.temperatureC > BURN_TEMP_C) {
      burned = true;
      seg.grainHealth = Math.max(0.1, seg.grainHealth - 0.22 * dt);
      seg.decarbDepth = Math.min(1, seg.decarbDepth + 0.18 * dt);
    } else if (seg.temperatureC > 1220) {
      seg.grainHealth = Math.max(0.25, seg.grainHealth - 0.045 * dt);
    }

    // Scale & decarburization at high heat without flux / anti-scale
    if (seg.temperatureC > 900) {
      const protection =
        (config.useAntiScale ? 0.5 : 0) + (fluxAppliedCount > 0 ? 0.35 : 0);
      const decarbRate = Math.max(0.004, 0.025 * (1 - protection));
      seg.decarbDepth = Math.min(1, seg.decarbDepth + decarbRate * dt);
    }
  }

  // 2. 1D longitudinal heat conduction between adjacent segments
  const temps = next.map((s) => s.temperatureC);
  const k = Math.min(0.35, 0.9 * dt);
  for (let i = 0; i < n; i++) {
    let laplacian = 0;
    if (i > 0) laplacian += temps[i - 1] - temps[i];
    if (i < n - 1) laplacian += temps[i + 1] - temps[i];
    next[i].temperatureC = Math.max(AMBIENT_TEMP_C, temps[i] + k * laplacian);
  }

  // 3. Handle weld thermal fatigue (segment 0 is the butt end welded to the forge handle)
  if (next[0].temperatureC > 850) {
    const excess = (next[0].temperatureC - 850) / 400;
    weldFatigueDelta = excess * 3.8 * dt;
  }

  return { segments: next, burned, weldFatigueDelta };
}

/**
 * Advances air/anvil cooling when billet is outside the forge (Stage 4 / Stage 6 transition).
 */
export function stepAirCooling(
  segments: BilletSegment[],
  dt: number,
  contactFactor = 1.0
): BilletSegment[] {
  const n = segments.length;
  const next = segments.map((s) => ({ ...s }));

  for (let i = 0; i < n; i++) {
    const seg = next[i];
    const massFactor = Math.max(0.6, Math.min(1.5, 9 / Math.max(3, seg.thicknessMm)));
    // Radiative cooling is faster at yellow/orange heat than at dull red
    const radBoost = 1 + Math.max(0, (seg.temperatureC - 600) / 700);
    const coolRate = 0.055 * contactFactor * massFactor * radBoost;
    seg.temperatureC =
      AMBIENT_TEMP_C + (seg.temperatureC - AMBIENT_TEMP_C) * Math.exp(-coolRate * dt);
  }

  // Mild conduction
  const temps = next.map((s) => s.temperatureC);
  const k = Math.min(0.25, 0.65 * dt);
  for (let i = 0; i < n; i++) {
    let laplacian = 0;
    if (i > 0) laplacian += temps[i - 1] - temps[i];
    if (i < n - 1) laplacian += temps[i + 1] - temps[i];
    next[i].temperatureC = Math.max(AMBIENT_TEMP_C, temps[i] + k * laplacian);
  }

  return next;
}
