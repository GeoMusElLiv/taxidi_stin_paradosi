"""Synthetic workbooks for the tests. Never put real songs here: the repository is public."""
from pathlib import Path

import openpyxl
import pytest

from taxidi_data.excel import COLUMNS


def song(**overrides):
    """One valid, made-up song row keyed by the Excel headers."""
    row = {name: None for name in COLUMNS}
    row.update({
        "Prothese": "ΔΟΚ", "Auxon Arithmos": 1, "Katalexe": "Αβγ", "Kodikos": "ΔΟΚ1-Αβγ",
        "Titlos": "Αβγό της δοκιμής", "Perioche": "Περιοχή Α", "Ypoperioche": "Υποπεριοχή Α",
        "Topos": "Χωριό Α", "Kategoria": "Κατηγορία Α", "Rythmos": "Ρυθμός Α", "Choros": "Χορός Α",
        "Perigraphe": "Περιγραφή δοκιμής.", "Stichoe": "Πρώτος στίχος\nδεύτερος στίχος",
        "Pege": "https://example.com/pege", "Pege_Echou": "https://www.youtube.com/watch?v=AbCdEfGhIjK",
        "Glossa": "ελληνικά",
    })
    row.update(overrides)
    return row


@pytest.fixture
def make_workbook(tmp_path: Path):
    def _make(rows, columns=COLUMNS, extra_sheet=True) -> Path:
        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = "Τραγούδια"
        ws.append(list(columns))
        for r in rows:
            ws.append([r.get(c) for c in columns])
        if extra_sheet:
            other = wb.create_sheet("Κωδικοί")
            other.append(["Όνομα", "Κωδικός"])
            other.append(["λογαριασμός", "SECRET"])
        path = tmp_path / "songs.xlsx"
        wb.save(path)
        return path
    return _make
