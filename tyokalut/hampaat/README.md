# Hampaat, ikenet ja kieli

Näillä skripteillä muotoiltiin etuhampaiden kruunut, ikenen reuna ja kielen pinta. Muoto perustuu yleiseen anatomiseen tietoon, eikä sitä ole mitattu. Kruunujen koot ovat tämän mallin hampaista. Ne verrattiin miesten keskiarvoihin artikkelissa PMC6345900 (leveys 8,76, 6,81 ja 7,90 mm, korkeus 9,61, 7,88 ja 8,92 mm). Artikkelista ei ole käytetty muuta aineistoa.

Tarvitset Pythonin paketit numpy, scipy, trimesh ja libigl. Lähtökohta on koottu malli, jossa hampaat ovat vielä entisellään.

```bash
node lue.mjs <koottu repo> lahto        # hampaat, ikenet, kieli ja leuat
python3 hymy.py lahto ulos              # 12 etuhampaan kruunut ja muiden hampaiden tasainen pinta
python3 ien.py lahto ulos ulos          # ikenen reuna hampaiden kauloja pitkin (noin 40 s)
python3 kerrokset.py lahto ulos         # kiille, hammasluu, ydin, sementti ja juurikalvo seuraavat ulkomuotoa
python3 kieli.py lahto ulos             # kielen pinta ja keskiuurre
```

Sen jälkeen osat asennetaan ja viedään kuten muutkin: [muutokset/README.md](../../muutokset/README.md).
