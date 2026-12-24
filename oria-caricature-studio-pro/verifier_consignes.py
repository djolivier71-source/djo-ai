"""Echoue si une consigne permanente cite un trait physique propre a une personne."""
import importlib.util
import itertools
import re
import sys
from pathlib import Path

sys.dont_write_bytecode = True
f = Path(__file__).parent / "ORIA-Caricature-Studio-PRO" / "__init__.py"
spec = importlib.util.spec_from_file_location("oria", f)
n = importlib.util.module_from_spec(spec)
spec.loader.exec_module(n)
INTERDITS = (r"beard|mustache|moustache|goatee|facial hair|shaven|bald|glasses|earring|necklace|jewel|tattoo|freckle|"
             r"(red|white|gr[ae]y|blond|brown|black|curly) hair|(blue|green|brown) eyes|\b(man|woman|boy|girl)\b")
total = 0
for s, i, p, f in itertools.product(n.STYLES, n.INTENSITES, n.PERSONNES, (False, True)):
    t = n.construire_consigne(s, i, p, folie=f)
    trouve = re.search(INTERDITS, t, re.I)
    assert not trouve, (s, i, p, f, trouve.group())
    if p == "1":
        pluriel = re.search(r"\b(heads|bodies|everyone|every person|each)\b", t, re.I)
        assert not pluriel, (s, i, f, pluriel.group())
    total += 1
print(f"{total} consignes verifiees, aucun trait individuel.")
