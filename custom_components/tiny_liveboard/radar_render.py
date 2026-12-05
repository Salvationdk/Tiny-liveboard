"""Render ODIM HDF5 composite reflectivity into transparent PNG."""
from __future__ import annotations

import io
import math


def render_scan(payload: bytes):
    """Blocking CPU work; call via HA executor. Return PNG and native CRS metadata."""
    import h5py
    import numpy as np
    from PIL import Image

    if len(payload) > 40 * 1024 * 1024:
        raise ValueError("Radar scan exceeds size limit")
    with h5py.File(io.BytesIO(payload), "r") as source:
        where = source["where"].attrs
        projection = where["projdef"]
        if isinstance(projection, bytes):
            projection = projection.decode("ascii")
        selected = None
        for dataset_name in source:
            if not dataset_name.startswith("dataset"):
                continue
            dataset = source[dataset_name]
            for name in dataset:
                if not name.startswith("data"):
                    continue
                group = dataset[name]
                if not isinstance(group, h5py.Group) or "what" not in group or "data" not in group:
                    continue
                attrs = group["what"].attrs
                quantity = attrs.get("quantity")
                if isinstance(quantity, bytes):
                    quantity = quantity.decode("ascii")
                if quantity in ("DBZH", "DBZ"):
                    selected = group
                    break
            if selected is not None:
                break
        if selected is None:
            raise ValueError("No supported reflectivity layer")
        data = selected["data"]
        if data.ndim != 2 or math.prod(data.shape) > 16000000:
            raise ValueError("Unsupported radar dimensions")
        attrs = selected["what"].attrs
        rgba = np.zeros((*data.shape, 4), dtype=np.uint8)
        palette = [(5,(90,180,255,140)),(15,(45,125,240,175)),
                   (25,(30,190,115,190)),(35,(245,220,45,210)),
                   (45,(245,120,30,225)),(55,(220,35,50,235)),
                   (65,(170,45,210,245))]
        for start in range(0, data.shape[0], 128):
            end = min(start + 128, data.shape[0])
            raw = data[start:end]
            values = raw.astype(np.float32) * float(attrs["gain"]) + float(attrs["offset"])
            valid = np.isfinite(values) & (raw != attrs["nodata"]) & (raw != attrs["undetect"])
            block = rgba[start:end]
            for threshold, color in palette:
                block[valid & (values >= threshold)] = color
        corners = {corner: [float(where[corner+"_lon"]), float(where[corner+"_lat"])]
                   for corner in ("LL", "UL", "UR", "LR")}
        if not all(math.isfinite(v) for pair in corners.values() for v in pair):
            raise ValueError("Invalid radar bounds")
        output = io.BytesIO()
        Image.fromarray(rgba, "RGBA").save(output, format="PNG")
        return output.getvalue(), {"projection": projection, "corners": corners,
                                   "width": data.shape[1], "height": data.shape[0],
                                   "quantity": "dBZ", "source": "DMI"}
