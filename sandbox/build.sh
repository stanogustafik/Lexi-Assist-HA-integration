#!/usr/bin/env bash
# Assemble the sandbox (real panel + real Python engine + simulated HA) into sandbox/dist.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
src="$here/../custom_components/lexi_assist"
out="$here/dist"
rm -rf "$out" && mkdir -p "$out/py" "$out/i18n"
cp "$here/index.html" "$here/sandbox.js" "$out/"
cp "$src"/frontend/*.js "$out/"
cp "$src"/frontend/i18n/*.js "$out/i18n/"
cp "$src"/lexicon_engine.py "$src"/dictionaries.py "$src"/learning.py "$src"/language_presets.py "$src"/language_presets.json "$src"/lexicon_seed.json "$here/bridge.py" "$out/py/"
echo "Built $out"
