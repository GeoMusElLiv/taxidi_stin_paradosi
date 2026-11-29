from taxidi_data.excel import COLUMNS, clean_value, read_songs
from conftest import song


def errors(issues):
    return [i for i in issues if i.level == "error"]


def test_clean_value_cases():
    assert clean_value(None) is None and clean_value(" ") is None
    assert clean_value("Της αγάπης ") == "Της αγάπης"
    assert clean_value("ως\xa0τρεχάτος\xa0") == "ως τρεχάτος"
    assert clean_value("α  \nβ ") == "α\nβ"
    assert clean_value(3) == "3"


def test_missing_sheet_is_an_error_not_a_crash(tmp_path):
    import openpyxl
    workbook = openpyxl.Workbook()
    workbook.active.title = "Φύλλο1"
    path = tmp_path / "other.xlsx"
    workbook.save(path)
    rows, issues = read_songs(path)
    assert rows == []
    assert len(errors(issues)) == 1 and "Τραγούδια" in errors(issues)[0].message


def test_reads_only_named_sheet(make_workbook):
    rows, issues = read_songs(make_workbook([song(), song(Kodikos="ΔΟΚ2-Γδε", **{"Auxon Arithmos": 2, "Katalexe": "Γδε"})]))
    assert len(rows) == 2 and errors(issues) == []
    assert all("SECRET" not in str(v) for r in rows for v in r.values())


def test_missing_required_column_is_error(make_workbook):
    columns = tuple(c for c in COLUMNS if c != "Stichoe")
    _, issues = read_songs(make_workbook([song()], columns=columns))
    assert any(i.level == "error" and i.column == "Stichoe" for i in issues)


def test_duplicate_kodikos_is_error(make_workbook):
    _, issues = read_songs(make_workbook([song(), song()]))
    assert any(i.level == "error" and i.column == "Kodikos" and i.ref == "ΔΟΚ1-Αβγ" for i in issues)


def test_kodikos_must_equal_prothese_number_katalexe(make_workbook):
    _, ok = read_songs(make_workbook([song()]))
    assert errors(ok) == []
    _, bad = read_songs(make_workbook([song(Kodikos="ΔΟΚ2-Αβγ")]))
    assert any(i.level == "error" and i.column == "Kodikos" for i in bad)


def test_missing_topos_is_warning(make_workbook):
    _, issues = read_songs(make_workbook([song(Topos=" ")]))
    assert errors(issues) == []
    assert any(i.level == "warning" and i.column == "Topos" for i in issues)


def test_missing_pege_is_warning(make_workbook):
    _, issues = read_songs(make_workbook([song(Pege=None)]))
    assert errors(issues) == []
    assert any(i.level == "warning" and i.column == "Pege" for i in issues)


def test_bibliography_inside_pege_is_warning(make_workbook):
    _, issues = read_songs(make_workbook([song(Pege="https://example.com/p\n\nΒιβλιογραφία:\n¹ Συγγραφέας (1900)")]))
    assert errors(issues) == []
    assert any(i.level == "warning" and i.column == "Pege" and "Βιβλιογραφία" in i.message for i in issues)
