# Pintasuonten kartta

`site/data/pinta.muoto.json` on kuva, jossa on lihasten kohoumat ja pintasuonet ihon alla. Kartat ovat vartalo ja pää, vasen käsivarsi, vasen jalka ja vasen jalkaterä ylhäältä; oikea puoli peilataan. `ydin.js` lukee ne (`REL`, `lean`), ja `koostumuskuva.js` päättää, kuinka selvästi ne näkyvät.

`piirra.py` lisäsi jalkaterän, kämmenselän, kaulan ja ohimon suonet (issue 101). Jalkapöydän kaari, ranteen suonten alku, ulompi kaulalaskimo ja ohimon suoni seuraavat mallin omia laskimoita. Muut haarat perustuvat yleiseen anatomiseen tietoon, eikä niitä ole mitattu.

```bash
git show 52c84f1:site/data/pinta.muoto.json > site/data/pinta.muoto.json   # skripti pysähtyy, jos kartta on jo täydennetty
node tyokalut/pintasuonet/pura.mjs /tmp/raw
python3 tyokalut/pintasuonet/piirra.py /tmp/raw site   # numpy, scipy, trimesh
```
