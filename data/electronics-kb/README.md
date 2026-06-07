# Electronics Knowledge Base (ingestible)

Drop-in data for your build visualizer. Three JSON files, one schema philosophy: every fact is structured, unit-tagged, carries `render_hints` for the 3D view, and is flagged `standardized` (datasheet/IEC/USB-IF) vs convention (varies by vendor) so the app never presents a hobby convention as a hard spec.

## Files

| File | What it powers |
|------|----------------|
| `components.json` | Part identity, electrical specs, pinouts, dimensions, mounting, render hints, typical connections. Covers the parts you already show (ESP32, BME280, SSD1306) plus a full 5" FPV stack (FC, 4-in-1 ESC, 2207 motor, prop, VTX, camera, LiPo, connectors). |
| `wiring.json` | Wire color codes, AWG gauge tiers (with `render_radius_rel` so thick power / thin signal scales correctly), connectors, bus rules (I2C/SPI/UART/DShot), mounting patterns, and routing rules. |
| `ee_fundamentals.json` | SI units, core laws/formulas, the IEC 60062 resistor color code, passive/active component primers, signal types, power concepts. |
| `materials.json` | PBR (metalness/roughness/colour) presets for real materials, mapped to engine `M.*`. Use `material(id)` in `kb.js`. Powers physically-plausible shading — see `RENDERING_GUIDE.md` + `CAD_GUIDE.md`. |
| `packages.json` | Standard package/footprint dimensions (EIA chip sizes, IC packages, connector pitches) for correct part proportions. Use `pkg(id)` in `kb.js`. |

## How to ingest

The files are plain JSON arrays/objects keyed by stable `id` slugs — load directly, no transform needed.

- **Labeling parts:** look up a component by `id`, use `name` + `render_hints.label`.
- **Drawing pins/wires:** `components[].pins` gives pin name/type/function; `wiring.buses` and `wiring.routing_rules` tell you which lines connect and how.
- **Wire thickness:** map a connection's gauge to `wiring.wire_gauges.tiers[].render_radius_rel` (1.0 = battery lead, ~0.14 = signal wire).
- **Wire color:** `wiring.wire_color_codes` (red=V+, black=GND, yellow=video, etc.).
- **Honesty flag:** show `standardized: true` facts as spec; treat `standardized: false` as "typical" in the UI.

Suggested merge into your app: keep these as a `/data/kb/` folder and index by `id`; your builds (e.g. `builds.js`) reference component `id`s instead of hardcoding specs.

## Adding a new component (the recipe)

The app is wired to this data via `kb.js` + `kb-data.js`. To add a part so a build can use it:

1. **Add an entry to `components.json`** with a stable `id` and the usual fields (`specs`, `interfaces`, `pins`, `dimensions_mm`, `render_hints`, `sources`, `standardized`).
2. **Reference it from the build** in `builds.js`: list the `id` in that build's `components: [...]` array, and point a label at it with `{t:'…', comp:'<id>', …}`. Leave off `s` to auto-derive the subtitle, or set `s` to override.
3. **Re-run `python3 build_bundle.py`** (it regenerates `kb-data.js` from the JSON and rebuilds `edureels.html`).

Labels auto-derive their subtitle: `kb.js` has nice per-id formatters for known parts, and a **generic fallback** that produces a sensible label for any new component from common fields (I²C address, resolution, supply voltage, category) — so new parts work with no code change. Add a custom formatter to `LABEL_SUB` in `kb.js` only when you want something more specific. A build that references an unknown `id` logs a quiet console warning (via `assertIds`) rather than breaking.

## Where to keep sourcing (authoritative libraries to expand from)

When you add new parts, pull from these — they are the most reliable, machine-friendly inventories:

- **Manufacturer datasheets** — the ground truth. Espressif (ESP32), Bosch Sensortec (BME280), Solomon Systech (SSD1306), STMicroelectronics (STM32 FCs).
- **Last Minute Engineers** & **Random Nerd Tutorials** — best structured pinout/wiring write-ups for MCUs and sensors (you already use these).
- **Adafruit & SparkFun Learn** — hookup guides with verified pinouts and dimensions; many have CAD/STEP files.
- **components101.com** — concise per-part pinout + spec pages, easy to scrape into this schema.
- **Oscar Liang** & **Joshua Bardwell (FPV Know-It-All)** — the de-facto reference for FPV drone parts, wiring, gauges, connectors.
- **KiCad / SnapEDA / Ultra Librarian** — symbols, footprints, and 3D models if you want real geometry instead of approximations.
- **GetFPV Learn / UAVMODEL blog** — drone wire sizing, connector ratings, stack standards.

See `sources.md` for the exact pages used to build these files.

## Caveats

- FPV part numbers (FC/ESC/VTX/motor) describe *classes*, not one SKU — KV, current, and voltage vary by model; the ranges given are typical for 5" builds.
- Header pin *order* on dev boards varies between board revisions, so `components.json` lists GPIO *functions and default bus pins* (datasheet-accurate) rather than asserting a physical header sequence.
- AWG diameters are bare-copper; silicone-insulated wire is visibly thicker — bump `render_radius_rel` if you model insulation.
