Korvalehden rusto (issue 237). Tarvitset paketit numpy, scipy, trimesh, libigl, embreex ja scikit-image sekä meshoptimizerin.
1. node tyokalut/sukuelimet/pura.mjs site <työ>/raw --kaikki
2. ATLAS_TYO=<työ> python3 tyokalut/korvarusto/rusto.py (noin 35 s), sitten ATLAS_NPM=<kansio> node tyokalut/sukuelimet/asenna.mjs site <työ>/ulos
3. Pura uusi sivu kansioon <työ2>/raw ja aja RAW=<työ2>/raw/ python3 tyokalut/korvarusto/lihas.py <lihas> (noin 10 s). Se siirtää ohimo-päälakilihaksen pois ruston läpi. Asenna <lihas> samalla tavalla.
4. Leimat, testit ja kuvat, sitten node tyokalut/osamuutos.mjs tee

Mitattua on korvalehden etupinta (AudioEar3D). Ihon ja ruston paksuudelle ei löytynyt lukua, josta levyn voisi piirtää joka kohtaan, joten rusto on noin 1 mm paksu levy 0,25-0,75 mm ihon alla. Korvannipukassa ei ole rustoa.
`testit/korva.mjs` valvoo, että rusto pysyy ihon alla, ei leikkaa itseään ja että siinä on vain korvakäytävän aukko.
