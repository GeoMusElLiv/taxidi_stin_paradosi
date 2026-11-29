import re

from taxidi_data.ids import stable_ids


def test_ids_stable_and_opaque(tmp_path):
    a = stable_ids(["ΔΟΚ1-Αβγ", "ΔΟΚ2-Γδε"], tmp_path / "ids.json")
    b = stable_ids(["ΔΟΚ1-Αβγ", "ΔΟΚ2-Γδε", "ΔΟΚ3-Ζηθ"], tmp_path / "ids.json")
    assert a.items() <= b.items() and len(set(b.values())) == 3
    assert all(len(v) == 12 and re.fullmatch(r"[A-Za-z0-9_-]{12}", v) and not v.isdigit() for v in b.values())
