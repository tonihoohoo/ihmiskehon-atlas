# Varpaiden nivelsiteet nivelten ympärille (issue #87)

`siirra.py` siirtää varpaiden keski- ja kärkinivelten kapselit, sivusiteet ja jalkapohjalevyt oman nivelensä ympärille. Yhden nivelen siteet liikkuvat yhtenä ryhmänä. Lopuksi luun sisään jääneet pisteet nostetaan luun pinnalle. Pikkuvarpaan ulkosyrjällä luu on aivan ihon alla, joten siellä side litistetään luuta vasten. Tyvinivelten siteitä ei muuteta.

`ATLAS_TYO` on työkansio. `ATLAS_NPM` on kansio, johon on asennettu `meshoptimizer` 1.x. Python tarvitsee paketit numpy, scipy ja libigl.

1. `node ../sukuelimet/pura.mjs <site> $ATLAS_TYO/raw --kaikki`
2. `python3 siirra.py`
3. `node ../sukuelimet/asenna.mjs <site> $ATLAS_TYO/ulos` ja lopuksi `tyokalut/laskenta/laske.sh`. Asennuksen toinen ajo ei muuta mitään.

`testit/rakenne.mjs` valvoo, että kapselin keskikohta on enintään 3 mm nivelestä.
