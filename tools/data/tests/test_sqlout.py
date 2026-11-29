import sqlite3
from pathlib import Path

from conftest import song
from taxidi_data.places import Place
from taxidi_data.sqlout import places_sql, songs_sql, sql_literal

MIGRATION = Path(__file__).resolve().parents[3] / "migrations" / "0001_init.sql"


def test_sql_literal():
    assert sql_literal("O'Ne\nil") == "'O''Ne\nil'" and sql_literal(None) == "NULL" and sql_literal(1.5) == "1.5"


def test_sql_roundtrip_in_sqlite():
    lyric = "Στίχος με 'απόστροφο'\nκαι \"εισαγωγικά\";\nκαι τρίτη γραμμή"
    rows = [song(Stichoe=lyric), song(Kodikos="ΔΟΚ2-Γδε", Topos=None, **{"Auxon Arithmos": 2, "Katalexe": "Γδε"})]
    places = [Place("P001", "Χωριό Α", "Παλιό", None, None, "Περιοχή Α", "Υποπεριοχή Α", None, 22.5, 40.5)]
    ids = {"ΔΟΚ1-Αβγ": "AAAAAAAAAAAA", "ΔΟΚ2-Γδε": "BBBBBBBBBBBB"}
    db = sqlite3.connect(":memory:")
    db.execute("PRAGMA foreign_keys = ON")
    db.executescript(MIGRATION.read_text(encoding="utf-8"))
    db.executescript(places_sql(places) + songs_sql(rows, ids, {"ΔΟΚ1-Αβγ": "P001", "ΔΟΚ2-Γδε": None}))
    db.executescript(places_sql(places) + songs_sql(rows, ids, {"ΔΟΚ1-Αβγ": "P001", "ΔΟΚ2-Γδε": None}))
    assert db.execute("SELECT COUNT(*) FROM songs").fetchone()[0] == 2
    assert db.execute("SELECT stichoe, place_code FROM songs WHERE id = 'AAAAAAAAAAAA'").fetchone() == (lyric, "P001")
    assert db.execute("SELECT place_code FROM songs WHERE id = 'BBBBBBBBBBBB'").fetchone() == (None,)
    assert db.execute("SELECT palaia_onomasia, lon FROM places").fetchone() == ("Παλιό", 22.5)
