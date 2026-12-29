# Munuaisvaltimoiden haarat munuaisen sisään (issue 129)

Munuaisvaltimoiden (`Z5bfb8` ja `Za82db`) haaroja tuli munuaisen ulkoreunan läpi. Skripti vetää ne munuaisen sisään ja antaa niille munuaisen luupainot, joten ne pysyvät sisällä myös selän taivutuksessa. Munuaisportti ja munuaisen ulkopuolella kulkevat haarat jäävät paikalleen. Kulku on laskettu, ei mitattu, ja osan kuvaus kertoo sen.

```bash
node tyokalut/sukuelimet/pura.mjs site /tmp/ty/raw --kaikki
python3 tyokalut/munuaiset/haarat.py /tmp/ty/raw /tmp/ty/ulos
node tyokalut/munuaiset/kosketukset.mjs site
node tyokalut/sukuelimet/asenna.mjs site /tmp/ty/ulos/Z5bfb8.json /tmp/ty/ulos/Za82db.json
bash tyokalut/laskenta/laske.sh site
```

`asenna.mjs` tarvitsee uuden meshoptimizerin (kokeiltu versiolla 1.3.0), `laske.sh` version 0.22. Testi: `testit/suonet.mjs`.
