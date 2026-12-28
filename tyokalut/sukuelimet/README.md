# Sukuelinten osat

Nämä skriptit tekevät kivespussin, siemennuoran, kivesten, siittimen ja välilihan osat. Osat kohdistetaan toisiinsa etäisyyskentillä (millimetreinä), ei kuvista. Kuvat (`kuva`) piirtävät vain nimetyt osat.

Ympäristö: `ATLAS_TYO` on työkansio. `ATLAS_NPM` on kansio, johon on asennettu `meshoptimizer`. Python tarvitsee paketit numpy, scipy, scikit-image, trimesh, libigl, embreex, shapely, networkx ja pillow.

1. `node pura.mjs <alkuperäinen site> <työkansio>/raw` purkaa lähtömuodot versiosta 0.43.1.
2. `iho.py`: kivespussin ja siittimen iho (`ohenna.mjs`, `ommel.py`).
3. `kives.py`, `nuora.py`, `hermot.py`, `kerrokset.py`, `esinahka.py`, `suonet.py`, `kalvo.py`: osat kansioon `ulos/`.
4. `node asenna.mjs site iho_ulos.json ulos` vie osat sivulle ja `node tekstit.mjs site` päivittää lihaskortit ja taulukot. Aja `asenna.mjs` vielä kerran, jotta tiedostojen tunnisteet päivittyvät. Toinen ajo ei muuta mitään muuta.
5. `KIRJASTOT=<node_modules> node tyokalut/lataus/alku.mjs site site` ja `python3 tyokalut/leima.py site` viimeistelevät alkukuvan ja leimat.
