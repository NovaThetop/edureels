#!/usr/bin/env python3
"""Bundle app.html + engine.js + kb-data.js + kb.js + builds.js into a single
self-contained edureels.html. Three.js still loads from the CDN (via the importmap),
so the single file needs internet but no local server — open it directly in Chrome.

The knowledge base (data/electronics-kb/*.json) is baked in via gen_kb.py so the
bundle reads specs/wiring/colors from the data with no fetch() — file:// safe.
"""
import pathlib, re
import gen_kb

d = pathlib.Path(__file__).parent

# 1) regenerate kb-data.js from the JSON source of truth
n, _ = gen_kb.generate()
print(f"regenerated kb-data.js ({n} components)")

engine  = (d / 'engine.js').read_text()
kb_data = (d / 'kb-data.js').read_text()
kb      = (d / 'kb.js').read_text()
builds  = (d / 'builds.js').read_text()
app     = (d / 'app.html').read_text()


def strip_module(text):
    """Drop ESM import lines (local + three) and leading export keywords."""
    kept = [ln for ln in text.splitlines()
            if not (ln.strip().startswith('import ') and ("'./" in ln or 'three' in ln))]
    body = '\n'.join(kept)
    body = re.sub(r'^\s*export\s*\{[^}]*\}\s*;?\s*$', '', body, flags=re.M)  # re-export lines
    body = body.replace('export const ', 'const ').replace('export function ', 'function ')
    return body


# three.js imports from engine.js move to the top of the merged module
engine_imports = [ln for ln in engine.splitlines()
                  if ln.strip().startswith('import ') and 'three' in ln]

# order matters: data → kb api → engine → builds (consts must be defined before use)
merged = (
    '\n'.join(engine_imports) + '\n\n'
    + '// ===== baked-in knowledge base (data/electronics-kb/*.json) =====\n'
    + strip_module(kb_data) + '\n\n'
    + strip_module(kb) + '\n\n'
    + '// ===== engine =====\n'
    + strip_module(engine) + '\n\n'
    + '// ===== builds =====\n'
    + strip_module(builds) + '\n'
)

pat = re.compile(
    r"import \{ createEngine \} from '\./engine\.js[^']*';\s*\n"
    r"import \{ BUILDS \} from '\./builds\.js[^']*';"
)
assert pat.search(app), "import lines not found in app.html — bundle aborted"
out = pat.sub(lambda m: merged, app, count=1).replace(
    '<title>EduReels — learn builds by scrolling</title>',
    '<title>EduReels — learn builds by scrolling (single file)</title>')

(d / 'edureels.html').write_text(out)
print(f"wrote edureels.html ({len(out):,} bytes)")
