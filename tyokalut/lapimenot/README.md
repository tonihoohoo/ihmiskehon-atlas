# Hermojen ja suonten läpimenot

Etsii kohdat, joissa hermo tai suoni kulkee väärin lihaksen, luun, ruston tai elimen läpi, ja siirtää ne lihasten väliin (issuet 95 ja 48). Uuden vian löytää testi `testit/suonet.mjs`.

Siirto on laskettu, ei mitattu. Suunta perustuu yleiseen anatomiseen tietoon: `luok.py` luettelee tunnetut läpikulut (esimerkiksi lihas-ihohermo korppilisäke-olkaluulihaksen läpi) ja leveät lihakset, joiden alla syvät suonet kulkevat. Yli 3 mm siirretyn osan kuvauksessa lukee, että kohta on mallinnettu.

Työkansio on `/tmp/ty`, ja muodot puretaan sinne: `node tyokalut/sukuelimet/pura.mjs site /tmp/ty/raw --kaikki`. Python-paketit ovat samat kuin kansiossa `tyokalut/laskenta/`. Siirrot ovat tiedostoissa `.npz` osan tunnuksen mukaan.

| Vaihe | Komento | Aika |
|---|---|---|
| Luettelo vioista | `python3 luok.py` | 1 min |
| Siirto pois lihaksista ja luista | `python3 ratk.py kaikki` → `/tmp/ty/kaikki.npz` | 11 min |
| Tasoitus ja kasvojen suonet | `python3 valivaihe.py /tmp/ty/kaikki.npz x` → `vali.npz` | 1 min |
| Ihon alle, haarat runkoihin, imusolmukkeet | `python3 viimeistele.py /tmp/ty/a.npz` | 3 min |
| Yksittäiset paikat | `python3 hieno.py a.npz b.npz` | 20 s |
| Siirron itse tekemät viat pois | `python3 uusi.py b.npz c.npz` | 5 min |
| Lapa-kieliluulihas kaulalaskimon päälle | `python3 lihas.py c.npz loppu.npz` | 10 s |
| Jäljelle jääneet syvät kohdat | `python3 uusi.py siirto.npz d.npz syvat` | 3 min |
| Matala painauma lihakseen tai keuhkoon, kun suonelle ei ole tilaa (enintään 8 mm) | `python3 painauma.py d.npz e.npz` | 2 min |
| Vienti ja asennus | `python3 vie.py loppu.npz ulos/`, sitten `node tyokalut/sukuelimet/asenna.mjs site ulos/` | 1 min |

Asennuksen jälkeen aja `tyokalut/laskenta/laske.sh`. Tarkistukseen: `lista.py` (viat asennetuista muodoista), `tila.py` (vikojen määrä siirron jälkeen), `uudet.py` (kohdat, jotka ovat alkuperäistä huonompia), `ero.py` (kahden siirron ero) ja `kuvat.py` (kuvaparit ennen ja jälkeen; sukupuolielimiä ei piirretä).

## Lihas irti luusta tai elimestä leikkaamatta

`siirra_ehjana.py` siirtää lihasta kokonaisena sileällä siirrolla, joten paksuus, tilavuus ja reunat säilyvät (issue 276). Se liikuttaa vain läpimenojen ympäristöä (`SADE`, 40 mm) eikä anna muiden naapurien läpimenojen syventyä paljon.

`parit.json`: `{"lihaksen tunnus": {"naapurin tunnus": 0.35}}`. Aja repon juuressa: `RAW=/tmp/ty/raw/ JAYKKYYS=.6 TILAVUUS=20 VENYMA=1 python3 tyokalut/lapimenot/siirra_ehjana.py parit.json ulos/`, sitten `node tyokalut/sukuelimet/asenna.mjs site ulos/`. Yksi lihas kestää noin 15 s, pallea 4 min.

Lihakset siirtyvät samassa ajossa järjestyksessä, ja seuraava väistää jo siirrettyä. Valmis osa kirjoitetaan heti, joten keskeytynyt ajo jatkuu siitä, mihin se jäi. Iso lihas kestää 1–10 minuuttia. Katso alueen kuvat: jos siirto toi lihaksen kalvon läpi, litisti näkyvän reunan tai irrotti lihaksen luusta, `tyokalut/luut/ennalleen.py` palauttaa vanhan pinnan sen naapurin viereltä ja antaa siirron tulla mukaan pehmeästi.

- `KATTO`: syvin sallittu läpimeno korjattaville pareille (mm). `VERKKO`: siirtokentän ruudun koko (mm).
- `IHO=9` pitää lihaksen yhtä syvällä ihon alla kuin ennen. Käytä sitä jalkaterässä ja kädessä, muuten lihas voi tulla ihon läpi liikkeessä (`lapi.mjs`).
- Jos lihas on naapurin sisällä lähes kokonaan (kielen ulkoiset lihakset) tai kahden osan puristuksessa (poikittainen vatsalihas keuhkon ja kylkiluiden välissä), siirto ei riitä.
