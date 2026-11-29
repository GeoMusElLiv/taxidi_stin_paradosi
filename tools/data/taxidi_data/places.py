"""Villages, their names (doc 12) and their hierarchy from the polygons (doc 13)."""
import csv
import re
import unicodedata
from dataclasses import dataclass
from pathlib import Path

import geopandas as gpd
import shapely

from .report import Issue

NAME_FIELDS = ("topos", "palaia_onomasia", "topike_onomasia", "semerine_onomasia")


@dataclass(frozen=True)
class Place:
    code: str
    topos: str
    palaia_onomasia: str | None
    topike_onomasia: str | None
    semerine_onomasia: str | None
    perioche: str
    ypoperioche: str
    nesos: str | None
    lon: float
    lat: float


def normalize_name(s: str) -> str:
    """Accent-, case- and final-sigma-insensitive form of a name, without a trailing parenthesis."""
    s = re.sub(r"\s*\([^)]*\)\s*$", "", s)
    s = "".join(c for c in unicodedata.normalize("NFD", s) if not unicodedata.combining(c))
    return " ".join(s.lower().replace("ς", "σ").split())


def _clean(value: object) -> str | None:
    if value is None or (isinstance(value, float) and value != value):
        return None
    text = str(value).strip()
    return text or None


def _names(value: str | None) -> list[str]:
    """«Κουλακιά, έως 1926· Πύργος, 1955–1980» → ["Κουλακιά", "Πύργος"]."""
    if not value:
        return []
    return [part.split(",")[0].strip() for part in value.split("·") if part.split(",")[0].strip()]


def _read_names(path: Path) -> dict[str, dict[str, str | None]]:
    if not path.exists():
        return {}
    with path.open(encoding="utf-8-sig", newline="") as handle:
        return {row["code"].strip(): {k: _clean(v) for k, v in row.items()} for row in csv.DictReader(handle)}


def load_aliases(path: Path) -> dict[str, str]:
    """CSV with columns excel_value, polygon_value; a missing file means no aliases."""
    if not path.exists():
        return {}
    with path.open(encoding="utf-8-sig", newline="") as handle:
        return {row["excel_value"].strip(): row["polygon_value"].strip() for row in csv.DictReader(handle)}


def load_places(shp_dir: Path, names_csv: Path) -> tuple[list[Place], list[Issue]]:
    issues: list[Issue] = []
    villages = gpd.read_file(shp_dir / "χωριά.shp").to_crs("EPSG:4326")
    subareas = gpd.read_file(shp_dir / "υποπεριοχές.shp").to_crs("EPSG:4326")
    subareas["geometry"] = shapely.make_valid(subareas.geometry.values)
    joined = gpd.sjoin(villages, subareas[["Area", "Subarea", "Island", "geometry"]],
                       how="left", predicate="within", lsuffix="v", rsuffix="p")
    joined = joined[~joined.index.duplicated(keep="first")]
    names = _read_names(names_csv)
    places: list[Place] = []
    for _, row in joined.iterrows():
        code = f"P{int(row['TARGET_FID']):03d}"
        name = _clean(row["Name"])
        if name is None:
            issues.append(Issue("error", code, "Name", "Χωριό χωρίς όνομα"))
            continue
        if _clean(row["Area_p"]) is None:
            issues.append(Issue("error", code, "geometry", "Το χωριό δεν πέφτει μέσα σε υποπεριοχή"))
            continue
        fields: dict[str, str | None] = {"topos": name, "palaia_onomasia": None,
                                         "topike_onomasia": None, "semerine_onomasia": None}
        if "(" in name:
            if code not in names or not names[code].get("topos"):
                issues.append(Issue("error", code, "Name", f"Όνομα με παρένθεση χωρίς κατάταξη: {name}"))
                continue
            fields = {field: names[code].get(field) for field in NAME_FIELDS}
        point = row.geometry
        places.append(Place(code, fields["topos"] or name, fields["palaia_onomasia"], fields["topike_onomasia"],
                            fields["semerine_onomasia"], str(row["Area_p"]), str(row["Subarea_p"]),
                            _clean(row["Island_p"]), round(point.x, 7), round(point.y, 7)))
    return sorted(places, key=lambda p: p.code), issues


def match_place(ref: str, topos: str | None, ypoperioche: str | None, places: list[Place],
                aliases: dict[str, str]) -> tuple[str | None, Issue | None]:
    if not topos:
        return None, Issue("warning", ref, "Topos", "Λείπει ο τόπος")
    wanted = normalize_name(topos)
    candidates = [p for p in places
                  if wanted in {normalize_name(n) for field in NAME_FIELDS for n in _names(getattr(p, field))}]
    if ypoperioche:
        sub = normalize_name(aliases.get(ypoperioche, ypoperioche))
        candidates = [p for p in candidates if normalize_name(p.ypoperioche) == sub]
    if len(candidates) == 1:
        return candidates[0].code, None
    if not candidates:
        return None, Issue("error", ref, "Topos", f"Άγνωστος τόπος: {topos} ({ypoperioche or 'χωρίς υποπεριοχή'})")
    return None, Issue("error", ref, "Topos", f"Διφορούμενος τόπος: {topos}, {len(candidates)} χωριά")
