"""Refuse data files in the public repository.

The collection's data (Excel, exports, tiles, shapefiles, audio, ids) live only in the
private working folder. Run `python tools/check_no_data.py` to check every tracked file.
"""
import subprocess
import sys
from pathlib import PurePosixPath

FORBIDDEN_SUFFIXES = {
    ".xlsx", ".xls", ".ods", ".csv", ".tsv", ".geojson", ".topojson", ".mbtiles", ".pmtiles",
    ".shp", ".shx", ".dbf", ".prj", ".cpg", ".sbn", ".sbx", ".zip", ".sqlite", ".sqlite3",
    ".db", ".dump", ".mp3", ".wav", ".flac", ".ogg", ".m4a",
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


def main() -> int:
    tracked = subprocess.run(
        ["git", "ls-files", "-z"], capture_output=True, check=True
    ).stdout.decode("utf-8").split("\0")
    hits = find_forbidden([p for p in tracked if p])
    for hit in hits:
        print(f"Data file in the repository: {hit}")
    return 1 if hits else 0


if __name__ == "__main__":
    sys.exit(main())
