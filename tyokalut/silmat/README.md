# Silmän ympärys ihon kevyessä muodossa

Ihon kevyen muodon pitkät kolmiot menivät vasemman luomiraon yli, ja silmä katosi, kun mallia liikutettiin (issue 122). `kevyt.mjs` tekee kevyen muodon uudelleen vasemman silmän ympäriltä. Tarkka muoto, pisteet ja painot eivät muutu.

```bash
ATLAS_NPM=<kansio, jossa meshoptimizer 1.x> node tyokalut/silmat/kevyt.mjs site <työ>/ulos
ATLAS_NPM=<sama> node tyokalut/sukuelimet/asenna.mjs site <työ>/ulos
KIRJASTOT=<node_modules, jossa meshoptimizer 0.22> bash tyokalut/laskenta/laske.sh site
```

Skripti lukee sen ihon, joka sivulla on, joten sen voi ajaa minkä tahansa ihomuutoksen päälle. `testit/paa.mjs` mittaa, että molemmat silmät näkyvät kevyessä muodossa.
