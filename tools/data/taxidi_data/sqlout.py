"""Full-refresh SQL for D1: deletes, then one INSERT per row, without BEGIN or COMMIT (D1 imports plain statements)."""
from .places import Place

PLACE_COLUMNS: tuple[str, ...] = ("code", "topos", "palaia_onomasia", "topike_onomasia", "semerine_onomasia",
                                  "perioche", "ypoperioche", "nesos", "lon", "lat")
SONG_COLUMNS: dict[str, str] = {  # D1 column: Excel header
    "kodikos": "Kodikos", "titlos": "Titlos", "enallaktikos_titlos": "Enallaktikos_titlos", "topos": "Topos",
    "perioche": "Perioche", "ypoperioche": "Ypoperioche", "nesos": "Nesos", "kategoria": "Kategoria",
    "kategoria_deutere": "Kategoria_Deutere", "kategoria_trite": "Kategoria_Trite", "rythmos": "Rythmos",
    "choros": "Choros", "katagraphe": "Katagraphe", "tragoudi": "Tragoudi", "perigraphe": "Perigraphe",
    "stichoe": "Stichoe", "scholia": "Scholia", "pege": "Pege", "pege_echou": "Pege_Echou",
    "bibliographia": "Bibliographia", "glossa": "Glossa",
}


def sql_literal(v: object) -> str:
    if v is None:
        return "NULL"
    if isinstance(v, (int, float)) and not isinstance(v, bool):
        return repr(v)
    return "'" + str(v).replace("'", "''") + "'"


def _insert(table: str, columns: tuple[str, ...], values: list[object]) -> str:
    return f"INSERT INTO {table} ({', '.join(columns)}) VALUES ({', '.join(sql_literal(v) for v in values)});\n"


def places_sql(places: list[Place]) -> str:
    """Songs go first: they refer to places."""
    lines = ["DELETE FROM songs;\n", "DELETE FROM places;\n"]
    lines += [_insert("places", PLACE_COLUMNS, [getattr(p, c) for c in PLACE_COLUMNS]) for p in places]
    return "".join(lines)


def songs_sql(rows: list[dict[str, str | None]], ids: dict[str, str], place_codes: dict[str, str | None]) -> str:
    columns = ("id", "place_code", *SONG_COLUMNS)
    lines = ["DELETE FROM songs;\n"]
    for row in rows:
        kodikos = row["Kodikos"] or ""
        values = [ids[kodikos], place_codes.get(kodikos), *(row.get(h) for h in SONG_COLUMNS.values())]
        lines.append(_insert("songs", columns, values))
    return "".join(lines)
