# Ihmiskehon atlas

Suomenkielinen kolmiulotteinen anatomian atlas selaimeen: https://tonihoohoo.github.io/ihmiskehon-atlas/

Opetuskäyttöön, ei diagnoosiin.

## Mitä siinä on

- **Rakenne:** miehen kehossa on yli 2 200 osaa suomeksi ja latinaksi. Osat ovat puumaisessa luettelossa kerroksittain ja alueittain, ja niitä voi hakea, suodattaa, piilottaa, haalentaa, eristää, räjäyttää ja leikata. Kuori-liuku vie ihosta luihin, ja Piilota-tilassa napautettu osa häviää. Iho, rasva ja karvat saa pois myös alue kerrallaan, esimerkiksi vain vasemmasta polvesta. Mukana ovat myös korvan sisäosat: kuuloluut, simpukka ja kaarikäytävät. Hammas-näkymä avaa hampaan kerroksiksi: kiille, hammasluu, ydin, juurisementti ja juurikalvo.
- **Kiinnitysalueet ja reitit:** lihasten lähtö- ja kiinnitysalueet luissa, hermon ja valtimon reitti lihakseen sekä luiden nimetyt kohdat.
- **Röntgen ja magneettikuva:** kuva lasketaan mallista kudosten mitatuilla vaimennus- ja relaksaatioarvoilla, ja murtuma tai repeämä näkyy siinä. Vertailuksi on oikeita potilaskuvia avoimista artikkeleista.
- **Vapaa asento:** nivelet pysähtyvät ennen kuin mallin muoto alkaa vääristyä. Nämä rajat ovat mallin omia ja mitattuja tiukempia. Kehon osat eivät mene toistensa sisään, ja kädessä oleva paino pysähtyy ihoon.
- **Liikkuvuus:** Beightonin testin liikkeissä nivelet menevät miehiltä mitattuihin rajoihin asti. Säädin vie jäykästä notkeaan, ja yliliikkuvuutta voi kokeilla Beightonin testin liikkeillä.
- **Liike:** 25 liikettä, joista osa on kuntosaliliikkeitä. Lihasten kuormitus lasketaan liikkeen aikana, ja vääriä suoritustekniikoita voi verrata oikeaan. Raajoja voi myös liikuttaa itse. Kerroksista saa näkyviin myös vähärasvaisen kehon suonet ja lihasten rajat ihon läpi. Hermot, suonet, sukuelimet ja lantionpohja ovat liikkeissä piilossa; hermot ja suonet saa takaisin kerroksista.
- **Elintoiminnot:** muun muassa sydän, hengitys, ruoansulatus ja hermosignaali säädettävällä nopeudella.
- **Kynnen rakenne:** halkaistu sormenpää, jossa on 26 valittavaa rakennetta kynsilevystä matriisiin ja kynnenpohjan suoniin.
- **Luun ja lihaksen rakenne:** luun seinämä osteoneista hohkaluuhun ja lihas syykimpusta supistuviin säikeisiin.
- **Hampaan rakenne:** halkaistu poskihammas, jossa on 20 valittavaa rakennetta kiilteestä ytimen hermoihin ja leukaluuhun.
- **Tietoa mallista:** sivu, jolla kerrotaan, miten malli on tehty, miten liikkeet, kuormitus ja röntgenkuvat lasketaan, mitä puuttuu ja mistä tiedot ovat peräisin.
- **Ikääntyminen ja kehonkoostumus:** vanheneminen, ylipaino, sisäelinrasva, lihaksikkuus ja kiellettyjen aineiden vaikutukset.
- **Sumennus:** sukupuolielinten ja peräaukon alue on oletuksena sumennettu aina, kun se näkyy, myös tallennetussa kuvassa. Yksi kytkin poistaa sumennuksen, ja valinta muistetaan.
- **Jaa:** linkki juuri siihen näkymään, jota katsoo, ja kuvan tallennus. Piilotukset voi kumota ja tehdä uudelleen mallin vieressä.

Naisen keho on toistaiseksi piilossa. Malli on tallessa kansiossa `site/data/`, ja sen saa takaisin vaihtamalla kaksi kytkintä: `SHOWN` tiedostossa `site/nainen.js` ja `NAINEN` tiedostossa `site/index.html`. Malli perustuu yhden 59-vuotiaan naisen kuviin (Visible Human Female), eikä siihen ole otettu mitään miehen mallista.

Avoin työ on [issueissa](https://github.com/tonihoohoo/ihmiskehon-atlas/issues), valmiit muutokset [yhdistetyissä PR:issä](https://github.com/tonihoohoo/ihmiskehon-atlas/pulls?q=is%3Apr+is%3Amerged) ja työohjeet tiedostossa [AGENTS.md](AGENTS.md). Uusi tekijä tai ohjelma aloittaa sen luvusta Aloita tästä. Ulkopuolisille on ohje [CONTRIBUTING.md](CONTRIBUTING.md).

## Käyttö omalla koneella

Sivu on kansiossa `site/`. Se tarvitsee vain tiedostopalvelimen:

```bash
npx serve site
```

## Julkaisu

`.github/workflows/pages.yml` vie kansion `site/` GitHub Pagesiin aina, kun se muuttuu haarassa `main`. Ennen vientiä `testit/` tarkistaa koodin ja datatiedostot ja avaa sivun oikeassa selaimessa. Jos jokin on rikki, vanha versio jää näkyviin. Repon asetuksissa pitää olla **Settings → Pages → Source: GitHub Actions**.

## Rakenne

| Tiedosto | Tehtävä |
|---|---|
| `site/atlas.js` | näkymä, valinta, räjäytys, leikkaus, haku |
| `site/puu.js`, `site/puu.css` | osaluettelo: kerrokset, alueet, haku, piilotus ja kumoaminen sekä tumma ja vaalea teema |
| `site/alueet.js` | kehon alueet ja niiden ryhmät: mikä osa kuuluu minnekin |
| `site/ihoalueet.js` | ihon 24 aluetta: iho, rasva ja karvat piiloon alue kerrallaan, sama sääntö varjostimelle ja testeille |
| `site/ydin.js` | piirto: varjostimet, luurangon taivutus, aineiston purku |
| `site/toiminnot.js` | liike, elintoiminnot ja ikääntyminen sekä vammat ja sairaudet, jotka eivät nyt näy sivulla (`VAIVAT` tiedostossa `site/index.html`) |
| `site/suu.js` | suun sisäpinta ilmeisiin: huulen reuna, posket, alaikenen sisäpuoli, suulaki, kitakieleke ja nielu (mallinnettu) |
| `site/kieli.js` | taipuva kieli ilmeisiin: muoto, liikkeet, ylä- ja alapinta (mallinnettu) |
| `site/ilmeet.js` | kasvojen ilmeet: valmiit ilmeet, säätimet, huulet ja suun sisäpinta; aineiston tekee `tyokalut/ilmeet/` |
| `site/liike.js` | tuki- ja liikuntaelinmalli ja lihasvoimien ratkaisu |
| `site/kierre.js` | kyynärvarren kierto: iho ja lihakset kiertyvät akselin ympäri eivätkä litisty, sama sääntö varjostimelle ja testeille |
| `site/osuma.js`, `site/vartalo.js` | vapaan asennon kädet, jalat ja paino pysähtyvät muihin kehon osiin; mitat ihosta tekee `tyokalut/vartalo.mjs` |
| `site/ote.js` | käsien ote, tangon paikka ja sormet pallon tai laatikon pinnassa; otteet sovittaa `tyokalut/liike/valineet.mjs` |
| `site/nainen.js` | naisen malli, sen lähteet ja vertailu mittauksiin |
| `site/tekniikka.js` | väärät suoritustekniikat ja vertailu oikeaan |
| `site/karvat.js` | hiukset, kulmakarvat ja ihokarvat |
| `site/karvaryhmat.js` | karvojen ryhmittely paikan mukaan: vain kuvassa olevat piirretään |
| `site/housut.js` | treenishortsit liikkeiden ajaksi, itse mallinnettu, ei osa anatomiaa |
| `site/muoto.js` | muototiedostojen avaus (`data/*.muoto.json`, tehty skriptillä `tyokalut/muotoile.py` `.bin`-tiedostoista) |
| `site/kevyt.js` | päättää kaatumisen jälkeen, kuinka kevyenä sivu avataan ja milloin tarkkaa kokeillaan taas |
| `site/haku.js` | haun arkisanat |
| `site/laskuri.js` | ratkaisun ajo taustasäikeessä |
| `site/ihopala.js` | ihon leikkausmalli |
| `site/kynsipala.js` | kynnen leikkausmalli |
| `site/hammaspala.js` | poskihampaan leikkausmalli; tiedot tehdään kansiossa `tyokalut/hammas/` |
| `site/lohkot.js` | muiden leikkausmallien luettelo ja ohje uuden tekemiseen |
| `site/lohkoapu.js` | leikkausmallien yhteiset työkalut: maalattu pinta, putket, valinta ja räjäytys |
| `site/luupala.js` | luun leikkausmalli |
| `site/lihaspala.js` | lihaksen leikkausmalli, joka supistuu |
| `site/kuvaaja.js` | mittauskäyrät |
| `site/data/` | muodot, liikkeet ja tutkimustiedot lähteineen |
| `tyokalut/` | aineiston käsittelyn skriptit |

Muotojen käsittely kulkee järjestyksessä `add.py`, `parts.py`, `ihovaihto.py`, `bake2.py ao`, `bake2.py flow`, `contact2.py`, `bake2.py write`, `weights.py` ja `pack.mjs`. Alkuperäiset aineistot eivät ole repossa kokonsa vuoksi, joten ne pitää ladata alla olevista lähteistä. Pitkien suonten ja hermojen jako taipuviksi on tiedostossa `jako.py`. Skriptit ovat työversioita, ja polut pitää sovittaa omaan koneeseen.

## Mitattua ja mallinnettua

- Mitatuiksi merkityt liikkeet on tallennettu ihmisiltä ja sovitettu tähän kehoon.
- Lihasten kuormitus on laskettu arvio, ei mittaus. Laskettua järjestystä on verrattu julkaistuihin lihassähkömittauksiin (`site/data/emg.json`).
- Mitoista rakennetut osat on merkitty sanalla "mallinnettu". Niiden mitat on verrattu julkaistuihin mittauksiin, ja myös poikkeamat näkyvät sivulla.
- Hampaiden sisärakenne on kaikissa 28 hampaassa. Kiille, hammasluu ja ydin on mitattu toisten ihmisten hampaista mikro- ja kartiokeilatomografialla ja muovattu tämän mallin hampaisiin. Juurisementti, juurikalvo, hammaskuopat ja useimpien kiilteen alaraja on mallinnettu. Etuhampaiden kruunut, ikenen reunan ja kielen pinnan muotoilu: `tyokalut/hampaat/`.
- Kilpirauhanen on toisen miehen tietokonetomografiakuvasta. Selkäydin on tehty julkaistuista mitoista.
- Lähdemallissa osa hermojen ja suonten haaroista oli irti rungostaan. Välit on yhdistetty lyhyillä mallinnetuilla osilla.
- Välikorva ja sisäkorva on mitattu toisen ihmisen ohimoluusta (OpenEar) ja sovitettu tähän kehoon 2–3 mm:n tarkkuudella. Oikea korva on peilikuva.
- Korvalehti on mitattu toisen aikuiskokoisen ihmisen korvasta (AudioEar3D). Aineisto ei kerro sukupuolta eikä ikää. Takapinta on mallinnettu. Sama korva on liitetty ihoon, ja oikea on vasemman peilikuva. Rusto on johdettu korvan etupinnasta. Sen paksuutta ja rajoja ei ole mitattu.
- Naisen selkä on kuvattu makuulla. Oikaistu muoto on laskettu, ja alkuperäisen saa näkyviin kytkimestä.
- Ruoansulatuksen ajat ovat julkaistuista mittauksista. Lukujen välissä liike on piirretty tasaisena.
- Rypyt, harmaantumisen eteneminen, ryhti ja vaivojen kuvat ovat havainnollistuksia.
- Palloliikkeissä kädet, sormet ja pallon rata on sovitettu mitattuun liikkeeseen. Niitä ei ole mitattu.

Lähteet ovat datatiedostoissa ja näkyvät jokaisen osion tiedoissa.

## Lisenssit

- **Malli ja aineisto:** muodot, niistä johdettu aineisto ja tekstit (`site/data/`, `muutokset/`) sekä mallista otetut kuvat ovat lisenssillä [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Lähteet ja niiden omat ehdot ovat tiedostossa [LISENSSIT.md](LISENSSIT.md) ja potilaskuvien tiedostossa [KUVALAHTEET.md](KUVALAHTEET.md).
- **Ohjelmakoodi:** sivun koodi, testit ja työkalut ovat lisenssillä [PolyForm Noncommercial 1.0.0](LICENSE.md). Koodia saa käyttää, muokata ja jakaa ei-kaupallisesti. Kaupallinen käyttö on kielletty. Muiden tekemillä kirjastoilla on omat lisenssinsä.
