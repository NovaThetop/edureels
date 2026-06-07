#!/usr/bin/env python3
"""Generate kb-data.js from the editable JSON knowledge base.

The JSON files in data/electronics-kb/ are the single source of truth (human/Claude
editable, ingestible). This script bakes them into a JS module so the app can use the
data with no fetch() — which keeps the bundled edureels.html working from file://.

Run this whenever you edit the KB JSON. build_bundle.py runs it automatically.
"""
import json, pathlib

ROOT = pathlib.Path(__file__).parent
KB = ROOT / "data" / "electronics-kb"


def _load(name):
    return json.loads((KB / name).read_text())


def _load_opt(name, default):
    """Optional KB file — return default if it isn't present yet."""
    p = KB / name
    return json.loads(p.read_text()) if p.exists() else default


def generate():
    components = _load("components.json")
    wiring = _load("wiring.json")
    ee = _load("ee_fundamentals.json")
    materials = _load_opt("materials.json", {"presets": []})
    packages = _load_opt("packages.json", {})

    # index by id for O(1) lookup at runtime
    by_id = {c["id"]: c for c in components.get("components", [])}
    mat_by_id = {m["id"]: m for m in materials.get("presets", [])}

    header = (
        "// AUTO-GENERATED from data/electronics-kb/*.json by gen_kb.py — do not edit by hand.\n"
        "// Edit the JSON (the source of truth), then re-run gen_kb.py (or build_bundle.py).\n\n"
    )
    body = (
        f"export const COMPONENTS = {json.dumps(by_id, ensure_ascii=False)};\n\n"
        f"export const WIRING = {json.dumps(wiring, ensure_ascii=False)};\n\n"
        f"export const EE = {json.dumps(ee, ensure_ascii=False)};\n\n"
        f"export const MATERIALS = {json.dumps(mat_by_id, ensure_ascii=False)};\n\n"
        f"export const PACKAGES = {json.dumps(packages, ensure_ascii=False)};\n"
    )
    out = header + body
    (ROOT / "kb-data.js").write_text(out)
    return len(by_id), len(out)


if __name__ == "__main__":
    n, size = generate()
    print(f"wrote kb-data.js ({n} components, {size:,} bytes)")
