"""Native radar projection helpers (run in executor)."""
import math


def project_home(metadata, latitude, longitude):
    from pyproj import CRS, Transformer

    transform = Transformer.from_crs(
        CRS.from_epsg(4326), CRS.from_user_input(metadata["projection"]),
        always_xy=True,
    )
    corners = {key: transform.transform(*point, errcheck=True)
               for key, point in metadata["corners"].items()}
    left = min(point[0] for point in corners.values())
    right = max(point[0] for point in corners.values())
    bottom = min(point[1] for point in corners.values())
    top = max(point[1] for point in corners.values())
    if not all(map(math.isfinite, (left, right, bottom, top))) or right <= left or top <= bottom:
        raise ValueError("Invalid projected radar bounds")
    x, y = transform.transform(longitude, latitude, errcheck=True)
    u, v = (x-left)/(right-left), (top-y)/(top-bottom)
    return {"bounds": [left, bottom, right, top],
            "home": {"x": u, "y": v, "visible": 0 <= u <= 1 and 0 <= v <= 1}}
