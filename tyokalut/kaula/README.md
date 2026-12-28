# Kaulan suonet leveän kaulalihaksen alle (issue #41)

`siirra.py` siirtää ulomman kaulalaskimon, kilpi-kaulavaltimorungon pintahaarat ja hartiapunoksen reunan leveän kaulalihaksen (platysma) alle. Suoni siirtyy rengas kerrallaan, joten sen paksuus säilyy. Uusi kulku perustuu yleiseen anatomiseen tietoon, eikä sitä ole mitattu.

Ympäristö: `ATLAS_TYO` on työkansio. `ATLAS_NPM` on kansio, johon on asennettu `meshoptimizer` 1.x. Python tarvitsee paketit numpy, scipy, trimesh, embreex ja libigl. Laskenta vie noin kaksi minuuttia.

1. `node ../sukuelimet/pura.mjs <site> $ATLAS_TYO/raw --kaikki`
2. `python3 siirra.py`
3. `node ../sukuelimet/asenna.mjs <site> $ATLAS_TYO/ulos` ja lopuksi `tyokalut/laskenta/laske.sh`. Asennuksen toinen ajo ei muuta mitään.

`testit/kaula.mjs` valvoo tulosta levossa ja kuudessa pään asennossa. Kasvovaltimo ja kasvolaskimo kulkevat leukaluun reunalla yhä lihaksen päällä.
