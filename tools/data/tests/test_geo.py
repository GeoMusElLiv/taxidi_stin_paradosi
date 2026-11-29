"""Polygons to PMTiles without simplification at the maximum zoom. Synthetic shapes only."""
import gzip
import math
import random
from pathlib import Path

import geopandas as gpd
import mapbox_vector_tile
import pytest
import shapely
from pmtiles.reader import MmapSource, Reader, all_tiles
from pyproj import Transformer
from shapely.geometry import LineString, Point, Polygon

from taxidi_data.geo import prepare_polygons, split_archive, tippecanoe_command, to_tool_path, write_pmtiles


def _has_tippecanoe() -> bool:
    try:
        tippecanoe_command()
        return True
    except RuntimeError:
        return False


needs_tippecanoe = pytest.mark.skipif(not _has_tippecanoe(), reason="tippecanoe is not available")


def circle(n=2000, lon=23.0, lat=40.0, r=0.2) -> Polygon:
    return Polygon([(lon + r * math.cos(2 * math.pi * i / n), lat + r * math.sin(2 * math.pi * i / n)) for i in range(n)])


def write_shp(tmp_path: Path, geom, crs="EPSG:3395") -> Path:
    path = tmp_path / "poly.shp"
    gpd.GeoDataFrame({"Area": ["Περιοχή Α"], "Subarea": ["Υποπεριοχή Α"], "Island": [None]},
                     geometry=[geom], crs="EPSG:4326").to_crs(crs).to_file(path, encoding="utf-8")
    return path


def test_prepare_keeps_every_vertex(tmp_path):
    gdf = prepare_polygons(write_shp(tmp_path, circle()))
    assert shapely.get_num_coordinates(gdf.geometry.iloc[0]) == 2001
    assert gdf.crs.to_epsg() == 4326 and list(gdf.columns) == ["perioche", "ypoperioche", "nesos", "geometry"]


def test_prepare_repairs_self_touching_ring_without_area_change(tmp_path):
    ring = [(0, 0), (2, 0), (2, 2), (4, 2), (4, 4), (2, 4), (2, 2), (0, 2), (0, 0)]
    shape = Polygon([(23 + x * 0.01, 40 + y * 0.01) for x, y in ring])
    assert not shape.is_valid
    gdf = prepare_polygons(write_shp(tmp_path, shape, crs="EPSG:4326"))
    fixed = gdf.geometry.iloc[0]
    assert fixed.is_valid
    assert abs(fixed.area - shape.area) / shape.area < 1e-12


def test_to_tool_path():
    assert to_tool_path(Path("C:/Users/x/a b.geojson"), via_wsl=True) == "/mnt/c/Users/x/a b.geojson"
    assert to_tool_path(Path("/tmp/a.geojson"), via_wsl=False) == str(Path("/tmp/a.geojson"))


def test_split_archive_round_trip_and_stale_parts(tmp_path):
    archive = tmp_path / "a.pmtiles"
    archive.write_bytes(bytes(range(256)) * 3)
    out = tmp_path / "public" / "a"
    assert split_archive(archive, out, chunk_size=300) == 3
    assert sorted(p.name for p in out.iterdir()) == ["00000.bin", "00001.bin", "00002.bin"]
    assert b"".join(p.read_bytes() for p in sorted(out.iterdir())) == archive.read_bytes()
    archive.write_bytes(b"x" * 10)
    assert split_archive(archive, out, chunk_size=300) == 1
    assert [p.name for p in out.iterdir()] == ["00000.bin"]


def _lonlat(z, x, y, px, py, extent):
    n = 2 ** z
    lon = (x + px / extent) / n * 360 - 180
    lat = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * (y + py / extent) / n))))
    return lon, lat


@needs_tippecanoe
def test_pmtiles_has_no_simplification_at_max_zoom(tmp_path):
    """Every source vertex lies on the boundary drawn at zoom 13, within 0.5 m.

    The grid of 8192 units per tile puts a vertex at most about 0.32 m off its true place near 40°N.
    Simplification at zoom 13 would move vertices up to about 1 m. tippecanoe drops vertices that fall
    exactly on the straight line between their neighbours on that grid; they stay on the boundary.
    """
    shape = circle()
    gdf = gpd.GeoDataFrame({"perioche": ["Περιοχή Α"]}, geometry=[shape], crs="EPSG:4326")
    out = tmp_path / "test.pmtiles"
    write_pmtiles(gdf, "test", out, tmp_path / "geo", maxzoom=13)
    to_metres = Transformer.from_crs(4326, 32634, always_xy=True)
    lines = []
    with open(out, "rb") as handle:
        source = MmapSource(handle)
        compressed = Reader(source).header()["tile_compression"].value == 2
        for (z, x, y), data in all_tiles(source):
            if z != 13:
                continue
            tile = mapbox_vector_tile.decode(gzip.decompress(data) if compressed else data,
                                             default_options={"y_coord_down": True})
            for layer in tile.values():
                for feature in layer["features"]:
                    for part in shapely.get_parts(shapely.geometry.shape(feature["geometry"])):
                        coords = [to_metres.transform(*_lonlat(z, x, y, px, py, layer["extent"]))
                                  for px, py in shapely.get_coordinates(part.boundary)]
                        lines.append(LineString(coords))
    assert lines
    boundary = shapely.union_all(lines)
    for lon, lat in random.Random(1).sample(list(shape.exterior.coords), 200):
        assert boundary.distance(Point(*to_metres.transform(lon, lat))) <= 0.5


@needs_tippecanoe
def test_pmtiles_refuses_tiles_with_lowered_detail(tmp_path):
    """tippecanoe lowers the detail of a tile above its size limit; that would alter the polygons."""
    gdf = gpd.GeoDataFrame({"perioche": ["Περιοχή Α"]}, geometry=[circle()], crs="EPSG:4326")
    with pytest.raises(ValueError, match="detail"):
        write_pmtiles(gdf, "test", tmp_path / "small.pmtiles", tmp_path / "geo", maxzoom=13, max_tile_bytes=60)


@needs_tippecanoe
def test_pmtiles_over_limit_raises(tmp_path):
    gdf = gpd.GeoDataFrame({"perioche": ["Περιοχή Α"]}, geometry=[circle()], crs="EPSG:4326")
    with pytest.raises(ValueError):
        write_pmtiles(gdf, "test", tmp_path / "big.pmtiles", tmp_path / "geo", maxzoom=13, max_bytes=1000)
