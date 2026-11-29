"""Places from synthetic shapefiles. Place names here are public geography, not songs."""
from pathlib import Path

import geopandas as gpd
from shapely.geometry import Point, box

from taxidi_data.places import Place, load_places, match_place, normalize_name


def make_shp(tmp_path: Path, villages: list[dict]) -> Path:
    shp_dir = tmp_path / "shp"
    shp_dir.mkdir()
    polygons = gpd.GeoDataFrame(
        {"Id": [0, 1], "Area": ["Νήσοι Αιγαίου", "Μακεδονία"],
         "Subarea": ["Δωδεκάνησα", "Θεσσαλονίκη"], "Island": ["Ρόδος", None]},
        geometry=[box(20, 38, 21, 39), box(22, 40, 23, 41)], crs="EPSG:4326",
    ).to_crs("EPSG:3395")
    polygons.to_file(shp_dir / "υποπεριοχές.shp", encoding="utf-8")
    points = gpd.GeoDataFrame(
        {"Join_Count": [1] * len(villages),
         "TARGET_FID": [v["fid"] for v in villages],
         "Name": [v["name"] for v in villages],
         "Subarea": [v.get("subarea") for v in villages],
         "Area": [v.get("area") for v in villages],
         "Island": [v.get("island") for v in villages]},
        geometry=[Point(v["x"], v["y"], 0) for v in villages], crs="EPSG:4326",
    )
    points.to_file(shp_dir / "χωριά.shp", encoding="utf-8")
    return shp_dir


def write_names(tmp_path: Path, rows: list[str]) -> Path:
    path = tmp_path / "places_names.csv"
    path.write_text("code,topos,palaia_onomasia,topike_onomasia,semerine_onomasia,note\n" + "\n".join(rows) + "\n",
                    encoding="utf-8")
    return path


def place(code, topos, ypoperioche="Θεσσαλονίκη", palaia=None, topike=None):
    return Place(code, topos, palaia, topike, None, "Μακεδονία", ypoperioche, None, 22.5, 40.5)


def test_normalize_name():
    assert normalize_name("Χαλάστρα (Κουλακιά)") == normalize_name("ΧΑΛΑΣΤΡΑ") == "χαλαστρα"
    assert normalize_name("Σοχός") == "σοχοσ"


def test_hierarchy_comes_from_polygon(tmp_path):
    shp = make_shp(tmp_path, [{"fid": 1, "name": "Λίνδος", "x": 20.5, "y": 38.5,
                               "area": "Δωδεκάνησα", "subarea": "Ρόδος", "island": "Ρόδος"}])
    places, issues = load_places(shp, write_names(tmp_path, []))
    assert issues == []
    assert (places[0].perioche, places[0].ypoperioche, places[0].nesos) == ("Νήσοι Αιγαίου", "Δωδεκάνησα", "Ρόδος")


def test_names_from_csv(tmp_path):
    shp = make_shp(tmp_path, [{"fid": 5, "name": "Σάλωνα (Άμφισσα)", "x": 22.5, "y": 40.5}])
    places, issues = load_places(shp, write_names(tmp_path, ["P005,Άμφισσα,Σάλωνα,,,"]))
    assert issues == []
    assert (places[0].topos, places[0].palaia_onomasia) == ("Άμφισσα", "Σάλωνα")


def test_unclassified_parenthesis_is_error(tmp_path):
    shp = make_shp(tmp_path, [{"fid": 5, "name": "Σάλωνα (Άμφισσα)", "x": 22.5, "y": 40.5}])
    _, issues = load_places(shp, write_names(tmp_path, []))
    assert any(i.level == "error" and i.ref == "P005" for i in issues)


def test_code_from_target_fid(tmp_path):
    shp = make_shp(tmp_path, [{"fid": 7, "name": "Σοχός", "x": 22.5, "y": 40.5}])
    places, _ = load_places(shp, write_names(tmp_path, []))
    assert places[0].code == "P007"


def test_match_by_name_and_alias():
    places = [place("P001", "Χαλάστρα", palaia="Κουλακιά, έως 1926· Πύργος, 1955–1980")]
    code, issue = match_place("ΔΟΚ1-Αβγ", "Χαλάστρα", "Νομός Θεσσαλονίκης", places, {"Νομός Θεσσαλονίκης": "Θεσσαλονίκη"})
    assert (code, issue) == ("P001", None)


def test_match_by_alternative_name():
    places = [place("P001", "Χαλάστρα", palaia="Κουλακιά, έως 1926· Πύργος, 1955–1980")]
    assert match_place("ΔΟΚ1-Αβγ", "Κουλακιά", "Θεσσαλονίκη", places, {})[0] == "P001"
    assert match_place("ΔΟΚ1-Αβγ", "Πύργος", "Θεσσαλονίκη", places, {})[0] == "P001"


def test_duplicate_name_needs_subregion():
    places = [place("P010", "Νεοχώρι", "Χαλκιδική"), place("P011", "Νεοχώρι", "Φθιώτιδα")]
    assert match_place("ΔΟΚ1-Αβγ", "Νεοχώρι", "Φθιώτιδα", places, {}) == ("P011", None)
    code, issue = match_place("ΔΟΚ1-Αβγ", "Νεοχώρι", None, places, {})
    assert code is None and issue.level == "error"


def test_unknown_place_is_error():
    code, issue = match_place("ΔΟΚ1-Αβγ", "Ανύπαρκτο", "Θεσσαλονίκη", [place("P001", "Σοχός")], {})
    assert code is None and issue.level == "error" and issue.column == "Topos"


def test_missing_topos_is_warning():
    code, issue = match_place("ΔΟΚ1-Αβγ", None, "Θεσσαλονίκη", [place("P001", "Σοχός")], {})
    assert code is None and issue.level == "warning" and issue.column == "Topos"
