"""Compile a fixed adult fashion brief from IDs. There is no free-text HTTP field."""

import json
import re
from pathlib import Path

ART = Path(__file__).resolve().parent.parent / "art"
CAMERA = json.loads((ART / "camera.json").read_text("utf-8"))
ACCENTS = {
    row["code"]: row
    for row in json.loads((ART / "accents.json").read_text("utf-8"))
}
BACKS = json.loads((ART / "backs.json").read_text("utf-8"))
STYLES = (
    "phone photo",
    "35mm film photo",
    "cinematic still",
    "fashion editorial",
    "watercolor",
    "monochrome photo",
)
FRAMES = (
    "waist up",
    "full body",
    "knee length shot",
    "close portrait",
    "mid thigh shot",
)
BUILDS = (
    ("balanced proportions", "balanced figure"),
    ("slender frame, long slim legs", "slender frame"),
    ("athletic build, toned legs", "toned shoulders"),
    (
        "slim hourglass figure, full bust, rounded hips, slim legs",
        "slim waist, full bust",
    ),
    ("tall hourglass figure, long slim legs", "tall slender figure"),
    ("compact hourglass figure, rounded hips", "narrow shoulders, full bust"),
    ("dancer posture, long toned legs", "graceful dancer posture"),
    ("athletic hourglass figure, shapely hips", "strong shoulders, slim waist"),
)
MOODS = (
    "gentle smile",
    "calm expression",
    "laughing",
    "focused eyes",
    "composed expression",
)
LIGHT = (
    "daylight",
    "soft window light",
    "blue hour, warm rim light",
    "afternoon sunlight",
    "soft daylight",
    "warm filtered sunlight",
)
ANGLE = ("", "slightly elevated camera", "low camera angle", "overhead camera")
GAZE = (
    "looking at camera",
    "tilted head",
    "looking right",
    "gaze lowered",
    "looking up",
    "looking back",
    "looking left",
)
TORSO = ("", "slightly sideways", "leaning forward", "leaning", "stretching", "turning")
LEGS = (
    "standing",
    "ankles crossed",
    "walking",
    "knees bent",
    "heel lifted",
    "seated",
    "sitting sideways",
    "sitting cross legged",
    "jogging",
    "wide stance",
)
ARMS = (
    "",
    "touching hair",
    "hand in pocket",
    "hand on hip",
    "waving",
    "arms folded",
    "holding",
    "supporting",
    "hands behind back",
    "arm raised",
    "arm extended",
    "hand on knee",
    "hand under chin",
    "touching shoulder",
    "offering",
)
PROPS = (
    "",
    "white mug",
    "clear umbrella",
    "tennis racket",
    "bouquet",
    "book",
    "phone",
    "handbag",
    "camera",
    "water bottle",
    "basketball",
    "paper bag",
    "map",
    "folding fan",
    "suitcase",
    "paper lantern",
    "red apple",
)
SHOES = (
    "",
    "white sneakers",
    "black Mary Janes",
    "ballet flats",
    "pointed heels",
    "kitten heels",
    "brown loafers",
    "ankle boots",
    "tall boots",
    "strappy sandals",
    "canvas shoes",
    "slippers",
    "running shoes",
)
SOCKS = (
    "",
    "black tights",
    "cream tights",
    "graphite tights",
    "brown tights",
    "polka dot tights",
    "lace tights",
    "burgundy tights",
    "white lace socks",
    "gray socks",
    "sport socks",
    "",
)
FABRIC = ("", "tulle", "chiffon", "lace", "organza", "mesh")
PANELS = ("overlay", "sleeves", "side panels", "back panel", "hem", "outer layer")
NEGATIVE = (
    "nudity, exposed breasts, exposed genitals, see through bodice, underwear, "
    "sexual content, child, teenager, distorted face, extra limbs, poor hands, "
    "extra fingers, text, watermark"
)


def phrases(extra=None):
    entries = json.loads((ART / "phrases.json").read_text("utf-8"))
    for kind in ["cuts", "views"]:
        entries[kind] = json.loads((ART / f"{kind}.json").read_text("utf-8"))
    if extra:
        additional = json.loads(extra.read_text("utf-8"))
        if not isinstance(additional, dict):
            raise ValueError("Expected a map of categories")
        for kind, data in additional.items():
            if (
                kind not in entries
                or not isinstance(data, dict)
                or set(entries[kind]).intersection(data)
            ):
                raise ValueError("Ambiguous card ID")
            entries[kind].update(data)
    for kind, data in entries.items():
        for code, value in data.items():
            length = {"pose": 2, "views": 5, "cuts": 3}.get(kind, 1)
            pair = value if length > 1 else [value]
            if (
                not re.fullmatch(r"[A-Za-z0-9_-]{1,42}", code)
                or not isinstance(pair, list)
                or len(pair) != length
                or not all(
                    isinstance(v, str)
                    and len(v) <= 140
                    and v.isprintable()
                    and (v.strip() or (kind == "views" and i == 4 and v == ""))
                    for i, v in enumerate(pair)
                )
            ):
                raise ValueError("Unexpected phrase record")
    return entries


def valid(job, book):
    if type(job) is not dict or set(job) - {"accents"} != {
        "cards",
        "parts",
        "ratio",
        "pass",
        "seed",
        "view",
        "headEdit",
        "adapt",
        "joints",
    }:
        return False
    if "accents" in job:
        choices = job["accents"]
        if type(choices) is not dict or not choices:
            return False
        for key, code in choices.items():
            if type(code) is not str or ACCENTS.get(code, {}).get("kind") != key:
                return False
    p, c = job["parts"], job["cards"]
    if (
        type(p) is not dict
        or set(p) != set(CAMERA["ranges"])
        or not all(
            type(p[k]) is int and 0 <= p[k] < n for k, n in CAMERA["ranges"].items()
        )
    ):
        return False
    if type(c) is not dict or set(c) != {"face", "hair", "outfit", "pose", "scene"}:
        return False
    for k, code in c.items():
        if k == "pose" and code is None:
            continue
        if not isinstance(code, str) or code not in book[k]:
            return False
    if (
        type(job["ratio"]) is not int
        or job["ratio"] not in range(5)
        or type(job["pass"]) is not str
        or job["pass"] not in CAMERA["passes"]
        or type(job["seed"]) is not int
        or not 0 <= job["seed"] < 2**31
        or job["view"] not in ("front", "back", "hidden", "obscured")
        or (
            job["view"] == "obscured"
            and (
                p["frame"] not in (0, 3)
                if re.fullmatch(r"QU\d{3}", c["pose"] or "")
                else p["angle"] != 3 and not re.fullmatch(r"QP\d{3}", c["pose"] or "")
            )
        )
        or type(job["headEdit"]) is not bool
        or type(job["adapt"]) is not bool
    ):
        return False
    pts = job["joints"]
    return pts is None or (
        isinstance(pts, list)
        and len(pts) == 18
        and sum(pt is not None for pt in pts) >= 3
        and all(
            pt is None
            or (
                type(pt) is list
                and len(pt) == 2
                and all(type(x) is int and 0 <= x <= 10000 for x in pt)
            )
            for pt in pts
        )
    )


def manual_pose(p):
    close = p["frame"] == 3
    out = (
        []
        if close
        else [
            LEGS[p["legs"]]
            if p["frame"] == 1
            else "seated"
            if p["legs"] in (5, 6, 7)
            else "",
            TORSO[p["torso"]],
        ]
    )
    arms = [p["left"], p["right"]]
    holding = sum(i in (6, 7, 14) for i in arms)
    paired = {
        0: "arms hanging loosely",
        1: "both hands on hair",
        2: "hands in pockets",
        3: "hands on hips",
        4: "waving both hands",
        5: "arms folded",
        8: "hands behind back",
        9: "both arms raised",
        10: "both arms extended",
        11: "hands on knees",
        12: "both hands under chin",
        13: "hands touching shoulders",
    }
    for idx in arms:
        if close and idx not in (1, 4, 12, 13):
            continue
        if idx == 11 and p["frame"] in (0, 4):
            out.append(
                "both forearms lowered" if arms[0] == arms[1] else "forearm lowered"
            )
            continue
        if arms[0] == arms[1] and idx in paired:
            out.append(paired[idx])
            break
        if idx in (6, 7, 14):
            if p["prop"]:
                verb = (
                    "cradling"
                    if holding == 2
                    else "offering"
                    if idx == 14
                    else "holding"
                )
                out.append(
                    verb
                    + " "
                    + PROPS[p["prop"]]
                    + (" with both hands" if holding == 2 else "")
                )
        else:
            out.append(
                "hand behind back" if idx == 8 and arms.count(8) == 1 else ARMS[idx]
            )
    return ", ".join(dict.fromkeys(filter(bool, out)))


def material(p, close):
    if not (p["fabric"] or p["panel"] or p["cover"]):
        return ""
    cover = p["cover"] or (2 if p["panel"] else 1)
    fabric = FABRIC[p["fabric"] or (5 if cover == 3 else 2)]
    panel = p["panel"] or (2 if cover == 2 else 0)
    # Keep the textile and the base coverage when this specific panel is outside
    # the crop. A waist-up shot can still show side waist panels.
    if close and (panel == 4 or (panel == 2 and p["frame"] == 3)):
        panel = 0
    if cover == 1:
        return f"fully lined {fabric} {PANELS[panel]}"
    # Transparent effects are confined to non-intimate panels; the base remains opaque.
    if cover == 2:
        return f"opaque base, {fabric} {PANELS[panel]}"
    return f"opaque coverage, sheer {fabric} {PANELS[panel]}"


REAR = [
    "balanced proportions",
    "slender shoulders",
    "athletic shoulders",
    "slim waist",
    "tall silhouette",
    "petite frame",
    "dancer posture",
    "strong shoulders",
]
MIDDLE = [
    "balanced figure",
    "slender frame",
    "athletic figure",
    "soft hourglass figure",
    "tall hourglass figure",
    "petite hourglass figure",
    "dancer posture",
    "athletic hourglass figure",
]


def build_line(p, rear):
    i, frame = p["build"], p["frame"]
    if frame == 3:
        return ""
    if rear:
        tail = (
            ", rounded hips, slim legs"
            if i in (3, 4, 5, 7)
            else ", long legs"
            if i in (1, 6)
            else ", balanced legs"
        )
        return REAR[i] + (tail if frame == 1 else "")
    if frame in (2, 4):
        return MIDDLE[i] + (", full bust" if i in (3, 4, 5, 7) else "")
    return BUILDS[i][int(frame != 1)]


def outfit_line(book, code, p, rear):
    cropped = p["frame"] in (0, 3)
    changed = bool(p["fabric"] or p["panel"] or p["cover"])
    text = book["outfit"][code]
    variants = book["cuts"].get(code)
    if variants:
        if cropped:
            text = variants[2 if changed else 1]
        elif changed:
            text = variants[0]
    if rear:
        if code in BACKS:
            return BACKS[code][int(cropped)]
        text = re.sub(
            r"\b(?:deep[- ]?)?(?:V[- ]?neck(?:line)?|sweetheart(?: neckline)?|cowl|front|plunging|bustier|scoop(?:ed)?|square[- ]neck(?:line)?)\b",
            "",
            text,
            flags=re.I,
        )
        text = re.sub(r"\b(?:with|and|over)\s*$", "", text, flags=re.I)
        text = re.sub(r"\s+", " ", text).strip(" ,")
        text = "back of " + text
    return text


def movement(book, c, p, job):
    code = c["pose"]
    rear = job["view"] == "back"
    if not code:
        return manual_pose(p), "" if rear or job["view"] == "obscured" else GAZE[p["head"]]
    variants = book["views"].get(code)
    if variants:
        index = (0, 3, 1, 4, 1)[p["frame"]]
        pose = variants[index]
        gaze = GAZE[p["head"]] if job["headEdit"] else variants[2]
    else:
        pose = book["pose"][code][int(p["frame"] == 3)]
        gaze = GAZE[p["head"]] if job["headEdit"] else ""
    if rear:
        return "rear view" + (", " + pose if pose else ""), ""
    if job["view"] == "obscured":
        return pose, ""
    return pose, gaze


def segments(slots, tokenizer):
    """Keep every requested detail. Split only on semantic breaks, never inside a phrase."""

    def render(keys):
        text = ", ".join(v for k, v in slots.items() if v and k in keys)
        return text, len(
            tokenizer(text, verbose=False, add_special_tokens=False).input_ids
        )

    text, n = render(slots)
    if n <= 75:
        return text, [text], [n]
    # Each segment conditions the same single image. Repeat the subject, crop and
    # garment so that a second CLIP window doesn't introduce a second model.
    shared = {"style", "frame", "subject", "outfit"}
    first = shared | {"face", "hair", "body", "mood", "pose", "gaze", "accessory"}
    second = shared | {
        "fabric", "hosiery", "shoes", "pose", "scene", "light", "angle",
        "furniture", "prop",
    }
    # Keep room for unusually long compound poses.
    if render(first)[1] > 75:
        first.discard("pose")
    if render(second)[1] > 75 and "pose" in first:
        second.discard("pose")
    chunks = [render(k) for k in (first, second)]
    if any(n > 75 for _, n in chunks):
        chunks = []
        keys = shared.copy()
        for k in slots:
            if k in shared or not slots[k]:
                continue
            if render(keys | {k})[1] > 75:
                chunks.append(render(keys))
                keys = shared.copy()
            keys.add(k)
        chunks.append(render(keys))
    if len(chunks) > 3 or any(n > 75 for _, n in chunks):
        raise ValueError("Unsupported caption length")
    return text, [t for t, _ in chunks], [n for _, n in chunks]


def accent(job, key, *, close=False):
    code = job.get("accents", {}).get(key)
    row = ACCENTS.get(code)
    if not row or ((close or job["parts"]["frame"] == 3) and row.get("hideClose")):
        return ""
    return row["cue"]


def portrait_prompt(job, book):
    p, c = job["parts"], job["cards"]
    _, gaze = movement(book, c, p, job)
    terms = [
        STYLES[p["style"]],
        "headshot of a 22 year old adult East Asian woman",
        book["face"][c["face"]],
        book["hair"][c["hair"]],
        MOODS[p["mood"]],
        gaze,
        "natural skin texture, sharply focused eyes",
        accent(job, "accessory", close=True),
        accent(job, "light") or LIGHT[p["light"]],
    ]
    return ", ".join(filter(bool, terms))


def dressed(book, code, p, rear):
    text = outfit_line(book, code, p, rear)
    # Keep the original flat-lay training caption stable. For the full front
    # view in look 007, assign the color separately to the jacket and trousers.
    if code == "W09" and text == book["outfit"][code]:
        text = "teal green blazer, white blouse, matching teal trousers"
    # CLIP often reads standalone pigment and fruit names as accessories.
    for name, color in {
        "pomegranate": "deep red",
        "marigold": "golden yellow",
        "persimmon": "bright orange",
        "graphite": "charcoal gray",
        "burgundy": "dark red",
        "dark cherry": "cherry red",
        "coral ": "coral pink ",
        "vermilion": "red orange",
    }.items():
        text = text.replace(name, color)
    text = re.sub(r"\b(red|blue|pink|yellow|orange|gray) \1\b", r"\1", text)
    return "wearing " + text


def prompt(job, book, tokenizer):
    if not valid(job, book):
        raise ValueError("Unknown option or invalid parameter")
    p, c = job["parts"], job["cards"]
    mode = CAMERA["passes"][job["pass"]]
    w, h = mode["sizes"][job["ratio"]]
    full = p["frame"] == 1
    rear = job["view"] == "back"
    obscured = job["view"] == "obscured"
    # Shoulder turns expose the back of the garment even when she looks at the camera.
    rear_cut = rear or p["torso"] == 5
    pose, gaze = movement(book, c, p, job)
    legwear = (
        SOCKS[p["hosiery"]]
        if full or (p["frame"] == 2 and 0 < p["hosiery"] < 8)
        else ""
    )
    if 8 <= p["hosiery"] <= 10 and p["shoes"] == 8:
        legwear = ""
    slots = {
        "style": STYLES[p["style"]],
        "frame": FRAMES[p["frame"]],
        "subject": "adult East Asian woman aged 22",
        "face": "" if rear or obscured else book["face"][c["face"]],
        "hair": book["hair"][c["hair"]],
        "mood": MOODS[p["mood"]] if job["view"] == "front" else "",
        "body": build_line(p, rear),
        "accessory": accent(job, "accessory"),
        "outfit": dressed(book, c["outfit"], p, rear_cut),
        "fabric": material(p, p["frame"] in (0, 3)),
        "hosiery": legwear,
        "shoes": SHOES[p["shoes"]] if full else "",
        "pose": pose,
        "gaze": gaze,
        "scene": book["scene"][c["scene"]],
        "furniture": accent(job, "furniture"),
        "prop": accent(job, "prop"),
        "light": accent(job, "light") or LIGHT[p["light"]],
        "angle": ANGLE[p["angle"]],
    }
    text, chunks, lengths = segments(slots, tokenizer)
    negative = NEGATIVE + ("" if p["style"] == 4 else ", cartoon, illustration")
    return {
        "text": text,
        "segments": chunks,
        "lengths": lengths,
        "negative": negative,
        "tokens": sum(lengths),
        "omitted": [],
        "width": w,
        "height": h,
        "steps": mode["steps"],
    }
