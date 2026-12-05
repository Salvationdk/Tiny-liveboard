"""Native radar projection helpers (run in executor)."""
import math
from functools import lru_cache
from .radar_geography import OUTLINES


def project_home(metadata, latitude, longitude):
    return _project_cached(metadata["projection"], tuple(sorted((k, tuple(v)) for k, v in metadata["corners"].items())), latitude, longitude)


@lru_cache(maxsize=8)
def _project_cached(projection, corners_key, latitude, longitude):
    from pyproj import CRS, Transformer

    transform = Transformer.from_crs(
        CRS.from_epsg(4326), CRS.from_user_input(projection),
        always_xy=True,
    )
    corners = {key: transform.transform(*point, errcheck=True)
               for key, point in corners_key}
    left = min(point[0] for point in corners.values())
    right = max(point[0] for point in corners.values())
    bottom = min(point[1] for point in corners.values())
    top = max(point[1] for point in corners.values())
    if not all(map(math.isfinite, (left, right, bottom, top))) or right <= left or top <= bottom:
        raise ValueError("Invalid projected radar bounds")
    x, y = transform.transform(longitude, latitude, errcheck=True)
    u, v = (x-left)/(right-left), (top-y)/(top-bottom)
    def point(lon, lat):
        px, py = transform.transform(lon, lat)
        if not math.isfinite(px) or not math.isfinite(py):
            return None
        return [(px-left)/(right-left), (top-py)/(top-bottom)]
    grid = [[point(lon, lat/10) for lat in range(500, 611, 2)] for lon in range(0, 25)]
    grid += [[point(lon/10, lat) for lon in range(0, 241, 2)] for lat in range(50, 62)]
    cities = [{"name": name, "point": point(lon, lat)} for name, lon, lat in (
        ("København", 12.5683, 55.6761), ("Aarhus", 10.2039, 56.1629),
        ("Odense", 10.4024, 55.4038), ("Aalborg", 9.9217, 57.0488),
        ("Esbjerg", 8.4519, 55.4765), ("Kalundborg", 11.088, 55.68),
        ("Hamborg", 9.9937, 53.5511), ("Malmö", 13.0038, 55.605),
        ("Göteborg", 11.9746, 57.7089), ("Oslo", 10.7522, 59.9139))]
    outlines = [[point(*p) for p in line] for line in OUTLINES]
    return {"outlines": [line for line in outlines if all(p is not None for p in line)], "grid": [line for line in grid if all(p is not None for p in line)], "cities": [city for city in cities if city["point"] is not None], "bounds": [left, bottom, right, top],
            "home": {"x": u, "y": v, "visible": 0 <= u <= 1 and 0 <= v <= 1}}


def project_lightning(metadata, observations):
    from pyproj import Transformer
    transform = Transformer.from_crs("EPSG:4326", metadata["projection"], always_xy=True)
    left, bottom, right, top = metadata["bounds"]
    result = []
    for row in observations:
        x, y = transform.transform(row["lon"], row["lat"])
        u, v = (x-left)/(right-left), (top-y)/(top-bottom)
        if 0 <= u <= 1 and 0 <= v <= 1:
            result.append({"x": u, "y": v, "observed": row["observed"]})
    return result
