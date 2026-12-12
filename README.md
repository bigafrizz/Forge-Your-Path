# Forge Your Path

A realistic 2D browser-based blacksmithing and weapon crafting simulation built with React, TypeScript, Vite, HTML5 Canvas, and Vanilla CSS.

**Play Live:** https://bigafrizz.github.io/Forge-Your-Path/

## Quick Start

```bash
npm install
npm run dev
```

Run simulation engine unit tests:

```bash
npm test
```

## Controls & Key Features

- **Pause / Resume (`P` shortcut or Header / Stage button)** — Freeze forge heating, anvil cooling, hardening furnace, and ferric chloride acid etch timers anytime while still hovering billet segments to inspect temperatures and reading metallurgical hints.
- **Blades & Forged Arrows** — Forge traditional blades (*Camp/Chef Knife*, *Stiletto Dagger*, *Gladius Shortsword*, *Bastard Longsword*, *Bearded Hatchet/Cleaver*) or **Forged Arrows** (*Broadhead Arrow* and *Bodkin War Arrow*) with arrow-specific sharpening, shaft/fletching assembly, Front-of-Center (**FOC %**) balance physics, and flight/penetration proof tests.

## Crafting Stages (1A, 1B & Stages 2–10)

- **Stage 1A — Weapon Archetype & Blueprint Sketch** — Pick your target blade or arrow archetype, then scribe a custom rough outline onto the archetype-sized Dykem steel blank using the interactive soapstone sketchpad (with Mirror Symmetry, Archetype Reference Guide, curve smoothing, and Swept/Aggressive presets) that carries through to Stages 5–9 and the Armory.
- **Stage 1B — Alloys, Additives & Billet Layering** — Choose real-world blade steels (`1084`, `1095`, `15N20`, `5160`, `W2`, `O1`, `1018`), Mono / San Mai / Pattern-Welded Damascus construction, and forge additives (borax flux, anti-scale) with contextual metallurgical hints matched to your locked blueprint.
2. **Forge Handle Attachment (Spot Welding)** — Control amperage and weld duration across 4 seam points without cold tacks or burn-through.
3. **Forge Heating, Timing & Placement** — Multi-zone forge thermal simulation with 12-segment 1D heat conduction, blackbody steel glow, Curie-point magnet check, borax fluxing, toggleable pyrometer, and Pause/Resume support.
4. **Forge Welding & Drawing Out (Stage 3 ↔ 4 Loop)** — Switch between Manual Hammer (Flat / Cross-Peen) and a 25-Ton Hydraulic Press to weld layers, fold Damascus, and draw to target length and width (with Pause Cooling support).
5. **Initial Shaping** — Metal Bandsaw and Belt/Disk Sander with your dotted custom blueprint silhouette guide, bevel geometry selection, and water-bucket cooling.
6. **Reheat, Hardening & Tempering** — Optional refractory clay coat (hamon or tough arrow socket), normalization cycles, critical-temp soak, quench tank (`Fast Oil`, `Water`, `Brine`, `Air`) with warp/crack recovery, and tempering oven.
7. **Final Point / Blade Sharpening** — Waterstone progression (`400` → `1000` → `3000` → `8000` grit), bevel hold angle consistency, and burr removal.
8. **Handle Design & Joining / Arrow Shaft, Balance (FOC) & Fletching** — For blades: tang type, guard & scale materials affecting weight and Point of Balance, epoxy bonding, and pin peening. For arrows: socket vs. tang mount, shaft material (`Ash`, `Cedar`, `Birch`, `Bamboo`, `Carbon`) & length, fletching material/style/count (`Straight`, `2° Offset`, `Helical`), live **FOC %** fulcrum balance, pitch mounting, and sinew binding.
9. **Final Polish & Acid Etch** — Buffing wheel (`Raw` → `Satin` → `Mirror`) and optional Ferric Chloride acid etch to reveal Damascus layers and hamon lines.
10. **Proof-Testing Bench & Local Armory** — Full Metallurgical Report Card, interactive bench tests (Flex/Spine, Cut/Flight & Penetration, Armor/Hardwood Impact), and persistent Local Armory gallery.
