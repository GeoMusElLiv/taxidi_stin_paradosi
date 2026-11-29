# Ταξίδι στην παράδοση: Cloudflare MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Publish a first, non-indexed version of the WebGIS «Ταξίδι στην παράδοση» on `https://taxidi-stin-paradosi.gmel.workers.dev` (address agreed with the team on 29 Nov 2026) that shows the 34 Thessaloniki songs on a map like the other NKUA webgis, gives each song's texts only one at a time to a visitor who passed Turnstile, and keeps every data file out of this public repository.

**Architecture:** A Python pipeline (uv) reads the private Excel and shapefile from a private working folder outside the repository, cleans and validates them, and writes a full-refresh SQL file for Cloudflare D1 plus PMTiles of the region polygons into the git-ignored `public/data/`. One Cloudflare Worker serves the static site from `public/` (Workers static assets) and the API under `/api/*` (`run_worker_first`): it reads D1, issues a signed session cookie after Turnstile Siteverify, and applies Workers rate-limiting bindings. The front-end reuses the nkua-webgis beachrocks site and its `webgis-shared` modules.

**Tech Stack:** Cloudflare Workers with static assets, D1, Turnstile, Workers Rate Limiting binding; TypeScript, wrangler, Vitest `^4.1 || ^5` with `@cloudflare/vitest-plugin`; Python 3.13 via uv with openpyxl, geopandas, pyogrio, shapely, pyproj, pmtiles and mapbox-vector-tile (reading tiles in tests), pytest; tippecanoe 2.53.0 (Debian package in WSL, Debian 13); Leaflet 1.9.4, MapLibre GL JS 5, maplibre-gl-leaflet, Leaflet.markercluster 1.5.3, pmtiles JS.

**Spec:** `C:\Users\alexl\hgs\Ταξίδι στην παράδοση\` (Word, NbS format; read with python-docx): documents 1 Cloudflare Free, 8 legal, 9 anti-scraping, 10 Google, 11 geometries, 12 place names, 13 hierarchy, 14 Excel cleaning, 15 data updates, 16 YouTube, 19 public repository.

## Global Constraints

- Never commit song data, Excel, CSV, GeoJSON, SQL data files, MBTiles, PMTiles, shapefile parts, audio or `ids.json`. Private inputs and generated private files live only in `C:\Users\alexl\hgs\taxidi-data\`. Test fixtures are synthetic, never real songs or places.
- Open only the sheet «Τραγούδια» of an Excel file. Never modify the source Excel or shapefile.
- `GET /api/songs` returns per song exactly `id, titlos, place_code, kategoria, rythmos, choros`. Descriptions, lyrics, comments, sources and bibliography leave the server only through `GET /api/songs/{id}`, one song per request.
- `GET /api/songs/{id}` requires a valid session cookie issued after server-side Turnstile Siteverify.
- Rate limits: 20 detail requests per 60 s per IP and 20 per 60 s per session; 30 requests per 60 s per IP for `/api/songs`, `/api/session`, `/api/config`. Over the limit: HTTP 429, header `Retry-After: 60`, body `{"error":"limit"}`.
- Song ids: 12 URL-safe characters, random, stable across reloads, never derived from Kodikos or its order.
- No download, export or full-text endpoint.
- Every API response carries `X-Robots-Tag: noindex, nofollow`. Until the Google decision (doc 10) every static response carries `X-Robots-Tag: noindex`.
- `robots.txt` is exactly: `User-agent: *`, `Content-Signal: search=yes, ai-train=no`, `Disallow: /api/`.
- Notice on every song, verbatim: `© {OWNER_NAME}, {year}. Η εξαγωγή και η επαναχρησιμοποίηση του περιεχομένου απαγορεύονται (άρθρο 45Α ν. 2121/1993).` `OWNER_NAME` is a wrangler var; its final value waits for the maker decision (doc 8).
- YouTube: visible embedded player, at least 200 × 200 px, start and end from Pege_Echou; never hidden, never audio-only, never blocking ads. A non-YouTube source opens as a link.
- Polygons: no simplification at the maximum zoom, display error at most 1 m there, each PMTiles file at most 25 MiB (Workers static-asset file limit).
- Place names (doc 12): main name is the current official one (Greek name for places outside Greece and Cyprus); other names go to `palaia_onomasia`, `topike_onomasia`, `semerine_onomasia`; search covers all name fields, accent- and case-insensitive.
- Hierarchy (`perioche`, `ypoperioche`, `nesos`) comes from the subregion polygon that contains the village (doc 13).
- Excel cleaning (doc 14): a cell holding only spaces is empty; non-breaking spaces become spaces; spaces at line ends and at both ends are removed; nothing else in the text changes.
- Site text: Greek, plain, no em dash.
- Commits and pull requests carry no AI attribution. Work on a branch with a pull request; the repository owner merges.
- Cloudflare Free: 100,000 Worker requests per day; static-asset requests are free and unlimited.

## Review Focus

1. Song text with markup or quotes (`<script>`, `&`, `"`) is shown as text, never run. Test in Task 8: `textToHtml escapes markup`.
2. An audio source that is not YouTube (one song's source is a Facebook video) becomes an outbound link, not a broken player. Test in Task 8: `parseAudio returns a link for non-YouTube`.
3. A song with no place (the instrumental one) is loaded and listed under «Χωρίς τόπο», not dropped and not blocking the load. Tests in Task 3 `missing topos is a warning` and Task 8 `filterSongs keeps songs without place`.
4. A reader who opens songs quickly and hits the limit gets a Greek message with the wait, and the next request after the wait works. Tests in Task 7 `returns 429 with Retry-After after the limit` and Task 8 `messageFor(429)`.
5. Search without accents or in capitals («σαλωνα», «ΧΑΛΑΣΤΡΑ», «Κουλακιά») finds songs through any place name field. Test in Task 8: `filterSongs matches alternative names without accents`.

## Out of scope for this plan

Each needs a decision or an account change first and gets its own plan: the private data repository with the GitHub Action that loads D1 (doc 15; needs the repository moved to an organization, doc 18, and a Cloudflare API token as a GitHub secret); audio files on R2 (doc 17; R2 must be enabled); a custom domain with Bot Fight Mode and the AI crawler policies (doc 9; zone-level); per-song public cards for Google (doc 10); terms-of-use and privacy pages, `LICENSE` and `CITATION.cff` (doc 8 and 19; need the maker of the database); drop-down lists in the team's Excel (doc 13); the open place decisions (Ανάφη, Σαντορίνη or Θήρα).

---

## File Structure

```
.github/workflows/checks.yml       CI: types, Worker tests, Python tests, data guard, gitleaks
.gitignore  .gitleaks.toml
README.md  CHANGELOG.md  CONTRIBUTING.md  CODE_OF_CONDUCT.md   (LICENSE, CITATION.cff after the team's decisions)
package.json  package-lock.json  tsconfig.json  vitest.config.ts  wrangler.jsonc  worker-configuration.d.ts
migrations/0001_init.sql           D1 schema
src/index.ts                       router, createHandler(deps)
src/http.ts                        json(), apiError(), API headers
src/songs.ts                       listSongs(), getSong()
src/session.ts                     verifyTurnstile(), issueSession(), readSession()
src/limits.ts                      Limiter, allowed()
test/*.test.ts  test/apply-migrations.ts  test/seed.ts
public/index.html  public/app.js  public/lib/util.js  public/_headers  public/robots.txt
public/webgis-shared/*             copied from AlexandrosLiaskos/nkua-webgis (CC BY 4.0)
public/data/                       generated PMTiles, git-ignored
tools/check_no_data.py  tools/tests/test_check_no_data.py
tools/data/pyproject.toml  tools/data/taxidi_data/{report,excel,places,geo,ids,sqlout,cli}.py  tools/data/tests/
```

Private working folder, never in git: `C:\Users\alexl\hgs\taxidi-data\` with `songs\*.xlsx`, `shp\` (extracted `shp.zip`), `places_names.csv`, `ypoperioche_aliases.csv`, `ids.json` (generated).

---

### Task 1: Repository scaffold, data guard and checks

**Files:**
- Create: `README.md`, `CHANGELOG.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md` (Contributor Covenant 2.1, official text), `.gitignore`, `.gitleaks.toml`, `package.json`, `tsconfig.json`, `wrangler.jsonc`, `vitest.config.ts`, `src/index.ts`, `src/http.ts`, `public/index.html` (placeholder), `public/_headers`, `public/robots.txt`, `tools/check_no_data.py`, `.github/workflows/checks.yml`
- Test: `tools/tests/test_check_no_data.py`, `test/smoke.test.ts`

**Interfaces:**
- Produces: `find_forbidden(paths: list[str]) -> list[str]` in `tools/check_no_data.py`; `json(data: unknown, init?: ResponseInit): Response` and `apiError(status: number, error: "session" | "turnstile" | "limit" | "not_found" | "bad_request", headers?: HeadersInit): Response` in `src/http.ts`; wrangler bindings `ASSETS`, `IP_LIMITER` (namespace 1001, 20/60), `SESSION_LIMITER` (1002, 20/60), `API_LIMITER` (1003, 30/60); vars `OWNER_NAME="Ταξίδι στην παράδοση"`, `SITE_URL="http://localhost:8787"`, `TURNSTILE_SITE_KEY="1x00000000000000000000BB"`.

- [ ] **Step 1: First commit on the empty `main`.** `README.md` with the project name, one paragraph on what the site does, and the sentence «Τα δεδομένα της συλλογής δεν βρίσκονται σε αυτό το repository.» Commit and push `main`, then `git switch -c mvp-cloudflare`.

- [ ] **Step 2: Write the failing guard test** in `tools/tests/test_check_no_data.py`:

```python
from tools.check_no_data import find_forbidden

def test_rejects_data_files():
    bad = ["a/songs.xlsx", "x.csv", "public/data/regions.pmtiles", "v.geojson", "ids.json",
           ".build/data.sql", "t.mbtiles", "db.sqlite3", "s/χωριά.shp", "s/χωριά.dbf", "shp.zip", "a.mp3"]
    assert find_forbidden(bad) == bad

def test_allows_code_and_schema():
    ok = ["src/index.ts", "public/app.js", "migrations/0001_init.sql", "package.json",
          "wrangler.jsonc", "tools/data/taxidi_data/excel.py"]
    assert find_forbidden(ok) == []
```

- [ ] **Step 3: Run** `uv run --with pytest pytest tools/tests -q` → FAIL (module missing).
- [ ] **Step 4: Implement `find_forbidden`** with forbidden extensions `.xlsx .xls .ods .csv .tsv .geojson .topojson .mbtiles .pmtiles .shp .shx .dbf .prj .cpg .sbn .sbx .zip .sqlite .sqlite3 .db .dump .mp3 .wav .flac .ogg .m4a`, forbidden names `ids.json`, forbidden prefixes `public/data/ .build/ taxidi-data/`, and `.sql` allowed only under `migrations/`. `main()` runs `git ls-files`, prints each hit and exits 1 if any.
- [ ] **Step 5: Run** the test again → PASS.
- [ ] **Step 6: Scaffold the Worker.** `npm init -y`; `npm i -D wrangler typescript vitest @cloudflare/vitest-plugin`; write `wrangler.jsonc` (name `taxidi-stin-paradosi`, `main: "src/index.ts"`, `compatibility_date: "2026-11-01"`, `assets: { directory: "./public/", binding: "ASSETS", run_worker_first: ["/api/*"] }`, the three `ratelimits` and three `vars` above); `npx wrangler types`; `vitest.config.ts` with `cloudflareTest({ wrangler: { configPath: "./wrangler.jsonc" } })`.
- [ ] **Step 7: Write the failing smoke test** `test/smoke.test.ts`: `GET /api/nothing` → status 404, body `{"error":"not_found"}`, header `X-Robots-Tag: noindex, nofollow`; `GET /robots.txt` → body equals the three constraint lines.
- [ ] **Step 8: Implement** `src/http.ts` and a minimal `src/index.ts` (any `/api/*` → `apiError(404, "not_found")`; everything else reaches assets); add `public/robots.txt` and `public/_headers` with, for `/*`: `X-Robots-Tag: noindex`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Content-Security-Policy: default-src 'self'; script-src 'self' https://unpkg.com https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline' https://unpkg.com https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob: https://tiles.openfreemap.org; connect-src 'self' https://tiles.openfreemap.org https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com https://www.youtube.com; worker-src 'self' blob:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'` (Task 8 adds the tile hosts of any other basemap the copied picker offers).
- [ ] **Step 9: Run** `npx tsc --noEmit && npx vitest run` → PASS.
- [ ] **Step 10: CI and repository files.** `.gitignore` adds `node_modules/ .wrangler/ .dev.vars .build/ public/data/ __pycache__/ .venv/ .pytest_cache/`. `checks.yml` on push and pull request: Node 24 (`npm ci`, `npx tsc --noEmit`, `npx vitest run`), Python (`uv run --with pytest pytest tools/tests -q`, later also `uv run --project tools/data pytest -q`), `python tools/check_no_data.py`, gitleaks 8.30.1 binary from its GitHub release running `gitleaks git --redact`. Write `CHANGELOG.md` (`[Unreleased]`), `CONTRIBUTING.md` (data rule, branch and pull request, checks), `CODE_OF_CONDUCT.md`.
- [ ] **Step 11: Commit, push, open a draft pull request** «Πρώτη έκδοση στο Cloudflare»; Checks green.

### Task 2: Excel reading and cleaning

**Files:**
- Create: `tools/data/pyproject.toml` (project `taxidi-data`, Python ≥3.13; deps openpyxl, geopandas, pyogrio, shapely, pyproj, pmtiles; dev pytest, mapbox-vector-tile), `tools/data/taxidi_data/__init__.py`, `tools/data/taxidi_data/report.py`, `tools/data/taxidi_data/excel.py`
- Test: `tools/data/tests/conftest.py` (`make_workbook(tmp_path, rows, extra_sheet=True)` writes a synthetic workbook with sheets «Τραγούδια» and «Κωδικοί»), `tools/data/tests/test_excel.py`

**Interfaces:**
- Produces: `Issue(level: Literal["error", "warning"], ref: str, column: str, message: str)` (frozen dataclass), `write_report(issues: list[Issue], path: Path) -> None` (CSV, UTF-8 with BOM so Excel shows Greek), `has_errors(issues: list[Issue]) -> bool` in `report.py`; `COLUMNS: tuple[str, ...]` (the 23 Excel headers verbatim, from Prothese to Glossa), `OPTIONAL_COLUMNS = ("Bibliographia", "Kodikos_topou")`, `clean_value(value: object) -> str | None`, `read_songs(path: Path, sheet: str = "Τραγούδια") -> tuple[list[dict[str, str | None]], list[Issue]]` in `excel.py`.

- [ ] **Step 1: Private folder.** Create `C:\Users\alexl\hgs\taxidi-data\songs\` and copy `C:\Users\alexl\Documents\τραγούδια Θεσσαλονίκης για Αλέξανδρο.xlsx` into it.
- [ ] **Step 2: Write the failing tests** in `test_excel.py`:

```python
def test_clean_value_cases():
    assert clean_value(None) is None and clean_value(" ") is None
    assert clean_value("Της αγάπης ") == "Της αγάπης"
    assert clean_value("ως\xa0τρεχάτος\xa0") == "ως τρεχάτος"
    assert clean_value("α  \nβ ") == "α\nβ"
    assert clean_value(3) == "3"

def test_reads_only_named_sheet(tmp_path):      # «Κωδικοί» holds "SECRET"; no row or value contains it
def test_missing_required_column_is_error(tmp_path)
def test_duplicate_kodikos_is_error(tmp_path)
def test_kodikos_must_equal_prothese_number_katalexe(tmp_path)   # synthetic "ΔΟΚ1-Αβγ" ok; "ΔΟΚ2-Αβγ" for Auxon 1 → error
def test_missing_topos_is_warning(tmp_path)      # level == "warning", column == "Topos", no error
def test_missing_pege_is_warning(tmp_path)
def test_bibliography_inside_pege_is_warning(tmp_path)   # Pege containing "Βιβλιογραφία"
```

- [ ] **Step 3: Run** `uv run --project tools/data pytest tools/data/tests/test_excel.py -q` → FAIL.
- [ ] **Step 4: Implement** `report.py` and `excel.py`. `read_songs` opens the workbook read-only with `data_only=True`, uses only `wb[sheet]`, maps headers to `COLUMNS`, skips rows whose cells are all empty after cleaning, and reports: missing column, empty Titlos, duplicate Kodikos, Kodikos ≠ `f"{Prothese}{Auxon Arithmos}-{Katalexe}"` (errors); empty Topos, empty Pege, «Βιβλιογραφία» inside Pege (warnings). `ref` is the Kodikos.
- [ ] **Step 5: Run** the tests → PASS.
- [ ] **Step 6: Real-data check (output not committed):** `uv run --project tools/data python -c "…read_songs(<private xlsx>)…"` prints 34 rows, 0 errors and three warnings: one song without place, one without source, one with bibliography inside the source.
- [ ] **Step 7: Commit** `tools/data` and add `uv run --project tools/data pytest -q` to `checks.yml`.

### Task 3: Places, names and hierarchy

**Files:**
- Create: `tools/data/taxidi_data/places.py`
- Test: `tools/data/tests/test_places.py` (builds a synthetic `υποπεριοχές.shp` with two polygons and a synthetic `χωριά.shp` with points, in `tmp_path`)

**Interfaces:**
- Consumes: `Issue` from Task 2.
- Produces: `Place` (frozen dataclass: `code: str, topos: str, palaia_onomasia: str | None, topike_onomasia: str | None, semerine_onomasia: str | None, perioche: str, ypoperioche: str, nesos: str | None, lon: float, lat: float`); `normalize_name(s: str) -> str`; `load_places(shp_dir: Path, names_csv: Path) -> tuple[list[Place], list[Issue]]`; `load_aliases(path: Path) -> dict[str, str]`; `match_place(ref: str, topos: str | None, ypoperioche: str | None, places: list[Place], aliases: dict[str, str]) -> tuple[str | None, Issue | None]`.

- [ ] **Step 1: Write the failing tests:**

```python
def test_normalize_name():
    assert normalize_name("Χαλάστρα (Κουλακιά)") == normalize_name("ΧΑΛΑΣΤΡΑ") == "χαλαστρα"
    assert normalize_name("Σοχός") == "σοχοσ"

def test_hierarchy_comes_from_polygon(tmp_path)       # village text Area «Δωδεκάνησα» inside polygon Area «Νήσοι Αιγαίου» → perioche «Νήσοι Αιγαίου»
def test_names_from_csv(tmp_path)                       # «Σάλωνα (Άμφισσα)» + CSV row → topos «Άμφισσα», palaia_onomasia «Σάλωνα»
def test_unclassified_parenthesis_is_error(tmp_path)
def test_code_from_target_fid(tmp_path)                 # TARGET_FID 7 → "P007"
def test_match_by_name_and_alias()                      # («Χαλάστρα», «Νομός Θεσσαλονίκης») with alias → code of Χαλάστρα
def test_match_by_alternative_name()                    # «Κουλακιά» → Χαλάστρα
def test_duplicate_name_needs_subregion()               # «Νεοχώρι» in two subregions: with ypoperioche → one code; without → error
def test_unknown_place_is_error()
def test_missing_topos_is_warning()                     # (None, Issue(level="warning", column="Topos"))
```

- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.** `normalize_name` drops a trailing parenthesis, decomposes (NFD), drops combining marks, lowercases, turns «ς» into «σ», collapses spaces. `load_places` reads `χωριά.shp` (EPSG:4326, Z dropped) and `υποπεριοχές.shp` (to EPSG:4326, `shapely.make_valid`), joins each point to the polygon that contains it, takes `Area → perioche`, `Subarea → ypoperioche`, `Island → nesos`, and code `f"P{TARGET_FID:03d}"`. A Name with «(» needs a row in `names_csv` (columns `code, topos, palaia_onomasia, topike_onomasia, semerine_onomasia, note`), else error. `match_place` compares `normalize_name` of the song's Topos with every name field of each place, filters by subregion after applying aliases, and returns one code, an error (none or several) or a warning (empty Topos).
- [ ] **Step 4: Run** → PASS. Commit.
- [ ] **Step 5: Private seeds (not committed).** Extract `shp.zip` into `taxidi-data\shp\`. Write `taxidi-data\ypoperioche_aliases.csv` with `Νομός Θεσσαλονίκης,Θεσσαλονίκη`. Write `taxidi-data\places_names.csv` with one row for each of the 21 villages in the first table of doc 12 (codes from TARGET_FID): the main name in `topos`, the other name in the field that matches its kind in that table (old name → `palaia_onomasia`, local name or spelling → `topike_onomasia`, today's name abroad → `semerine_onomasia`), the years for Χαλάστρα from doc 12, and `note` «να ελεγχθεί» for Πιτσάρι, Τσεσμές and Σαμμακόβι. Run `load_places` on the real folder → 308 places, 0 errors.

### Task 4: Region polygons as PMTiles

**Files:**
- Create: `tools/data/taxidi_data/geo.py`
- Test: `tools/data/tests/test_geo.py`

**Interfaces:**
- Produces: `prepare_polygons(shp_path: Path) -> geopandas.GeoDataFrame` (EPSG:4326, valid, precision 1e-7, columns `perioche, ypoperioche, nesos` where present); `tippecanoe_command() -> list[str]` (`["tippecanoe"]` when it is on PATH, else `["wsl", "-e", "tippecanoe"]` on Windows; `RuntimeError` when neither runs); `to_tool_path(p: Path, via_wsl: bool) -> str` (Windows path → `/mnt/<drive>/…` through WSL, else unchanged); `write_pmtiles(gdf: GeoDataFrame, layer: str, out_path: Path, work_dir: Path, maxzoom: int = 13, max_bytes: int = 25 * 1024 * 1024) -> int` (returns bytes written).

- [ ] **Step 1: Install tippecanoe in WSL** (Debian 13, root): `wsl -e sh -c "apt-get update && apt-get install -y tippecanoe"` (package `tippecanoe_2.53.0-1_amd64.deb`, 557.9 kB, Debian archive); `wsl -e tippecanoe --version` → 2.53.0.
- [ ] **Step 2: Write the failing tests:**

```python
def test_prepare_keeps_every_vertex(tmp_path)              # 2,000-vertex ring near 40°N: coordinate count unchanged
def test_prepare_repairs_self_touching_ring_without_area_change(tmp_path)   # valid afterwards; relative area change < 1e-12
def test_to_tool_path():
    assert to_tool_path(Path("C:/Users/x/a b.geojson"), via_wsl=True) == "/mnt/c/Users/x/a b.geojson"
@needs_tippecanoe
def test_pmtiles_has_no_simplification_at_max_zoom(tmp_path)  # decode the z13 tiles with mapbox_vector_tile; 20 sampled source vertices each within 1.0 m of a decoded vertex
@needs_tippecanoe
def test_pmtiles_over_limit_raises(tmp_path)                # max_bytes=1000 → ValueError
```

`needs_tippecanoe` is `pytest.mark.skipif` when `tippecanoe_command()` raises.

- [ ] **Step 3: Run** → FAIL.
- [ ] **Step 4: Implement.** `write_pmtiles` writes `gdf` as GeoJSON to `work_dir/<layer>.geojson` (`work_dir` is the git-ignored `.build/geo/`), runs `tippecanoe -o <out> -l <layer> -z<maxzoom> --extra-detail=13 --simplify-only-low-zooms --no-simplification-of-shared-nodes --no-tiny-polygon-reduction-at-maximum-zoom --force <geojson>` with paths through `to_tool_path`, fails on a non-zero exit code, and raises `ValueError` above `max_bytes`. `--extra-detail=13` gives 8192 units per tile at zoom 13, the resolution MapLibre draws natively (about 0.5 m near 40°N).
- [ ] **Step 5: Run** → PASS. Commit. In `checks.yml`, install tippecanoe on the Ubuntu runner with `sudo apt-get install -y tippecanoe` if the package exists there; otherwise the two tippecanoe tests stay skipped in CI and run locally.
- [ ] **Step 6: Real run (output not committed):** `περιοχές.shp → public/data/regions.pmtiles`, `υποπεριοχές.shp → public/data/subregions.pmtiles`, `επί μέρους υποπεριοχές.shp → public/data/subareas.pmtiles`; each ≤ 25 MiB. Record sizes in the pull request.

### Task 5: Stable ids, schema, SQL export and the pipeline command

**Files:**
- Create: `migrations/0001_init.sql`, `tools/data/taxidi_data/ids.py`, `tools/data/taxidi_data/sqlout.py`, `tools/data/taxidi_data/cli.py`
- Modify: `wrangler.jsonc` (add `d1_databases: [{ binding: "DB", database_name: "taxidi-stin-paradosi", database_id: "00000000-0000-0000-0000-000000000000", migrations_dir: "migrations" }]`, real id in Task 9)
- Test: `tools/data/tests/test_ids.py`, `tools/data/tests/test_sqlout.py`, `tools/data/tests/test_cli.py`

**Interfaces:**
- Consumes: `read_songs`, `load_places`, `load_aliases`, `match_place`, `prepare_polygons`, `write_pmtiles`, `write_report`, `has_errors`.
- Produces: tables `places(code TEXT PRIMARY KEY, topos TEXT NOT NULL, palaia_onomasia, topike_onomasia, semerine_onomasia, perioche, ypoperioche, nesos TEXT, lon REAL NOT NULL, lat REAL NOT NULL)` and `songs(id TEXT PRIMARY KEY, kodikos TEXT NOT NULL UNIQUE, titlos TEXT NOT NULL, enallaktikos_titlos, place_code TEXT REFERENCES places(code), topos, perioche, ypoperioche, nesos, kategoria, kategoria_deutere, kategoria_trite, rythmos, choros, katagraphe, tragoudi, perigraphe, stichoe, scholia, pege, pege_echou, bibliographia, glossa TEXT)` plus `CREATE INDEX songs_place ON songs(place_code)`; `stable_ids(kodikoi: list[str], ids_path: Path) -> dict[str, str]`; `sql_literal(v: object) -> str`; `places_sql(places: list[Place]) -> str`; `songs_sql(rows: list[dict[str, str | None]], ids: dict[str, str], place_codes: dict[str, str | None]) -> str`; `main(argv: list[str] | None = None) -> int` run as `python -m taxidi_data.cli --data-dir DIR --out .build --public-data public/data`.

- [ ] **Step 1: Write the failing tests:**

```python
def test_ids_stable_and_opaque(tmp_path):
    a = stable_ids(["ΔΟΚ1-Αβγ", "ΔΟΚ2-Γδε"], tmp_path / "ids.json")
    b = stable_ids(["ΔΟΚ1-Αβγ", "ΔΟΚ2-Γδε", "ΔΟΚ3-Ζηθ"], tmp_path / "ids.json")
    assert a.items() <= b.items() and len(set(b.values())) == 3
    assert all(len(v) == 12 and re.fullmatch(r"[A-Za-z0-9_-]{12}", v) and not v.isdigit() for v in b.values())

def test_sql_literal():
    assert sql_literal("O'Ne\nil") == "'O''Ne\nil'" and sql_literal(None) == "NULL" and sql_literal(1.5) == "1.5"

def test_sql_roundtrip_in_sqlite(tmp_path)   # migration + places_sql + songs_sql into sqlite3 :memory:; count matches; a lyric with quotes and newlines comes back identical
def test_cli_returns_1_on_errors(tmp_path)   # synthetic data-dir with duplicate Kodikos → 1, report.csv lists the error, no data.sql
def test_cli_writes_sql_and_tiles(tmp_path)  # valid synthetic data-dir → 0, .build/data.sql and public/data/*.pmtiles exist
```

- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.** `stable_ids` loads the JSON map, gives each new Kodikos `secrets.token_urlsafe(9)` (12 characters), saves, returns the full map. `places_sql` and `songs_sql` begin with `DELETE FROM songs;` / `DELETE FROM places;` (songs first) and use one `INSERT` per row; no `BEGIN`/`COMMIT` (D1 import runs plain statements). The CLI reads every `songs/*.xlsx`, loads places and aliases, matches places, writes `.build/report.csv` always, and writes `.build/data.sql` and the three PMTiles only when there are no errors.
- [ ] **Step 4: Run** → PASS. Commit.
- [ ] **Step 5: Real run:** `uv run --project tools/data python -m taxidi_data.cli --data-dir C:/Users/alexl/hgs/taxidi-data --out .build --public-data public/data` → exit 0, 34 songs, the three warnings of Task 2 only. Then `npx wrangler d1 migrations apply taxidi-stin-paradosi --local` and `npx wrangler d1 execute taxidi-stin-paradosi --local --file .build/data.sql`; `npx wrangler d1 execute taxidi-stin-paradosi --local --command "SELECT COUNT(*) FROM songs"` → 34.

### Task 6: Worker: list and configuration API

**Files:**
- Create: `src/songs.ts`, `src/limits.ts`, `test/apply-migrations.ts`, `test/seed.ts` (three synthetic songs, two places, one song without place), `test/fakes.ts` (`fakeLimiter(max: number)` counting calls per key), `test/api.test.ts`
- Modify: `src/index.ts`, `vitest.config.ts` (`readD1Migrations("migrations")` into a `TEST_MIGRATIONS` binding, `setupFiles: ["./test/apply-migrations.ts"]`)

**Interfaces:**
- Consumes: `json`, `apiError` (Task 1); tables (Task 5).
- Produces: `type SongSummary = { id: string; titlos: string; place_code: string | null; kategoria: string | null; rythmos: string | null; choros: string | null }`; `type PlaceSummary = { code: string; topos: string; palaia_onomasia: string | null; topike_onomasia: string | null; semerine_onomasia: string | null; perioche: string | null; ypoperioche: string | null; nesos: string | null; lon: number; lat: number }`; `listSongs(db: D1Database): Promise<{ songs: SongSummary[]; places: PlaceSummary[] }>` (only places used by songs); `interface Limiter { limit(o: { key: string }): Promise<{ success: boolean }> }` and `allowed(pairs: Array<[Limiter, string]>): Promise<boolean>` in `src/limits.ts`; `type Deps = { now(): number; verifyTurnstile(secret: string, token: string, ip: string): Promise<boolean>; limiters(env: Env): { api: Limiter; ip: Limiter; session: Limiter } }` (default: the three bindings); `createHandler(deps: Deps): (request: Request, env: Env, ctx: ExecutionContext) => Promise<Response>`; default export `{ fetch: createHandler(defaultDeps) }`; client IP = `CF-Connecting-IP` header or `"local"`.

- [ ] **Step 1: Write the failing tests** in `test/api.test.ts`: `GET /api/songs` → 200, every song's keys are exactly the six summary keys, the body contains none of the seeded lyric or description strings, `places` holds only used codes, the song without place is present with `place_code: null`, `X-Robots-Tag: noindex, nofollow`; `GET /api/config` → `{"turnstileSiteKey":"1x00000000000000000000BB"}`; with `fakeLimiter(30)` as `api`, the 31st call from one IP → 429 with `Retry-After: 60`.
- [ ] **Step 2: Run** `npx vitest run test/api.test.ts` → FAIL.
- [ ] **Step 3: Implement** `src/limits.ts`, `listSongs` (two prepared statements) and the routes `GET /api/songs` (`Cache-Control: private, max-age=300`) and `GET /api/config`, both behind the `api` limiter keyed by IP.
- [ ] **Step 4: Run** → PASS. Commit.

### Task 7: Worker: Turnstile session, song detail and limits

**Files:**
- Create: `src/session.ts`, `test/session.test.ts`, `test/detail.test.ts`, `.dev.vars` (git-ignored, local only: `TURNSTILE_SECRET=1x0000000000000000000000000000000AA`, `SESSION_KEY=<32 random bytes, base64>`)
- Modify: `src/songs.ts` (add `getSong`), `src/index.ts`, `vitest.config.ts` (test bindings `TURNSTILE_SECRET`, `SESSION_KEY`)

**Interfaces:**
- Consumes: `createHandler`, `Deps`, `Limiter`, `allowed`, `listSongs`, `fakeLimiter` (Task 6).
- Produces: `verifyTurnstile(secret: string, token: string, ip: string, fetchFn: typeof fetch = fetch): Promise<boolean>` (POST form `secret`, `response`, `remoteip` to `https://challenges.cloudflare.com/turnstile/v0/siteverify`; true only for `success === true`); `issueSession(key: string, nowMs: number, ttlSeconds = 7200): Promise<{ cookie: string; sid: string }>` (cookie `tsp=<sid>.<expSeconds>.<base64url HMAC-SHA256>; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=7200`); `readSession(key: string, cookieHeader: string | null, nowMs: number): Promise<{ sid: string } | null>`; `type SongDetail = SongSummary & { enallaktikos_titlos, topos, perioche, ypoperioche, nesos, kategoria_deutere, kategoria_trite, katagraphe, tragoudi, perigraphe, stichoe, scholia, pege, pege_echou, bibliographia, glossa: string | null; place: PlaceSummary | null; notice: string; citation: string }`; `getSong(db: D1Database, id: string, owner: string, year: number, siteUrl: string): Promise<SongDetail | null>` (ids not matching `^[A-Za-z0-9_-]{12}$` return null without a query). Routes: `POST /api/session` body `{ "token": string }` → 204 with `Set-Cookie`, 403 `{"error":"turnstile"}`, 400 `{"error":"bad_request"}`; `GET /api/songs/{id}` → 401 `{"error":"session"}`, 429, 404, or 200 with `Cache-Control: no-store`.

- [ ] **Step 1: Write the failing tests:**

```ts
it("verifyTurnstile sends the form fields and trusts only success:true")      // stub fetch records the body; {"success":false} → false
it("readSession accepts its own cookie and rejects tampering, expiry and absence")
it("issueSession sets HttpOnly, Secure, SameSite=Strict, Path=/api and Max-Age=7200")
it("POST /api/session: 204 with cookie when verified, 403 when not, 400 without token")   // deps.verifyTurnstile stubbed
it("GET /api/songs/{id} without cookie returns 401 session")
it("GET /api/songs/{id} with a session returns the texts, the notice and the citation")   // notice === `© Ταξίδι στην παράδοση, 2026. Η εξαγωγή και η επαναχρησιμοποίηση του περιεχομένου απαγορεύονται (άρθρο 45Α ν. 2121/1993).`
it("returns 429 with Retry-After after the limit")   // fakeLimiter(20) as ip and session; 21st call → 429, Retry-After: 60, {"error":"limit"}; ip key is the IP, session key is the sid
it("unknown or malformed id returns 404")
```

- [ ] **Step 2: Run** `npx vitest run test/session.test.ts test/detail.test.ts` → FAIL.
- [ ] **Step 3: Implement** with Web Crypto (`crypto.subtle` HMAC sign and verify), the `ip` and `session` limiters through `allowed`, and `getSong` joining `places`. The year in the notice is `new Date(deps.now()).getUTCFullYear()`.
- [ ] **Step 4: Run** `npx tsc --noEmit && npx vitest run` → PASS. Commit.

### Task 8: Front-end from the beachrocks template

**Files:**
- Create: `public/webgis-shared/{common-map.js, map-display.js, common-ui.js, lagoons-ui.css, map-display.css}` copied from `AlexandrosLiaskos/nkua-webgis` `main` (first line of each file: `// Copied from AlexandrosLiaskos/nkua-webgis <commit>, CC BY 4.0`), `public/lib/util.js`, `test/util.test.ts`
- Modify: `public/index.html` (from `sites/beachrocks/index.html`), `public/app.js` (from `sites/beachrocks/app.js`, class `SongsMapApp`, loaded as an ES module)

**Interfaces:**
- Consumes: `GET /api/config`, `GET /api/songs`, `POST /api/session`, `GET /api/songs/{id}` (Tasks 6 and 7); `public/data/*.pmtiles` (Task 4).
- Produces (`public/lib/util.js`, pure ES module): `escapeHtml(s: string): string`; `textToHtml(s: string | null): string` (escape, then `\n` → `<br>`); `normalizeGreek(s: string): string` (same rule as `normalize_name` without the parenthesis rule); `parseAudio(url: string | null): { kind: "youtube"; id: string; start?: number; end?: number } | { kind: "link"; url: string } | null` (YouTube watch, embed and youtu.be links, `start`, `end` and `t`; other `https:` links → link; anything else → null); `filterSongs(songs, placesByCode, filters: { perioche?, ypoperioche?, place_code?, kategoria?, rythmos?, choros? }, query: string): SongSummary[]`; `uniqueValues(items, key): string[]` (sorted with `localeCompare(…, "el")`); `messageFor(status: number): string`.

- [ ] **Step 1: Write the failing tests** in `test/util.test.ts`:

```ts
it("textToHtml escapes markup", () =>
  expect(textToHtml(`<script>"x"&'y'</script>\nβ`)).toBe("&lt;script&gt;&quot;x&quot;&amp;&#39;y&#39;&lt;/script&gt;<br>β"));
it("normalizeGreek", () => { expect(normalizeGreek("Σάλωνα")).toBe("σαλωνα"); expect(normalizeGreek("ΧΑΛΆΣΤΡΑ")).toBe("χαλαστρα"); });
it("parseAudio reads YouTube links with start and end", () =>
  expect(parseAudio("https://www.youtube.com/embed/AbCdEfGhIjK?start=0&end=113")).toEqual({ kind: "youtube", id: "AbCdEfGhIjK", start: 0, end: 113 }));
it("parseAudio returns a link for non-YouTube", () =>
  expect(parseAudio("https://www.facebook.com/watch/?v=1")).toEqual({ kind: "link", url: "https://www.facebook.com/watch/?v=1" }));
it("parseAudio rejects javascript: and empty", () => { expect(parseAudio("javascript:alert(1)")).toBeNull(); expect(parseAudio(null)).toBeNull(); });
it("filterSongs matches alternative names without accents")   // query «κουλακια» finds the song of the place whose palaia_onomasia is «Κουλακιά»
it("filterSongs keeps songs without place when no place filter is set")
it("messageFor(429) says to wait a minute and messageFor(401) mentions cookies")
```

- [ ] **Step 2: Run** `npx vitest run test/util.test.ts` → FAIL.
- [ ] **Step 3: Implement `util.js`.** Run → PASS. Commit.
- [ ] **Step 4: Copy and strip the shared modules.** Copy the five files; remove `initialiseVisitCounters()` and every NKUA logo, team, signature and visit element; keep basemaps, basemap picker, north arrow, cluster icons, statistics, search and filter helpers. Add to `public/_headers` the tile hosts of any basemap the picker offers besides OpenFreeMap. Commit.
- [ ] **Step 5: Page and data.** `index.html` from the beachrocks page: title «Ταξίδι στην παράδοση», the same layout (side panel with search, filters and statistics; map; details modal), Turnstile script `https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit`, no inline scripts, no Supabase client, no lasso, no measurement tool. `app.js` (`SongsMapApp`, ES module): load `/api/config` and `/api/songs`; one marker per song at its place in a `markerClusterGroup` (spiderfy at the last zoom); songs without place listed under «Χωρίς τόπο»; filters perioche, ypoperioche, place, kategoria, rythmos, choros; search through `filterSongs`; statistics of songs, places and categories. Commit.
- [ ] **Step 6: Region outlines.** Register `maplibregl.addProtocol("pmtiles", new pmtiles.Protocol().tile)` and add one `L.maplibreGL` overlay whose style has the three PMTiles sources from `/data/` (outline and light fill), above the basemap and below the markers, with toggles in the layer control. Commit.
- [ ] **Step 7: Song details.** On opening a song, `ensureSession()` renders Turnstile with `appearance: "interaction-only"`, posts the token to `/api/session`, then loads `/api/songs/{id}`; on 401 it renews the session once; on 429 and other errors it shows `messageFor(status)`. The modal shows title; place as «Δρυμός (παλαιά ονομασία: Ντρυμίγκλαβα)»; categories, rhythm and dance; description, lyrics and comments through `textToHtml`; sources as escaped `https` links; the YouTube player (`https://www.youtube.com/embed/{id}?start=…&end=…`, 480 × 270, never below 200 × 200) or a link; bibliography; notice; citation. Commit.
- [ ] **Step 8: Run in the browser.** `npx wrangler dev` (local D1 from Task 5, `.dev.vars` test keys) and open the preview: clusters around Θεσσαλονίκη, region outlines visible, a song opens with its texts and player, the song with the Facebook source shows a link, the song without place appears under «Χωρίς τόπο», no console errors. Screenshot for the pull request.
- [ ] **Step 9: Run** `npx tsc --noEmit && npx vitest run` → PASS. Commit.

### Task 9: Cloudflare resources and first deploy

**Files:**
- Modify: `wrangler.jsonc` (real `database_id`, `SITE_URL`, real `TURNSTILE_SITE_KEY`)

**Interfaces:**
- Consumes: everything above; the Cloudflare MCP server (account `87cb35a940d92bea7a70c5244736167d`).
- Produces: the live site `https://taxidi-stin-paradosi.gmel.workers.dev`.

- [ ] **Step 1: workers.dev subdomain `gmel`** (agreed). Register it through the MCP: `PUT /accounts/{account_id}/workers/subdomain` with `{"subdomain":"gmel"}` → success. If the name is taken, stop and ask.
- [ ] **Step 2 (his click): `npx wrangler login`** opens the browser; he selects Allow. `npx wrangler whoami` → the gmel account.
- [ ] **Step 3: D1.** `npx wrangler d1 create taxidi-stin-paradosi` → put the id in `wrangler.jsonc`; `npx wrangler d1 migrations apply taxidi-stin-paradosi --remote`; `npx wrangler d1 execute taxidi-stin-paradosi --remote --file .build/data.sql`; count → 34.
- [ ] **Step 4: First deploy.** Set `SITE_URL` to the live address; `npx wrangler deploy` (uploads `public/` with `public/data/*.pmtiles`).
- [ ] **Step 5: Turnstile and secrets in one MCP call.** Create the widget (`POST /accounts/{account_id}/challenges/widgets`, name `taxidi-stin-paradosi`, domains `["taxidi-stin-paradosi.gmel.workers.dev"]`, mode `managed`); in the same call store its secret as Worker secret `TURNSTILE_SECRET` and 32 random bytes (base64) as `SESSION_KEY` through `PUT /accounts/{account_id}/workers/scripts/taxidi-stin-paradosi/secrets`; return only the public sitekey. Put the sitekey in `TURNSTILE_SITE_KEY`; `npx wrangler deploy` again.
- [ ] **Step 6: Smoke checks with curl:** `/` → 200 with `X-Robots-Tag: noindex`; `/robots.txt` → the three lines; `/api/songs` → 34 songs and no `stichoe` field; `/api/songs/<id>` without cookie → 401.
- [ ] **Step 7: Browser check on the live address:** open a song through Turnstile; texts, player and notice show. Screenshot.
- [ ] **Step 8: Commit** `wrangler.jsonc`, update `CHANGELOG.md`, push, mark the pull request ready; he merges.

### Task 10: Documentation sync

**Files:**
- Modify: `README.md`; Word files `1 Cloudflare Free.docx`, `9 Αντίμετρα στη μαζική αντιγραφή.docx`, `11 Γεωμετρίες χωρίς αλλοίωση.docx`, `0 Επισκόπηση.docx` in `C:\Users\alexl\hgs\Ταξίδι στην παράδοση\` (open the current file first; edit with `nbs_replace`; check with `nbs_check`; never overwrite a file he changed by hand)

- [ ] **Step 1:** Docs 1 and 9: the map list carries «τίτλο, τόπο, κατηγορία, ρυθμό και χορό». Doc 11: tippecanoe runs in WSL, with `--extra-detail=13` at zoom 13 (about 0.5 m near 40°N), and the real file sizes. Doc 0: add the live address and that the first version is not indexed.
- [ ] **Step 2:** `README.md`: how to run the pipeline, local development, deploy, and where the private data live.
- [ ] **Step 3:** `nbs_check` on each changed docx → no findings; export to PDF through Word to check the layout. Commit `README.md`.
