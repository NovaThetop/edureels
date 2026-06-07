# EduReels — project guide for Claude

A scrollable, TikTok-style feed of 3D electronics/robotics builds you assemble step by step.
Stylized three.js geometry; **all accuracy (specs, labels, wiring, colours) comes from a
knowledge base of JSON**, so the data is the source of truth and the visuals stay consistent.

## File map

- `app.html` — UI shell + entry module (handles, captions, wiring panel, nav, clip recorder).
- `engine.js` — reusable 3D runtime: renderer, lights, materials (`M`), geometry helpers,
  assembly/step animation, labels. Exposes `ctx` to each build's `build(ctx)`.
- `builds.js` — the build catalog (`BUILDS`). Each build = meta + `steps` + `labels` +
  `wiring` + `concepts` + `build(ctx)` geometry. Pulls from the KB via `kb.js`.
- `kb.js` — runtime accessor for the KB (`kb`, `spec`, `labelSub`, `wireColor`, `concept`,
  `resistorBands`, `assertIds`).
- `kb-data.js` — **generated** by `gen_kb.py` from the JSON; never edit by hand.
- `data/electronics-kb/*.json` — the knowledge base (source of truth). See its `README.md`.
- `build_bundle.py` — regenerates `kb-data.js` and bundles everything into the single-file
  `edureels.html` (works from `file://`, no server).
- `RENDERING_GUIDE.md` — how to make builds look sharp/accurate. Read it before writing geometry.

## Build / run

```
python3 build_bundle.py     # regenerates kb-data.js + writes edureels.html
```

Open `edureels.html` directly, or serve the folder and open `app.html` (dev, hot files). The
bundle needs internet only for the three.js CDN.

## Core conventions (keep these)

- **Data-driven, not hardcoded.** Label subtitles come from `labelSub(compId)`; wiring colours
  from `wireColor(key)`; wire text can template KB fields (pins, I²C addresses). To change a
  spec, edit the JSON and re-run `build_bundle.py` — never bake numbers into `builds.js`.
- **Every build lists `components: [...]`** of KB ids; `assertIds` warns on any missing one.
- **Adding a component:** add it to `data/electronics-kb/components.json` (full schema), then
  reference its id from a build. `labelSub` auto-derives a sensible subtitle (generic fallback)
  unless you add a custom formatter in `kb.js`. Recipe in `data/electronics-kb/README.md`.
- **Adding a build:** copy an existing object in `builds.js`; give it `steps` (last = overview),
  KB-linked `labels` via `mkLabels`, `wiring` via `mkWiring` (semantic colour keys), `concepts`
  via `mkConcepts`, and a `build(ctx)` using the `ctx` helpers + `M` materials. Add it to `BUILDS`.
- **Geometry = stylized but correct.** Simple enough to be right (see `RENDERING_GUIDE.md`).
  Proportion to KB `dimensions_mm`; no clipping; round parts get enough segments; wires
  terminate on pads. Reuse the engine's renderer/lighting — don't override per build.

## Verifying

After changes: `python3 build_bundle.py`, then `node --check` the merged module, and load the
page to scroll every step (no clipping, labels point correctly, all parts fade in).
