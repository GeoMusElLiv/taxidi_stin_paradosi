from tools.check_no_data import find_forbidden


def test_rejects_data_files():
    bad = ["a/songs.xlsx", "x.csv", "public/data/regions.pmtiles", "v.geojson", "ids.json",
           ".build/data.sql", "t.mbtiles", "db.sqlite3", "s/χωριά.shp", "s/χωριά.dbf", "shp.zip", "a.mp3"]
    assert find_forbidden(bad) == bad


def test_allows_code_and_schema():
    ok = ["src/index.ts", "public/app.js", "migrations/0001_init.sql", "package.json",
          "wrangler.jsonc", "tools/data/taxidi_data/excel.py"]
    assert find_forbidden(ok) == []
