import subprocess

from tools.check_no_data import find_forbidden, main


def test_rejects_data_files():
    bad = ["a/songs.xlsx", "x.csv", "public/data/regions.pmtiles", "v.geojson", "ids.json",
           ".build/data.sql", "t.mbtiles", "db.sqlite3", "s/χωριά.shp", "s/χωριά.dbf", "shp.zip", "a.mp3"]
    assert find_forbidden(bad) == bad


def test_rejects_other_spreadsheet_map_and_media_formats():
    bad = ["a/songs.xlsm", "a/songs.xlsb", "v.gpkg", "v.kml", "v.kmz", "t.parquet", "a.mp4", "a.webm", "a.aac",
           "a.opus"]
    assert find_forbidden(bad) == bad


def test_allows_code_and_schema():
    ok = ["src/index.ts", "public/app.js", "migrations/0001_init.sql", "package.json",
          "wrangler.jsonc", "tools/data/taxidi_data/excel.py"]
    assert find_forbidden(ok) == []


def _git(repo, *args):
    subprocess.run(["git", "-C", str(repo), *args], check=True, capture_output=True)


def test_history_check_finds_a_data_file_that_was_deleted(tmp_path, monkeypatch):
    repo = tmp_path / "repo"
    repo.mkdir()
    _git(repo, "init", "-q")
    _git(repo, "config", "user.email", "tests@example.com")
    _git(repo, "config", "user.name", "Tests")
    (repo / "songs.xlsx").write_bytes(b"synthetic, not a real workbook")
    _git(repo, "add", "songs.xlsx")
    _git(repo, "commit", "-q", "-m", "add")
    _git(repo, "rm", "-q", "songs.xlsx")
    _git(repo, "commit", "-q", "-m", "remove")
    monkeypatch.chdir(repo)
    assert main([]) == 0  # the files at the last commit are clean
    assert main(["--history"]) == 1  # the history still holds the workbook
