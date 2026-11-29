"""Refuse data files in the public repository.

The collection's data (Excel, exports, tiles, shapefiles, audio, ids) live only in the
private working folder. Run `python tools/check_no_data.py` to check every tracked file,
and `python tools/check_no_data.py --history` to check every file of every commit: a file
committed and deleted later stays readable in the history of a public repository.
"""
import argparse
import subprocess
import sys
from pathlib import PurePosixPath

FORBIDDEN_SUFFIXES = {
    ".xlsx", ".xlsm", ".xlsb", ".xls", ".ods", ".csv", ".tsv", ".parquet",
    ".geojson", ".topojson", ".gpkg", ".kml", ".kmz", ".mbtiles", ".pmtiles",
    ".shp", ".shx", ".dbf", ".prj", ".cpg", ".sbn", ".sbx", ".zip", ".sqlite", ".sqlite3",
    ".db", ".dump", ".mp3", ".wav", ".flac", ".ogg", ".m4a", ".aac", ".opus", ".mp4", ".webm",
}
FORBIDDEN_NAMES = {"ids.json"}
FORBIDDEN_PREFIXES = ("public/data/", ".build/", "taxidi-data/")


def find_forbidden(paths: list[str]) -> list[str]:
    """Return the paths that must not be in the repository, in their input order."""
    hits = []
    for path in paths:
        posix = path.replace("\\", "/")
        name = PurePosixPath(posix).name
        suffix = PurePosixPath(posix).suffix.lower()
        if (
            suffix in FORBIDDEN_SUFFIXES
            or name in FORBIDDEN_NAMES
            or posix.startswith(FORBIDDEN_PREFIXES)
            or (suffix == ".sql" and not posix.startswith("migrations/"))
        ):
            hits.append(path)
    return hits


def _git_paths(*args: str) -> list[str]:
    output = subprocess.run(["git", *args], capture_output=True, check=True).stdout.decode("utf-8")
    return sorted({p.strip() for p in output.split("\0") if p.strip()})


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--history", action="store_true", help="check every file of every commit")
    args = parser.parse_args(argv)
    if args.history:
        paths = _git_paths("log", "--all", "--format=", "--name-only", "-z")
    else:
        paths = _git_paths("ls-files", "-z")
    hits = find_forbidden(paths)
    where = "in the history" if args.history else "in the repository"
    for hit in hits:
        print(f"Data file {where}: {hit}")
    return 1 if hits else 0


if __name__ == "__main__":
    sys.exit(main())
