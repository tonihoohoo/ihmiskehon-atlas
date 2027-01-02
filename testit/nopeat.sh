#!/usr/bin/env bash
# The tests that need no browser, as many at a time as there are processor cores: bash testit/nopeat.sh
# CI runs them in two halves side by side: bash testit/nopeat.sh 1/2 and 2/2. The longest come first; keep the halves about equally long.
cd "$(dirname "$0")/.." || exit 1
A="lapi rakenne raot kevyt iho yksikko ilmeet"
B="kerros muoto kolot naapurit kaula suku imu paa suonet liike leikkaus puolet jalka osaluettelo data korva nena hammas napa vatsa kynsi"
case "${1:-}" in 1/2) L=$A;; 2/2) L=$B;; '') L="$A $B";; *) echo "Osa on 1/2 tai 2/2, annettiin $1"; exit 1;; esac
export OUT; OUT=$(mktemp -d); trap 'rm -rf "$OUT"' EXIT
one() { node "testit/$1.mjs" > "$OUT/$1" 2>&1; r=$?; { echo "== $1"; cat "$OUT/$1"; [ $r = 0 ] || echo "${GITHUB_ACTIONS:+::error title=testit/$1.mjs::}VIKA: $1"; } > "$OUT/$1.txt"; cat "$OUT/$1.txt"; [ $r = 0 ]; }
export -f one
# shellcheck disable=SC2086
printf '%s\n' $L | xargs -P "$(getconf _NPROCESSORS_ONLN)" -I{} bash -c 'one {}' || { echo "VIKA: ainakin yksi testi ei mennyt läpi"; exit 1; }
