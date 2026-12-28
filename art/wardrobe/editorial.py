"""Build the N01–N48 garment flats and the prompt fragments. All inputs are local."""
from __future__ import annotations

import argparse
import json
import math
import re
import subprocess
from pathlib import Path
from xml.sax.saxutils import escape

from atelier import (
    COLS, GOLD, H, INK, IVORY, PALE, SILVER, W, Cloth, Flat, buckle, charm,
    daisy, descriptions, eyelet, group, notions, oval, pair, path, pen, repeat,
    ribbon, star, translate,
)

HERE = Path(__file__).resolve().parent
ROWS = ("深V晚宴", "肩带与背结", "绣花与纱袖", "都市短装", "居家轻装", "海岸泳装")
THIN = re.compile(r"\b(mesh|lace|chiffon|tulle|organza|voile|gauze|sheer|transparent|translucent)\b", re.I)
LOWER = re.compile(
    r"\b(hips|pelvis|hem|pants|shorts|skirt|jeans|trousers|waist|legs|boots|socks|shoes)\b"
    r"|裤|腰|臀|下摆|裙摆|鞋|裆部|袜", re.I
)
MATERIAL = re.compile(
    r"\b(silk|cotton|wool|linen|knit|felt|denim|mesh|satin|tulle|organza|gauze|lace|"
    r"velvet|chiffon|crepe|brocade|sateen|jersey|opaque|lined)\b"
    r"|雪纺|蕾丝|针织|薄纱|欧根纱|丝绒|缎面|棉布|里衬|内衬", re.I
)
REAR = re.compile(
    r"\b(front|sweetheart|plunging|bustier|cowl|v-neck(?:line)?)\b|深V|前襟|前领|胸前", re.I
)
DANGLING = re.compile(r"\b(with|and|over|under|of|the|at|in|beneath|on|from|above|to|a|an)\s*(?:,|$)")


def require(valid, key, note):
    if not valid:
        raise ValueError(f"{key}: {note}")


def check_record(row):
    card = row["card"]
    code, full = row["id"], row["phrase"]
    cut, top, top_cut = row["cuts"]
    back, upper_back = row["backs"]
    require(card["shape"] in {"short", "pants", "dress"}, code, "invalid preview shape")
    require(card["neck"] in {"crew", "wrap", "halter", "wide", "stand"}, code, "bad neckline")
    require(card["sleeve"] in {"bare", "short", "long"}, code, "bad sleeve")
    require(1 <= len(card["contexts"]) <= 8, code, "wrong number of tags")
    for key in ("swatch", "lower"):
        require(re.fullmatch("#[0-9a-f]{6}", card[key]), code, key)
    for sample, limit in zip([full, cut, top, top_cut, back, upper_back], [12, 10, 10, 10, 12, 10]):
        require(0 < len(sample.split()) <= limit, code, sample)
        require(sample.isascii() and sample.isprintable() and len(sample) <= 140, code, sample)
        require(not DANGLING.search(sample), code, "incomplete phrase " + sample)
    for sample in [full, cut, top, top_cut, back, upper_back, card["en"], card["upperEn"], card["keywords"]]:
        if THIN.search(sample):
            require(re.search(r"\b(lined|opaque)\b", sample), code, "missing lining " + sample)
    for sample in [top, top_cut, upper_back, card["upperEn"], card["upperZh"]]:
        require(not LOWER.search(sample), code, "crop contains lower garments " + sample)
    for sample in [back, upper_back, card["backZh"], card["backEn"]]:
        require(not REAR.search(sample), code, "rear view contains frontal details " + sample)
    for sample in [cut, top_cut, card["cutZh"], card["cutEn"], back, upper_back]:
        require(not MATERIAL.search(sample), code, "fabric leaked into cut " + sample)


def catalog():
    lines = [
        line.strip()
        for line in (HERE / "editorial-looks.txt").read_text(encoding="utf-8").splitlines()
        if line.strip() and not line.startswith("#")
    ]
    require(len(lines) == COLS * len(ROWS) * 4, "index", "expected four lines per garment")
    rows = []
    for i, (header, zh, en, cues) in enumerate(zip(*[iter(lines)] * 4)):
        description, tags, keywords = header.split("|")
        code, title, color, lower, neck, sleeve, shape = description.split()
        require(code == f"N{i + 1:02}", code, "unexpected number or order")
        card = dict(
            code=code, kind="outfit", name=title, group=ROWS[i // COLS],
            base={"short": 3, "dress": 1, "pants": 0}[shape], swatch="#" + color,
            lower="#" + (color if lower == "-" else lower), shape=shape, neck=neck, sleeve=sleeve,
            **descriptions(zh), **descriptions(en, True), keywords=keywords, contexts=tags.split(),
            file="editorial.webp", index=i, cols=COLS, rows=len(ROWS), aspect=W / H,
        )
        full, cropped, rear, rear_top = cues.split("|")

        def style(text, include_material):
            line = re.sub(r"\{([^{}]+)\}", r"\1" if include_material else "", text)
            require(not re.search(r"[{}]", line), code, "unclosed material tag")
            return " ".join(line.split())

        row = dict(
            id=code,
            card=card,
            phrase=style(full, True),
            cuts=[style(full, False), style(cropped, True), style(cropped, False)],
            backs=[rear, rear_top],
        )
        check_record(row)
        rows.append(row)

    for key in ("code", "zh", "en", "name", "cutZh", "cutEn", "backZh", "backEn"):
        require(len({x["card"][key] for x in rows}) == len(rows), key, "duplicate text")
    return rows


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--out", type=Path, required=True, help="destination for generated files")
    mode = cli.add_mutually_exclusive_group()
    mode.add_argument("--metadata", action="store_true", help="validate the prompt data only")
    mode.add_argument("--preview", action="store_true", help="omit the production atlas")
    opts = cli.parse_args()
    root = opts.out.resolve()
    root.mkdir(parents=True, exist_ok=True)
    rows = catalog()
    (root / "capsule.json").write_text(json.dumps(rows, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Checked {len(rows)} garments and {len(rows) * 6} renderer fragments.")
    if not opts.metadata:
        render(root, [row["card"] for row in rows], opts.preview)


# All paths are measured from the center grain. The neck starts near y=40,
# underarm at 120, waist at 185. The atlas fits each finished garment separately.
PEARL = "url(#pearl)"
WHITE = "#fbf4df"
BONE = "#efe2c4"
MIDNIGHT = "#192031"


def edging(d, color=WHITE, width=3.5):
    return pen(d, INK, width + 1.6, .52) + pen(d, color, width, 1)


def beads(points, radius=2.4, color=PEARL):
    return "".join(charm(x, y, radius, color) for x, y in points)


def strand(x1, y1, x2, y2, count, bow=0, size=2.5, color=PEARL):
    """A strand can curve while the individual beads keep a circular section."""
    return beads(
        [
            (
                round(x1 + (x2 - x1) * i / count, 2),
                round(y1 + (y2 - y1) * i / count + math.sin(i * math.pi / count) * bow, 2),
            )
            for i in range(count + 1)
        ],
        size,
        color,
    )


def floret(x, y, color=WHITE, scale=1, tilt=0):
    petals = "".join(
        group(
            path("M0 0Q-13-5-7-16Q-2-22 0-18Q6-23 9-17Q14-7 0 0Z", color, INK, .6)
            + pen("M0-2Q-5-10 1-16", PALE, 1.5, .75)
            + pen("M1-2L5-12", INK, .9, .26),
            f"rotate({i * 72})",
        )
        for i in range(5)
    )
    return translate(petals + charm(0, 0, 3.8), x, y, scale, tilt)


def trims():
    """Repeat units drawn in garment coordinates so patterns survive path edits."""
    return "".join(
        [
            repeat(
                "hazel", (20, 20),
                path("M0 0H10V20H0Z M0 10H20V20H0Z", WHITE, opacity=.55)
                + path("M0 10H10V20H0Z", WHITE, opacity=.48)
                + pen("M3 0V20M0 14H20", PALE, 1, .6),
            ),
            repeat(
                "rosecheck", (32, 32),
                pen("M9 0V32M0 9H32", "#8b485f", 8, .8)
                + pen("M20 0V32M0 20H32", IVORY, 3.3, .93)
                + pen("M25 0V32M0 25H32", "#623d57", 1.2, .84),
            ),
            repeat("chalk", (10, 30), pen("M4 0V30", WHITE, 1.8, .87)),
            repeat(
                "sprig", (48, 52),
                floret(10, 13, IVORY, .42)
                + floret(35, 38, "#f7d9a6", .49, 28)
                + path("M15 31Q7 36 6 22Q17 23 15 31M33 26Q32 13 42 10Q43 21 33 26", "#245f58"),
            ),
            repeat(
                "island", (54, 58),
                floret(20, 24, "#e94925", .94, -12)
                + path("M31 45Q37 25 53 38Q47 48 31 45M5 46Q7 55 21 54Q21 41 5 46", "#296451")
                + pen("M33 45L48 39M7 46L19 53", WHITE, .9, .79),
            ),
            repeat(
                "moon", (20, 20),
                path("M13 3C-2 8 7 24 17 14C10 17 6 7 13 3", BONE)
                + star(16, 6, .39, PEARL),
            ),
            repeat(
                "ice", (25, 43),
                pen("M-28 48L3-5M-3 48L28-5M22 48L53-5", PALE, 5, .6)
                + pen("M-18 48L13-5M7 48L38-5", "#5b718c", 1.8, .69),
            ),
        ]
    )


NECK = {
    "v": "Q-55 95-62 52L-31 39L0 119L31 39L62 52Q55 95 68 120",
    "tailored": "Q-61 94-68 57L-28 42L0 128L28 42L68 57Q61 94 68 120",
    "slip": "Q-43 96-41 79Q0 101 41 79Q43 96 68 120",
    "twin": "Q-45 108-38 79L0 123L38 79Q45 108 68 120",
    "square": "Q-54 98-60 49L-40 41L-35 90Q0 96 35 90L40 41L60 49Q54 98 68 120",
    "scoop": "Q-51 101-54 49L-31 40C-34 119 34 119 31 40L54 49Q51 101 68 120",
    "high": "L-70 57L-23 43Q0 62 23 43L70 57L68 120",
    "sweet": "Q-62 73-34 77Q-16 76 0 96Q16 76 34 77Q62 73 68 120",
    "boat": "L-68 56L-43 46Q0 78 43 46L68 56L68 120",
    "strapless": "L-66 91Q0 86 66 91L68 120",
    "halter": "Q-36 95-23 42Q0 53 23 42Q36 95 68 120",
    "lowhalter": "Q-45 85-28 40L-16 40L0 118L16 40H28Q45 85 68 120",
    "asymmetric": "Q-51 92-59 47L-34 41C-21 69 20 84 64 89L68 120",
    "open": "Q-54 105-57 53L-39 47C-33 189 33 189 39 47L57 53Q54 105 68 120",
    "cross": "L-71 55L-24 40L15 120L29 41L70 57L68 120",
    "yoke": "Q-49 97-45 54L-22 42Q0 68 22 42L45 54Q49 97 68 120",
}


class Pattern(Flat):
    """Use the Atelier color, clipping and seam tools, with new cuts for this series."""

    def __init__(self, card):
        self.n, self.key = card["index"] + 1, card["code"]
        gloss = self.n in (1, 4, 5, 6, 7, 10, 11, 14, 16, 18, 19, 21, 24, 30, 33, 34, 35, 37, 39)
        self.t = Cloth(self.key + "top", card["swatch"], gloss)
        self.b = Cloth(self.key + "lower", card["lower"], gloss)
        self.defs = [self.t.defs, self.b.defs]
        self.top_cut = self.bottom_cut = ""

    def fill(self, d, color, opacity=.93):
        return path(d, color, opacity=opacity)

    def body(self, neck, length=188, width=55, motif="", stitch=True, darts=True, finish=""):
        # The lower edge may be a separate panel, a straight seam or a pointed scarf.
        t = self.t
        outline = NECK.get(neck, neck)
        edge = finish or f"Q0 {length + 8}-{width} {length}"
        d = (
            "M-68 120" + outline +
            f"Q65 147 {width} {length}" + edge + "Q-65 147-68 120Z"
        )
        self.top_cut = d
        s = t.piece(d, motif, .79)
        crease = pair(
            self.fill("M-67 105Q-63 172-30 212Q-55 172-67 105", INK, .15)
            + pen("M-53 111Q-47 164-31 185", PALE, 4.5, .17)
            + pen("M-68 136L-47 147", t.deep, 1.4, .25)
        )
        if darts:
            crease += pair(
                pen("M-46 90Q-24 143-25 196", t.deep, 1.4, .62)
                + pen("M-45 90Q-22 143-23 196", t.pale, 1.15, .88)
            )
        if stitch:
            crease += t.stitch(f"M-{width} {length - 6} Q0 {length + 2} {width} {length - 6}")
        return s + self.within(d, crease)

    def strap(self, left=-41, height=79, width=5, start=-43, cloth=None, double=False):
        t = cloth or self.t
        s = t.pipe(f"M{left} {height + 3}L{start} 43Q{start + 3} 33 {start + 6} 43L{left+9} {height + 6}", width)
        if double:
            s += translate(s, 9, 1)
        return pair(s)

    def waistband(self, y=187, width=56, depth=14, color=None):
        t = self.b
        d = f"M-{width} {y}Q0 {y+7} {width} {y}l2 {depth}Q0 {y+depth+7}-{width+2} {y+depth}Z"
        return path(d, color or t.paint, t.deep, 1.5) + pen(
            f"M-{width-1} {y+3}Q0 {y+10} {width-1} {y+3}", PALE, 1.3, .5
        )

    def skirt(self, height, width, *, motif="", style="bell", pleats=5, path_d="", trim=True):
        b = self.b
        bend = {"bell": 16, "swing": 19, "pencil": 5, "trumpet": 12, "column": 7, "flare": 10}[style]
        left, right = {
            "bell": (f"Q-72 218-{width} {height}", f"Q72 218 55 185"),
            "swing": (f"C-86 221-{width-39} {height-78}-{width} {height}",
                      f"C{width-39} {height-78} 86 221 55 185"),
            "pencil": (f"C-79 229-78 259-{width} {height}", "C78 259 79 229 55 185"),
            "trumpet": (
                f"C-84 232-58 298-62 333Q-64 381-{width} {height}",
                "Q64 381 62 333C58 298 84 232 55 185",
            ),
            "column": (f"C-77 224-72 251-{width} {height}", "C72 251 77 224 55 185"),
            "flare": (f"Q-91 242-{width} {height}", "Q91 242 55 185"),
        }[style]
        d = path_d or f"M-55 185{left}Q0 {height+bend} {width} {height}{right}Q0 194-55 185Z"
        self.bottom_cut = d
        s = b.piece(d, motif, .84)
        detail = ""
        start, end = (321 if style == "trumpet" else 187), height + bend + 14
        for i in range(pleats):
            at = (i + .5) / pleats - .5
            x1, x2 = round(at * 105), round(at * width * 2)
            dy = 13 if i % 2 else 38
            detail += path(
                f"M{x1} {start}Q{x1} {start+dy} {x2} {end}h-11Q{x1-4} {start+dy} {x1} {start}",
                INK, opacity=.15,
            )
            mid = (3 * x1 + x2) / 4
            detail += path(
                f"M{x1} {start}Q{x1+1} {start+dy} {x2+1} {end}l5 0"
                f"Q{x1+2} {start+dy} {x1} {start}Z", b.pale, opacity=.66,
            )
            detail += pen(
                f"M{mid} {(start+end)/2}Q{(x2+mid)/2} {end-24} {x2+1} {end}",
                PALE, .95, .34,
            )
        if trim and not path_d:
            detail += b.stitch(f"M-{width} {height-6}Q0 {height+bend-6} {width} {height-6}")
        return s + self.within(d, detail)

    def pants(self, height=289, width=82, motif="", style="short", pockets=True):
        b = self.b
        long = height > 360
        gap = 12 if long else 7
        if long:
            flare = 56 if style == "kick" else 83
            w = 64 if style == "taper" else 87
            contour = f"C81 231 {flare} 304 {w} 351L{width} {height}"
            crotch = f"Q{gap+2} 311 0 254"
        else:
            contour = f"Q76 216 {width} {height}"
            crotch = "L0 256"
        half = f"M0 189L55 185{contour}Q{width*.6} {height+7} {gap} {height}{crotch}Z"
        self.bottom_cut = half
        art = b.piece(half, motif, .84)
        marks = b.stitch(f"M{gap} {height-6}Q{width*.6} {height+1} {width} {height-6}")
        marks += pen(f"M38 202L{width*.59:.1f} {height}", b.pale, 3, .83)
        marks += path(f"M28 201L{width*.59:.1f} {height}L{width*.48:.1f} {height}Z", INK, opacity=.11)
        if pockets:
            marks += b.pipe("M30 195Q40 225 67 230", 3)
        return pair(art + self.within(half, marks)) + self.waistband(185)

    def sleeve(self, shape, motif="", *, translucent=False, cloth=None, trim=None):
        t = cloth or self.t
        cut, seam = {
            "cap": ("M-56 54Q-94 47-100 100L-66 121Q-54 94-56 54Z", "M-98 95L-65 115"),
            "tee": ("M-62 53Q-95 57-105 131L-70 145L-55 102Z", "M-104 125L-69 139"),
            "flutter": (
                "M-60 53Q-93 42-126 119Q-111 133-97 124Q-87 142-65 134L-50 82Z",
                "M-122 115Q-108 129-95 119Q-82 137-64 127",
            ),
            "long": (
                "M-62 53C-95 60-90 99-107 166L-132 272L-103 279Q-78 194-56 119Z",
                "M-130 262L-101 269",
            ),
            "bell": (
                "M-61 53C-94 56-95 121-107 167Q-115 221-154 263Q-127 288-82 284Q-79 199-64 118Z",
                "M-148 258Q-119 282-82 278",
            ),
            "lowbell": (
                "M-62 97Q-93 103-109 171L-152 248Q-148 271-85 265L-59 120Z",
                "M-150 242Q-129 266-85 259",
            ),
            "loose": (
                "M-61 53Q-87 45-111 151L-144 252Q-125 266-92 267L-58 120Z",
                "M-141 241Q-122 254-90 255",
            ),
            "puff": (
                "M-60 91C-103 74-121 114-93 155L-66 161Q-48 131-60 91Z",
                "M-96 148L-64 155",
            ),
            "elbow": ("M-60 53Q-91 53-110 171L-79 178L-56 116Z", "M-109 165L-76 173"),
        }[shape]
        detail = (
            pen("M-74 65Q-91 94-90 126M-94 142L-117 225", PALE, 3, .38)
            + pen("M-84 142Q-119 217-130 292M-80 139L-100 278", t.deep, 1.8, .28)
        )
        return pair(
            t.piece(cut, motif, .9, .44 if translucent else 1)
            + self.within(cut, detail)
            + edging(seam, trim or t.pale, 3.2)
        )

    def swim(self, high=185):
        b = self.b
        d = (
            f"M-55 {high}Q0 {high+8} 55 {high}Q65 213 70 244"
            "Q25 253 19 291Q0 299-19 291Q-25 253-70 244Q-65 213-55 " + str(high) + "Z"
        )
        self.bottom_cut = d
        return b.piece(d) + pair(b.stitch("M-69 238Q-20 248-13 290"))

    def make(self):
        return (
            self.evening, self.bows, self.layers, self.shorts, self.lounge, self.coast
        )[(self.n - 1) // COLS]()

    def evening(self):
        n, t, b = self.n, self.t, self.b
        if n == 1:
            s = self.skirt(433, 119, style="trumpet", pleats=9) + self.body("v", stitch=False)
            s += path("M-12 91Q0 86 12 91L0 121Z", t.deep, t.deep, .6)
            s += edging("M-31 39L0 119L31 39", GOLD, 4.4)
            rays = "".join(
                pen(f"M-58 219Q{-57+i*2} 249 {x} {y}", GOLD, 2.4 - i*.08, .96)
                + charm(x, y, 2.4, GOLD)
                for i, (x, y) in enumerate([
                    (-57, 328), (-45, 331), (-32, 326), (-16, 315),
                    (4, 298), (21, 277), (37, 252), (44, 235),
                ])
            )
            return s + self.within(self.bottom_cut, rays) + floret(-56, 219, GOLD, .6, 9)
        if n == 2:
            s = self.skirt(417, 81, style="column", pleats=3)
            s += self.strap(-38) + self.body("twin", stitch=False)
            s += t.pipe("M-38 79L0 123L38 79", 4.8)
            s += path("M-55 182Q4 197 59 206L63 216Q2 207-55 188Z", t.pale, t.deep, 1.3)
            s += t.piece("M59 207Q112 260 96 350L119 397L89 388L79 408Q60 366 70 318Q61 248 52 209Z")
            s += pen("M60 211Q91 267 81 342L93 384", t.pale, 4.3)
            return s + buckle(57, 208, 23, 16, SILVER)
        if n == 3:
            s = self.skirt(430, 127, style="swing", pleats=8)
            s += self.within(self.bottom_cut, pair(
                path("M-40 211L-103 447H-71L-32 211Z", INK, opacity=.21)
                + pen("M-31 212L-71 446M-12 216L-25 441", PALE, 4, .96)
            ))
            s += self.body("tailored", 210, 65, finish="L15 222L0 209L-15 222L-65 210")
            lapel = "M-28 41L-53 51L-33 69L-57 60L1 135L-5 106Z"
            s += pair(path(lapel, MIDNIGHT, INK, 1.6) + pen("M-45 59L-25 75L-9 112", "#687179", 1.7))
            s += pair(beads([(-15, y) for y in (139, 166, 193)], 4.6, GOLD))
            return s + pair(edging("M-51 175L-29 182", MIDNIGHT))
        if n == 4:
            skirt = "M-55 185Q-94 234-99 429Q6 410 92 323Q89 251 55 185Z"
            s = self.skirt(421, 98, style="bell", path_d=skirt, pleats=4)
            s += self.body("lowhalter", stitch=False, darts=False)
            s += pair(t.pipe("M-23 42Q-19 31-11 36L0 42", 8))
            s += pair(edging("M-16 40L0 118", "#a9e2da", 5.7))
            s += pair(pen("M-14 43L1 120", t.deep, 1.3, .95, "2 4"))
            s += ribbon(0, 38, t.paint, .7, 3)
            s += b.piece("M-53 178Q-87 243-94 318Q30 303 83 248L54 184Z", shadow=False)
            s += pen("M-94 316Q26 302 81 243", "#94cfc9", 3.4)
            s += "".join(
                pen(f"M-52 181Q-11 {153+i*16} {x} {140+17*i}", t.pale, 2.5, .59)
                for i, x in enumerate((56, 58, 54, 52, 57, 64))
            )
            return s + ribbon(-51, 180, t.paint, .64, 25)
        if n == 5:
            tail = "M-57 50C-91 79-78 217-129 389Q-104 399-75 410L-39 189Z"
            s = pair(
                t.piece(tail) + pen("M-72 81Q-75 251-109 377", t.pale, 4.8, .52)
                + pen("M-60 76L-81 373", t.deep, 2.4, .28)
            )
            s += self.skirt(430, 82, style="column", pleats=0)
            s += self.sleeve("flutter", trim=GOLD) + self.body("v", stitch=False)
            s += pair(b.stitch("M-25 181Q-51 250-43 427"))
            s += edging("M-31 39L0 119L31 39", t.pale, 3)
            leaf = "M-66 93Q-92 61-57 43Q-37 73-66 93Z"
            return s + path(leaf, SILVER, INK, 1.2) + pen("M-65 90L-58 49M-63 74L-73 65M-62 69L-52 62")
        if n == 6:
            s = self.skirt(305, 104, style="bell")
            s += self.body("Q-54 105-65 51L-47 42L0 110L47 42L65 51Q54 105 68 120",
                           motif="gleam")
            s += pair(strand(-47, 42, 0, 110, 14, 0, 2.5, PEARL))
            for row in range(2):
                y = 211 + row * 52
                w = 73 + row * 18
                edge = f"M-{w} {y}Q-{w*.5} {y+32} 0 {y+11}Q{w*.5} {y+32} {w} {y}"
                s += edging(edge, GOLD, 5)
                for j in range(-10, 11):
                    x = j*w/10
                    start = y + 11 + 12*math.sin(abs(j)*.314) - abs(j)
                    end = start + 24 + 9*(j % 2) + 3*row
                    s += pen(f"M{x} {start}V{end}", GOLD, 1.7, .95)
                    s += oval(x, end, 2.1, 3.6, PEARL, t.deep, .85)
            return s
        if n == 7:
            s = self.skirt(430, 89, style="column", pleats=0)
            s += path("M0 270L-29 434Q0 439 29 434Z", b.deep, INK, 1)
            s += pair(pen("M0 270L-29 428", b.pale, 2.7, .88))
            s += self.body("Q-34 87-24 43H-11L-28 86L0 141L28 86L11 43H24Q34 87 68 120")
            s += path("M-21 101Q0 116 21 101L0 141Z", t.deep, INK, .85)
            s += edging("M-11 43L-28 86L0 141L28 86L11 43", SILVER, 4)
            s += t.piece("M-25 31Q0 38 25 31L25 49Q0 55-25 49Z", shadow=False)
            return s + strand(-21, 41, 21, 41, 7, 2, 2.55, SILVER)
        s = self.pants(438, 108, style="kick", pockets=False)
        s += self.sleeve("cap") + self.body("cross", stitch=False)
        sash = "M34 43Q13 97-57 173L-51 195Q9 146 48 46Z"
        s += t.piece(sash, shadow=False) + pen("M37 45Q9 113-51 181", t.pale, 2.8)
        s += self.waistband(179, 54, 17) + buckle(-37, 190, 22, 20)
        return s + pair(pen("M-29 209L-61 419", t.deep, 1.7, .55))

    def bows(self):
        n, t = self.n, self.t
        if n == 9:
            s = self.skirt(360, 95, style="flare", pleats=4)
            s += self.strap(-42, 92, 4) + self.body("strapless")
            sleeve = "M-44 89Q-71 86-111 123Q-97 160-57 145L-46 114Z"
            s += pair(t.piece(sleeve) + pen("M-52 94Q-68 110-104 123", t.pale, 3.4))
            s += t.piece("M-48 92Q0 118 48 92L66 103Q0 148-66 103Z", shadow=False)
            ruffle = ("M-55 192Q-8 248 85 273Q105 318 65 303Q54 329 26 301Q-9 310-14 279"
                      "Q-52 281-48 250Q-90 245-55 192Z")
            s += t.piece(ruffle)
            return s + pen("M-52 197Q-8 253 80 275M-46 252L-39 216M-16 279L-8 240M25 299L34 258M63 301L71 272", t.pale, 3)
        if n == 10:
            s = self.skirt(417, 138, style="swing", pleats=8)
            s += self.body("Q-54 93-60 47L-37 41L-34 144Q0 152 34 144L37 41L60 47Q54 93 68 120")
            s += pair(path("M1 91C12 176-56 220-39 345L-22 326L-6 347C-31 219 32 178 7 89Z", WHITE, "#938473", 1.5))
            s += pair(pen("M-4 129Q-2 176-24 261", "#bbab99", 2.1, .7))
            return s + ribbon(0, 91, WHITE, 2.35, -4)
        if n == 11:
            s = self.skirt(343, 68, style="pencil", pleats=0)
            s += self.body("asymmetric", stitch=False)
            s += pair(t.stitch("M-24 185Q-48 244-38 331"))
            for tilt, color in [(-59, t.color), (-10, t.paint), (38, t.pale)]:
                s += translate(
                    path("M0 1C-39-25-18-60 4-67Q32-24 0 1", color, t.deep, 1.8)
                    + pen("M0-4Q-6-24 4-58", PALE, 2.6, .7),
                    -42, 80, 1, tilt,
                )
            return s + charm(-41, 78, 5, PEARL)
        if n == 12:
            s = self.skirt(306, 106, style="bell", pleats=4)
            s += self.strap(-39, 84, 3.5, -49, double=True)
            s += self.body("Q-50 102-40 78L-21 85L-14 164Q0 174 14 164L21 85L40 78Q50 102 68 120")
            return s + ribbon(0, 98, MIDNIGHT, 1.05, -7) + ribbon(0, 146, MIDNIGHT, 1.1, 5)
        if n == 13:
            s = self.skirt(347, 130, motif="hazel", style="swing", pleats=7)
            s += self.strap(-44, 92, 5)
            s += self.sleeve("puff", "hazel", trim="#603724") + self.body("strapless", motif="hazel")
            s += edging("M-65 93Q0 89 65 93", "#744329", 6.5)
            return s + self.within(self.bottom_cut, pen(
                "M-130 324Q0 345 130 324M-130 337Q0 358 130 337", "#633e2c", 5, .97
            ))
        if n == 14:
            s = self.skirt(384, 108, style="bell", motif="ice", pleats=3)
            s += self.strap(-41, 80, 4) + self.body("slip")
            def draped_chain(offset, color):
                chain = []
                for i in range(20):
                    u = i / 19
                    x = -43 - 19*u - (25 + offset)*math.sin(u*math.pi)
                    y = 50 + 59*u + (19 + offset)*math.sin(u*math.pi*.95)
                    chain.append((x, y))
                return beads(chain, 2.25, color)
            s += pair(draped_chain(0, SILVER) + draped_chain(10, PEARL))
            return s + edging("M-41 79Q0 101 41 79", SILVER, 4)
        if n == 15:
            s = self.skirt(432, 88, style="column", pleats=4)
            s += pair(t.pipe("M-46 117L-51 43Q-50 36-46 40L50 129", 5.2))
            s += self.body("Q-48 118-42 96L0 163L42 96Q48 118 68 120", stitch=False)
            s += pair(path("M0 157C-14 217-79 265-62 349L-47 331L-21 353Q-37 286 7 168Z", BONE, "#837564", 1.7))
            s += pair(pen("M-4 170Q-61 275-42 332", IVORY, 5, .91))
            return s + ribbon(0, 158, BONE, 2.1, 5)
        s = self.skirt(365, 136, style="swing", pleats=11, motif="pearls")
        s += self.body("Q-36 79-24 41H-7C-86 198 86 198 7 41H24Q36 79 68 120",
                       motif="pearls", stitch=False)
        s += edging("M-7 41C-86 198 86 198 7 41", BONE, 4)
        return s + ribbon(0, 41, WHITE, 1.22) + self.waistband(179, 55, 12, IVORY)

    def layers(self):
        n, t = self.n, self.t
        if n == 17:
            s = self.skirt(338, 70, style="pencil", pleats=0)
            s += self.sleeve("bell", "lace", translucent=True, trim=WHITE)
            s += self.body("square", stitch=False, darts=False)
            s += edging("M-40 41L-35 90Q0 96 35 90L40 41", WHITE, 3.3)
            return s + pair(edging("M-48 98C-60 178-4 168-45 266L-43 335", WHITE, 3))
        if n == 18:
            hem = "M-55 185Q-82 229-96 295" + "q16 31 32 0"*6 + "Q82 229 55 185Z"
            s = self.skirt(304, 96, style="flare", path_d=hem, pleats=4)
            wing = (
                t.piece("M-58 52Q-105 38-115 125C-63 121-54 97-58 52Z", opacity=.49)
                + t.piece("M-58 52Q-54 119-111 135Q-116 100-58 52Z", opacity=.43)
                + pen("M-65 58Q-95 69-106 111", WHITE, 3, .94)
            )
            s += pair(wing) + self.body("boat")
            s += strand(-43, 47, 43, 47, 15, 16, 2.6)
            s += pen("M52 78C55 120-19 120-30 172", WHITE, 3.3)
            for i, (x, y) in enumerate([(52, 76), (44, 104), (18, 121), (-11, 137), (-27, 160)]):
                s += floret(x, y, WHITE, [.59, .82, .7, .8, .5][i], i*9)
            return s
        if n == 19:
            s = self.skirt(432, 112, style="bell", pleats=5)
            s += self.strap(-42, 79, 4) + self.body("slip", stitch=False)
            s += pair(strand(-43, 40, -42, 79, 7, 1, 2.7, SILVER))
            outer = "M-51 176C-102 249-89 359-134 422Q-58 447 96 427Q-32 343-51 176Z"
            s += t.piece(outer, "gleam", .98, .71)
            s += pen("M-44 187Q-27 337 91 424", SILVER, 2.1)
            return s + star(-51, 183, 1.8, PEARL)
        if n == 20:
            s = self.skirt(375, 116, style="flare", pleats=8) + self.body("scoop")
            border = "M-51 77Q-113 83-138 171Q-107 170-93 189Q-88 156-43 111Z"
            s += pair(
                t.piece(border, opacity=.55)
                + translate(t.piece(border, opacity=.57), -5, -9, .9)
                + pen("M-58 85Q-108 122-107 167M-49 87Q-84 118-92 146", WHITE, 2.5)
            )
            return s + self.waistband(183, 55, 9, GOLD) + buckle(0, 190, 20, 12)
        if n == 21:
            s = self.skirt(432, 135, style="trumpet", pleats=8)
            s += t.piece("M-63 328Q-63 361-106 390Q0 414 106 390Q63 361 63 328Z", "lace", .93, .8)
            s += edging("M-106 390Q0 414 106 390", BONE, 4)
            s += self.body("sweet", stitch=False)
            wing = "M-52 130Q-91 128-107 114Q-94 49-53 47L-16 37L-13 60Q-45 75-52 130Z"
            s += pair(t.piece(wing, "lace", .82, .62) + pen("M-11 57Q-45 78-52 130", GOLD, 2.4))
            s += strand(-21, 36, 21, 36, 7, 14)
            for i, (x, y) in enumerate([(39, 69), (47, 87), (41, 104), (39, 128),
                                        (48, 147), (42, 173), (53, 197), (55, 221)]):
                s += floret(x, y, IVORY, .48 + (i % 3)*.13, i*10)
            return s
        if n == 22:
            s = self.skirt(311, 86, style="flare", pleats=2)
            s += self.sleeve("bell", "net", translucent=True, trim=SILVER) + self.body("high")
            s += t.piece("M-25 33Q0 39 25 33V50Q0 61-25 50Z")
            s += edging("M17 49L-41 146V187", SILVER, 2.4)
            for i in range(5):
                s += star(12 - i*11, 62 + i*18, .9, SILVER)
            return s + pair(t.stitch("M-56 254L-62 306"))
        if n == 23:
            s = self.skirt(364, 68, style="pencil", pleats=3)
            sleeve = (
                t.piece("M-61 53Q-96 48-99 111L-65 103Z")
                + t.piece("M-61 53Q-90 50-110 87Q-77 92-67 106Z", shadow=False)
            )
            s += pair(sleeve) + self.body("high")
            s += t.piece("M-25 29Q0 35 25 29V50Q0 60-25 50Z")
            frill = "M-55 182Q-78 204-94 219Q-69 240-57 225Q-22 251 0 233Q36 268 58 247Q82 261 93 242L55 181Z"
            s += t.piece(frill, "lace", .88, .69)
            return s + edging("M-54 183Q0 199 54 183", t.pale, 3.1)
        s = self.pants(424, 100, pockets=False)
        s += self.sleeve("lowbell", "net", translucent=True)
        s += self.body("strapless") + self.waistband(184, 54, 12)
        s += path("M-65 94Q0 88 65 94V114Q0 108-65 114Z", "url(#moon)", opacity=.95)
        s += pair(path("M-146 232L-88 250V266Q-131 264-152 249Z", "url(#moon)"))
        return s + pair(path("M-100 401L-13 405V425H-100Z", "url(#moon)"))

    def shorts(self):
        n, t, b = self.n, self.t, self.b
        if n == 25:
            s = self.pants(276, 80, pockets=False)
            s += self.body("halter", 159, 56, "rib", darts=False)
            s += pair(edging("M-18 55Q-22 94-51 109Q-54 134-34 161", IVORY, 4))
            s += pair(edging("M-51 190Q-48 230-76 267", MIDNIGHT, 4))
            return s + edging("M0 188V245", MIDNIGHT, 5) + buckle(0, 203, 7, 12, SILVER)
        if n == 26:
            s = self.pants(289, 88, pockets=False)
            s += self.skirt(285, 96, style="bell", pleats=10)
            s += self.waistband(184, 55, 13) + path("M37 182H48L50 209H38Z", t.paint, INK, 1)
            s += self.body("asymmetric", 171, 53, stitch=False, darts=False)
            s += eyelet(-43, 64, 12)
            s += oval(-43, 64, 9, 9, "#f5f3ee")
            for j in range(4):
                s += pen(f"M-53 {144+j*6}Q0 {110+j*14} 46 {114+j*15}", t.pale, 2, .68)
            return s
        if n == 27:
            s = self.skirt(302, 90, style="flare", pleats=0, motif="rosecheck")
            s += self.body("square", 183, 54, finish="L15 197L0 181L-15 197L-54 183")
            s += pair(path("M-58 48L-40 40L-37 93L-60 78Z", PALE, t.deep, 1.4))
            s += pen("M0 94V184", t.deep, 1.2)
            return s + beads([(0, y) for y in (105, 127, 149, 171)], 4.2, "#69213c")
        if n == 28:
            s = self.pants(285, 87)
            pocket = "M-79 222L-48 219L-47 259L-76 262Z"
            s += pair(
                b.piece(pocket, shadow=False) + path("M-80 221L-47 217L-46 233L-78 236Z", b.pale, b.deep, 1.2)
                + charm(-62, 230, 2.4, SILVER)
            )
            s += self.sleeve("tee") + self.body("cross", 167, 55, darts=False)
            s += path("M29 41Q22 111-54 144L-56 166Q12 154 48 47Z", t.paint, t.deep, 1.1)
            return s + buckle(-46, 152, 22, 15, SILVER)
        if n == 29:
            s = self.skirt(300, 91, style="flare", pleats=0)
            marks = ""
            for x in range(-95, 105, 14):
                marks += path(f"M{x+32} 187L{x} 315H{x+6}Z", INK, opacity=.26)
                marks += pen(f"M{x+32} 187L{x} 315", PALE, 1.8)
            s += self.within(self.bottom_cut, marks)
            s += self.sleeve("long") + self.body("high", 173, 52, "rib")
            s += t.piece("M-24 26Q0 32 24 26V48Q0 56-24 48Z")
            s += pair(translate(oval(0, 0, 8, 24, "#f6f4ef", t.deep, 2), -69, 86, 1, 34))
            s += edging("M24 49L-29 165", t.pale, 3)
            return s + buckle(1, 98, 20, 7, SILVER) + buckle(-11, 126, 20, 7, SILVER)
        if n == 30:
            s = self.pants(282, 82, pockets=False)
            s += pair(beads([(-42, y) for y in (230, 247, 264)], 4.2, GOLD))
            s += self.body("square", 170, 53)
            s += pair("".join(pen(f"M-55 {y}L-40 {y+4}", t.pale, 2.5, .83) for y in (54, 61, 68, 75)))
            edge = "M-53 168Q-81 180-90 214Q-68 231-49 214Q-32 233-12 216Q13 231 30 212Q60 233 90 214Q81 180 53 168Z"
            s += t.piece(edge)
            return s + pen("M-48 171L-50 214M-9 175L-12 216M23 176L30 212", t.pale, 3)
        if n == 31:
            s = self.skirt(295, 82, style="pencil", pleats=0)
            s += edging("M-68 223Q-7 310 80 286", t.color, 5)
            s += self.body("yoke", 165, 54, "rib")
            s += t.piece("M-24 29Q0 34 24 29V46Q0 54-24 46Z")
            s += pen("M0 34V129", IVORY, 4.7, .98) + buckle(0, 51, 6, 16, SILVER)
            return s + pair(edging("M-46 56Q-50 97-68 120", WHITE, 3.5))
        s = self.pants(294, 85, pockets=False)
        s += b.piece("M-53 190L54 190L77 250L-81 285Z")
        s += b.piece("M54 191L81 293L-76 251L-54 191Z")
        s += edging("M-76 249L81 292", t.pale, 3.1)
        s += self.body("halter", 148, 54, "sprig", stitch=False, darts=False, finish="L0 202L-54 148")
        return s + ribbon(0, 41, t.paint, .86, -8)

    def lounge(self):
        n, t, b = self.n, self.t, self.b
        if n == 33:
            s = self.pants(414, 86, "chalk", pockets=False)
            s += ribbon(0, 193, WHITE, .67)
            s += self.strap(-38, 79, 4) + self.body("twin", 168, 61, darts=False)
            s += pair(buckle(-40, 56, 9, 6, SILVER))
            s += edging("M-38 79L0 123L38 79", IVORY, 9)
            for i in range(6):
                s += pair(daisy(-40 + 6*i, 88 + i*7, WHITE, .37))
            return s
        if n == 34:
            s = self.pants(301, 89, pockets=False)
            s += pair(edging("M-86 289Q-56 298-10 290", IVORY, 4))
            s += self.sleeve("long", "pearls") + self.body("cross", 216, 70, "pearls", darts=False)
            collar = "M-26 37L-53 56L-45 66L-57 78L3 131L-7 96Z"
            s += pair(path(collar, b.paint, IVORY, 2.8))
            s += pair(path("M-125 248L-101 255L-106 280L-135 271Z", b.paint, WHITE, 2))
            return s + beads([(0, y) for y in (148, 173, 198)], 3.7, PEARL)
        if n == 35:
            s = self.skirt(372, 92, style="bell")
            deep = "Q-61 93-60 59L-35 66Q0 108 35 66L60 59Q61 93 68 120"
            s += path("M-68 120" + deep + "L55 191H-55Z", b.paint, b.deep, 1.8)
            s += self.sleeve("loose", trim=b.color)
            s += pair(t.piece("M-65 53L-26 37L4 167L-30 361L-102 350Q-85 211-57 188Z"))
            s += pair(path("M-65 53L-31 36L8 159L-25 170Z", t.paint, b.color, 2.8))
            s += self.waistband(173, 64, 26, t.paint) + ribbon(48, 189, t.paint, 1.1, -21)
            vine = (
                pen("M18 204Q5 282 44 343", b.color, 2.2)
                + "".join(
                    translate(path("M0 0Q-9-20 19-26Q24-8 0 0Z", b.color), x, y, .83, a)
                    for x, y, a in [(16, 242, 7), (17, 267, -67), (21, 293, 11), (31, 318, -55), (40, 338, 11)]
                )
            )
            return s + vine + pair(translate(vine, -52, 168, .34, 44))
        if n == 36:
            s = self.pants(300, 89, "rib", pockets=False)
            s += ribbon(0, 192, IVORY, .8) + self.sleeve("elbow", "rib")
            s += pair(ribbon(-96, 169, IVORY, .68, 14))
            s += self.body("boat", 165, 55, "rib")
            scallops = "M-89 300" + "q8.2 16 16.4 0"*5
            s += pair(
                path(scallops + "L-8 290H-86Z", b.paint)
                + pen(scallops, b.deep, 1.45, .89)
                + pen("M-85 289H-9", b.pale, 2.1)
            )
            lace_edge = (
                "M-43 46Q-43 61-32 52Q-30 67-20 55Q-16 70-7 58Q0 72 7 58"
                "Q16 70 20 55Q30 67 32 52Q43 61 43 46"
            )
            return s + edging(lace_edge, IVORY, 3)
        if n == 37:
            s = self.skirt(310, 104, style="bell", pleats=5)
            s += pair(
                path("M-93 304L-54 225L-54 312Z", t.pale, t.deep, 1.4)
                + pen("M-83 299L-57 243", IVORY, 2.2, .9)
            )
            s += self.strap(-38, 81, 7)
            s += self.body("twin", stitch=False)
            for i in range(3):
                s += pair(daisy(-41 + 2*i, 47 + 13*i, IVORY, .49, -8))
            s += edging("M-64 144Q-35 155 0 137Q35 155 64 144", t.pale, 6)
            return s + ribbon(0, 138, t.paint, .64)
        if n == 38:
            s = self.pants(422, 48, style="taper")
            s += pair(b.pipe("M-47 416H-13", 11))
            s += self.strap(-37, 79, 4, -31) + path(
                "M-59 112L-40 79Q0 128 40 79L59 112L57 189H-57Z", IVORY, t.deep, 1.8
            )
            s += self.sleeve("loose", "rib")
            s += pair(t.piece("M-69 57L-34 41L-9 180Q-26 229-77 212L-65 145Z", "rib"))
            s += pair(t.piece("M-25 33C-86 71-33 107-10 192Q-11 103-25 33Z", shadow=False))
            return s + pair(edging("M-140 243Q-112 257-95 256", WHITE, 9))
        if n == 39:
            s = self.skirt(426, 104, style="bell")
            s += b.piece("M-54 184Q-18 189 54 184L94 367Q-61 302-54 184Z")
            s += self.body("halter")
            s += edging("M-68 119Q-44 99-23 44Q0 54 23 44Q44 99 68 119", b.pale, 5)
            s += pen("M-37 191Q-25 269 85 357", b.pale, 3.7)
            return s + ribbon(52, 188, b.paint, .94, -14)
        s = self.pants(306, 93, "chalk")
        s += self.sleeve("flutter", "chalk", trim=WHITE) + self.body("cross", motif="chalk", darts=False)
        s += pair(path("M-23 40L-46 64L-37 78L-46 83L0 121Z", t.paint, WHITE, 2.4))
        s += self.waistband(182, 57, 13)
        return s + ribbon(0, 191, IVORY, .71) + pair(edging("M-89 295L-10 299", IVORY, 3.1))

    def coast(self):
        n, t, b = self.n, self.t, self.b
        if n == 41:
            s = self.swim() + self.body("asymmetric", stitch=False, darts=False)
            wave = "M-61 85C-16 126-19 214 65 212L69 238C-4 262-12 149-67 124Z"
            s += self.within(
                self.top_cut + self.bottom_cut,
                path(wave, WHITE, t.deep, 1) + pen("M-65 132C-5 164-37 245 44 251", WHITE, 4.1, .97),
            )
            return s + eyelet(-44, 62, 10) + oval(-44, 62, 7.2, 7.2, "#f5f3ee")
        if n == 42:
            s = self.swim()
            s += self.waistband(184, 54, 20, t.paint)
            s += path("M-57 202" + "q9.5 15 19 0"*6 + "L55 197H-55Z", t.paint, t.deep, .75)
            s += pair(b.pipe("M-42 98L-49 45Q-47 38-34 44L-30 97", 10))
            s += self.body("strapless", 154, 59, darts=False)
            s += path("M-66 91" + "q11 16 22 0"*6 + "V99" + "q-11 18-22 0"*6 + "Z", b.paint, t.deep, .9)
            return s + edging("M-59 146Q0 152 59 146", b.color, 6)
        if n == 43:
            s = self.pants(284, 75, pockets=False)
            s += self.sleeve("tee", trim=MIDNIGHT) + self.body("high", 202, 64, stitch=False, darts=False)
            s += t.piece("M-25 29Q0 38 25 29V48Q0 57-25 48Z")
            s += pair(edging("M-22 45Q-42 94-61 113", MIDNIGHT, 8.2))
            s += pair(edging("M-61 118Q-39 177-56 221L-64 279", WHITE, 7.2))
            return s + edging("M0 33V143", WHITE, 5.3) + buckle(0, 51, 6, 15, SILVER)
        if n == 44:
            s = self.swim()
            s += self.body("halter", stitch=False, darts=False)
            s += edging("M-28 64L0 104L28 64M-32 74L0 123L32 74", WHITE, 5)
            s += b.piece("M-55 183L55 183Q86 222 96 301Q0 325-96 301Q-86 222-55 183Z")
            s += b.piece("M-55 183L55 183Q86 220 92 273Q-17 323-85 252Z")
            return s + edging("M-79 245Q-12 309 90 262M-76 236Q-8 299 88 252", WHITE, 3.5)
        if n == 45:
            s = self.swim() + self.body(
                "Q-62 88-59 43L-40 41L-35 136Q0 143 35 136L40 41L59 43Q62 88 68 120",
                stitch=False, darts=False,
            )
            s += pair(path(
                "M-65 112Q-37 160-34 236L-63 244Q-45 183-65 112Z", "#b896da", t.deep, 1
            ))
            return s + ribbon(0, 72, "#c4a0e8", 1.89, -2)
        if n == 46:
            s = self.pants(287, 79, pockets=False)
            s += pair(path("M-57 199L-76 282L-44 269L-35 220Z", t.paint, b.deep, 1))
            s += self.body("yoke", 159, 58, darts=False)
            s += edging("M-22 42Q0 68 22 42", MIDNIGHT, 5)
            return s + pair(path("M-67 118L-9 160L-58 160Z M-55 99L-17 146L-62 110Z", b.paint, b.deep, 1))
        if n == 47:
            s = self.swim() + self.body("halter", stitch=False)
            s += ribbon(0, 45, t.paint, .76) + floret(-42, 89, "#fac94c", .96)
            sarong = "M-57 178Q-99 234-105 318Q-33 361 103 284Q79 223 55 179Z"
            overlay = "M-55 179Q-75 220-89 263Q-38 299 95 245L54 178Z"
            s += b.piece(sarong, "island", .79, .67)
            s += b.piece(overlay, "island", .94, .78)
            return s + edging("M-105 318Q-33 361 103 284", WHITE, 4) + ribbon(56, 181, b.paint)
        s = self.swim() + self.body("v", stitch=False, darts=False)
        s += path("M-12 90Q0 86 12 90L0 119Z", t.deep)
        s += edging("M-31 39L0 119L31 39", WHITE, 8)
        s += pair(pen("M-31 39L0 119", "#735c47", 3, .9, "2 5"))
        s += self.waistband(181, 55, 12, IVORY)
        s += oval(0, 190, 14, 9, INK, GOLD, 3) + pen("M-12 190H12", GOLD, 2.2)
        return s + pair(edging("M-69 241Q-25 248-16 290", IVORY, 4.1))


def sheet(cards, scale=None):
    width, height = W * COLS, H * len(ROWS)
    defs, cells = [notions(), trims()], []
    for card in cards:
        i = card["index"]
        code = card["code"]
        garment = Pattern(card)
        drawing = garment.make()
        defs.extend(garment.defs)
        if scale is None:
            transform = f"translate({W / 2} 0)"
        else:
            x, y, w, h = scale[code]
            # A narrow piece does not have to stretch to the same width as
            # a ball gown. Keep the aspect and a consistent breathing space.
            zoom = min(1.61, 303 / w, 402 / h)
            transform = (
                f"translate({W / 2} {H / 2 - 1}) scale({zoom:.6f}) "
                f"translate({W / 2 - (x + w / 2)} {-y - h / 2})"
            )
        paper = ["#f8f5ef", "#f7f4f2", "#f7f5f1", "#f9f6f1"][(i + i // COLS) % 4]
        art = (
            f'<title>{code} · {escape(card["name"])}</title>'
            f'<rect width="{W}" height="{H}" fill="{paper}"/>'
            f'<g id="{code}" transform="{transform}">{drawing}</g>'
        )
        cells.append(group(art, f"translate({(i % COLS)*W} {(i // COLS)*H})"))
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" '
        f'viewBox="0 0 {width} {height}" stroke-linejoin="round" stroke-linecap="round">'
        + "<defs>" + "".join(defs) + "</defs>\n" + "\n".join(cells) + "</svg>\n"
    )


def bounds(svg, cards):
    result = subprocess.run(
        ["inkscape", str(svg), "--query-all"], check=True, stdout=subprocess.PIPE, text=True
    )
    measured = {}
    keys = {c["code"]: c["index"] for c in cards}
    for line in result.stdout.splitlines():
        key, *coords = line.split(",")
        if key in keys:
            x, y, w, h = map(float, coords)
            index = keys[key]
            measured[key] = (x - index % COLS * W, y - index // COLS * H, w, h)
    require(measured.keys() == keys.keys(), "SVG", "missing garment")
    return measured


def render(root, cards, preview):
    svg = root / "editorial.svg"
    svg.write_text(sheet(cards), encoding="utf-8")
    svg.write_text(sheet(cards, bounds(svg, cards)), encoding="utf-8")
    for key, (x, y, width, height) in bounds(svg, cards).items():
        margin = min(x, y, W - x - width, H - y - height)
        require(margin >= 23 and width >= 100 and height >= 198, key, "garment bounds outside cell")
    targets = [("editorial-preview", 1280)]
    if not preview:
        targets.append(("editorial", COLS * W))
    for name, width in targets:
        subprocess.run([
            "inkscape", str(svg), "-w", str(width), "-o", str(root / (name + ".png")),
            "--export-png-color-mode=RGB_8",
        ], check=True)
    if not preview:
        dest = root / "editorial.webp"
        subprocess.run([
            "magick", str(root / "editorial.png"), "-strip", "-quality", "92",
            "-define", "webp:method=6", str(dest),
        ], check=True)
        print(f"{dest} ({dest.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
