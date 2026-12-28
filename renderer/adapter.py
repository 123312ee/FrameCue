"""Cheap header check before allocating a model. Tensor checks remain in weights.attach."""

import json

FORMAT = "framecue-garments/1"


def check_adapter(path):
    problem = "Use the small garments.safetensors file produced by renderer.train."
    if path.suffix != ".safetensors" or not path.is_file():
        raise ValueError(problem)
    size = path.stat().st_size
    if not 16 < size <= 3 * 1024 * 1024:
        raise ValueError(problem)
    with path.open("rb") as stream:
        length = int.from_bytes(stream.read(8), "little")
        if not 0 < length <= 65536 or 8 + length >= size:
            raise ValueError(problem)
        try:
            obj = json.loads(stream.read(length))
        except (ValueError, RecursionError) as exc:
            raise ValueError(problem) from exc
    meta = obj.get("__metadata__") if isinstance(obj, dict) else None
    if not isinstance(meta, dict) or meta.get("format") != FORMAT:
        raise ValueError(problem)
