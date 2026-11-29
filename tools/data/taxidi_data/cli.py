"""Private Excel files and shapefiles to .build/report.csv, .build/data.sql and public/data/*.pmtiles."""
import argparse
import os
import sys
from pathlib import Path

from .excel import read_songs
from .geo import prepare_polygons, split_archive, write_pmtiles
from .ids import stable_ids
from .places import load_aliases, load_places, match_place
from .report import Issue, write_report
from .sqlout import places_sql, songs_sql

LAYERS: tuple[tuple[str, str], ...] = (
    ("περιοχές", "regions"), ("υποπεριοχές", "subregions"), ("επί μέρους υποπεριοχές", "subareas"),
)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="python -m taxidi_data.cli", description=__doc__)
    parser.add_argument("--data-dir", type=Path, default=os.environ.get("TAXIDI_DATA_DIR"))
    parser.add_argument("--out", type=Path, default=Path(".build"))
    parser.add_argument("--public-data", type=Path, default=Path("public/data"))
    args = parser.parse_args(argv)
    if args.data_dir is None:
        parser.error("give --data-dir or set TAXIDI_DATA_DIR")
    data, out = Path(args.data_dir), Path(args.out)

    rows: list[dict[str, str | None]] = []
    issues: list[Issue] = []
    # "~$" files are the lock files of workbooks open in Excel
    workbooks = [p for p in sorted((data / "songs").glob("*.xlsx")) if not p.name.startswith("~$")]
    if not workbooks:  # data.sql starts with DELETE: an empty run would empty the site's database
        issues.append(Issue("error", str(data / "songs"), "", "Δεν βρέθηκε αρχείο Excel"))
    first_file: dict[str, str] = {}
    for xlsx in workbooks:
        file_rows, file_issues = read_songs(xlsx)
        issues += file_issues
        for row in file_rows:  # duplicates inside one file are reported by read_songs
            kodikos = row["Kodikos"] or ""
            other = first_file.setdefault(kodikos, xlsx.name)
            if kodikos and other != xlsx.name:
                issues.append(Issue("error", kodikos, "Kodikos", f"Ο κωδικός υπάρχει και στο {other}"))
        rows += file_rows
    if workbooks and not rows:  # an empty sheet would also give a data.sql that only deletes
        issues.append(Issue("error", str(data / "songs"), "", "Τα αρχεία Excel δεν έχουν τραγούδια"))

    places, place_issues = load_places(data / "shp", data / "places_names.csv")
    issues += place_issues
    aliases = load_aliases(data / "ypoperioche_aliases.csv")
    place_codes: dict[str, str | None] = {}
    for row in rows:
        kodikos = row["Kodikos"] or ""
        place_codes[kodikos], issue = match_place(kodikos, row["Topos"], row["Ypoperioche"], places, aliases)
        if issue is not None and row["Topos"]:  # read_songs already warns about an empty Topos
            issues.append(issue)

    write_report(issues, out / "report.csv")
    errors = sum(issue.level == "error" for issue in issues)
    warnings = len(issues) - errors
    if errors:
        print(f"{errors} errors, {warnings} warnings, nothing written: see {out / 'report.csv'}")
        return 1

    ids = stable_ids([row["Kodikos"] or "" for row in rows], data / "ids.json")
    # newline="\n": in text mode Windows would write \r\n, and every line break inside a lyric would gain a \r
    (out / "data.sql").write_text(places_sql(places) + songs_sql(rows, ids, place_codes), encoding="utf-8",
                                  newline="\n")
    for source, layer in LAYERS:
        archive = out / "geo" / f"{layer}.pmtiles"
        write_pmtiles(prepare_polygons(data / "shp" / f"{source}.shp"), layer, archive, out / "geo")
        split_archive(archive, Path(args.public_data) / layer)
    print(f"{len(rows)} songs, {len(places)} places, {warnings} warnings: {out / 'data.sql'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
