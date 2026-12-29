# Pintasuonten kartta

`site/data/pinta.muoto.json` on kuva, jossa on lihasten kohoumat ja pintasuonet ihon alla. Kartat ovat vartalo ja pää, vasen käsivarsi, vasen jalka ja vasen jalkaterä ylhäältä; oikea puoli peilataan. `ydin.js` lukee ne (`REL`, `lean`), ja `koostumuskuva.js` päättää, kuinka selvästi ne näkyvät.

`piirra.py` lisäsi jalkaterän, kämmenselän, kaulan ja ohimon suonet (issue 101). Jalkapöydän kaari, ranteen suonten alku, ulompi kaulalaskimo ja ohimon suoni seuraavat mallin omia laskimoita. Muut haarat perustuvat yleiseen anatomiseen tietoon, eikä niitä ole mitattu.

Vanhat suonet ohennettiin ja jaettiin kahteen osaan (issue 120): voimakkuus yli 0,5 näkyy tavallisella miehellä, alle 0,5 vain vähärasvaisella. Mitta on tutkimuksesta Matsumoto 2025 (PMC12064190, 96 tervettä, avattu): kyynärtaipeen näkyvä suoni on 3,0 mm paksu ja 1,5 mm syvällä, eikä yli 1,9 mm syvällä oleva yleensä näy. Se, missä kohdassa kukin suoni häviää näkyvistä, on arvio.

```bash
git show 52c84f1:site/data/pinta.muoto.json > site/data/pinta.muoto.json   # skripti pysähtyy, jos kartta on jo täydennetty
node tyokalut/pintasuonet/pura.mjs /tmp/raw
python3 tyokalut/pintasuonet/piirra.py /tmp/raw site   # numpy, scipy, trimesh, scikit-image
```
