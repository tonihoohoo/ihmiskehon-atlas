# Työpöytäkokeilu

Kokeilu on haarassa `codex/tyopoyta`. Julkinen GitHub Pages -sivu näyttää edelleen main-haaran version.

## Käynnistys

Tarvitset Gitin, Python 3:n, verkkoyhteyden ja WebGL 2:ta tukevan selaimen. Aja uudessa kansiossa

```sh
git clone --depth 1 --branch codex/tyopoyta https://github.com/tonihoohoo/ihmiskehon-atlas.git
cd ihmiskehon-atlas
python3 -m http.server 8000 --bind 127.0.0.1 -d site
```

Avaa [atlas](http://127.0.0.1:8000/) vähintään 1001 kuvapisteen levyisessä selainikkunassa. Palvelin pysähtyy näppäimillä Ctrl+C.

## Kokeile näitä tehtäviä

1. Avaa **Rakenne → Näkymät → Polvi**. Sama valinta näkyy yläreunan pikavalinnoissa. Selaa myös listan loppuun. Löydätkö hermoston ilman vaakavieritystä?
2. Avaa **Osat → Luut ja hampaat**. Kokeile suodatinta sanalla `patella` ja valitse vasen polvilumpio. Tarkista tietokortista nimi ja puoli. Valitse sitten oikea polvilumpio kirjoittamatta hakua uudelleen.
3. Valitse **Näkymät → Koko keho** ja sitten **Kerrokset**. Napsauta lihasten nimeä nähdäksesi pelkät lihakset. Kokeile myös rivin näkyvyyspainikkeita. Palauta alkutila paneelin lopusta.
4. Kavenna ikkuna 1000 kuvapisteeseen. Uusi valitsin poistuu ja vanha kapea näkymä jää käyttöön.

![Osat-välilehti, jossa patella-suodatin näyttää polvilumpiot ja muita rakenteita](docs/tyopoyta-osat.png)

## Miksi juuri nämä muutokset?

Yläreunan vieritettävä rivi peittää osan kohteista. Esimerkiksi 1280 pikselin leveydessä polvi jää aluksi ulkopuolelle. Pystyluettelo tarjoaa saman valikoiman myös tavallisella hiirellä. Usein käytettyihin näkymiin pääsee yhä yhdellä napsautuksella.

Kerroksen nimi eristää kerroksen. Osan löytäminen sen sisältä vaati aiemmin nimen tietämistä tai osumista malliin. Osaluettelo näyttää koko kehon rakenteet ryhmittäin, myös piilossa olevat. Suodatus koskee osien nimiä. Yläreunan yleishaku löytää lisäksi esimerkiksi liikkeet ja vammat.

Vertailin valmistajien kuvauksia. [VOKAn katselimessa](https://voka.io/embeddable-3d-model-viewer/) voi eristää ja piilottaa rakenteita. Atlaksessa nämä toiminnot olivat jo tietokortissa. [BioDigital Humanin Anatomy Tree](https://support.biodigital.com/hc/en-us/articles/360021858453-Use-the-Anatomy-Tree-to-customize-anatomical-structures) tarjoaa nimipohjaisen reitin vaikeasti valittaviin rakenteisiin. Sovelsin tätä ideaa atlaksen omiin kerroksiin.

Kyseessä on kokeilu. Vertaa tehtäviä nykyiseen julkaisuun ja kirjaa ensimmäiseen oikeaan valintaan kulunut aika, väärät valinnat ja kohdat, joissa tarvitsit ohjetta. Käyttäjätestien tuloksia ei vielä ole.

## Selaintesti

Kun paikallinen palvelin on käynnissä, voit ajaa työpöytätestin projektin juuresta toisessa päätteessä. Se vaatii [projektin Playwright-asennuksen](AGENTS.md).

```sh
node testit/tyopoyta.mjs
```
