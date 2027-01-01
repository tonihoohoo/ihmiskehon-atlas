# Mallimuutokset osa kerrallaan

Isoja muototiedostoja Git ei osaa yhdistää. Siksi mallimuutos tuodaan PR:ään tässä kansiossa niin, että jokainen muuttunut osa on oma pieni tiedostonsa. Kaksi tekijää voi muuttaa eri osia yhtä aikaa ilman ristiriitaa. Muotovarausta ei tarvita. Muutos näkyy sivulla heti, kun PR on yhdistetty: julkaisu kokoaa osat malliin.

Tarvitset Node 22:n, Python 3:n ja paketin meshoptimizer:

```bash
npm install --no-save meshoptimizer@0.25
git remote add atlas https://github.com/tonihoohoo/ihmiskehon-atlas && git fetch atlas main
```

1. Tee haara uusimmasta mainista (`git checkout -b oma/aihe atlas/main`). Jos tässä kansiossa on jo `.json`-tiedostoja, aja ensin `node tyokalut/osamuutos.mjs kokoa`.
2. Muuta muotoja kansiossa `site/`. Valmis asennin on `tyokalut/sukuelimet/asenna.mjs`. Uudet osat lisätään `osat.json`:n loppuun.
3. Katso tulos sivulla ja aja testit ([AGENTS.md](../AGENTS.md), Muutoksen vaiheet). Kuvaa muuttuneet osat komennolla `node testit/osakuvat.mjs --pohja atlas/main`. Jos osan koko muuttui syystä, hyväksy se: `node testit/muoto.mjs --hyvaksy "osan nimi" --syy "…"`. Muuttunut osa palaa [tarkistusluettelossa](../testit/README.md#tarkistusluettelo) tarkistamattomaksi. Voit merkitä katsomasi osat samassa PR:ssä, mutta se ei ole pakollista.
4. Tee osien tiedostot. Komento palauttaa isot tiedostot ennalleen ja tulostaa taulukon muuttuneista osista ja siitä, montako millimetriä kukin siirtyi. Osat, jotka odottavat kansiossa ennestään, pysyvät ennallaan:

```bash
node tyokalut/osamuutos.mjs tee --pohja atlas/main
```

5. Vie PR:ään tämän kansion tiedostot ja muut muutoksesi, ei isoja muototiedostoja. Liitä kuvaukseen taulukko, lähteet lisensseineen ja kuvat ennen ja jälkeen.

`node tyokalut/osamuutos.mjs kokoa` tuo muutoksen takaisin näkyviin. Jos jatkat muokkaamista, kokoa ensin ja aja lopuksi `tee` uudelleen. PR:n testit kokoavat osat itse ja tarkistavat kootun mallin.

## Jos sama osa on muuttunut mainissa

Git tai `kokoa` ilmoittaa ristiriidasta. Tuo main haaraasi, poista oman osasi tiedosto, tee muutos uuden muodon päälle ja aja `tee` uudelleen.

## Mistä pitää yhä sopia issuessa

`tee` pysähtyy tai huomauttaa näistä, koska ne vaikuttavat koko malliin:

- ihon (`FMA7163`) pisteiden määrä muuttuu
- osa poistetaan tai osien järjestys muuttuu
- `osat.json`:n yhteiset tiedot tai muut muototiedostot kuin osien omat muuttuvat

## Osat isoihin tiedostoihin

Tämä tehdään harvoin ja monta osaa kerralla: kun kansiossa on noin sata osaa, ennen version nostoa tai ennen muutosta, jota ei voi tehdä osina. Muodot eivät muutu, mutta piirto kevenee ja leikkauspinnan rasva ja ontelot lasketaan uusien muotojen mukaan.

1. Ota **muotovaraus**: issue, jossa on tunniste `muotovaraus`, haara ja muutettavat osat. Varauksia on yksi kerrallaan, koska Git ei osaa yhdistää tiedostoja `site/data/*.muoto.json`, `site/data/osat.json` ja `site/data/nakyvat.json`. Varaus päättyy, kun PR on yhdistetty.
2. Aja `node tyokalut/osamuutos.mjs kokoa --poista` ja `KIRJASTOT=<node_modules> bash tyokalut/laskenta/laske.sh site` (noin 5–10 minuuttia, [ohje](../tyokalut/laskenta/README.md)).
3. Aja testit ja kaikki vakiokuvat (`testit/kuvat.mjs`).

Ristiriitaa isossa tiedostossa ei ratkaista valitsemalla toista versiota: ota mainin tiedosto ja tee oma muutos sen päälle.
