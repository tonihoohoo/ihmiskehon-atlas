# Napa (issue #103)

Skriptit tekevät navan ihoon ja sen alle. Aiemmin napa oli vain tumma läiskä ihon värissä.

Ympäristö: `ATLAS_TYO` on työkansio, `ATLAS_NPM` kansio, johon on asennettu `meshoptimizer` 1.x. Python tarvitsee kansion `../laskenta/` paketit sekä paketit shapely, networkx, manifold3d ja scikit-image. Laskenta vie alle minuutin.

1. `node ../sukuelimet/pura.mjs <site> $ATLAS_TYO/raw --kaikki`
2. `python3 iho.py`, sitten `python3 siteet.py`
3. `node ../sukuelimet/asenna.mjs site $ATLAS_TYO/ulos` ja lopuksi `../laskenta/laske.sh`. Asennuksen toinen ajo ei muuta mitään.

- `iho.py`: navan reuna, seinämät, pohja ja arven nystyrä ihoon, aukko ihonalaiseen rasvaan ja napa-aukko valkoiseen jännesaumaan. Ihon vanhat pisteet pysyvät paikoillaan, uudet tulevat loppuun.
- `siteet.py`: uudet osat `napa_arpi`, `napa_maksaside`, `napa_rakkoside`, `napa_valtimoside_L` ja `napa_valtimoside_R`. Siteet kulkevat vatsan seinämän takapintaa pitkin. Suoli, joka nojaa seinämään, saa ulottua siteeseen noin 1 mm.

Napa-aukon koko (6,0 × 3,3 mm) ja siteiden yhtymistapa ovat tutkimuksesta Oh ym. 2008 (57 vainajaa, avattu). Navan muodon yleisyys on katsottu miesten valokuvista tehdystä tutkimuksesta (PMC9592660, avattu): pyöreä ja yläreunastaan osin peittynyt napa oli yleisin. Navan koko, syvyys ja siteiden kulku perustuvat yleiseen anatomiseen tietoon, eikä niitä ole mitattu.

Navan ihon tummempi sävy on piirrossa (`navel` tiedostossa `site/ydin.js`). `testit/napa.mjs` valvoo tulosta.
