# Imusolmukkeiden paikat ja muoto (issue #22)

Nämä skriptit siirtävät väärässä paikassa olevat solmukkeet ja tekevät kaikista pavun muotoisia. Lähtömuodot otetaan versiosta 0.46.0 (commit `9a439aa`), jossa jokainen solmuke on 62 pisteen soikio.

Ympäristö: `ATLAS_TYO` on työkansio. `ATLAS_NPM` on kansio, johon on asennettu `meshoptimizer` 1.x. Python tarvitsee paketit numpy, scipy ja libigl. Laskenta vie noin neljä minuuttia.

1. `node pura.mjs $ATLAS_TYO --sivusto <alkuperäinen site>` purkaa kaikki osat.
2. `python paikat.py` etsii paikat. Takaraivon solmukkeet siirtyvät luun ulkopuolelle ja suoliliepeen kaukana olevat solmukkeet ylemmän suolilievevaltimon ja -laskimon haarojen viereen. Muut siirtyvät vain, jos ne osuvat johonkin, ja silloin lähimpään vapaaseen kohtaan.
3. `python papu.py` tekee muodon ja tarkistaa, ettei yksikään piste ole toisen osan sisällä. Lovi (hilus) on lähimmän suonen puolella.
4. `node ../sukuelimet/asenna.mjs site $ATLAS_TYO/ulos --kosk`, `node siivoa.mjs site` ja lopuksi `tyokalut/laskenta/laske.sh`. Toinen ajo ei muuta mitään.

Koko ja solmukkeiden määrä eivät muutu. Yksittäisen solmukkeen paikka ja pavun muoto perustuvat yleiseen anatomiseen tietoon, eivät mittaukseen. Korvasylkirauhasen sisällä olevat solmukkeet ovat oikein, joten ne jätetään paikoilleen. `testit/imu.mjs` valvoo paikkoja.
