# Muotojen korjaustyökalut

Jokaisen skriptin alussa on sen käyttöohje. Tulos menee kansioon `ulos/`, ja se mitataan ennen asennusta:

```bash
node testit/ehdokas.mjs ulos/
node testit/ehdokas.mjs --kokeile "TIHEYS=8,10 MUTKA=45,60" -- python3 tyokalut/luut/suoni.py {} Zabc12   # kokeilee asetukset
```

Tee alueen osat ja molemmat puolet samassa erässä ja mittaa ne yhdessä. `--ci` kertoo etukäteen, mitä tasotestit sanoisivat. Asennin on `tyokalut/sukuelimet/asenna.mjs`. `liittymat.py` luettelee osat, jotka irtosivat siirretystä osasta tai painuivat siihen.

## Suonet, hermot, kapselit ja lihakset

- Jyrkät mutkat luettelee `tyokalut/luut/mutka.py`; osa niistä on luonnollisia, joten katso kohta kuvasta.
- Kulman, joka on haarojen lähtökohta toisessa suonessa tai hermossa, se jättää pois.
- Yhden kulman pyöristää `kulma.py`, joka säilyttää muun pinnan.
- Kiertyneet ja ohueksi kuroutuneet kohdat luettelee `tyokalut/luut/kurouma.py`.
- Ohuen verkoston voi piirtää uudelleen työkalulla `tyokalut/luut/suoni.py`, ja `MUTKA=45` pyöristää samalla kulmat.
- Hermon, joka on tehty suorista putkista, pyöristää kerralla `hermo.py`.
- Muuttujalla `OHI` se kiertää luut ja jänteet kaarella, ja `POIS` poistaa ylimääräisen haaran.
- Suonen läpimenon korjaa `kaarelle.py`: se siirtää suonen kaarella jänteen, luun tai siteen ohi ja säilyttää vanhan pinnan.
- Jos `kaarelle.py` ilmoittaa "ei mahdu", kokeile `pinnalle.py`: se nostaa ison suonen seinämän sisällä kulkevan hermon tai suonen seinämän pinnalle. Tarkista haarakohdat sen jälkeen: `venyma.py` löytää venyneet kolmiot ja `testit/jatkuvuus.mjs` irronneet haarat.
- Kun suoni tai hermo pujottelee monen naapurin läpi, `jousto.py` etsii sille kulun kaikkien naapureiden välistä kerralla, pitää mutkat pyöreinä ja jättää ennalleen paikat, jotka annetaan muuttujassa `PIDA` (esimerkiksi ne, jotka `ehdokas.mjs` näytti huonontuneiksi).
- Jos `jousto.py` ei löydä tietä osan ohi, `etsi.py` kokeilee jokaiseen läpimenoon siirtoja 16 suuntaan ja mittaa ne kaikkia naapureita vasten. Tulos annetaan `jousto.py`:lle muuttujassa `OHJAA` (`x,y,z>dx,dy,dz:matka;…`), jonka voi kirjoittaa myös käsin. Jos mutkasta tulee jyrkkä, pidennä matkaa; `SILOTUS` tasoittaa siirtoa.
- Kun valtimo, laskimo ja hermot kulkevat samassa ahtaassa raossa (esimerkiksi reidessä), `nippu.py` siirtää ne kaikki yhtä aikaa: yksi kerrallaan siirrettynä osa vain painuu viereiseen. Mittaa nippu asentamalla kaikki sen osat kopioon, koska `ehdokas.mjs` vertaa ehdokasta naapurien vanhaan paikkaan.
- Kun vain osa suonesta on viallinen, `osaksi.py` palauttaa muualle vanhan pinnan.
- Paksun rungon liitokset sulatetaan työkalulla `sula.py`, joka säilyttää ehjän pinnan, ja aortan kaltainen putki tehdään työkalulla `runko.py`.
- Kahden paksun osan välinen porras tai rako tasoitetaan työkalulla `porras.py`.
- Haaran tyvi levitetään rungon pintaan työkalulla `lahto.py`, ohuemman suonen päällä oleva irtoreuna painetaan kiinni työkalulla `kaulus.py`, rutistunut paksu suoni piirretään omaa kulkuaan pitkin työkalulla `putki.py`, ja tylppä vapaa pää ohennetaan vähitellen työkalulla `suippo.py`.
- Pystysuuntaisen suonen terävät kulmat oikaistaan yhdellä kertaa työkalulla `oikaise.py`: paksuus ja liitokset säilyvät.
- Pinnalliset vatsanpeitesuonet piirtää nivussiteen ja vatsalihasten eteen `vatsa_etu.py`. Tuloksen vahtii `testit/vatsa.mjs`.
- Ohut side, jonka kuuluu olla hermojen ja suonten takana, väistää niitä taaksepäin työkalulla `taakse.py`. Siirto on yksi sileä kenttä, joten siteen paksuus säilyy eikä siihen tule taitteita.
- Sormen nivelkapselin piirtää ehjäksi holkiksi `kapseli.py`, joka myös taivuttaa sen luiden mukana.
- Kun repaleinen osa tehdään uudelleen ehjän puolen mukaan työkalulla `peilaa.py`, `paalla.py` palauttaa vanhan pinnan kohtiin, joissa se oli ehjä.
- Jos peilattu osa painuu luuhun, `ulos.py` nostaa sen siitä pehmeästi.
- Aivovaltimot, jotka kulkevat kallon luussa tai tulevat siitä ulos, siirtää kallon sisäpuolelle `kalloon.py`.
- Haarat, joiden tyvi pistää rungon läpi toiselle puolelle, etsii ja lyhentää `tynka.py`.
- Lihaksen, joka on kuristunut naapurin kohdalta, palauttaa `palauta.py` vanhempaan sileään muotoonsa niin, että se väistää naapureita pehmeästi; repaleisen pään tai reunan eheyttää `paatehja.py`.
