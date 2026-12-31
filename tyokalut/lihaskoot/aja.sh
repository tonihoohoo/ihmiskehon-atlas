#!/bin/sh
# Brings the muscles of the thigh and the buttock to the size, place and shape they have in measured people: sh tyokalut/lihaskoot/aja.sh [work folder]. About 80 minutes. Run it on a model with the old muscles.
set -e
cd "$(dirname "$0")/../.."; W=${1:-$(mktemp -d)}; D=tyokalut/lihaskoot
node $D/vie.mjs site "$W"
cp "$W/w" "$W/w1" # painot.py makes the final weights at the end
python3 $D/paikat.py "$W" $D/vertailu-mies.npz $D/vertailu-nainen.npz
python3 $D/pakarat.py "$W" $D/vertailu-pakarat.npz
python3 $D/puolet.py "$W" x_paikat
python3 $D/silota.py "$W" x_paikat
python3 $D/kiinni.py "$W" x_paikat
KIERROKSIA=2 python3 $D/siirto.py "$W"
python3 $D/vaisto.py "$W" x_siirto 10; cp "$W/x1" "$W/x_kerta1"
KIERROKSIA=2 python3 $D/siirto.py "$W" x_kerta1 # what the muscles lost when they gave way
python3 $D/puolet.py "$W" x_siirto
python3 $D/silota.py "$W" x_siirto 8
python3 $D/kiinni.py "$W" x_siirto
python3 $D/vaisto.py "$W" x_siirto 16
python3 $D/koko.py "$W"
python3 $D/peite.py "$W"
python3 $D/vaisto.py "$W" x1 30 suonet
python3 $D/vaisto.py "$W" x1 14 uurre
python3 $D/koko.py "$W"
python3 $D/kiinni.py "$W" x1
export ATLAS_NPM=${ATLAS_NPM:-$PWD}; python3 $D/vaisto.py "$W" x1 8 uurre
python3 $D/koko.py "$W"
sh $D/viimeistele.sh "$W" site 8
# the surfaces: gaps above the knee, folds, ends of the tendons, and the vessels in gentle curves
python3 $D/putket_pyoreiksi.py "$W" x1 x_putket && cp "$W/x_putket" "$W/x1"
python3 $D/tayta.py "$W"
echo '{"lihakset": ["Räätälinlihas", "Hoikkalihas", "Keskimmäinen reisilihas", "Keskimmäinen pakaralihas"]}' > "$W/omat.json"
python3 $D/muoto/suorista.py "$W" x1 x_s testit/taso/muoto.json FMA22354,FMA43883,FMA43884,FMA38934,FMA22330 && cp "$W/x_s" "$W/x1"
python3 $D/koko.py "$W"
sh $D/viimeistele.sh "$W" site 6
python3 $D/liitokset.py "$W"
python3 $D/paat.py "$W"
python3 $D/suonet_loiviksi.py "$W"
sh $D/viimeistele.sh "$W" site 10
ENINTAAN=.0001 python3 $D/sileaksi.py "$W" Räätälinlihas=128.6 "Keskimmäinen pakaralihas=276.3" Harjannelihas=53.4 Hoikkalihas=83.3 "Pitkä lähentäjälihas=137" "Puolijänteinen lihas=171" "Sisempi reisilihas=391" "Lyhyt lähentäjälihas=79" "Puolikalvoinen lihas=211" # the sizes only
VAIN_KIINNI=1 python3 $D/paat.py "$W"
python3 $D/solmukkeet.py "$W"
python3 $D/painot.py "$W"
node $D/kirjoita.mjs site "$W"
node tyokalut/sukuelimet/asenna.mjs site "$W/osat"
KIRJASTOT=${KIRJASTOT:-$ATLAS_NPM/node_modules} node tyokalut/lataus/alku.mjs site site # the light body of the first picture
python3 tyokalut/leima.py site
