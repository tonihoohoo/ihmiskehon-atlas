# Sukuelinten osat

Nämä skriptit tekevät kivespussin, siemennuoran, kivesten, siittimen ja välilihan osat. Osat kohdistetaan toisiinsa etäisyyskentillä (millimetreinä), ei kuvista. Kuvat (`kuva`) piirtävät vain nimetyt osat.

Ympäristö: `ATLAS_TYO` on työkansio. `ATLAS_NPM` on kansio, johon on asennettu `meshoptimizer`. Python tarvitsee paketit numpy, scipy, scikit-image, trimesh, libigl, embreex, shapely, networkx ja pillow.

1. `node pura.mjs <alkuperäinen site> <työkansio>/raw` purkaa lähtömuodot versiosta 0.43.1.
2. `iho.py`: kivespussin ja siittimen iho (`ohenna.mjs`, `ommel.py`).
3. `kives.py`, `nuora.py`, `hermot.py`, `kerrokset.py`, `esinahka.py`, `suonet.py`, `kalvo.py`: osat kansioon `ulos/`.
4. `node asenna.mjs site iho_ulos.json ulos` vie osat sivulle ja `node tekstit.mjs site` päivittää lihaskortit ja taulukot. Aja `asenna.mjs` vielä kerran, jotta tiedostojen tunnisteet päivittyvät. Toinen ajo ei muuta mitään muuta.
5. `KIRJASTOT=<node_modules> node tyokalut/lataus/alku.mjs site site` ja `python3 tyokalut/leima.py site` viimeistelevät alkukuvan ja leimat.

## Ihon korjaus (issue #15)

Lähtömuodot otetaan edelleen versiosta 0.43.1 tai 0.44.1 (commit `db74ff6`), mutta tulos viedään nykyiseen ihoon, jonka muut alueet ovat voineet muuttua:

1. `node pura.mjs <vanha site> $ATLAS_TYO/raw` ja `node pura.mjs site <nykyinen>`.
2. `python iho.py`, sitten `python esinahka.py`, `python kerrokset.py dartos seina` ja `python siirra.py <nykyinen>`. `siirra.py` vaihtaa ihosta vain lantion palan ja pysähtyy, jos reuna ei täsmää. Poista `ulos/`-kansiosta osat, joita et muuttanut.
3. `node asenna.mjs site $ATLAS_TYO/siirto $ATLAS_TYO/ulos` kahdesti ja lopuksi `tyokalut/laskenta/laske.sh`.

Esinahan suu (`SUU` tiedostossa `siitin.py`), poimut, kivespussin muoto ja ihon väri perustuvat yleiseen anatomiseen tietoon, eivät mittauksiin. `testit/suku.mjs` valvoo, että osat pysyvät ihon alla kaikilla tarkkuuksilla ja että aukko on auki.

Ihon läpi näkyvät suonet ovat `site/ydin.js`:n taulukossa `SUONET`. Reitit on otettu osasta `v_dorsalis_superficialis_penis`, ja `testit/suku.mjs` valvoo, että ne pysyvät sen kohdalla. Jos suonen muoto muuttuu, päivitä taulukko. Haarojen päät ja kivespussin ohuet suonet perustuvat yleiseen anatomiseen tietoon.
