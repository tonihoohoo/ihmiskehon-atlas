# Pisteisiin tallennettu varjostus (issue #89)

`savyt.py` laskee osan varjostuksen uudelleen muuttamatta muotoa: kuinka avoin pinta on oman muotonsa ja ympäröivien elinten suhteen. Sisäseinän vakioarvo säilyy. Kevyen verkon omat pisteet saavat arvon tarkan pinnan lähimmistä pisteistä.

1. `node ../sukuelimet/pura.mjs <site> $ATLAS_TYO/raw --kaikki`
2. `python3 savyt.py` (tyhjä- ja sykkyräsuoli, tai osien tunnukset). Lihaksille ja nivelsiteille `python3 savyt.py --lihakset <tunnukset>`: aja se, kun lihaksen muoto tai paikka on muuttunut, myös viereisille lihaksille. Muuten aiemmin peitossa ollut pinta näkyy ruskeana.
3. `node ../sukuelimet/asenna.mjs <site> $ATLAS_TYO/ulos`

Python tarvitsee paketit numpy, scipy, trimesh ja embreex.
