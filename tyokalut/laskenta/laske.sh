#!/bin/bash
# KIRJASTOT=<node_modules> bash tyokalut/laskenta/laske.sh site
# After a change of shapes: makes leikkaus.muoto.json, nakyvat.json, syva.muoto.json, alku.muoto.json and the marks of index.html anew. About 10 min, two processes, 3 GB.
# Needs gcc, node with meshoptimizer 0.22 (KIRJASTOT) and Python with the packages of vaatimukset.txt. Works in a folder of its own; the site is touched only when everything has succeeded.
set -euo pipefail
H=$(cd "$(dirname "$0")" && pwd); SITE=$(realpath "${1:?anna sivuston kansio, esim. site}"); export KIRJASTOT=$(realpath "${KIRJASTOT:?anna node_modules-kansio, jossa on meshoptimizer}")
[ -f "$KIRJASTOT/meshoptimizer/index.module.js" ] || { echo "meshoptimizer puuttuu: npm install --no-save meshoptimizer@0.22"; exit 1; }
python3 -c 'import numpy, scipy, trimesh, embreex, igl, PIL, matplotlib' || { echo "Python-paketteja puuttuu: pip install -r $H/vaatimukset.txt"; exit 1; }
W=$(mktemp -d); trap 'rm -rf "$W"' EXIT; cp -r "$H/leikkaus" "$W/l"; cp -r "$H/nakyvat" "$W/n"; mkdir -p "$W/ulos/data"; export SI="$W/bin"
node "$W/l/unbin.mjs" "$SITE" "$SI"; cp -n "$SITE"/data/luusto.json "$SI/data/"
(cd "$W/n"; python3 nakyvat.py "$SI" "$W/ulos") > "$W/n.log" 2>&1 & n=$!
(cd "$W/l"; gcc -O3 -shared -fPIC -w -o ras.so r.c -lm; node pura.mjs "$SI/" ./; node look.mjs
 for s in kannet ontelot parit kierrokset tila3d kentta; do echo "== $s"; python3 $s.py | tail -1; done
 python3 kokoa.py "$W/ulos/data"; python3 nielu.py "$W/ulos"; python3 hampaat.py "$W/ulos"; python3 aivorako.py "$W/ulos") > "$W/l.log" 2>&1 & l=$!
wait $l || { tail -20 "$W/l.log"; echo "Leikkausdatan laskenta epäonnistui, sivustoa ei muutettu"; kill $n 2>/dev/null || true; exit 1; }; cat "$W/l.log" | cut -c1-200
wait $n || { tail -20 "$W/n.log"; echo "Näkyvyyden laskenta epäonnistui, sivustoa ei muutettu"; exit 1; }; tail -1 "$W/n.log"
cp "$W/ulos/data/leikkaus.muoto.json" "$W/ulos/data/nakyvat.json" "$SITE/data/"; node "$H/../lataus/alku.mjs" "$SITE" "$SITE" | tail -1; node "$H/syva.mjs" "$SITE"; python3 "$H/../leima.py" "$SITE"
node "$H/../../testit/leikkaus.mjs" --sivusto "$SITE"
