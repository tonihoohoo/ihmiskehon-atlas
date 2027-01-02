# Testit

Yleiset säännöt ovat tiedostossa [AGENTS.md](../AGENTS.md).

## Ajaminen

```bash
python3 tyokalut/leima.py site
bash testit/nopeat.sh                                        # kaikki, jotka eivät tarvitse selainta
npm install --no-save playwright@1.63 && npx playwright install chromium
node testit/sivu.mjs && node testit/virhetilat.mjs && node testit/tyopoyta.mjs
```

Jos kansiossa `muutokset/` on `.json`-tiedostoja, kokoa ne ensin: `node tyokalut/osamuutos.mjs kokoa`. Selaintestit tarvitsevat pääsyn osoitteeseen `cdn.jsdelivr.net`. Jos verkko estää sen, anna three.js:n ja meshoptimizerin kansio muuttujassa `KIRJASTOT`, tai jätä selaintestit CI:lle ja kerro siitä PR:ssä.

## CI

GitHub Actions ajaa testit jokaisesta PR:stä. Sivu päivittyy vain mainista. Kansion `muutokset/` osat kootaan malliin ennen testejä ja julkaisua. Jos PR muuttaa vain `.md`-tiedostoja (muualla kuin kansiossa `site/`) tai issue-pohjia, testejä ei ajeta ja tarkistus Testit on heti vihreä. Jos mainin sisältö on täsmälleen sama kuin PR:ssä, jonka testit menivät läpi, niitä ei toisteta. Muuten ne ajetaan mainissa uudelleen, ja sivu päivittyy vasta, kun ne menevät läpi. Koko ajon tavoite on alle kolme minuuttia, ja pisin rinnakkainen työ määrää keston: nopeat testit ajetaan kahdessa osassa (`testit/nopeat.sh 1/2` ja `2/2`), `lavistys.mjs` kolmessa ja selaintesti `sivu.mjs` yhdeksässä (`--osa 1/9` … `9/9`). `sivu.mjs` tulostaa jokaisen osion keston: kun lisäät tarkistuksen, pane se lyhimpään osaan. Hidas kuvavertailu ajetaan omalla koneella ennen vientiä, ei CI:ssä. Älä lisää CI:hin testiä, joka pidentää ajon tavoitteen yli.

## Mitä kukin testi tekee

- `testit/data.mjs`, `liike.mjs`, `rakenne.mjs` ja `lapi.mjs` sekä `yksikko.mjs`, `iho.mjs`, `leikkaus.mjs`, `paa.mjs`, `korva.mjs`, `suku.mjs`, `nena.mjs`, `napa.mjs`, `vatsa.mjs`, `kevyt.mjs`, `suonet.mjs`, `jalka.mjs`, `kynsi.mjs`, `hammas.mjs`, `kerros.mjs`, `puolet.mjs`, `raot.mjs`, `muoto.mjs`, `naapurit.mjs`, `kolot.mjs` ja `osaluettelo.mjs` ajetaan CI:ssä jokaisesta PR:stä. `sivu.mjs` avaa sivun selaimessa (ilman `--osa`-valintaa se ajaa kaikki osat; pidä osat suunnilleen yhtä pitkinä), `tyopoyta.mjs` kokeilee osaluettelon (kerrokset, alueet, ihon piilotus, kumoaminen, haku), ja `virhetilat.mjs` kokeilee katkenneen latauksen, vialliset linkit ja selaimen ilman WebGL 2:ta.
- `testit/ilmemittari.mjs` on osa selaintestiä (osa 5): se käy läpi valmiit ilmeet, jokaisen säätimen ääriasennot ja puolivälin, samat suu auki ja satunnaisia yhdistelmiä ja etsii revenneen tai taittuneen ihon, rosoisen huulten reunan, rikkoutuneen nenän sekä kielen, joka menee hampaiden, huulten tai leuan ihon läpi tai jonka pinta ei ole tasainen. Satunnaiset yhdistelmät ovat joka ajossa samat. Se mittaa myös huulen reunan paksuuden (ohut näyttää terältä, paksu putkelta), uran huulen ja sen sisäpinnan välissä, suljettujen huulten raon, reunan yli roikkuvat ihon liuskat, kielen painumisen alaikeneen, suun sisäpinnan pysymisen ihon alla ja kielen reunat.
- `testit/ilmeasennot.mjs` ajaa samat mittaukset laajasti: jokainen säädin 25 %:n välein, suu kiinni ja auki, kielen säätimet pareittain ja satunnaisia yhdistelmiä (noin 1 300 asentoa). Se ei ole CI:ssä. Aja se aina, kun muutat tiedostoja `ilmeet.js`, `suu.js`, `kieli.js` tai `ilmeet.json`: `for i in 1 2 3 4; do node testit/ilmeasennot.mjs --osa $i/4 & done; wait`. Katso lisäksi kuvat väliasennoista, suu auki ja monesta kulmasta.
- `testit/kerros.mjs` mittaa kaikki osat toisiaan vasten, suonten ja hermojen päät, jatkokset ja lähdöt sekä nivelsiteiden päät. Kohta, joka kuuluu mallin rakenteeseen, kirjataan syineen tiedostoon `testit/kerros-luonnolliset.json`. `--kerros 2 --alue polvi` luettelee kerroksen tarkistettavat kohdat, `--luettelo tiedosto.json` kirjoittaa kaikki ja `--asennot` mittaa myös kyykyn ja kädet ylhäällä (ei CI:ssä). Aja `--asennot`, kun muutat muotoja tai painoja.
- `testit/lavistys.mjs` etsii osat, jotka menevät toisen osan sisään ja tulevat ulos muualta, oli läpimeno kuinka matala tahansa (suoni jänteen läpi, jänne toisen jänteen läpi). CI ajaa sen kolmessa osassa (`--osa 1/3`). Mallissa on vielä paljon vanhoja kohtia, joista osa on luonnollisia: ne ovat tiedostossa `testit/taso/lavistys.json`, ja uusi kohta hylätään. `--lista` ja `--vain "osan nimi"` näyttävät paikat. Korjattavat kohdat ilman luonnollisia: `node testit/kerros.mjs --luettelo k.json` ja sitten `node testit/lavistys.mjs --syyt k.json --lista` (luonnollisten syyt: `kerros-luonnolliset.json`, kohdat `parit` ja `lavistykset`; kentällä `ohuet` syy koskee vain sitä kapeampia haaroja, mm, ei runkoa). Korjauksen jälkeen aja `--paivita`.
- `testit/puolet.mjs` vertaa vasemman ja oikean puolen osia: koko saa erota enintään 15 % ja poikkipinta yhdessä kohdassa enintään 20 %. Tunnetut puolierot ovat tiedostossa `testit/viat.json`. `--lista` luettelee suurimmat erot, myös suonista ja nivelsiteistä, joille ei ole rajaa. Kun osaa muutetaan vain toiselta puolelta, tarkista tästä, ettei puoliero kasva.
- `testit/rakenne.mjs` laskee myös nivelsiteiden, kapselien ja rustojen läpi menevät reiät. Kun osaa leikataan luun tai toisen osan kohdalta, reikien määrä ei saa kasvaa. Päällekkäisyyden mittaus ei näe reikää. Kauas piirrettävästä kevyestä muodosta se tarkistaa, ettei ohut suoni tai hermo ole litistynyt nauhaksi, joka näkyy katkoviivana: `node tyokalut/kevyt.mjs ulos/` tekee sellaiset uudelleen. Ohuet haarat mitataan erikseen, koska paksu runko peittäisi niiden litistymisen. Varpaiden tyvinivelten kapseleista se mittaa, peittääkö kapseli luun nivelen kohdalla joka puolelta. Sairauksien ja vammojen merkeistä se mittaa etäisyyden osaan: jos merkki jäi irti, kun osan muoto muuttui, siirrä merkki (`site/data/sairaudet.json`, `vammat.json`) osan pintaan ja katso näkymä kuvasta. Kun vammat ja sairaudet ovat piilossa sivulta (`VAIVAT` tiedostossa `site/index.html`), niitä ei testata. Aja ennen osion palautusta `VAIVAT=1 node testit/rakenne.mjs` ja `VAIVAT=1 node testit/sivu.mjs`.
- `testit/kevyt.mjs` tarkistaa kevyen muodon, joka piirretään, kun malli liikkuu: näkyykö kalvon tai lihaksen läpi toinen osa, jota tarkassa muodossa ei näy, ja saako iso kolmio väärän valon, jolloin pinta näyttää kololta. Tällaiset viat häviävät, kun kuva pysähtyy, joten katso muutos myös liikkeessä. Korjaus: `node tyokalut/kevyt.mjs ulos/`, ja alle painuvalle kalvolle lisäksi `--tarkemmin=tunnus:5` (0–8).
- `testit/raot.mjs` etsii liian isoja rakoja luiden, hampaiden, rustojen ja nivelsiteiden välistä: rako vain toisella puolella (yli 0,7 mm leveämpi), osa irti muista, sauma tai nivel, joka on auennut, ja sormen tai varpaan nivelkapseli, jonka reuna on irti luusta (yli 2 mm vähintään kymmenesosalla jommankumman suun kehästä). Sauman rako mitataan koko saumapinnasta, koska auennut sauma voi yhä koskettaa yhdestä kulmasta. Kallon sauman tyypillinen rako saa olla enintään 0,4 mm. Syyt ovat tiedostossa `testit/viat.json`. `--lista` luettelee raot, `--kerros 1` rajaa kerroksen.
- `testit/muoto.mjs` mittaa jokaisen osan yksinään: koko, repeämät (terävät särmät samassa kohdassa), sahalaitaiset reunat, pinnan taittuminen itsensä läpi, pinnan suuntien (valon) vastaavuus muotoon ja lihaksen etäisyys kiinnityskohdastaan luussa. Koon saa muuttaa, kun siihen on syy: `--hyvaksy "osan nimi" --syy "…"` tallentaa uuden koon ja syyn tiedostoon `testit/taso/koot.json`. Loivaa kuoppaa ja pientä lovea reunassa testi ei löydä, joten katso myös `osakuvat.mjs`:n kuvat. `--lista` luettelee suurimmat arvot.
- `testit/naapurit.mjs` tarkistaa, että luut, rustot, nivelsiteet, lihakset ja sisäelimet koskettavat yhä samoja naapureita kuin ennen muutosta. Kun naapurien kuuluu erota, hyväksy se: `--hyvaksy "osan nimi" --syy "…"`.
- `testit/kolot.mjs` etsii lihasten ja muiden osien väliin auenneet kolot. Se katsoo kehoa 12 suunnasta ilman ihoa, rasvaa, suonia ja hermoja. Kolo on vika, kun se on yli 3 cm³ ja selvästi suurempi kuin hyväksytty kolo samassa kohdassa (`testit/taso/kolot.json`). Katso kohta kuvasta ennen kuin hyväksyt sen: `--hyvaksy "osan nimi" --syy "…"`. Tunnettu vika hyväksytään lisäämällä `--vika`, ja se näkyy silloin myös osaluettelossa. Korjauksen jälkeen aja `--paivita`. Raot, jotka ovat alle 8 mm syviä, jäävät löytymättä.
- `testit/osaluettelo.mjs` tarkistaa CI:ssä, että jokainen osa kuuluu johonkin kerrokseen ja merkinnät ovat kunnossa. Se ei hylkää PR:ää siksi, että osa on tarkistamatta. `tarkistuskuvat.mjs` ei ole CI:ssä ja tarvitsee samat ohjelmat kuin `osakuvat.mjs`.
- `testit/osakuvat.mjs` vertaa mallia mainiin (`--pohja` valitsee muun version, `--vain` osat). Se ei ole CI:ssä. Tarvitset Playwrightin. Jos verkko estää jsDelivrin, anna three.js:n kansio muuttujassa `KIRJASTOT`.
- `testit/aluekuvat.mjs` kuvaa kokonaisen alueen neljästä suunnasta ennen ja nyt (`--pohja` valitsee vertailtavan version). Kolmannella rivillä sininen kohta on painunut sisään ja keltainen noussut. Se ei ole CI:ssä eikä tarvitse selainta. Sukupuolielimiä se ei piirrä.
- `testit/kuvat.mjs --osa 1/4` … `4/4` vertaa kuvia hyväksyttyihin, ja `--alue polvi,saari` ottaa vain niiden alueiden kuvat (samat nimet kuin `aluekuvat.mjs`:ssä, lisäksi `kaula`). Aja se ennen vientiä, kun malli tai piirto muuttuu, ja katso muuttuneet kuvat itse. Sääntö 9 rajaa, mitkä kuvat otetaan.
- `testit/jatkuvuus.mjs` etsii koko kehon suonista ja hermoista näkyvät tylpät päät, katkokset ja portaat liitoskohdissa (noin 1–2 minuuttia, ei CI:ssä). Aja se, kun muutat suonta tai hermoa. `--vain "^Käden"` rajaa osat ja `--lista` luettelee paikat. Liian suoraa putkea ja väärää kulkua se ei löydä, joten katso myös kuvat. Korjaustyökalut: [tyokalut/luut/README.md](../tyokalut/luut/README.md).
- `testit/ehdokas.mjs ulos/` mittaa korjausehdokkaat ennen asennusta eikä muuta mallia (ei CI:ssä; pitkä suoni noin 10 s, liikkeineen alle minuutti). Jokaisesta osasta: sisäkkäisyys jokaisen naapurin kanssa ennen ja nyt, mitattuna tiheästi molemmista pinnoista eikä vain kulmapisteistä, tila ihon alla levossa, naapurit, joita osa ei enää kosketa, siirtyneen pinnan osuus ja tilavuus. Sitten ehdokkaat asennetaan väliaikaiseen kopioon, ja siitä mitataan ihon läpi meno jokaisessa liikkeessä (`lapi.mjs --osat id,id --raja 0`, kaikki osan kulmat), päät, katkokset ja portaat (`jatkuvuus.mjs`), läpimenot (`lavistys.mjs`) mutkat ja kuroumat (`mutka.py`, `kurouma.py`) sekä rungon läpi pistävät haarojen tyngät (`tynka.py`; uusi tynkä hylkää osan). Iso erä tulostaa välitulosteen jokaisesta valmiista osasta ja vaiheesta. `--nopea` jättää kopion vaiheen pois, `--ci` ajaa kopiossa myös tasotestit (`muoto`, `naapurit`, `kerros`, `suonet`, `rakenne`) ja kertoo vain uudet hylkäykset, `--json` kirjoittaa luvut tiedostoon ja `--aika` vaiheiden kestot. Osa on hylätty, kun jokin huononi yli 0,3 mm tai tuli uusi pää, katkos tai läpimeno; raja-arvot ovat omia arvioita. Ehdokkaan tiedostossa kenttien `V` ja `raw` pitää vastata toisiaan, koska asennin lukee paikat kentästä `raw`. Mallin nykytilan mittaukset säilyvät väliaikaiskansiossa, kunnes malli muuttuu.
- `testit/osamuutos.mjs` kokeilee yhtäaikaisia ja odottavia mallimuutoksia (noin minuutti, ei CI:ssä). Aja se, kun muutat tiedostoa `tyokalut/osamuutos.mjs` tai `tyokalut/sukuelimet/asenna.mjs`.
- `testit/lepokuva.mjs` mittaa, että kuva ei väpätä, kun malli pysähtyy (noin puoli minuuttia, ei CI:ssä). Aja se, kun muutat `atlas.js`:n lepokuvaa, varjoja tai tarkkuuden vaihtoa.
- Kun korjaat vian, joka voidaan mitata, lisää samalla testi, joka olisi löytänyt sen. Varmista, että testi epäonnistuu vanhalla versiolla. Älä testaa asioita, jotka vain toistavat koodin.
- Mallissa tärkeintä on, että se näyttää todelliselta: osat ovat ehjiä, kiinnittyvät oikeisiin kohtiin ja sopivat naapureihinsa. Koko on toissijainen. Korjaus ei saa rikkoa muuta, joten testit ajetaan jokaisesta mallimuutoksesta ja myös muuttuneiden osien naapurit tarkistetaan. Vika korjataan, vaikka se olisi ollut mallissa jo ennen muutosta.
- Uusi mallitesti ajetaan myös jo valmiille työlle, ja sen löytämät viat korjataan tai kirjataan issueen. Jokainen mallia muuttava PR, myös ulkopuolisen, testataan kaikilla nykyisillä testeillä ennen yhdistämistä ja korjataan tarvittaessa.
- Laskenta ja logiikka testataan yksikkötesteillä tiedostossa `testit/yksikko.mjs`. Niiden pitää valmistua muutamassa sekunnissa.
- Tunnetut viat ovat tiedostossa `testit/viat.json` ja mitat kansiossa `testit/taso/`. `--paivita` hyväksyy vain parannukset. `--pakota` hyväksyy myös huononnukset, joten käytä sitä vain, kun muutos on katsottu kuvista ja tarkoitettu.

## Tarkistusluettelo

`testit/osaluettelo.mjs` kokoaa mallista luettelon kaikista osista kerroksittain. Jokaisella osalla on yksi tila:

| Tila | Merkitys |
|---|---|
| tarkistamatta | Kukaan ei ole katsonut osaa sen nykyisessä muodossa. Tämä on lähtötila. |
| korjattava | Testi tai katsoja löysi vian. Testien löydöt tulevat luetteloon itsestään. |
| odottaa | Toinen tekijä muotoilee osaa parhaillaan. |
| kunnossa | Testit menevät läpi, ja osa on katsottu kuvasta yksinään ja naapureidensa kanssa. |

- Merkintä koskee vain sitä muotoa, joka katsottiin. Kun osan muoto muuttuu, tila palaa itsestään tarkistamattomaksi. Kun muutat osaa, katso se uudelleen ja merkitse samassa PR:ssä.
- **Kerros on valmis vasta, kun sen jokainen osa on kunnossa.** Tarkista: `node testit/osaluettelo.mjs --valmis 2`. Tämä koskee myös aiemmin valmiiksi merkittyjä kerroksia.
- Merkitse osa kunnossa olevaksi vain, jos katsoit sen itse. Testien läpimeno ei riitä. Jos osa on kuvassa liian pieni tai peitossa, jätä se tarkistamatta tai kuvaa se erikseen (`--vain`).
- Kuvassa näkyvä vika merkitään korjattavaksi ja kirjataan kerroksen issueen, vaikka se ei kuuluisi käsillä olevaan työhön.
- Luettelo tuntee vain osat, jotka ovat mallissa. Kokonaan puuttuva osa kirjataan issueen. Liikkeen viat (vaihe 8) eivät näy luettelossa.

Näin katsot osat vähillä kuvilla:

```bash
node testit/tarkistuskuvat.mjs --kerros 2 --arkit 1-3                 # vasen ja oikea samalla rivillä, 8 riviä arkilla
node testit/osaluettelo.mjs --korjattava "Polven nivelkapseli L" --syy "reuna on repaleinen" --issue 230
node testit/osaluettelo.mjs --kunnossa "arkki:1" --paitsi "Polven nivelkapseli" --naytto "ehjä pinta, istuu naapureihin"
node testit/osaluettelo.mjs --kerros 2 --tila korjattava              # yhden kerroksen osat, --ulos tiedosto.md kirjoittaa kaikki
```

Merkinnät ovat tiedostossa `testit/tarkistus.json`, yksi osa rivillä. Komento ei merkitse kunnossa olevaksi osaa, jonka nykyistä muotoa ei ole kuvattu tai jossa on testin löytämä vika. Jos terävä särmä, epätasainen reuna tai etäisyys kiinnityskohdasta kuuluu osaan, kirjaa syy: `--luonnollinen "…"`.
