# Laskenta muotomuutoksen jälkeen

Kun muototiedosto muuttuu, kolme tiedostoa pitää laskea uudelleen: `leikkaus.muoto.json` (leikkauspinnat), `nakyvat.json` (mistä suunnasta osa näkyy) ja `alku.muoto.json` (kevyt alkukuva).

```bash
npm install --no-save meshoptimizer@0.22
pip install -r tyokalut/laskenta/vaatimukset.txt
KIRJASTOT=$PWD/node_modules bash tyokalut/laskenta/laske.sh site
```

Tarvitset lisäksi gcc:n ja noin 3 Gt muistia. Sivustoa muutetaan vasta, kun leikkausdata ja näkyvyys on laskettu onnistuneesti. Lopuksi ajetaan leimat ja `testit/leikkaus.mjs`.

- `leikkaus/`: avoimien kuorien kannet, onttojen elinten sisäpinnat, osien piirtojärjestys sekä rasvan ja onteloiden kenttä. `nielu.py` ja `hampaat.py` korjaavat pään ontelot, jotka on mallinnettu tiedostoihin `ontelo.npz` ja `ontto.json`.
- `nakyvat/`: näkyvyys 192 suunnasta ja karkean verkon virhe.

Jos ihon (`FMA7163`) pisteiden määrä muuttui, siirrä myös ikääntyneen ihon varjostus uudelle iholle: `tyokalut/ikamuoto/siirra.py`. `testit/data.mjs` huomaa, jos se unohtuu.
