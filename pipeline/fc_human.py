"""Fit a MakeHuman hm08 adult and MHCLO meshes to FrameCue's 53-joint rig.

Pure NumPy. Positions and morph deltas are in metres in MakeHuman axes, Y up,
+Z forward and +X on the model's left. The mesh starts in the source A pose.
The caller bakes its chosen T pose before export. No file is fetched here.
"""

from __future__ import annotations

from dataclasses import dataclass, field
import json
from pathlib import Path
import re

import numpy as np

SOURCE = Path(__file__).resolve().parent / "srcfiles"
PARENTS = {"Hips": None, "Spine": "Hips", "Chest": "Spine", "Neck": "Chest", "Head": "Neck"}
_BONES = {
    "pelvis": "Hips", "spine_01": "Spine", "spine_03": "Chest",
    "neck_01": "Neck", "head": "Head",
}
_EYES = {"joint-l-eye": "LeftEye", "joint-r-eye": "RightEye"}
for _side, _s in (("Left", "l"), ("Right", "r")):
    PARENTS[_side + "Eye"] = "Head"
    for _src, _dest, _parent in (
        ("clavicle", "Shoulder", "Chest"),
        ("upperarm", "UpperArm", _side + "Shoulder"),
        ("lowerarm", "LowerArm", _side + "UpperArm"),
        ("hand", "Hand", _side + "LowerArm"),
        ("thigh", "UpperLeg", "Hips"),
        ("calf", "LowerLeg", _side + "UpperLeg"),
        ("foot", "Foot", _side + "LowerLeg"),
        ("ball", "Toes", _side + "Foot"),
    ):
        PARENTS[_side + _dest] = _parent
        _BONES[f"{_src}_{_s}"] = _side + _dest
    for _finger in ("Thumb", "Index", "Middle", "Ring", "Little"):
        _parent = _side + "Hand"
        for _digit in range(1, 4):
            _dest = _side + _finger + str(_digit)
            _src = "pinky" if _finger == "Little" else _finger.lower()
            _BONES[f"{_src}_0{_digit}_{_s}"] = _dest
            PARENTS[_dest] = _parent
            _parent = _dest
NAMES = tuple(PARENTS)
JOINT = {name: i for i, name in enumerate(NAMES)}
_MORPHS = {
    "BlinkLeft": "eye-left-closure.target.gz",
    "BlinkRight": "eye-right-closure.target.gz",
    "Smile": "mouth-corner-puller.target.gz",
}


@dataclass
class Mesh:
    """Faces use zero-based indices. OBJ UVs have their origin at bottom left."""

    v: np.ndarray
    uv: np.ndarray
    f: np.ndarray
    ft: np.ndarray
    w: np.ndarray
    groups: np.ndarray
    hide: set[int] = field(default_factory=set)
    morphs: dict[str, np.ndarray] = field(default_factory=dict)
    q: np.ndarray | None = None
    qt: np.ndarray | None = None
    material: Path | None = None
    obj: Path | None = None
    refs: np.ndarray | None = None
    bary: np.ndarray | None = None


@dataclass
class Human:
    """Keep helper vertices for fitting. Only body.f references visible faces."""

    body: Mesh
    points: np.ndarray
    weights: np.ndarray
    joints: np.ndarray
    groups: dict[str, np.ndarray]
    morphs: dict[str, np.ndarray]
    unit: float
    joint_cubes: dict[str, str]

    def update_joints(self):
        """Call after editing the positions of the invisible joint cubes."""
        for bone, cube in self.joint_cubes.items():
            self.joints[JOINT[bone]] = self.points[self.groups[cube]].mean(axis=0)


def _unit_weights(arr):
    arr = np.maximum(arr, 0)
    totals = arr.sum(axis=1, keepdims=True)
    if not np.all(np.isfinite(totals) & (totals > 1e-12)):
        raise ValueError("Missing, nonfinite or nonpositive skin weight")
    return arr / totals


def top4(weights):
    """Return uint16 JOINTS_0 and float32 WEIGHTS_0 in stable descending order."""
    ids = np.argsort(-weights, axis=1, kind="stable")[:, :4]
    chosen = np.take_along_axis(weights, ids, axis=1)
    return ids.astype(np.uint16), _unit_weights(chosen).astype(np.float32)


def _index(token, size):
    n = int(token)
    i = n - 1 if n > 0 else n + size
    if not 0 <= i < size:
        raise ValueError(f"OBJ index {n} outside current array of {size}")
    return i


def _obj(path, *, base=False):
    # Preserve vertex numbering even when a UV seam references a vertex twice.
    # Return optional quad topology as well as triangulated faces.
    v, uv, faces, fuv, groups, quad, quv = [], [], [], [], [], [], []
    group, named = "default", {}
    all_quads = True
    for line in Path(path).read_text(encoding="utf-8-sig", errors="replace").splitlines():
        fields = line.partition("#")[0].split()
        if not fields:
            continue
        key, rest = fields[0], fields[1:]
        if key == "v":
            v.append(tuple(map(float, rest[:3])))
        elif key == "vt":
            uv.append(tuple(map(float, rest[:2])))
        elif key in ("g", "o"):
            group = rest[0] if rest else "default"
        elif key == "f":
            vs, ts = [], []
            for corner in rest:
                idx = corner.split("/")
                vs.append(_index(idx[0], len(v)))
                ts.append(_index(idx[1], len(uv)) if len(idx) > 1 and idx[1] else -1)
            if len(vs) < 3:
                raise ValueError(f"Degenerate face in {path}")
            if base:
                named.setdefault(group, set()).update(vs)
                if group != "body":
                    continue
            if len(vs) == 4:
                quad.append(vs)
                quv.append(ts)
            else:
                all_quads = False
            for j in range(1, len(vs) - 1):
                faces.append((vs[0], vs[j], vs[j + 1]))
                fuv.append((ts[0], ts[j], ts[j + 1]))
                groups.append(group)
    if not v or not faces or not np.isfinite(v).all() or not np.isfinite(uv).all():
        raise ValueError(f"Missing or invalid geometry in {path}")
    uv = np.asarray(uv, dtype=float).reshape(-1, 2)
    groups = np.asarray(groups)
    ft = np.asarray(fuv, np.int32)
    if (ft < 0).any():
        if len(uv) or (ft >= 0).any():
            raise ValueError(f"Partially missing texture coordinates in {path}")
        # An entirely untextured asset can be fitted. Signal this explicitly.
        ft = np.empty((0, 3), np.int32)
    mesh = Mesh(
        np.asarray(v, float), uv, np.asarray(faces, np.int32), ft,
        np.empty((0, len(NAMES))), groups,
        q=np.asarray(quad, np.int32) if all_quads else None,
        qt=np.asarray(quv, np.int32) if all_quads and len(uv) else None,
        obj=Path(path),
    )
    return mesh, {name: np.asarray(sorted(ids), np.int32) for name, ids in named.items()}


def target_delta(path, count=19158, *, unit=0.1):
    """Expand a sparse MakeHuman .target / .target.gz into XYZ displacements."""
    table = np.loadtxt(path, dtype=np.float64, ndmin=2)
    if not table.size:
        return np.zeros((count, 3))
    if table.shape[1] != 4 or not np.isfinite(table).all():
        raise ValueError(f"Invalid morph table {path}")
    ids = table[:, 0].astype(np.int64)
    if (ids != table[:, 0]).any() or ids.min() < 0 or ids.max() >= count:
        raise ValueError(f"Invalid morph vertex in {path}")
    d = np.zeros((count, 3))
    np.add.at(d, ids, table[:, 1:] * unit)
    return d


def _skin(src, groups, n):
    rig = json.loads((src / "rig.game_engine.json").read_text())
    weights = json.loads((src / "weights.game_engine.json").read_text())["weights"]
    if set(rig) != set(weights) or set(rig) != set(_BONES) | {"Root", "spine_02"}:
        raise ValueError("Expected the 53-bone MPFB game_engine rig")
    cubes = {dest: rig[name]["head"]["cube_name"] for name, dest in _BONES.items()}
    cubes.update({dest: cube for cube, dest in _EYES.items()})
    w = np.zeros((n, len(NAMES)))
    for name, pairs in weights.items():
        if not pairs:
            continue
        data = np.asarray(pairs)
        idx = data[:, 0].astype(np.int64)
        if idx.min() < 0 or idx.max() >= n or (data[:, 0] != idx).any():
            raise ValueError(f"Invalid skin index for {name}")
        if name == "spine_02":
            # The dropped spine segment lies between the two retained heads.
            w[idx, JOINT["Spine"]] += 0.5 * data[:, 1]
            w[idx, JOINT["Chest"]] += 0.5 * data[:, 1]
        else:
            dest = "Hips" if name == "Root" else _BONES[name]
            w[idx, JOINT[dest]] += data[:, 1]
    for cube, name in _EYES.items():
        ids = groups[cube.replace("joint-", "helper-")]
        w[ids] = 0
        w[ids, JOINT[name]] = 1
    return cubes, _unit_weights(w)


def load_human(src=SOURCE, *, height=None, extra_targets=None):
    """Return the adult Asian female hm08 in the source A pose with soles at Y=0.

    height is the desired hair-free stature in metres. Extra targets, if any,
    are a mapping of filenames to scalar weights and use the same hm08 indices.
    All body vertex/skin arrays are views of the full arrays on the returned human.
    """
    src = Path(src)
    body, group = _obj(src / "base.obj", base=True)
    points, ids = body.v, group["body"]
    n = len(points)
    if n != 19158 or len(ids) != 13380 or not np.array_equal(ids, np.arange(len(ids))):
        raise ValueError("Expected the hm08 mesh with stable raw body vertex numbers")
    for key, factor in {"asian-female-young.target": 1.0, **(extra_targets or {})}.items():
        points += target_delta(src / key, n, unit=float(factor))
    if not np.isfinite(points).all():
        raise ValueError("Nonfinite character morph")
    points[:, 1] -= points[ids, 1].min()
    unit = 0.1 if height is None else float(height) / points[ids, 1].max()
    if not np.isfinite(unit) or unit <= 0:
        raise ValueError("Invalid height")
    points *= unit
    cubes, w = _skin(src, group, n)
    morphs = {name: target_delta(src / target, n, unit=unit) for name, target in _MORPHS.items()}
    end = len(ids)
    body.v, body.w = points[:end], w[:end]
    body.morphs = {name: delta[:end] for name, delta in morphs.items()}
    body.material = src / "skins/young_asian_female/young_asian_female.mhmat"
    h = Human(body, points, w, np.zeros((len(NAMES), 3)), group, morphs, unit, cubes)
    h.update_joints()
    return h



def _read_clothing(path, count):
    info, refs, weights, offsets, hidden = {}, [], [], [], set()
    section = None
    for line in Path(path).read_text(encoding="utf-8-sig", errors="replace").splitlines():
        l = line.partition("#")[0].strip()
        if not l:
            continue
        items = l.split()
        key = items[0].lower()
        if key in ("obj_file", "material", "basemesh", "name"):
            info[key] = " ".join(items[1:]).replace("\\", "/")
        elif key in ("x_scale", "y_scale", "z_scale"):
            a, b, denom = int(items[1]), int(items[2]), float(items[3])
            if not 0 <= min(a, b) <= max(a, b) < count or not np.isfinite(denom) or denom <= 0:
                raise ValueError(f"Invalid scale reference {line}")
            info[key] = (a, b, denom)
        elif key in ("verts", "delete_verts"):
            section = key
        elif section == "verts" and key.isdigit():
            if len(items) == 1:
                refs.append([int(key)] * 3)
                weights.append([1.0, 0.0, 0.0])
                offsets.append([0.0] * 3)
            elif len(items) >= 9:
                refs.append(list(map(int, items[:3])))
                weights.append(list(map(float, items[3:6])))
                offsets.append(list(map(float, items[6:9])))
            else:
                raise ValueError(f"Invalid MHCLO map in {path}: {line}")
        elif section == "delete_verts" and key[0].isdigit():
            if not re.fullmatch(r"\d+(?:\s*-\s*\d+)?(?:\s+\d+(?:\s*-\s*\d+)?)*", l):
                raise ValueError(f"Invalid vertex deletion list in {path}: {line}")
            for begin, final in re.findall(r"(\d+)(?:\s*-\s*(\d+))?", l):
                a, b = int(begin), int(final or begin)
                if not 0 <= a <= b < count:
                    raise ValueError(f"Invalid delete range in {path}: {a}–{b}")
                hidden.update(range(a, b + 1))
    if info.get("basemesh", "hm08").lower() != "hm08":
        raise ValueError(f"{path} requires a different MakeHuman mesh")
    refs, w, offsets = np.asarray(refs, np.int32), np.asarray(weights), np.asarray(offsets)
    if not refs.size or refs.min() < 0 or refs.max() >= count:
        raise ValueError(f"Invalid or missing MHCLO vertex indices in {path}")
    if not np.isfinite(w).all() or not np.isfinite(offsets).all() or (w.sum(1) <= 0).any():
        raise ValueError(f"Invalid MHCLO interpolation data in {path}")
    # Signed barycentric coordinates are valid. Renormalize rounding drift
    # so translating the base mesh translates every garment by the same vector.
    w /= w.sum(axis=1, keepdims=True)
    return info, refs, w, offsets, hidden


def fit_asset(h, path, *, obj=None, rigid=None):
    """Fit a local .mhclo file, including directly mapped vertices and hides.

    The model is in the A pose. Pass rigid='Head' for an entirely rigid asset
    or rigid='eyes' to split at the midline. Eyeballs attached exclusively to
    eye helpers inherit the correct eye bones automatically.
    """
    path = Path(path)
    info, refs, bary, offsets, hidden = _read_clothing(path, len(h.points))
    if obj is None:
        ref = info.get("obj_file", path.with_suffix(".obj").name)
        obj = (path.parent / ref).resolve()
        if not obj.is_relative_to(path.parent.resolve()) or obj.suffix.lower() != ".obj":
            raise ValueError("Supply an explicit local obj= path for an external reference")
    mesh, _ = _obj(obj)
    if len(mesh.v) != len(refs):
        raise ValueError(f"Mismatched vertex counts for {path}: MHCLO {len(refs)}, OBJ {len(mesh.v)}")
    scale = np.full(3, h.unit)
    for axis, code in enumerate("xyz"):
        scale_ref = info.get(code + "_scale")
        if scale_ref is not None:
            a, b, denom = scale_ref
            scale[axis] = abs(h.points[a, axis] - h.points[b, axis]) / denom

    def gather(values):
        return np.einsum("ij,ijk->ik", bary, values[refs])

    mesh.v = gather(h.points) + scale * offsets
    if rigid is not None:
        mesh.w = np.zeros((len(mesh.v), len(NAMES)))
        if rigid == "eyes":
            ix = np.where(mesh.v[:, 0] > 0, JOINT["LeftEye"], JOINT["RightEye"])
            mesh.w[np.arange(len(ix)), ix] = 1
        else:
            mesh.w[:, JOINT[rigid]] = 1
    else:
        # Signed combinations of nearby vertices can extrapolate a weight.
        # Clamp transferred weights, never the geometric barycentric factors.
        mesh.w = _unit_weights(gather(h.weights))
    mesh.refs, mesh.bary = refs, bary
    mesh.hide = {idx for idx in hidden if idx < len(h.body.v)}
    mesh.morphs = {name: gather(delta) for name, delta in h.morphs.items()}
    if info.get("material"):
        mesh.material = (path.parent / info["material"]).resolve()
    return mesh

