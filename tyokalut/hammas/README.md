# Hampaan rakenne -näkymän muodot

Skriptit tekevät tiedoston `site/data/hammas.muoto.json`. Lähtökohta on mallin oma alaleuan 1. poskihammas (kiille, hammasluu ja ydin aineistosta STS-Tooth). Muut kerrokset rakennetaan sen ympärille mittojen mukaan.

```bash
pip install numpy scipy scikit-image
T=$(mktemp -d)/
node tyokalut/hammas/hae.mjs ${T}hampaat.json
python3 tyokalut/hammas/vokselit.py $T
python3 tyokalut/hammas/kentat.py $T
python3 tyokalut/hammas/pakkaa.py $T site/data/hammas.muoto.json
node testit/hammas.mjs
```

Aja uudelleen, jos hampaan `hammas_first_molar_lower` muoto muuttuu. Koko ajo kestää noin minuutin.
