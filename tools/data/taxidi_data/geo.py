"""Region polygons to PMTiles with tippecanoe, without simplification at the maximum zoom (doc 11)."""
import functools
import os
import re
import shutil
import subprocess
from pathlib import Path

import geopandas as gpd
import shapely

RENAME = {"Area": "perioche", "Subarea": "ypoperioche", "Island": "nesos", "Area_Small": "area_small"}
TIPPECANOE_OPTIONS = ("--extra-detail=13", "--simplify-only-low-zooms", "--no-simplification-of-shared-nodes",
                      "--no-tiny-polygon-reduction-at-maximum-zoom", "--force", "--quiet")


def _polygonal(geom):
    """Keep the polygon parts of a repaired geometry (make_valid may add stray lines or points)."""
    if geom.geom_type in ("Polygon", "MultiPolygon"):
        return geom
    parts = [p for p in shapely.get_parts(geom) if p.geom_type in ("Polygon", "MultiPolygon")]
    return shapely.union_all(parts)


def prepare_polygons(shp_path: Path) -> gpd.GeoDataFrame:
    """EPSG:4326, coordinates rounded to 1e-7 degrees one by one, repaired, Greek column names."""
    gdf = gpd.read_file(shp_path).to_crs("EPSG:4326")
    geoms = shapely.set_precision(gdf.geometry.values, 1e-7, mode="pointwise")
    gdf["geometry"] = [_polygonal(g) for g in shapely.make_valid(geoms)]
    keep = [c for c in RENAME if c in gdf.columns]
    return gdf[keep + ["geometry"]].rename(columns=RENAME)


@functools.lru_cache(maxsize=1)
def tippecanoe_command() -> list[str]:
    if shutil.which("tippecanoe"):
        return ["tippecanoe"]
    if os.name == "nt" and shutil.which("wsl"):
        probe = subprocess.run(["wsl", "-e", "tippecanoe", "--version"], capture_output=True)
        if probe.returncode == 0:
            return ["wsl", "-e", "tippecanoe"]
    raise RuntimeError("tippecanoe is not installed (install it in WSL: apt-get install tippecanoe)")


def to_tool_path(p: Path, via_wsl: bool) -> str:
    text = str(p)
    if not via_wsl:
        return text
    match = re.match(r"^([A-Za-z]):[\\/](.*)$", text.replace("\\", "/"))
    if not match:
        return text.replace("\\", "/")
    return f"/mnt/{match.group(1).lower()}/{match.group(2)}"


def write_pmtiles(gdf: gpd.GeoDataFrame, layer: str, out_path: Path, work_dir: Path, maxzoom: int = 13,
                  max_bytes: int = 25 * 1024 * 1024) -> int:
    work_dir.mkdir(parents=True, exist_ok=True)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    geojson = work_dir / f"{layer}.geojson"
    gdf.to_file(geojson, driver="GeoJSON", engine="pyogrio", layer_options={"COORDINATE_PRECISION": 7})
    command = tippecanoe_command()
    via_wsl = command[0] == "wsl"
    run = subprocess.run(
        [*command, "-o", to_tool_path(out_path.resolve(), via_wsl), "-l", layer, f"-z{maxzoom}",
         *TIPPECANOE_OPTIONS, to_tool_path(geojson.resolve(), via_wsl)],
        capture_output=True,
    )
    if run.returncode != 0:
        raise RuntimeError(f"tippecanoe failed: {run.stderr.decode('utf-8', 'replace')[-2000:]}")
    size = out_path.stat().st_size
    if size > max_bytes:
        out_path.unlink()
        raise ValueError(f"{out_path.name} is {size} bytes, above the limit of {max_bytes}")
    return size
