import csv
import shutil
from pathlib import Path

import geopandas as gpd
import openpyxl
from shapely.geometry import Point, box

from conftest import song
from taxidi_data.cli import main
from taxidi_data.excel import COLUMNS
from test_geo import needs_tippecanoe


def make_data_dir(tmp_path: Path, rows) -> Path:
    data = tmp_path / "data"
    (data / "songs").mkdir(parents=True)
    (data / "shp").mkdir()
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Τραγούδια"
    ws.append(list(COLUMNS))
    for r in rows:
        ws.append([r.get(c) for c in COLUMNS])
    wb.save(data / "songs" / "δοκιμή.xlsx")
    poly = dict(geometry=[box(22, 40, 23, 41)], crs="EPSG:4326")
    gpd.GeoDataFrame({"Area": ["Περιοχή Α"]}, **poly).to_file(data / "shp" / "περιοχές.shp", encoding="utf-8")
    gpd.GeoDataFrame({"Id": [0], "Area": ["Περιοχή Α"], "Subarea": ["Υποπεριοχή Α"], "Island": [None]},
                     **poly).to_file(data / "shp" / "υποπεριοχές.shp", encoding="utf-8")
    gpd.GeoDataFrame({"Id": [0], "Subarea": [None], "Area": [None], "Island": [None], "Area_Small": ["Μικρή Α"]},
                     **poly).to_file(data / "shp" / "επί μέρους υποπεριοχές.shp", encoding="utf-8")
    gpd.GeoDataFrame({"Join_Count": [1], "TARGET_FID": [1], "Name": ["Χωριό Α"], "Subarea": ["Υποπεριοχή Α"],
                      "Area": ["Περιοχή Α"], "Island": [None]},
                     geometry=[Point(22.5, 40.5, 0)], crs="EPSG:4326").to_file(data / "shp" / "χωριά.shp", encoding="utf-8")
    return data


def test_cli_returns_1_on_errors(tmp_path):
    data = make_data_dir(tmp_path, [song(), song()])
    out = tmp_path / "build"
    assert main(["--data-dir", str(data), "--out", str(out), "--public-data", str(tmp_path / "public")]) == 1
    with (out / "report.csv").open(encoding="utf-8-sig") as handle:
        assert any(r["level"] == "error" and r["column"] == "Kodikos" for r in csv.DictReader(handle))
    assert not (out / "data.sql").exists()


def test_cli_returns_1_without_excel(tmp_path):
    """data.sql starts with DELETE: an empty run must never be able to empty the site's database."""
    data = make_data_dir(tmp_path, [song()])
    (data / "songs" / "δοκιμή.xlsx").unlink()
    out = tmp_path / "build"
    assert main(["--data-dir", str(data), "--out", str(out), "--public-data", str(tmp_path / "public")]) == 1
    assert not (out / "data.sql").exists()


def test_cli_returns_1_when_the_workbooks_hold_no_songs(tmp_path):
    """A sheet with only its header row would also give a data.sql that only deletes."""
    data = make_data_dir(tmp_path, [])
    out = tmp_path / "build"
    assert main(["--data-dir", str(data), "--out", str(out), "--public-data", str(tmp_path / "public")]) == 1
    assert not (out / "data.sql").exists()


def test_cli_reports_kodikos_in_two_files(tmp_path):
    data = make_data_dir(tmp_path, [song()])
    shutil.copy(data / "songs" / "δοκιμή.xlsx", data / "songs" / "δεύτερο.xlsx")
    out = tmp_path / "build"
    assert main(["--data-dir", str(data), "--out", str(out), "--public-data", str(tmp_path / "public")]) == 1
    with (out / "report.csv").open(encoding="utf-8-sig") as handle:
        assert any(r["level"] == "error" and r["column"] == "Kodikos" and ".xlsx" in r["message"]
                   for r in csv.DictReader(handle))
    assert not (out / "data.sql").exists()


@needs_tippecanoe
def test_cli_writes_sql_and_tiles(tmp_path):
    data = make_data_dir(tmp_path, [song()])
    out, public = tmp_path / "build", tmp_path / "public"
    assert main(["--data-dir", str(data), "--out", str(out), "--public-data", str(public)]) == 0
    sql = (out / "data.sql").read_bytes().decode("utf-8")  # bytes: reading as text would hide \r\n
    assert "INSERT INTO songs" in sql and "'Πρώτος στίχος\nδεύτερος στίχος'" in sql and "\r" not in sql
    assert {p.name for p in public.iterdir()} == {"regions", "subregions", "subareas"}
    assert all((public / layer / "00000.bin").is_file() for layer in ("regions", "subregions", "subareas"))
    assert {p.name for p in (out / "geo").glob("*.pmtiles")} == {"regions.pmtiles", "subregions.pmtiles", "subareas.pmtiles"}
