# Nenä (issuet #84 ja #85)

Skriptit tasoittavat nenän ihon, tekevät sieraimista oikeat aukot ja avartavat nenän rustoja ja pään rasvakerrosta sierainten kohdalta. Lähtömuodot otetaan commitista `32faeab`.

Ympäristö: `ATLAS_TYO` on työkansio, `ATLAS_NPM` kansio, johon on asennettu `meshoptimizer` 1.x. Python tarvitsee paketit numpy, scipy, trimesh, embreex, libigl, networkx, shapely ja manifold3d. Laskenta vie alle minuutin.

1. `node ../sukuelimet/pura.mjs <alkuperäinen site> $ATLAS_TYO/raw --kaikki`
2. `python3 iho.py` (ajaa myös `pinta.py`:n ja `sieraimet.py`:n)
3. `node ../sukuelimet/asenna.mjs site $ATLAS_TYO/ulos` ja lopuksi `tyokalut/laskenta/laske.sh`. Asennuksen toinen ajo ei muuta mitään.

- `pinta.py`: nenän puolet samanlaisiksi, pinta tasaiseksi, iho rustojen ja luiden ulkopuolella.
- `sieraimet.py`: nenän siipi ja sen uurre sekä noin 9 mm syvät sieraimet, jotka ommellaan ihoon.
- `iho.py`: varjot, normaalit ja painot sekä rustojen ja rasvan avarrus.

Muodot perustuvat yleiseen anatomiseen tietoon, eivät mittauksiin. Sierainten tumma sisäpuoli on piirrossa (`nosv` tiedostossa `site/ydin.js`). `testit/nena.mjs` valvoo tulosta.

## Nenäontelo

`ontelo.py` ajetaan, kun yllä olevat osat on asennettu: `pura.mjs` uusimmasta sivusta uuteen työkansioon, `python3 ontelo.py`, `asenna.mjs` ja `laske.sh`. Se tarvitsee lisäksi paketin scikit-image. Laskenta vie noin minuutin.

- Ilman tila on se, minkä luut, rustot ja suulaki jättävät vapaaksi. Etuosa yhtyy sieraimiin ja takaosa nenänieluun.
- Uudet osat `nenaontelo_L` ja `nenaontelo_R` ovat tilaa reunustava 0,8 mm:n limakalvo. Alemman nenäkuorikon luun päällä sitä on 1,35 mm. Keskimmäinen nenäkuorikko on mallinnettu.
- Ihosta poistuvat sierainten umpinaiset päät. Leukavaltimon haara ja yläleuan hammashermot kulkivat ontelon läpi. Valtimon haaran pää on katkaistu sivuseinään ja hermot on siirretty ontelon ulkopuolelle, enintään 4 mm.
- `../laskenta/leikkaus/nena.npz` on avoin tila leikkauspintoja varten. `nielu.py` lukee sen.
- Yhteistilavuus on noin 18 ml. Mitattu: 21,5 ± 4,4 ml (Borojeni ym. 2020, avattu). Alemman nenäkuorikon limakalvo on mitattua ohuempi (El-Anwar ym. 2017, avattu).
- Kun koko iho on päällä, limakalvosta piirretään vain se, mikä näkyy sierainten läpi (`NOSTRIL` tiedostossa `site/ydin.js`). Muuten se kuultaisi ihon hiuksenohuista saumoista.
