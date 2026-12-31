#!/bin/sh
# The last touches, a few rounds: the muscles are put into a copy of the model, testit/kerros.mjs, puolet.mjs and imu.mjs measure it, korjaa.py corrects what it found; the best round stays: sh viimeistele.sh <work folder> <site with the old muscles> [rounds]
set -e
cd "$(dirname "$0")/../.."; W=$1; D=tyokalut/lihaskoot; i=0; best=9999; [ -n "$JATKA" ] || cp "$W/x1" "$W/x_alku"
while [ $i -lt "${3:-8}" ]; do
  rm -rf "$W/koe" "$W/osat"; cp -r "$2" "$W/koe"; node $D/kirjoita.mjs "$W/koe" "$W" > /dev/null; node tyokalut/sukuelimet/asenna.mjs "$W/koe" "$W/osat" > /dev/null
  node testit/kerros.mjs --sivusto "$W/koe" --rivit 400 --luettelo "$W/kerros.json" > "$W/kerros.txt" 2>&1 || true
  for t in puolet imu; do node testit/$t.mjs --sivusto "$W/koe" --rivit 400 >> "$W/kerros.txt" 2>&1 || true; done
  n=$(sed -n 's/^HYLÄTTY, \([0-9]*\) .*/\1/p' "$W/kerros.txt" | awk '{s += $1} END {print s + 0}'); echo "kierros $i vikoja $n"; if [ "$n" -lt "$best" ]; then best=$n; cp "$W/x1" "$W/x_paras"; cp "$W/kerros.txt" "$W/paras.txt"; fi
  python3 $D/korjaa.py "$W" "$W/kerros.txt" "$W/kerros.json" "$W/x_alku"; i=$((i + 1))
done
rm -rf "$W/koe" "$W/osat"; cp "$W/x_paras" "$W/x1"; echo "paras $best"
