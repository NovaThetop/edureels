# CAD & Realistic-Part Guide

Research-backed reference for building parts that look real — correct **proportions** and
**materials** — and where to get authoritative geometry. Pairs with `RENDERING_GUIDE.md`
(how to light/shade) and the ingestible data added to the KB (`materials.json`, `packages.json`).

For this project the goal isn't photoreal CAD in the browser — it's *plausible, correctly-
proportioned* stylized parts. So the primary track below (A) is what EduReels uses; track (B)
is there for when you want a true hero model.

---

## 1. CAD / ECAD platform landscape

What real designers use, and what each is good for:

| Tool | Type | Cost | Best for | Gives you |
|---|---|---|---|---|
| **KiCad** | ECAD (PCB) | Free / open-source | boards, footprints | verified footprints + **3D STEP** per part |
| **Fusion 360** | MCAD + ECAD | Freemium (~$495/yr) | integrated board + enclosure + mechanical | parametric models, STEP/glTF export |
| **FreeCAD** | MCAD | Free / open-source | parametric mechanical, STEP tessellation | STEP→mesh, scripting (key in the glTF pipeline) |
| **SolidWorks** | MCAD | ~$4k + maintenance | pro mechanical / assemblies | industry-standard parts, STEP |
| **Onshape** | MCAD (cloud) | ~$1.5k/yr (free for public) | collaborative, browser-based | versioned models, STEP/glTF |
| **Altium / Eagle** | ECAD | Pro / freemium | professional PCB | footprints, 3D bodies |
| **Blender** | Mesh + material | Free | art-direction, materials, **glTF export** | the bridge from CAD mesh → web-ready GLB |

Takeaway: for *electronics realism* the data you actually need (dimensions, pinouts, 3D bodies)
is downloadable per-component — you rarely need to model from scratch.

## 2. Where to get accurate geometry & dimensions

- **SnapMagic Search (SnapEDA)** — millions of components: schematic symbols, footprints, and
  photo-realistic **STEP** 3D models; a KiCad plugin exposes ~500k models. <https://www.snapeda.com/>
- **Ultra Librarian** — 16M+ verified symbols/footprints/3D models, free in 30+ CAD formats. <https://www.ultralibrarian.com/>
- **Manufacturer sites** — the ground truth: most vendors publish a **STEP** file + a mechanical
  drawing (the dimensioned 2D PDF) per part. Use the drawing for `dimensions_mm`.
- **GrabCAD / TraceParts / 3D ContentCentral** — community & supplier libraries for motors,
  connectors, hardware, enclosures (great for servos, NEMA steppers, brackets).
- **KiCad 3D libraries** — bundled STEP/VRML bodies for thousands of footprints.
- **STEP (ISO 10303)** is the universal interchange format — prefer it for any download.

For EduReels you mostly want the **mechanical drawing's numbers**, not the mesh: feed those into
`components.json → dimensions_mm` and `packages.json`.

## 3. Two tracks to a realistic part

### Track A — stylized primitives, data-driven (what EduReels uses) ✅ recommended

Keep building from the engine's `box/rbox/cyl/plate` primitives, but make them *correct*:

1. **Proportions from data.** Pull body sizes from `components.json → dimensions_mm` and standard
   footprints from `packages.json` (`pkg('SOT-23')`, `pkg('0805')`, connector pitches). A 42 mm
   NEMA 17 next to a 9 g SG90 should read at the right relative size.
2. **Materials from data.** Use `material(id)` (from `materials.json`) for physically-plausible
   metalness/roughness/colour, or the matching `M.*` factory it maps to. See `RENDERING_GUIDE.md`.
3. **Detail that reads:** a chip (right package), a connector (right pitch), gold pads, a heatsink
   fin row — a few correct cues beat many wrong ones.

Pros: tiny, instant, file://-safe, on-brand. Cons: not photoreal (fine — that's the style).

### Track B — import a real CAD model (for a hero part)

When you want a true-to-life model (a specific motor, a connector), convert and load it:

**Pipeline:** STEP → glTF/GLB (+ Draco) → three.js
1. Get the **STEP** from SnapEDA / manufacturer.
2. Tessellate + assign materials: **FreeCAD** (import STEP, group by colour, mesh) → **Blender**
   (apply PBR materials) → export **glTF 2.0**. Or a one-shot online converter (imagetostl,
   3DPEA, DynaMaker) for quick jobs.
3. **Prefer GLB** (single file, no external refs). Enable **Draco** compression
   (`KHR_draco_mesh_compression`) — 70–95% smaller geometry; 14-bit quantization is the sweet spot.
4. Load in three.js with `GLTFLoader` + `DRACOLoader` (needs the Draco WASM decoder shipped with
   your app). Drop the loaded mesh into a build's `part(step, offset, group)`.

Pros: photoreal, exact. Cons: bigger files, needs the Draco decoder, breaks the single-file
`file://` bundle unless you inline/base64 the GLB. Use sparingly, for showcase parts.

## 4. Materials done right (PBR metallic-roughness)

The whole industry uses the **metallic-roughness** workflow (glTF's native model), so it ports
cleanly to three.js `MeshStandardMaterial`:

- **metalness is binary** in reality: 0 for dielectrics (plastic, PCB, rubber, glass), 1 for raw
  metals. Avoid mid values except thin coatings.
- **roughness** carries the look: mirror 0–0.05 · painted 0.1–0.3 · dry plastic 0.5–0.7 ·
  rubber/cloth 0.8–1.0.
- metals need an **environment map** to reflect anything (the engine already provides PMREM
  RoomEnvironment — reuse it).
- Numbers and base colours for ~24 real materials are in **`materials.json`**, sourced from the
  measured **physicallybased.info** database.

**Texture libraries (CC0)** when you want surface detail (carbon weave, brushed metal, scuffs):
- **ambientCG** — 2000+ CC0 PBR sets. <https://ambientcg.com/>
- **Poly Haven** — CC0 textures + **HDRIs** (environment maps) + models. <https://polyhaven.com/>
- **physicallybased.info** — the values database, not textures. <https://physicallybased.info/>

## 5. Proportions done right

- Passive chip sizes are standardized (EIA code = LLWW in 1/100 inch): **0402** 1.0×0.5, **0603**
  1.6×0.8, **0805** 2.0×1.25, **1206** 3.2×1.6 mm. Full list in `packages.json`.
- IC packages: **SOT-23** 2.9×1.3, **SOIC** 1.27 mm pitch, **DIP** 2.54 mm pitch, **TQFP** 0.5 mm
  pitch, **TO-92/TO-220** for through-hole power.
- Connector pitch is the giveaway of scale: **2.54 mm** header/Dupont, **2.5** JST-XH, **2.0**
  JST-PH, **1.25** JST-GH, **1.0** JST-SH.
- Always cross-check against the part's **mechanical drawing**; keep one world-scale per build.

## 6. How this lands in EduReels

- `data/electronics-kb/materials.json` → baked into `kb-data.js`; use `material(id)` in `kb.js`.
- `data/electronics-kb/packages.json` → baked in; use `pkg(id)` for footprint sizes.
- Re-run `python3 build_bundle.py` after editing any KB JSON.
- Track B (glTF import) is optional and documented above for future hero parts.

## Sources

- Best CAD software 2026 — EMA Design Automation: <https://www.ema-eda.com/ema-resources/blog/best-cad-software-for-electronics-emd/>
- SnapMagic Search: <https://www.snapeda.com/> · Ultra Librarian: <https://www.ultralibrarian.com/>
- STEP→glTF / Draco for three.js — CAD Interop: <https://www.cadinterop.com/en/formats/mesh/gltf.html>
- PBR values — physicallybased.info: <https://physicallybased.info/> · Chaos metalness guide: <https://www.chaos.com/blog/understanding-metalness>
- PBR textures — ambientCG <https://ambientcg.com/> · Poly Haven <https://polyhaven.com/>
- SMD/IC package sizes — Electronics Notes: <https://www.electronics-notes.com/articles/electronic_components/surface-mount-technology-smd-smt/packages.php>
