import { ARCHETYPES, isArrowArchetype } from './alloys';
import type { BlueprintDesign, WeaponArchetypeId } from './types';

export const CUSTOM_PROFILE_SAMPLES = 25;

/**
 * Linearly samples normalized Y along a polyline of [u, v] tuples for u in [0, 1].
 */
export function sampleProfile(pts: Array<[number, number]>, u: number): number {
  const clampedU = Math.max(0, Math.min(1, u));
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[i + 1];
    if (clampedU >= x1 && clampedU <= x2) {
      const f = (clampedU - x1) / Math.max(0.0001, x2 - x1);
      return y1 + (y2 - y1) * f;
    }
  }
  return pts[pts.length - 1][1];
}

export function defaultSymmetryForArchetype(archetypeId: WeaponArchetypeId): boolean {
  return archetypeId !== 'chef_knife' && archetypeId !== 'hatchet';
}

export function createDesignFromArchetype(archetypeId: WeaponArchetypeId): BlueprintDesign {
  const arch = ARCHETYPES[archetypeId];
  const topProfile: number[] = [];
  const bottomProfile: number[] = [];
  for (let i = 0; i < CUSTOM_PROFILE_SAMPLES; i++) {
    const u = i / (CUSTOM_PROFILE_SAMPLES - 1);
    topProfile.push(Number(sampleProfile(arch.silhouetteTop, u).toFixed(3)));
    bottomProfile.push(Number(sampleProfile(arch.silhouetteBottom, u).toFixed(3)));
  }
  return {
    archetypeId,
    topProfile,
    bottomProfile,
    mirrorSymmetry: defaultSymmetryForArchetype(archetypeId),
    isCustomized: false,
  };
}

export function designToSilhouette(design: BlueprintDesign): {
  top: Array<[number, number]>;
  bottom: Array<[number, number]>;
} {
  const n = design.topProfile.length;
  const top: Array<[number, number]> = [];
  const bottom: Array<[number, number]> = [];
  for (let i = 0; i < n; i++) {
    const u = Number((i / (n - 1)).toFixed(4));
    top.push([u, design.topProfile[i]]);
    bottom.push([u, design.bottomProfile[i]]);
  }
  return { top, bottom };
}

/**
 * Applies a soapstone sketch stroke between (u1, v1) and (u2, v2) across affected stations.
 * Enforces positive thickness (bottom - top >= 0.08 on interior stations) and symmetry when enabled.
 */
export function applySketchStroke(
  design: BlueprintDesign,
  u1: number,
  v1: number,
  u2: number,
  v2: number
): BlueprintDesign {
  const n = design.topProfile.length;
  const nextTop = [...design.topProfile];
  const nextBot = [...design.bottomProfile];

  const cu1 = Math.max(0, Math.min(1, u1));
  const cu2 = Math.max(0, Math.min(1, u2));
  const i1 = Math.round(cu1 * (n - 1));
  const i2 = Math.round(cu2 * (n - 1));
  const minIdx = Math.min(i1, i2);
  const maxIdx = Math.max(i1, i2);

  for (let i = minIdx; i <= maxIdx; i++) {
    const t = i1 === i2 ? 1 : (i - i1) / (i2 - i1);
    const v = v1 + (v2 - v1) * Math.max(0, Math.min(1, t));
    const isTip = i === n - 1;

    if (v <= 0) {
      const minTop = -0.49;
      const maxTop = isTip ? 0 : -0.04;
      const clampedTop = Number(Math.max(minTop, Math.min(maxTop, v)).toFixed(3));
      nextTop[i] = clampedTop;
      if (design.mirrorSymmetry) {
        nextBot[i] = Number((-clampedTop).toFixed(3));
      } else if (!isTip && nextBot[i] - clampedTop < 0.08) {
        nextBot[i] = Number(Math.min(0.49, clampedTop + 0.08).toFixed(3));
      }
    } else {
      const minBot = isTip ? 0 : 0.04;
      const maxBot = 0.49;
      const clampedBot = Number(Math.max(minBot, Math.min(maxBot, v)).toFixed(3));
      nextBot[i] = clampedBot;
      if (design.mirrorSymmetry) {
        nextTop[i] = Number((-clampedBot).toFixed(3));
      } else if (!isTip && clampedBot - nextTop[i] < 0.08) {
        nextTop[i] = Number(Math.max(-0.49, clampedBot - 0.08).toFixed(3));
      }
    }
  }

  return {
    ...design,
    topProfile: nextTop,
    bottomProfile: nextBot,
    isCustomized: true,
  };
}

/**
 * Applies a 3-point weighted smooth pass across interior stations (preserving endpoints).
 */
export function smoothDesign(design: BlueprintDesign): BlueprintDesign {
  const n = design.topProfile.length;
  const nextTop = [...design.topProfile];
  const nextBot = [...design.bottomProfile];

  for (let i = 1; i < n - 1; i++) {
    const smoothedTop =
      0.25 * design.topProfile[i - 1] + 0.5 * design.topProfile[i] + 0.25 * design.topProfile[i + 1];
    nextTop[i] = Number(Math.max(-0.49, Math.min(-0.04, smoothedTop)).toFixed(3));

    if (design.mirrorSymmetry) {
      nextBot[i] = Number((-nextTop[i]).toFixed(3));
    } else {
      const smoothedBot =
        0.25 * design.bottomProfile[i - 1] + 0.5 * design.bottomProfile[i] + 0.25 * design.bottomProfile[i + 1];
      let b = Math.max(0.04, Math.min(0.49, smoothedBot));
      if (b - nextTop[i] < 0.08) {
        b = Math.min(0.49, nextTop[i] + 0.08);
      }
      nextBot[i] = Number(b.toFixed(3));
    }
  }

  return {
    ...design,
    topProfile: nextTop,
    bottomProfile: nextBot,
  };
}

/**
 * Applies quick starting pattern presets over the current archetype blank.
 */
export function applyDesignPreset(
  design: BlueprintDesign,
  preset: 'classic' | 'swept' | 'aggressive'
): BlueprintDesign {
  const base = createDesignFromArchetype(design.archetypeId);
  if (preset === 'classic') {
    return { ...base, mirrorSymmetry: design.mirrorSymmetry };
  }

  const n = base.topProfile.length;
  const nextTop = [...base.topProfile];
  const nextBot = [...base.bottomProfile];

  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    if (u <= 0.22 || i === n - 1) continue; // Preserve tang/socket and tip

    const bodyPhase = (u - 0.22) / 0.78;
    if (preset === 'swept') {
      const sweep = Math.sin(bodyPhase * Math.PI) * 0.085;
      if (design.mirrorSymmetry) {
        nextTop[i] = Number(Math.max(-0.49, Math.min(-0.04, base.topProfile[i] - sweep * 0.65)).toFixed(3));
        nextBot[i] = Number((-nextTop[i]).toFixed(3));
      } else {
        // Gentle upswept spine + fuller slicing belly
        nextTop[i] = Number(Math.max(-0.49, Math.min(-0.04, base.topProfile[i] + sweep * 0.55)).toFixed(3));
        nextBot[i] = Number(Math.max(0.04, Math.min(0.49, base.bottomProfile[i] + sweep * 0.6)).toFixed(3));
      }
    } else {
      // Aggressive clip-point / sharp flare taper
      const taper = bodyPhase < 0.35 ? -0.075 * (1 - bodyPhase / 0.35) : 0.11 * ((bodyPhase - 0.35) / 0.65);
      nextTop[i] = Number(Math.max(-0.49, Math.min(-0.04, base.topProfile[i] + taper * 0.85)).toFixed(3));
      if (design.mirrorSymmetry) {
        nextBot[i] = Number((-nextTop[i]).toFixed(3));
      } else {
        nextBot[i] = Number(Math.max(0.04, Math.min(0.49, base.bottomProfile[i] - taper * 0.25)).toFixed(3));
        if (nextBot[i] - nextTop[i] < 0.08) {
          nextBot[i] = Number(Math.min(0.49, nextTop[i] + 0.08).toFixed(3));
        }
      }
    }
  }

  return {
    ...base,
    topProfile: nextTop,
    bottomProfile: nextBot,
    mirrorSymmetry: design.mirrorSymmetry,
    isCustomized: true,
  };
}

export interface DesignMetrics {
  coveragePct: number;
  neckWidthPct: number;
  maxWidthPct: number;
  feedback: Array<{ severity: 'good' | 'tip' | 'warning'; title: string; detail: string }>;
}

export function evaluateDesignMetrics(design: BlueprintDesign): DesignMetrics {
  const n = design.topProfile.length;
  let sumHeight = 0;
  let maxHeight = 0;
  let minNeck = 1;

  for (let i = 0; i < n; i++) {
    const h = Math.max(0, design.bottomProfile[i] - design.topProfile[i]);
    sumHeight += h;
    if (h > maxHeight) maxHeight = h;
    if (i <= 4 && h < minNeck) minNeck = h;
  }

  const coveragePct = Math.round((sumHeight / n) * 100);
  const neckWidthPct = Math.round(minNeck * 100);
  const maxWidthPct = Math.round(maxHeight * 100);
  const isArrow = isArrowArchetype(design.archetypeId);
  const feedback: DesignMetrics['feedback'] = [];

  if (neckWidthPct < 16) {
    feedback.push({
      severity: 'warning',
      title: isArrow ? 'Thin Socket / Tang Neck' : 'Thin Tang Shoulder',
      detail: `Minimum neck width near the left end is ${neckWidthPct}% of the blank—widen stations near the tang/socket so it won't bend or snap under load.`,
    });
  }

  if (coveragePct < 24) {
    feedback.push({
      severity: 'warning',
      title: 'Heavy Stock Removal',
      detail: `Narrow pattern (${coveragePct}% blank utilization) leaves extra scrap to bandsaw away in Stage 5.`,
    });
  }

  if (design.isCustomized) {
    feedback.push({
      severity: 'good',
      title: 'Custom Blueprint Active',
      detail: `Your sketched pattern will serve as the cutting guide in Stage 5 and final shape in Stages 6–9.`,
    });
  } else {
    feedback.push({
      severity: 'tip',
      title: 'Classic Archetype Blueprint',
      detail: `Drag directly over the Dykem blank to customize the ${ARCHETYPES[design.archetypeId].name} outline, or proceed with the classic template.`,
    });
  }

  if (design.mirrorSymmetry) {
    feedback.push({
      severity: 'good',
      title: 'Symmetrical Alignment',
      detail: 'Top and bottom edges mirror cleanly for straight thrusting or balanced arrow flight.',
    });
  }

  return { coveragePct, neckWidthPct, maxWidthPct, feedback };
}

/**
 * Traces a closed Canvas path for a silhouette across [uStart, 1] inside the box (x, y, width, height).
 */
export function traceSilhouetteCanvasPath(
  ctx: CanvasRenderingContext2D,
  top: Array<[number, number]>,
  bottom: Array<[number, number]>,
  x: number,
  y: number,
  width: number,
  height: number,
  uStart = 0
): void {
  const steps = 32;
  const midY = y + height / 2;
  const span = Math.max(0.05, 1 - uStart);

  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const u = uStart + f * span;
    const px = x + f * width;
    const py = midY + sampleProfile(top, u) * height;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  for (let i = steps; i >= 0; i--) {
    const f = i / steps;
    const u = uStart + f * span;
    const px = x + f * width;
    const py = midY + sampleProfile(bottom, u) * height;
    ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/**
 * Builds a closed SVG path string for a silhouette across [uStart, 1] inside viewBox (0, 0, width, height).
 */
export function buildSilhouetteSvgPath(
  top: Array<[number, number]>,
  bottom: Array<[number, number]>,
  width: number,
  height: number,
  uStart = 0
): string {
  const steps = 32;
  const midY = height / 2;
  const span = Math.max(0.05, 1 - uStart);
  const parts: string[] = [];

  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const u = uStart + f * span;
    const px = (f * width).toFixed(1);
    const py = (midY + sampleProfile(top, u) * height).toFixed(1);
    parts.push(`${i === 0 ? 'M' : 'L'} ${px} ${py}`);
  }
  for (let i = steps; i >= 0; i--) {
    const f = i / steps;
    const u = uStart + f * span;
    const px = (f * width).toFixed(1);
    const py = (midY + sampleProfile(bottom, u) * height).toFixed(1);
    parts.push(`L ${px} ${py}`);
  }
  parts.push('Z');
  return parts.join(' ');
}
