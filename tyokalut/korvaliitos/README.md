Korvan liittyminen päähän (issue 113). Skriptit pinta.py ja iho.py kuuluvat kansioon tyokalut/korvaliitos, korva.mjs kansioon testit (ja pages.yml:n testilistaan).
1. ATLAS_TYO=<työ> node tyokalut/sukuelimet/pura.mjs site <työ>/raw --kaikki
2. ATLAS_TYO=<työ> python3 tyokalut/korvaliitos/iho.py (noin 15 s)
3. ATLAS_NPM=<kansio, jossa meshoptimizer 1.x> node tyokalut/sukuelimet/asenna.mjs site <työ>/ulos
4. KIRJASTOT=<node_modules> bash tyokalut/laskenta/laske.sh site (10-15 min), testit, vakiokuvat, PR.
