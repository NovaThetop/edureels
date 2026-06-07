# EduReels

**Learn hardware by scrolling** — a TikTok/Reels-style vertical feed where every clip is a 3D electronics or robotics build that assembles itself, step by step.

> ⚠️ **Status: unfinished prototype.** This is an in-progress experiment with rough edges. Geometry, rendering, UI, and the build catalog are still being refined. Shared as-is.

## What it is

Each "reel" walks through a real build: parts fade and fly into place, the wiring is pinned to the actual pins, the key concepts are explained, and a shoppable parts list links out to where to buy. The 3D is **stylized but the data is accurate** — specs, pin-level wiring, I²C addresses, and component dimensions all come from a JSON knowledge base, and the recognizable connectors load as **real CAD glTF models**. Nothing is AI-generated video; everything is rendered procedurally with [three.js](https://threejs.org/).

Current builds: FPV drone · ESP32 sensor node · ESP32‑CAM · LED circuit · push‑button + LED · 6‑DOF robot arm · self‑balancing robot · walking hexapod · NeoPixel clock · Raspberry Pi server.

## Run it

It's a static site (no build step required to view, only internet for the three.js CDN):

```bash
# regenerate the data bundle + single-file build (optional — outputs are committed)
python3 build_bundle.py

# then either:
#  • open edureels.html directly, or
#  • serve the folder and open index.html (landing) → app.html (the feed)
python3 -m http.server 8090
```

Open `http://localhost:8090/` for the landing page, or go straight to `/app.html`. Best viewed in a narrow / phone-sized window. Scroll or swipe to move between builds; tap a label to zoom; the bottom sheet has wiring, concepts, and a parts list.

## How it works

| File | Role |
|---|---|
| `app.html` | UI shell + entry module (feed, captions, tabbed sheet, nav, clip recorder) |
| `engine.js` | reusable three.js runtime — renderer, lights, PBR materials, post-processing, assembly/step animation, real-glTF model loader |
| `builds.js` | the build catalog — each build's steps, labels, wiring, concepts, and `build(ctx)` geometry |
| `data/electronics-kb/*.json` | the knowledge base (components, wiring, materials, packages) — **source of truth** |
| `gen_kb.py` / `build_bundle.py` | bake the JSON into `kb-data.js` and inline everything into the single-file `edureels.html` |

**Data-driven by design:** to change a spec, wiring colour, or material, edit the JSON and re-run `build_bundle.py` — values are never hard-coded into the geometry.

## Credits

- Rendering: [three.js](https://github.com/mrdoob/three.js) (MIT)
- Real component CAD models: [antmicro/hardware-components](https://github.com/antmicro/hardware-components) (Apache-2.0)
- PBR material values: [physicallybased.info](https://physicallybased.info/)

---

*EduReels is a personal prototype and is not affiliated with any of the products or vendors it depicts. Specs are sourced from public datasheets but should be verified against your own hardware.*
