"""Read and clean the songs of one Excel file (sheet «Τραγούδια» only)."""
from pathlib import Path

import openpyxl

from .report import Issue

COLUMNS: tuple[str, ...] = (
    "Prothese", "Auxon Arithmos", "Katalexe", "Kodikos", "Titlos", "Enallaktikos_titlos",
    "Perioche", "Ypoperioche", "Nesos", "Topos", "Kategoria", "Kategoria_Deutere",
    "Kategoria_Trite", "Rythmos", "Choros", "Katagraphe", "Tragoudi", "Perigraphe", "Stichoe",
    "Scholia", "Pege", "Pege_Echou", "Glossa",
)
OPTIONAL_COLUMNS: tuple[str, ...] = ("Bibliographia", "Kodikos_topou")
BIBLIOGRAPHY_WORD = "Βιβλιογραφία"


def clean_value(value: object) -> str | None:
    """Doc 14: only-space cells are empty, non-breaking spaces become spaces, line ends are trimmed."""
    if value is None:
        return None
    text = str(value).replace("\xa0", " ")
    text = "\n".join(line.rstrip() for line in text.replace("\r\n", "\n").split("\n")).strip()
    return text or None


def read_songs(path: Path, sheet: str = "Τραγούδια") -> tuple[list[dict[str, str | None]], list[Issue]]:
    """Read one sheet; return the cleaned rows keyed by the Excel headers and the issues found."""
    issues: list[Issue] = []
    workbook = openpyxl.load_workbook(path, read_only=True, data_only=True)
    try:
        if sheet not in workbook.sheetnames:
            issues.append(Issue("error", path.name, "", f"Λείπει το φύλλο «{sheet}»"))
            return [], issues
        rows_iter = workbook[sheet].iter_rows(values_only=True)
        header = [clean_value(h) for h in next(rows_iter, ())]
        missing = [c for c in COLUMNS if c not in header]
        for column in missing:
            issues.append(Issue("error", path.name, column, "Λείπει η στήλη"))
        if missing:
            return [], issues
        wanted = [c for c in COLUMNS + OPTIONAL_COLUMNS if c in header]
        index = {c: header.index(c) for c in wanted}
        rows: list[dict[str, str | None]] = []
        for raw in rows_iter:
            row = {c: clean_value(raw[i] if i < len(raw) else None) for c, i in index.items()}
            if any(v is not None for v in row.values()):
                rows.append(row)
    finally:
        workbook.close()

    seen: set[str] = set()
    for row in rows:
        ref = row["Kodikos"] or f"(χωρίς κωδικό: {row['Titlos'] or '?'})"
        if not row["Titlos"]:
            issues.append(Issue("error", ref, "Titlos", "Λείπει ο τίτλος"))
        if row["Kodikos"] in seen:
            issues.append(Issue("error", ref, "Kodikos", "Ο κωδικός υπάρχει δύο φορές"))
        seen.add(row["Kodikos"] or "")
        expected = f"{row['Prothese'] or ''}{row['Auxon Arithmos'] or ''}-{row['Katalexe'] or ''}"
        if row["Kodikos"] != expected:
            issues.append(Issue("error", ref, "Kodikos", f"Ο κωδικός πρέπει να είναι {expected}"))
        if not row["Topos"]:
            issues.append(Issue("warning", ref, "Topos", "Λείπει ο τόπος"))
        if not row["Pege"]:
            issues.append(Issue("warning", ref, "Pege", "Λείπει η πηγή"))
        elif BIBLIOGRAPHY_WORD in row["Pege"]:
            issues.append(Issue("warning", ref, "Pege", f"{BIBLIOGRAPHY_WORD} μέσα στην πηγή"))
    return rows, issues
