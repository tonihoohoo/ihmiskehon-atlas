# Jalkaterien iho, varpaat ja kynnet (issue #100)

Skriptit tekevät jalkaterien ihon nilkan yläpuolelta alaspäin ja sormien päät uudelleen ja ompelevat ne kehon ihoon. Lähtömuodot otetaan commitista `4a3eb83`.

Ympäristö: `ATLAS_TYO` on työkansio, `ATLAS_NPM` kansio, johon on asennettu `meshoptimizer` 1.x. Python tarvitsee paketit numpy, scipy, trimesh, embreex, libigl, networkx, scikit-image ja manifold3d. Laskenta vie alle minuutin.

1. `node ../sukuelimet/pura.mjs <alkuperäinen site> $ATLAS_TYO/raw --kaikki`
2. `python3 iho.py` (iho ja kynnet) ja `python3 sisus.py` (ihon alla olevat osat)
3. `node ../sukuelimet/asenna.mjs site $ATLAS_TYO/ulos` ja lopuksi `tyokalut/laskenta/laske.sh`. Asennuksen toinen ajo ei muuta mitään.

- `kentta.py`: jalkaterän muoto etäisyyskenttänä. Jalkapöytä, nilkka ja kantapää ovat aineiston iho tasoitettuna, molempien puolten keskiarvo. Varpaat on muotoiltu varpaiden luiden ympärille, ja niiden välissä on aina rako. Oikea jalka on vasemman peilikuva, kuten luutkin.
- `kynsi.py`: kynsilevy, kynsivallit ja kynnen vapaa reuna. Levy sovitetaan sormen tai varpaan pintaan.
- `verkko.py`, `harvenna.mjs`: kentästä verkoksi, harvennus ja liitos kehon ihoon.
- `iho.py`: varjot, normaalit ja luupainot. Tulostaa lopuksi taulukot `NC`, `NA`, `NN` ja `NS`, jotka kopioidaan tiedostoon `site/ydin.js`: varjostin värittää kynnet samaan kohtaan, jossa ne ovat muodossa.
- `sisus.py`: suonet, hermot, jänteet ja nivelsiteet, jotka jäisivät kapeampien varpaiden ulkopuolelle, vedetään ihon alle. Varpaiden rasva tehdään uudelleen ja muun jalkaterän rasva seuraa ihoa.

Varpaiden, kynsien ja sormenpäiden muodot perustuvat yleiseen anatomiseen tietoon, eivät mittauksiin. `testit/jalka.mjs` valvoo tulosta.
