# Nenä (issue #84)

Skriptit tasoittavat nenän ihon, tekevät sieraimista oikeat aukot ja avartavat nenän rustoja ja pään rasvakerrosta sierainten kohdalta. Lähtömuodot otetaan commitista `32faeab`.

Ympäristö: `ATLAS_TYO` on työkansio, `ATLAS_NPM` kansio, johon on asennettu `meshoptimizer` 1.x. Python tarvitsee paketit numpy, scipy, trimesh, embreex, libigl, networkx, shapely ja manifold3d. Laskenta vie alle minuutin.

1. `node ../sukuelimet/pura.mjs <alkuperäinen site> $ATLAS_TYO/raw --kaikki`
2. `python3 iho.py` (ajaa myös `pinta.py`:n ja `sieraimet.py`:n)
3. `node ../sukuelimet/asenna.mjs site $ATLAS_TYO/ulos` ja lopuksi `tyokalut/laskenta/laske.sh`. Asennuksen toinen ajo ei muuta mitään.

- `pinta.py`: nenän puolet samanlaisiksi, pinta tasaiseksi, iho rustojen ja luiden ulkopuolella.
- `sieraimet.py`: nenän siipi ja sen uurre sekä noin 9 mm syvät sieraimet, jotka ommellaan ihoon.
- `iho.py`: varjot, normaalit ja painot sekä rustojen ja rasvan avarrus.

Muodot perustuvat yleiseen anatomiseen tietoon, eivät mittauksiin. Sierainten tumma sisäpuoli on piirrossa (`nosv` tiedostossa `site/ydin.js`). `testit/nena.mjs` valvoo tulosta.
