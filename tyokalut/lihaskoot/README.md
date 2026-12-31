# Reiden ja pakaran lihasten koot (issue #210)

Skriptit muuttavat reiden ja pakaran lihakset mitattuun kokoon molemmin puolin. Luut, rustot, nivelsiteet, nivelkapselit, sisäelimet ja iho pysyvät paikallaan. Suonet, hermot ja ihonalaisen rasvan sisäpinta siirtyvät lihasten mukana. Nivelsiteiksi luetuista osista liikkuvat vain suoliluu-sääriside ja nelipäisen reisilihaksen jänne, koska ne ovat kiinni lihaksissa.

Aja uusimman mainin päällä: `sh tyokalut/lihaskoot/aja.sh [työkansio]`. Laskenta vie noin 80 minuuttia. Aja se mallista, jossa on vanhat lihakset.

Ympäristö: `ATLAS_NPM` on kansio, johon on asennettu `meshoptimizer`. Python tarvitsee paketit numpy, scipy, numba ja scikit-image.

- `tavoite.json`: tavoitekoot, cm³ yhdellä puolella. Mallin lihasten yhteiskoko on jaettu samassa suhteessa kuin 49 miehellä (Riem ym. 2026, https://doi.org/10.1152/japplphysiol.00772.2025). Artikkelin taulukkoa ei ole mukana.
- `vie.mjs`: lukee osat mallista työkansioon ja kirjaa paikallaan pysyvien osien tarkisteet tiedostoon `pohja.json`.
- `paikat.py`: vie reiden lihakset siihen järjestykseen ja muotoon, joka niillä on ihmisen poikkileikkauksissa. Vertailuna Visible Human -mies ja -nainen, molemmat jalat (Andreassen ym. 2023, https://doi.org/10.1038/s41597-022-01905-2, CC BY 4.0). Aineistot `vertailu-mies.npz` (kevennetty) ja `vertailu-nainen.npz`. Keho käännetään ja skaalataan reisiluun mukaan, ja lihasten yhteinen ala joka korkeudella pysyy mallin omana. Lihasten päät jäävät kiinnityskohtiinsa.
- `pakarat.py`: vie iso, keskimmäinen ja pieni pakaralihas muotoon, joka niillä on viidellä miehellä (CT COLONOGRAPHY, https://doi.org/10.7937/K9/TCIA.2015.NWTESAY1, CC BY 3.0). Aineisto `vertailu-pakarat.npz`. Miehet on kuvattu samana päivänä sekä selällään että vatsallaan. Selällään pakara litistyy, joten muoto on näiden kahden keskiarvo.
- `puolet.py`: tekee siirrosta samanlaisen molemmille puolille.
- `kiinni.py`: palauttaa lihaksen pinnan luuhun siinä, missä se oli luussa kiinni. Sama ajetaan uudelleen siirron ja viimeisen vaiheen jälkeen.
- `siirto.py`: laskee kudoksen siirtymän kimmoisana 4 mm:n ruudukossa. Lihas kasvaa tai pienenee tavoitteeseen, ja muut pehmeät osat antavat tilaa.
  Toisella kerralla se palauttaa koon, jonka lihas menetti väistössä.
- `silota.py`: tasoittaa siirrosta jääneet kuhmut ja urat koon muuttumatta.
- `vaisto.py`: korjaa kohdat, joissa jokin osa painui aiempaa syvemmälle toiseen. Lihas pitää kokonsa, ja suonet ja hermot väistävät sitä. Suonet ja hermot pitävät paksuutensa ja päänsä paikallaan kudoksessa, eikä mikään tule lähemmäs ihoa, jos se on jo lähellä sitä.
  Kun lihakset ovat valmiit, `suonet` siirtää enää suonia ja hermoja, ja `uurre` painaa lihakseen kapean uran siihen kohtaan, jossa suoni ei muuten mahdu.
- `koko.py`: tarkistaa koot ja vie jokaisen lihaksen 1–4 % yli tavoitteen.
- `peite.py`: laskee suoliluu-säärisiteen ja nelipäisen reisilihaksen jänteen uusien lihasten päälle samalle etäisyydelle kuin ennen. Nivustaipeessa se vie kahden lähentäjälihaksen yläosaa 3–5 mm ulos- ja taaksepäin, koska iho taittuu siinä syvässä kyykyssä.
- `viimeistele.sh`: vie tuloksen kopioon mallista, ajaa testin `testit/kerros.mjs` ja korjaa sen löytämät kohdat (`korjaa.py`), 6–10 kierrosta. Paras kierros jää.
- `putket_pyoreiksi.py`: palauttaa litistyneen suonen tai hermon pyöreäksi.
- `tayta.py`: täyttää raot nelipäisen reisilihaksen osien väliin polven yläpuolelle.
- `muoto/suorista.py`: poistaa lihaksen pinnasta taitteet ja repeämät (sama mittari kuin testissä `testit/muoto.mjs`).
- `sileaksi.py`: siloittaa lihaksen pinnan ja vie koon annettuun lukuun. `ENINTAAN=.0001` korjaa vain koon.
- `muoto/mitta.py`: testin `testit/muoto.mjs` taitteiden mittaus Pythonilla, käyttää `suorista.py`.
- `liitokset.py`: ohentaa taittuneet kohdat lihasten liitoksissa. Aja vain kerran: toinen ajo litistää pitkän lähentäjälihaksen.
- `paat.py`: sulattaa terävät jänteenpäät ja vie lihaksen kiinnitysalueelleen luuhun. `VAIN_KIINNI=1` tekee vain jälkimmäisen.
- `suonet_loiviksi.py`: tasoittaa suonten ja hermojen siirtymän loivaksi, ettei niihin jää mutkia.
- `solmukkeet.py`: vie polvitaipeen imusolmukkeet lähimpään vapaaseen paikkaan ja palauttaa vasemman reisilaskimon liitoskohdan.
- `uudelle.py`: siirtää valmiin tuloksen uudemman mainin päälle, kun muut osat ovat muuttuneet. Laskentaa ei silloin tarvitse ajaa uudelleen.
- `painot.py`: laskee siirtyneille kohdille uudelleen, mitä luita ne seuraavat liikkeessä.
- `kirjoita.mjs`: kirjoittaa muuttuneet osat, normaalit ja kosketuspisteet sekä siirtää niihin osuvat tukos- ja vammamerkit. `../sukuelimet/asenna.mjs` vie ne malliin.

## Milloin ajetaan uudelleen

`node tyokalut/lihaskoot/vie.mjs site --tarkista` kertoo, ovatko luut, nivelsiteet tai muut paikallaan pysyvät osat muuttuneet sovituksen jälkeen. Jos ovat, aja skriptit uudelleen mallista, jossa on vanhat lihakset. Kun lihasten päällekkäisyydet on korjattu (issue #186), uusi ajo kumoaisi osan niistä korjauksista. Aja silloin vain, jos päällekkäisyydet tehdään sen jälkeen uudelleen.
