# Rendering Guide — sharp, accurate, real-looking builds

How to make EduReels builds look crisp and physically believable, tuned to this project's
three.js engine (`engine.js`) and its `ctx` geometry vocabulary. Distilled from three.js /
PBR best practice ([Discover three.js — PBR](https://discoverthreejs.com/book/first-steps/physically-based-rendering/),
[three.js MeshStandardMaterial](https://threejs.org/docs/pages/MeshStandardMaterial.html)) and applied to our setup.

Guiding rule (from the brief): **simple enough to be right.** A clean, correctly-proportioned
shape beats an ambitious one that clips or distorts. Accuracy lives in the KB (specs, labels,
wiring); the 3D is a faithful but stylized model.

## The renderer is already set up well — don't fight it

`engine.js` already does the things that matter for a believable image, so reuse them rather
than overriding per-build:

- **ACES Filmic tone mapping**, exposure ~1.1 — filmic highlight rolloff. If a scene looks
  blown out, lower exposure toward 0.7–0.9 rather than darkening materials.
- **PMREM-processed RoomEnvironment** as `scene.environment` — this is what makes metals and
  glossy plastics read correctly. PBR materials *need* an environment map for reflections.
- **sRGB output**, **antialias: true**, **pixelRatio capped at 2** — keep these.
- Three lights: key (warm) + rim (teal) + fill (blue) + hemisphere. Don't add ad-hoc lights in
  `build()`; light the part with material choices and emissive instead.

## Materials: use the metallic-roughness workflow

Every material is `MeshStandard/PhysicalMaterial`. Reach for the shared `M.*` library first
(`M.alu`, `M.copper`, `M.carbon`, `M.pcbFc`, `M.chip`, `M.gold`, `M.glass`, `M.lens`,
`M.accent`, …). When you need a custom one, pick `roughness`/`metalness` from the real material:

| Real material | metalness | roughness | notes |
|---|---|---|---|
| Bare/brushed metal (alu, steel) | 0.9–1.0 | 0.25–0.4 | needs the env map to shine |
| Gold pads / pins | 1.0 | 0.3 | warm color `#d8a64a` |
| Plastic (servo body, connector) | 0.0 | 0.5–0.8 | matte |
| PCB (FR-4) | 0.2–0.3 | 0.5 | green/blue/black; slight sheen |
| Rubber (tyre, grommet) | 0.0 | 0.85 | very matte |
| Glass / lens | 0.1–0.3 | 0.05–0.12 | use `MeshPhysicalMaterial`, low roughness |
| LED lit / screen | — | 0.3 | `emissive` = color, `emissiveIntensity` 1.0–1.4 |

Keep `transparent:true` (the engine fades parts in by opacity during assembly).

Glowing parts (NeoPixels, status LEDs, lit screens) should set `emissive` to the same hue as
`color` — emission is what makes them read as *on* under any lighting.

## Geometry: proportion, then polish

- **Proportion to the real part.** Pull dimensions from the KB (`components.json` →
  `dimensions_mm`) and keep one consistent world-scale across a build so parts look right next
  to each other. A 42 mm NEMA 17 next to a 9 g servo should show that size difference.
- **Round things need enough segments.** Hero cylinders 24–36 segments; tiny rivets/pins 8–12.
  Too few looks faceted; too many wastes nothing visible — match to on-screen size.
- **Soften edges.** Prefer `rbox` (rounded box) and `plate` (beveled) over raw `box` for any
  surface the camera sees up close — real parts have fillets and chamfers, not razor edges.
- **Detail that reads:** a few well-placed cues (a chip, a connector, a heatsink fin row, gold
  pads) sell a board better than dozens of micro-parts. Stop when it reads correctly.

## Avoid the two things that look broken

1. **Clipping / interpenetration.** Parts poking through each other (the earlier cutaway-bell
   problem) instantly looks wrong. Give parts their real footprint and a hair of clearance;
   when a wire meets a pad, end it *at* the surface, not inside it.
2. **Z-fighting on coplanar faces.** Two faces at the same height flicker. Offset stacked
   plates/labels by a small epsilon (≥0.002 world units) in Y.

## Wires

Use the engine's `wire(step, a, b, colorHex, r)` — it already arcs the tube like a silicone
lead and adds solder-blob ends. Two rules:

- **Colour from the KB**, never hardcode hex: `WIRE` in each build is `kbWire()`, so a wire's
  colour traces back to `wiring.json`. Thicker `r` for power, thin for signal — mirror the AWG
  story (`wiring.json → wire_gauges.render_radius_rel`).
- **Terminate on the pad/pin**, and keep signal wires clear of motor/phase wires (realism +
  it reads cleaner).

## Staging (the scroll animation)

`part(step, fromOffset, group, {spin})` registers a part to appear at a given step, flying in
from `fromOffset`. Keep offsets *directional and sensible* (a motor flies in from its corner, a
top plate drops from above). Use `{spin:true}` only for things that actually spin (props, fans)
and make sure the spun group contains *only* the spinning mass, not its mount.

## Before you call it done

- Scroll through every step: nothing clips, every part fades in, the overview labels point at
  the right place.
- Compare against a real photo of the part for proportion and colour.
- For a quick automated check, screenshot the canvas (the app already has a recorder) and look.
