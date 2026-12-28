"""Original FrameCue T01–T48 fashion flats. Python writes SVG. Inkscape renders it."""
import argparse
import json
import math
import re
import subprocess
from pathlib import Path
from xml.sax.saxutils import escape

HERE = Path(__file__).resolve().parent
ROWS = ["修身线条", "细带与露背", "肩腰设计", "轻纱与蕾丝", "短装造型", "泳池与海岸"]
W, H, COLS = 360, 480, 8


def descriptions(text, en=False):
    shoulder, outfit, textile, collar, back = text.split("|")
    sep = ", " if en else "，"
    suffix = "En" if en else "Zh"
    cut = sep.join([shoulder, outfit])
    return {
        suffix.lower(): sep.join([cut, textile]),
        "cut" + suffix: cut,
        "upper" + suffix: sep.join([shoulder, collar]),
        "upperCut" + suffix: shoulder,
        "back" + suffix: back,
    }


def catalogue():
    lines = [
        s.strip() for s in (HERE / "atelier-looks.txt").read_text(encoding="utf-8").splitlines()
        if s.strip() and not s.startswith("#")
    ]
    assert len(lines) == len(ROWS) * COLS * 3
    cards, looks = [], []
    for index, (details, zh, en) in enumerate(zip(*[iter(lines)] * 3)):
        head, search, keywords = details.split("|")
        code, name, top, lower, neck, sleeve, shape, pose, scene, *style = head.split()
        assert code == f"T{index + 1:02}" and len(style) in (2, 5)
        assert len(search.split()) <= 8 and not re.search(r"[\u4e00-\u9fff]", en)
        assert shape in ("short", "dress", "pants")
        assert neck in ("wrap", "crew", "wide", "halter", "stand")
        assert sleeve in ("bare", "short", "long")
        if lower == "-":
            lower = top
        assert all(re.fullmatch("[0-9a-f]{6}", swatch) for swatch in (top, lower))
        cards.append(dict(
            code=code, kind="outfit", name=name, group=ROWS[index // COLS],
            **descriptions(zh), **descriptions(en, True),
            keywords=keywords, contexts=search.split(),
            base={"short": 3, "pants": 0, "dress": 5 if code == "T23" else 1}[shape],
            file="atelier.png", cols=COLS, rows=len(ROWS), index=index, aspect=W / H,
            swatch="#" + top, lower="#" + lower,
            neck=neck, sleeve=sleeve, shape=shape,
            hosiery=0 < int(style[1]) < 11,
        ))
        settings = dict(zip(["shoes", "hosiery", "fabric", "cover", "panel"], map(int, style)))
        looks.append(dict(outfit=code, pose=pose, scene=scene, **settings))
    return cards, looks


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--out", type=Path, default=HERE, help="output folder for generated files")
    cli.add_argument("--preview", action="store_true", help="skip full-resolution export")
    cli.add_argument("--metadata", action="store_true", help="only write the two JSON fragments")
    opts = cli.parse_args()
    opts.out.mkdir(parents=True, exist_ok=True)
    cards, looks = catalogue()
    for key, rows in [("cards", cards), ("looks", looks)]:
        (opts.out / f"atelier-{key}.json").write_text(
            json.dumps(rows, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
        )
    if opts.metadata:
        return
    svg = opts.out / "atelier.svg"
    svg.write_text(sheet(cards), encoding="utf-8")
    check_bounds(svg, cards)
    for name, size in [("atelier-preview", 1440), ("atelier", COLS * W)]:
        if opts.preview and name == "atelier":
            continue
        dest = opts.out / f"{name}.png"
        subprocess.run([
            "inkscape", str(svg), "-o", str(dest), "-w", str(size),
            "--export-png-color-mode=RGB_8",
        ], check=True)
        print(f"{dest} ({dest.stat().st_size:,} bytes)")


# Coordinates are relative to the center grain. Each contour describes a flat
# garment, never a body. Layers and repeat tiles remain editable SVG geometry.
INK, IVORY = "#312039", "#fff9eb"
GOLD, SILVER = "url(#gold)", "url(#silver)"
PALE = "#fffdfa"


def group(content, transform="", opacity=1):
    return f'<g transform="{transform}" opacity="{opacity}">{content}</g>'


def path(d, color="none", edge="none", width=1, opacity=1, dash=""):
    attr = f' stroke-dasharray="{dash}"' if dash else ""
    return (f'<path d="{d}" fill="{color}" stroke="{edge}" stroke-width="{width}"'
            f' opacity="{opacity}"{attr}/>')


def pen(d, color=INK, width=1.3, opacity=.72, dash=""):
    return path(d, "none", color, width, opacity, dash)


def pair(element):
    return element + group(element, "scale(-1 1)")


def translate(element, x, y, scale=1, tilt=0):
    return group(element, f"translate({x} {y}) rotate({tilt}) scale({scale})")


def oval(x, y, a, b, fill, edge="none", w=1, op=1):
    return (f'<ellipse cx="{x}" cy="{y}" rx="{a}" ry="{b}" fill="{fill}" '
            f'stroke="{edge}" stroke-width="{w}" opacity="{op}"/>')


def blend(a, b, weight):
    return "#" + "".join(f"{round(int(a[i:i+2],16)*(1-weight)+int(b[i:i+2],16)*weight):02x}"
                         for i in [1, 3, 5])


def gradient(key, stops, coords='x1="0" y1=".1" x2="1" y2=".3"'):
    marks = "".join(f'<stop offset="{x}%" stop-color="{c}"/>' for x, c in stops)
    return f'<linearGradient id="{key}" {coords}>{marks}</linearGradient>'


def star(x, y, size, color):
    return translate(path("M0-9Q1-2 7 0Q1 1 0 9Q-1 1-7 0Q-1-2 0-9Z", color), x, y, size)


def daisy(x, y, c, radius, tilt=0):
    petal = path("M0 1C-6-1-7-9-2-11C4-14 7-6 0 1", c) + pen("M0-1L-1-7", IVORY, 1, .48)
    return translate("".join(group(petal, f"rotate({i*60})") for i in range(6)) +
                     oval(0, 0, 2.8, 2.8, "#eeb24e", "#9c6238", .6), x, y, radius, tilt)


def charm(x, y, size=4, c=GOLD):
    return (oval(x, y + 1.6, size + .85, size + .6, INK, op=.4) +
            oval(x, y, size, size, c, "#4a373a", .95) +
            oval(x - .9, y - 1.5, size * .45, size * .27, PALE, op=.83))


def buckle(x, y, w=21, h=14, c=GOLD):
    outline = (f'M{-w/2+2} {-h/2}h{w-4}q2 0 2 2v{h-4}q0 2 -2 2h{-w+4}'
               f'q-2 0 -2 -2v{-h+4}q0 -2 2 -2M0 {-h/2}V{h/2}M0 0H{w/2+2}')
    return translate(pen(outline, INK, 4.5, .8) + pen(outline, c, 3, 1), x, y)


def eyelet(x, y, r=8, c=GOLD):
    return oval(x, y, r, r, "none", INK, 5) + oval(x, y, r, r, "none", c, 3.5)


def ribbon(x, y, color, size=1, angle=0):
    wing = (path("M-2 1Q-6 15-17 26L-8 25L-5 30Q1 18 3 2", color, INK, 1.1) +
            path("M0 1Q-20-18-24-9C-28 1-30 14-17 10L0 4Z", color, INK, 1.3) +
            pen("M-21-6Q-10-3-3 1", IVORY, 2.1, .4) +
            pen("M-3 2Q-16 2-20 6M-4 12L-9 20", INK, 1.6, .5))
    return translate(pair(wing) + path("M-5-4Q0-8 5-4L4 6Q0 8-5 6Z", color, INK, 1.1) +
                     pen("M-2-3L-2 4", PALE, 2.3, .4), x, y, size, angle)


def repeat(key, wh, geometry):
    w, h = wh
    return (f'<pattern id="{key}" patternUnits="userSpaceOnUse" width="{w}" height="{h}">'
            + geometry + "</pattern>")


def notions():
    silver = [(0, "#546077"), (25, "#fcfaf4"), (48, "#9aa6bd"), (77, "#fffdf1"), (100, "#647184")]
    gold = [(0, "#976936"), (22, "#facc61"), (37, "#fcf1c6"), (64, "#c1832f"), (81, "#fff4c8"), (100, "#99633c")]
    pearl = [(0, "#a27f87"), (30, "#fcffff"), (74, "#f8eae4"), (100, "#998696")]
    tendril = pen("M0 0C12 3 11 12 5 16S4 29 13 32", "#ead8be", 1.5, .84)
    leaf = path("M3 25Q3 14 12 18Q10 24 3 25M9 12Q-2 8 2 4Q10 4 9 12", "#e6c8ae")
    lace = (tendril + leaf + translate(tendril + leaf, 32, 32, 1, 180)
            + daisy(17, 16, "#ebe1d7", .59, -20))
    fern = "".join(translate(path("M0 0Q-14-1-21 6Q-8 7 0 0", "#267565"), 0, -3 - i * 5,
                            1 - i * .14, 15 + i * 10) for i in range(5))
    fern = translate(pair(fern) + pen("M0 5V-32", "#1d544e", 1.5), 26, 40, 1.27, 32)
    diagonal = "M-1 3L3-1M-1 9L9-1M5 9L9 5"
    return "".join([
        gradient("silver", silver), gradient("gold", gold), gradient("pearl", pearl),
        repeat("rib", (5, 8), pen("M1 0V8", INK, .82, .24) + pen("M3 0V8", IVORY, .95, .19)),
        repeat("twill", (8, 8), pen(diagonal, IVORY, .86, .21) +
               group(pen(diagonal, INK, .65, .23), "translate(1 1)")),
        repeat("lace", (32, 32), lace),
        repeat("pearls", (23, 23), oval(6, 6, 2, 2, IVORY) + oval(17, 17, 2, 2, IVORY)),
        repeat("dots", (28, 28), oval(7, 7, 3.3, 3.3, IVORY) + oval(21, 21, 3.3, 3.3, IVORY)),
        repeat("gleam", (43, 48), star(11, 10, .84, IVORY) + star(29, 33, .5, PALE)
               + oval(37, 13, 1.6, 1.6, PALE) + oval(8, 35, .85, .85, PALE)),
        repeat("orchid", (37, 39), daisy(12, 10, IVORY, .72) + daisy(26, 29, "#9cc2da", .7)
               + path("M11 33Q2 22 4 20Q13 21 11 33M31 17Q23 8 33 4Q39 8 31 17", "#a4d0d9")),
        repeat("palm", (48, 50), fern),
        repeat("vine", (32, 32), daisy(15, 16, "#bac993", .92) +
               path("M28 19Q18 13 22 2Q32 7 28 19M1 29Q4 16 9 22Q11 29 1 29", "#eff2ad")),
        repeat("diamonds", (37, 44), path("M0 22L18.5 0 37 22 18.5 44Z", "#f0acb3") +
               pen("M0 0L37 44M0 44L37 0", IVORY, 1.55, .93, "3 1")),
        repeat("net", (7, 7), pen("M0 0L7 7M0 7L7 0", INK, .62, .43)),
        repeat("bamboo", (36, 39), path("M4 36Q3 16 13 11L4 36M7 28Q21 12 34 18Q18 19 7 28"
               "M9 25Q11 6 33 4Q16 12 9 25", "#d2deb2")),
    ])


class Cloth:
    def __init__(self, key, color, glossy):
        self.color = color
        self.pale = blend(color, IVORY, .42)
        self.deep = blend(color, "#140f22", .51)
        self.paint = f"url(#{key})"
        ramp = [(0, -.35), (10, -.1), (22, .13), (34, .02), (48, -.09),
                (66, .13), (77, .02), (91, -.2), (97, -.08), (100, -.37)]
        if glossy:
            ramp = [(0, -.36), (9, -.18), (19, .15), (24, .35), (34, .02), (47, -.18),
                    (60, .02), (79, .24), (84, .07), (96, -.23), (100, -.11)]
        self.defs = gradient(key, [(stop, blend(color, "#130c24" if t < 0 else PALE, abs(t)))
                                   for stop, t in ramp])

    def piece(self, d, motif="", strength=.68, opacity=1, shadow=True, edge=1.65):
        art = ""
        if shadow and opacity == 1:
            art += translate(path(d, "#352434", opacity=.085), 2, 6)
            art += translate(path(d, "#3f273c", opacity=.12), 1, 3)
        art += path(d, self.paint, self.deep, edge, opacity)
        if motif:
            art += path(d, f"url(#{motif})", opacity=strength)
        return art

    def pipe(self, d, w=6):
        return pen(d, self.deep, w + 2, 1) + pen(d, self.color, w, 1) + pen(d, self.pale, 1, .7)

    def stitch(self, d, c=None):
        return pen(d, self.deep, 1.9, .57) + group(
            pen(d, c or self.pale, 1.1, .88, "3 2"), "translate(1.5 .7)"
        )


class Flat:
    def __init__(self, card):
        self.n = card["index"] + 1
        key = card["code"]
        self.key = key
        glossy = self.n in (1, 3, 7, 9, 10, 12, 13, 20, 23, 27, 28, 29, 35, 40, 45)
        self.t = Cloth(key + "upper", card["swatch"], glossy)
        self.b = Cloth(key + "lower", card["lower"], glossy)
        self.defs = [self.t.defs, self.b.defs]

    def within(self, d, details):
        key = self.key + "clip" + str(len(self.defs))
        self.defs.append(f'<clipPath id="{key}">{path(d, PALE)}</clipPath>')
        return f'<g clip-path="url(#{key})">{details}</g>'


    def sleeves(self):
        n, t = self.n, self.t
        basic = "M-67 57Q-89 61-103 123L-69 136Q-57 98-53 76Z"
        long = "M-67 57C-94 61-94 136-108 168L-136 260L-107 270Q-79 205-60 117Z"
        bell = "M-66 65Q-83 64-98 131L-124 220L-151 267Q-133 283-104 280L-93 222L-62 115Z"
        shoulder = "M-68 95Q-85 105-88 144L-65 147L-55 117Z"
        if n in (3, 5, 23, 33, 36, 37):
            mark = {5: "rib", 23: "vine", 36: "bamboo", 37: "twill"}.get(n, "")
            item = t.piece(basic, mark, .36)
            if n == 3:
                item = (t.piece("M-63 58Q-106 69-102 136Q-52 126-63 58Z")
                        + t.piece("M-69 57Q-99 105-60 138L-54 93Z", shadow=False))
            else:
                trim = {5: IVORY, 23: GOLD, 33: IVORY, 36: IVORY}.get(n, t.pale)
                item += pen("M-100 117L-68 129", trim, 3.6, .91)
                item += pen("M-75 71Q-84 82-86 94", IVORY, 1.8, .25)
            return pair(item)
        if n == 18:
            return pair(t.piece(shoulder) + pen("M-87 138L-68 143", t.deep, 1.1))
        if n in (25, 31):
            d = ("M-66 56C-119 48-135 127-93 141L-69 144Q-55 124-52 84Z" if n == 25
                 else "M-67 56C-92 45-100 103-111 151S-179 243-120 274Q-87 284-88 215L-62 118Z")
            item = t.piece(d, "pearls" if n == 25 else "", .95, .52)
            if n == 25:
                item += t.pipe("M-100 137L-71 145", 7)
                item += pen("M-79 62Q-119 73-104 130M-91 142Q-100 114-83 85", t.deep, 1.8, .38)
                item += pen("M-83 65Q-109 84-100 119", IVORY, 5, .47)
            else:
                item += t.piece("M-129 270L-101 276L-105 292L-135 285Z", shadow=False)
                item += pen("M-87 70Q-127 208-116 268M-126 202Q-145 235-125 270"
                            "M-108 269Q-95 246-99 221M-87 92L-103 145", t.deep, 1.9, .35)
                item += pen("M-83 65C-112 117-110 227-122 257", IVORY, 5.5, .53)
            return pair(item)
        if n not in (2, 7, 19, 22, 24, 26, 32, 35, 46, 47):
            return ""
        d = bell if n in (22, 47) else long
        if n == 22:
            d = d.replace("M-66 65Q-83 64", "M-68 96Q-93 96")
        if n == 47:
            t = self.b
        motif = {2: "rib", 22: "rib", 26: "lace", 32: "gleam"}.get(n, "")
        translucent = n in (26, 32, 47)
        item = t.piece(d, motif, .81, .53 if translucent else 1)
        item += pen("M-87 148Q-100 172-108 204M-103 176L-95 163", t.deep, 1.5, .45)
        item += pen("M-99 144Q-107 197-123 228", IVORY, 2.4, .25)
        if n in (22, 47):
            item += pen("M-146 262Q-132 276-104 274M-117 220L-132 260M-105 252L-108 269", t.pale, 2)
        else:
            item += t.pipe("M-133 253L-105 262", 5)
        if n == 7:
            item += "".join(charm(-115 + 2*i, 258 - 6*i, 2.4, t.pale) for i in range(3))
        if n == 24:
            item += translate(oval(0, 0, 9.8, 19.5, "#f7f5f2", "#1c2835", 2.9), -78, 102, 1, 15)
        if n == 35:
            item += t.piece("M-135 242L-106 251L-110 260L-137 253Z", shadow=False) + charm(-118, 252, 2.7, SILVER)
        if n == 46:
            item += pen("M-75 69Q-83 122-100 180L-128 256", "#6dc5cf", 5, .85)
        return item if n == 19 else pair(item)

    def straps(self):
        n, t = self.n, self.t
        if n not in (9, 10, 12, 13, 15, 16, 27, 30, 38, 42, 44, 47):
            return ""
        d = "M-39 91L-45 46Q-44 38-39 39Q-35 39-35 48L-25 119"
        if n == 13:
            chain = "".join(oval(-43 + .34*i, 40 + 5*i, (3.3, 2)[i%2], 4.9, "none",
                                GOLD, 2.6) for i in range(11))
            return pair(chain + pen("M-41 39Q-34 33-31 58L-26 98", "#a27236", 2.2, .75))
        if n == 9:
            d = "M-39 91L-46 45Q-46 34-35 43L39 99"
        if n == 10:
            d = ("M-39 89L-47 44Q-48 36-42 40L-34 90"
                 "M-29 92L-37 45Q-37 36-33 41L-23 91")
        item = t.pipe(d, 3.6 if n == 10 else 5.5 if n in (42, 44) else 4.5)
        if n == 12:
            item += ribbon(-43, 51, t.paint, .65, -9)
        if n == 44:
            item += buckle(-42, 60, 10, 9)
        return pair(item)

    def neck(self):
        """From left underarm to right underarm, including both shoulder points."""
        n = self.n
        left, right = "M-64 122", "Q48 113 64 122"
        crew = "Q-74 96-68 57L-25 42C-22 83 22 83 25 42L68 57Q74 96 64 122"
        square = "Q-73 86-68 57L-35 44L-34 91Q0 94 34 91L35 44L68 57Q73 84 64 122"
        vee = "Q-43 97-58 54L-29 43L0 121L29 43L58 54Q43 97 64 122"
        halter = "C-38 86-45 66-25 41Q0 32 25 41C45 66 38 86 64 122"
        tank = "Q-39 96-48 52L-30 44C-30 113 30 113 30 44L48 52Q39 96 64 122"
        necks = {
            1: vee, 2: crew, 3: "Q-72 86-69 58L-36 45L-32 83Q-15 77 0 97Q14 77 32 83L36 45L69 58Q72 86 64 122",
            4: vee, 5: square,
            6: "Q-46 88-55 51L-32 43L-31 91L31 91L32 43L55 51Q46 88 64 122",
            7: "Q-74 90-66 54L-37 47Q-35 88 0 104Q34 90 37 47L66 54Q74 90 64 122",
            8: tank,
            9: "Q-49 117-39 85Q0 115 39 85" + right,
            10: "Q-48 106-39 87L39 87" + right,
            11: "Q-49 75-17 37L0 114L17 37Q49 75 64 122",
            12: "Q-48 114-39 87Q0 123 39 87" + right,
            13: "Q-52 103-39 82Q1 105 39 91" + right,
            14: halter, 15: "Q-48 119-39 92Q-20 78 0 101Q20 78 39 92" + right,
            16: "Q-48 115-39 91C-23 144 23 144 39 91" + right,
            17: "Q-55 83-61 54L-34 42Q-14 87 63 102L64 122",
            18: "Q-74 110-73 94Q0 101 73 94Q74 110 64 122",
            19: "Q-70 82-68 57L-36 42L62 101L64 122",
            20: halter,
            21: "Q-58 107-63 61L-36 43L65 105L64 122",
            22: "Q-75 102-72 94Q0 103 72 94L64 122",
            23: crew, 24: crew, 25: square, 26: "Q-52 117-45 98Q-25 79 0 103Q25 79 45 98Q52 117 64 122",
            27: "Q-49 116-39 88L0 108L39 88" + right,
            28: "Q-42 86-46 51L-32 45L-32 91H32L32 45L46 51Q42 86 64 122",
            29: halter, 30: "Q-53 113-39 90L0 126L39 90" + right,
            31: "Q-66 93-67 56L-34 43L-5 111L30 43L67 56Q68 97 64 122",
            32: "Q-48 110-45 89H45Q48 110 64 122",
            33: "Q-71 88-67 57L-33 45L0 122L33 45L67 57Q71 88 64 122",
            34: "Q-28 95-40 46L-24 38Q0 52 24 38L40 46Q28 95 64 122",
            35: crew, 36: crew, 37: crew,
            38: "Q-44 104-39 87H39" + right,
            39: tank, 40: "Q-49 89-56 56L-38 45Q2 90 63 102L64 122",
            41: "Q-53 86-20 41L0 113L20 41Q53 86 64 122",
            42: "Q-50 118-39 87Q0 125 39 87" + right, 43: "L-64 94Q0 90 64 94L64 122",
            44: "Q-52 119-39 87C-27 139 27 139 39 87" + right,
            45: "Q-54 92-61 54L-42 45Q-1 89 62 101L64 122",
            46: crew, 47: "Q-44 107-39 87H39" + right,
            48: "Q-57 79-22 40L-38 90Q-17 82 0 101Q17 82 38 90L22 40Q57 79 64 122",
        }
        return left + necks[n]

    def waist(self):
        # Return the edges of the waist and the closure for separate tops.
        n = self.n
        low = {8: 193, 12: 180, 16: 166, 21: 166, 31: 185, 33: 163, 38: 166,
               39: 159, 42: 152, 46: 197}.get(n, 186)
        right = f"Q62 149 51 {low}"
        left = "Q-62 149-64 122Z"
        if n in (17, 20, 45):
            left = "Q-12 168-59 146L-64 122Z"
            if n == 20:
                right = "L59 146Q12 168 51 186"
            if n == 45:
                left = "Q-26 167-59 151L-64 122Z"
        close = f"Q0 {low+7}-51 {low}"
        return right, left, close

    def skirt(self):
        # Clockwise from right edge to left edge of the waist.
        n = self.n
        fit = "C59 210 76 222 74 259"
        finish = "C-76 222-59 210-51 186"
        variants = {
            1: "L65 345Q0 355-65 345L-74 259",
            2: "L73 303Q0 312-73 303L-74 259",
            3: "C73 351 43 338 120 430Q61 424 30 441Q0 443-30 441Q-61 424-120 430C-43 338-73 351-74 259",
            5: "L87 298Q0 314-87 298L-74 259",
            6: "L70 387H10L0 335L-10 387H-70L-74 259",
            7: "L72 283Q62 325 0 300Q-55 323-72 288L-74 259",
            9: "Q78 368 102 431Q41 445-15 437Q-51 431-98 439Q-80 345-74 259",
            10: "Q87 283 102 303Q0 333-102 303Q-87 283-74 259",
            11: "L71 337Q0 346-71 337L-74 259",
            13: "L68 363Q14 387-68 397L-74 259",
            17: "L64 387Q0 397-64 387L-74 259",
            18: "Q67 305 65 348Q80 402 121 426Q99 422 82 436Q45 428 17 441Q-27 431-47 440Q-67 427-83 433Q-108 424-122 428Q-79 402-65 348Q-67 305-74 259",
            22: "L75 300Q0 318-75 300L-74 259",
            23: "L66 385Q0 391-66 385L-74 259",
            24: "L62 347H-62L-74 259",
            26: "L64 377Q0 383-64 377L-74 259",
            27: "L83 342Q0 359-83 342L-74 259",
            28: "L71 305Q0 311-71 305L-74 259",
            29: "L78 435Q0 443-78 435L-74 259",
            30: "L72 299Q0 303-72 299L-74 259",
            32: "L71 313Q0 321-71 313L-74 259",
            38: "L71 289Q0 297-71 289L-74 259",
            41: "Q78 283 88 308Q0 325-88 308Q-78 283-74 259",
            44: "L68 278Q21 295 0 306Q-21 295-68 278L-74 259",
            45: "Q86 264 84 290Q-4 326-89 305L-74 259",
        }
        if n in (15, 20, 25, 34, 36, 48):
            end, radius = {15: (298, 101), 20: (428, 142), 25: (306, 122), 34: (292, 107), 36: (306, 104), 48: (303, 114)}[n]
            return (f"C65 229 {radius-10} {end-55} {radius} {end}Q0 {end+26}-{radius} {end}"
                    f"C-{radius-10} {end-55}-65 229-51 186")
        return fit + variants[n] + finish

    def trouser_cut(self):
        n = self.n
        # Leg width and length are specified independently to distinguish
        # flared, straight, fitted cycling, wide-leg and tailored shapes.
        profiles = {
            4: (439, 91, 70, 13), 8: (441, 74, 73, 10), 12: (303, 80, 77, 6),
            14: (438, 110, 90, 8), 16: (439, 98, 68, 15), 19: (303, 80, 76, 5),
            21: (437, 102, 88, 11), 31: (309, 79, 75, 8), 33: (295, 77, 75, 6),
            35: (297, 75, 75, 7), 37: (309, 86, 82, 7), 39: (333, 69, 74, 6),
            40: (301, 80, 78, 7), 42: (289, 73, 74, 6), 43: (296, 72, 73, 6),
            46: (312, 79, 77, 7), 47: (302, 88, 81, 7),
        }
        e, w, thigh, gap = profiles[n]
        if n in (4, 16):
            outer = f"C66 211 82 235 73 275Q59 357 {w} {e}"
            inner = "C19 377 15 324 0 266"
            edge = f"Q55 {e+3} {gap} {e}"
        else:
            outer = f"C63 212 {thigh} 215 {w} {e}"
            inner = "L0 263"
            edge = f"Q{w*.6:.1f} {e+6} {gap} {e}"
            if n in (12, 42):
                edge = f"Q{w*.6:.1f} {e-14} {gap} {e+1}"
        return (outer + edge + inner +
                (f"C-15 324-19 377-{gap} {e}" if n in (4, 16) else f"L-{gap} {e + int(n in (12, 42))}") +
                (f"Q-{w*.6:.1f} {e-14}-{w} {e}" if n in (12, 42) else f"Q-{w*.6:.1f} {e+6}-{w} {e}") +
                ("Q-59 357-73 275C-82 235-66 211-51 186" if n in (4, 16)
                 else f"C-{thigh} 215-63 212-51 186"))


    def construct(self):
        n, t, b = self.n, self.t, self.b
        separate = n in (5, 8, 12, 16, 21, 24, 31, 33, 34, 35, 36, 38, 39, 40, 42, 46, 47)
        legs = n in (4, 8, 12, 14, 16, 19, 21, 31, 33, 35, 37, 39, 40, 42, 43, 46, 47)
        right, left, close = self.waist()
        if n == 42:
            right, left = "Q65 139 61 152", "Q-65 139-64 122Z"
            close = "Q0 159-61 152"
        hem = self.trouser_cut() if legs else self.skirt()
        face = self.neck() + right
        self.top = face + close + left
        self.bottom = "M51 186" + hem + "Q0 191 51 186Z"
        self.whole = face + hem + left
        self.d = self.top if separate else self.whole
        motif = {2: "rib", 5: "rib", 6: "twill", 8: "rib", 22: "rib", 23: "vine", 30: "lace",
                 36: "bamboo", 37: "twill", 38: "diamonds", 47: "orchid", 48: "dots"}.get(n, "")
        strength = {23: .19, 30: .58, 36: .32, 38: .8, 47: .92, 48: .93}.get(n, .7)
        drawing = self.sleeves() + self.straps()
        if n in (11, 41):
            drawing += t.pipe("M-20 44Q-2 15 19 44", 10)
        if n == 48:
            drawing += t.pipe("M-25 45Q0 23 25 45", 8)
        if n in (2, 23, 34, 36, 37, 46):
            drawing += path("M-28 44Q0 37 28 44L34 84H-34Z", t.paint, t.deep, 1)
        if n == 14:
            drawing += ribbon(8, 37, t.paint, .93, 4)
        if n in (26, 32):
            yoke = "M-64 122Q-74 96-68 57L-25 42C-22 83 22 83 25 42L68 57Q74 96 64 122L0 159Z"
            drawing += t.piece(yoke, "lace" if n == 26 else "gleam", .91, .46)
            drawing += t.pipe("M-25 42C-22 83 22 83 25 42", 4)
        if separate:
            drawing += b.piece(self.bottom, "twill" if n in (16, 33) else "")
        drawing += t.piece(self.d, motif, strength)
        edge = ("M-55 127Q-53 163-43 180Q-50 143-55 127M-52 174Q-41 170-33 172"
                "Q-47 174-52 174M-50 162Q-37 165-36 163Q-46 166-50 162")
        drawing += self.within(self.d, pair(path(edge, INK, opacity=.18)) +
                                path("M-56 128Q-45 142-44 164L-49 150Z", IVORY, opacity=.15))
        if n in (4, 8, 31, 35, 37):
            fly = b.stitch("M0 198V247Q14 246 14 219V199")
            drawing += self.within(self.bottom, fly)
        if n in (3, 9, 10, 18, 20, 25, 27, 41, 45, 48):
            begin = {3: 319, 10: 251, 18: 337, 41: 231, 45: 222}.get(n, 192)
            end = 455 if n in (3, 9, 18, 20) else 362 if n == 27 else 330
            drawing += self.within(self.bottom, self.flutes(begin, end))
        if n in (15, 34, 36):
            drawing += self.within(self.bottom, self.pleats())
        if n in (4, 8, 14, 16, 21):
            details = (path("M-41 215Q-58 319-66 446L-40 446Q-56 380-41 215", PALE, opacity=.13) +
                       path("M-25 218Q-30 304-7 444L-22 444Q-32 320-25 218", INK, opacity=.16) +
                       pen("M-32 208Q-47 345-45 436", b.deep, 1.1, .6) +
                       pen("M-32 209Q-42 359-42 435", IVORY, 1.9, .29))
            if n in (14, 21):
                details += path("M-47 196Q-58 338-87 437L-68 437Z", INK, opacity=.16)
            drawing += self.within(self.bottom, pair(details))
        return drawing

    def flutes(self, a, h):
        waves = ""
        for j in range(-4, 5):
            x = (j + .1)*11
            y = a + 4*(j % 3)
            z = (j + .2)*25
            waves += path(f"M{x} {y}Q{x*.8} {h-45} {z+9} {h}L{z-8} {h}Z", INK, opacity=.16)
            waves += path(f"M{x+3} {y+9}Q{x+7} {h-38} {z+12} {h}L{z+19} {h}Z", IVORY, opacity=.18)
        return waves

    def pleats(self):
        pleat = ""
        for i in range(-6, 7):
            x, z = i*8.7, i*17.8
            pleat += path(f"M{x} 197L{z+1} 322H{z+10}Z", INK, opacity=.25)
            pleat += pen(f"M{x-1} 205L{z-1} 315", IVORY, 2.6, .4)
            pleat += pen(f"M{x} 197L{z+1} 319", self.b.deep, 1.1, .78)
        return pleat

    def detail(self):
        """Surface construction. Each numbered design has its own seam map."""
        n, t, b = self.n, self.t, self.b
        out = ""

        def inside(mark, d=None):
            return self.within(d or self.d, mark)

        def dart(d, cloth=t):
            return pen(d, cloth.deep, 1.5, .78) + group(
                pen(d, cloth.pale, 1.15, .89), "translate(-1.7 0)"
            )

        def pleat(d):
            return (path(d, INK, opacity=.31) +
                    group(path(d, PALE, opacity=.23), "translate(0 -3)"))

        def border(d, c=IVORY, w=4):
            return pen(d, INK, w + 1.7, .46) + pen(d, c, w, .99)

        def waistline(c, h=16, y=185, radius=54):
            d = f"M{-radius} {y-h/2}Q0 {y-h/2+5} {radius} {y-h/2}V{y+h/2}Q0 {y+h/2+5}-{radius} {y+h/2}Z"
            return path(d, c, b.deep, 1.4) + pen(f"M{-radius+2} {y-h/2+2}Q0 {y-h/2+6} {radius-2} {y-h/2+2}", IVORY, 1.45, .45)

        def tab(x, y, width, color):
            return (path(f"M{x} {y}h{width}v10l{-width/2} 5l{-width/2}-5Z", color, INK, 1) +
                    charm(x + width/2, y + 8, 2.4, SILVER))

        def zipline(d):
            return pen(d, INK, 5.8, .78) + pen(d, SILVER, 4.4, 1, "1.6 1.3") + pen(d, INK, .85, .88)

        def pull(y):
            return (charm(0, y, 2.8, SILVER) +
                    path(f"M-1.8 {y+1}l-1 11h5.6l-1-11Z", SILVER, INK, .8))

        def collar(cloth):
            return (oval(0, 39, 25, 5, cloth.deep, INK, 1.3) +
                    cloth.piece("M-25 39Q0 47 25 39L28 56Q0 69-28 56Z", shadow=False) +
                    pen("M-25 53Q0 63 25 53", cloth.pale, 1, .66))

        def tuck(center, y, span, end, count):
            lines = ""
            for i in range(count):
                k = i - count // 2
                x = center + k * span
                lines += pleat(f"M{x} {y}Q{x*1.3} {(y+end)/2} {x*1.7} {end-abs(k)*4}L{x+2.7} {y}Z")
            return lines

        def ruche(x, y, side, count, reach):
            detail = ""
            for i in range(count):
                dy = y + i * 8
                dx = x + side * (reach + (i % 4 - 1) * 5)
                h = dy - 43 + i * 11
                detail += pleat(f"M{x} {dy}Q{(x+dx)/2} {dy-6+i} {dx} {h}Q{(x+dx)/2} {dy+i} {x} {dy+4}Z")
            return detail

        def pocket(d, c=b):
            return pen(d, c.deep, 5.6, .85) + pen(d, c.pale, 2.6, .92) + group(
                pen(d, c.deep, .9, 1, "3 2"), "translate(3.7 1)"
            )

        def lapels():
            half = ("M-31 40L-44 57L-28 62L-45 69Q-26 94 0 123L-17 63Z")
            return pair(t.piece(half, shadow=False) +
                        pen("M-38 69L-24 65L-37 56M-38 73L-4 114", t.pale, 1.5, .9))

        # Fitted silhouettes: darts, waist hardware and edge finishes.
        if n == 1:
            out += inside(ruche(-60, 167, 1, 7, 111) +
                          pleat("M-53 210Q-15 229 63 215Q10 235-53 210Z") +
                          pleat("M-49 213Q-7 253 46 244Q3 261-49 213Z"))
            out += t.pipe("M29 45Q13 95 0 119T-53 178", 3.3)
            out += dart("M-30 45L-4 119M-56 206Q-24 261-21 346") + charm(-49, 184, 4.3)
            out += t.stitch("M-65 339Q0 348 65 339")
        elif n == 2:
            shape = "M-55 54Q-34 91-37 130T-31 194Q-65 256-58 305"
            out += inside(pair(border(shape, IVORY, 4.2) + pen(
                "M-59 57Q-41 102-45 130T-40 193Q-67 248-65 301", t.pale, 1.35)))
            out += collar(t) + zipline("M0 46V124") + pull(53)
            out += t.pipe("M-72 298Q0 307 72 298", 5)
        elif n == 3:
            out += pair(dart("M-27 85C-42 134-20 165-26 197Q-48 267-35 334Q-37 383-59 433"))
            out += border("M-32 83Q-15 77 0 97Q14 77 32 83", t.pale, 2.2)
            out += inside(pair(pleat("M-54 319Q-41 375-98 441Q-61 388-54 319Z")))
        elif n == 4:
            out += lapels() + dart("M0 121Q-9 156-26 175")
            out += waistline(t.paint, 32)
            out += buckle(0, 180, 29, 8) + buckle(0, 194, 29, 8)
            out += pair(t.stitch("M-45 172L-45 201M-73 431Q-45 436-14 431"))
        elif n == 5:
            out += border("M-35 45L-34 91Q0 94 34 91L35 45", IVORY, 4.2)
            out += t.pipe("M0 95V187", 7)
            out += "".join(charm(0, y, 3.45, "url(#pearl)") for y in range(101, 184, 18))
            out += waistline(b.paint, 12, 193)
            out += pair(b.piece("M-62 225Q-43 217-27 217L-28 230Q-32 238-60 239Z", shadow=False) +
                        charm(-44, 228, 3.5, "url(#pearl)"))
            out += b.stitch("M-83 292Q0 306 83 292")
        elif n == 6:
            gold = "#f3b976"
            seams = "M-35 46L-35 94Q-39 144-28 183Q-47 252-39 383M-34 95H0M-4 96V382"
            out += inside(pair(pen(seams, gold, 1.1, 1, "3 1") +
                        group(pen(seams, gold, 1, .87, "3 1"), "translate(-3 0)")))
            out += "".join(charm(0, y, 2.9) for y in range(110, 271, 29))
            out += waistline(t.deep, 14) + buckle(0, 186, 26, 17)
            out += pair(path("M-39 177H-31V197H-39Z", t.paint, "#c59656", .9))
        elif n == 7:
            out += inside(pair(ruche(-3, 97, -1, 4, 57)))
            out += t.piece("M-7 98Q-3 95 8 99L6 119Q0 124-8 118Z", shadow=False)
            out += pen("M-3 102Q1 109-4 116", IVORY, 2, .51)
            out += inside(path("M-71 243Q-5 295 78 260L76 304L-50 332Z", t.deep, opacity=.47) +
                          t.piece("M-73 305C-35 329 56 269 71 228L75 323H-71Z", shadow=False))
            out += dart("M-49 308Q-4 305 38 261")
        elif n == 8:
            out += border("M-30 44C-30 113 30 113 30 44", b.color, 4.1)
            out += pair(border("M-48 53Q-39 97-64 122", b.color, 4.1))
            out += waistline(b.paint, 13, 197)
            out += pair(pocket("M-32 204L-59 231")) + charm(0, 197, 3.1, SILVER)

        # Straps: crossed bands, chain hardware, shells, a cowl and fringe.
        elif n == 9:
            out += t.pipe("M-39 85Q0 115 39 85", 3.6)
            for y, bend in [(92, 132), (101, 158), (110, 174)]:
                out += pleat(f"M-42 {y}Q-2 {bend} 43 {y-3}Q0 {bend-15}-42 {y}Z")
            out += inside(pleat("M-73 227Q42 219 75 154L68 177Q5 222-73 227Z"))
            out += t.stitch("M-97 434Q-51 425-14 432Q42 438 99 426")
        elif n == 10:
            out += pair(buckle(-34, 88, 17, 8, SILVER)) + t.pipe("M-26 87H26", 3)
            out += t.pipe("M-73 249Q0 262 73 249", 4)
            out += pair(dart("M-27 94Q-42 144-26 189Q-42 229-44 252"))
        elif n == 11:
            out += inside(pair(pleat("M-18 57Q-24 102-1 119Q-28 110-18 57Z") +
                               pleat("M-1 124Q-29 132-61 106Q-40 140-1 124Z")))
            out += t.pipe("M-17 38L0 115L18 38", 4) + eyelet(0, 115, 8)
            out += dart("M1 124Q-23 162-51 180")
            for k in [282, 233]:
                for j in range(33):
                    x = -68 + 4.25*j
                    y = k + (1 - abs(j-16)/16) * 8
                    end = y + 52 + math.sin(j*.91)*4
                    out += pen(f"M{x} {y}Q{x+2} {y+32} {x-1.8} {end}",
                               (t.pale, t.color, t.deep, "#d3bf83")[j % 4], 2.25, .94)
                out += border(f"M-69 {k}Q0 {k+16} 69 {k}", t.pale, 3.5)
        elif n == 12:
            out += t.pipe("M-39 87Q0 123 39 87", 3.2)
            out += pair(dart("M-59 139L-30 125M-52 162Q-45 173-31 177"))
            out += waistline(b.paint, 15, 194) + ribbon(0, 197, b.paint, .48, 2)
            out += pair(b.piece("M-68 229Q-64 275-14 301L-6 304Q-34 286-80 303Q-78 256-68 229Z", shadow=False))
            out += pair(pen("M-69 238Q-57 281-15 299", IVORY, 1.7, .8))
        elif n == 13:
            out += t.pipe("M-39 82Q1 105 39 91", 3.6)
            out += inside(ruche(62, 145, -1, 11, 112))
            out += t.stitch("M-68 392Q14 382 68 357")
            out += pair(charm(-39, 87, 3.7))
        elif n == 14:
            out += tuck(0, 52, 6.1, 136, 7) + collar(t)
            out += waistline(t.paint, 26)
            out += inside(pleat("M-54 193Q-26 181 55 179Q-18 187-54 193Z"))
            out += pair(dart("M-16 202Q-26 242-23 280"))
        elif n == 15:
            d = "M-39 92Q-20 78 0 101Q20 78 39 92"
            out += pen(d, t.deep, 7, .8, ".4 7") + pen(d, IVORY, 5.4, 1, ".4 7")
            out += pair(dart("M-30 91C-45 121-26 144-26 178"))
            out += waistline(t.paint, 19, 186) + buckle(0, 187, 15, 12)
            out += pen("M-96 292Q0 313 96 292", "#fbefc9", 2.6)
        elif n == 16:
            out += pair(eyelet(-39, 91, 7.5, SILVER))
            out += inside(t.pipe("M-39 91C-23 144 23 144 39 91", 4))
            out += b.piece("M-51 185L14 200L53 185L56 202L8 218L-56 199Z", shadow=False)
            out += dart("M14 200L-26 212", b) + charm(13, 202, 3.1, SILVER)
            out += pair(b.stitch("M-94 433H-16"))

        # Shoulder and waist openings.
        elif n == 17:
            out += t.pipe("M-34 42Q-14 87 63 102", 5.7)
            out += inside(ruche(-42, 163, 1, 5, 84))
            out += eyelet(-44, 169, 15, SILVER)
            out += t.stitch("M-63 381Q0 391 63 381")
        elif n == 18:
            out += t.piece("M-80 93Q0 98 80 93L85 126Q0 138-85 126Z", shadow=False)
            out += pleat("M-78 110Q-34 121 74 103Q-7 117-78 110Z")
            out += pair(dart("M-34 132C-36 167-21 166-26 204Q-50 267-44 347"))
            out += dart("M-64 346Q0 360 64 346")
            out += pair(pleat("M-58 348Q-56 369-92 430Q-67 405-58 348Z"))
        elif n == 19:
            out += t.pipe("M-36 42L62 101", 4.7)
            out += inside(dart("M-57 101Q-13 136 15 134Q36 132 59 114"))
            out += t.piece("M-54 181L52 195Q65 222 76 258L-75 296Q-79 231-54 181Z", shadow=False)
            out += pen("M-69 290L71 254", t.pale, 1.55, .94)
            out += path("M-53 172L55 187L58 201L-54 186Z", t.deep, INK, 1.3)
            out += translate(buckle(0, 0, 23, 15), 35, 191, 1, 8)
        elif n == 20:
            out += collar(t) + tuck(0, 61, 5, 125, 7)
            out += pair(t.pipe("M59 146Q12 168 51 186", 3.1))
            out += dart("M-51 186Q0 200 51 186")
            out += pen("M-139 422Q0 447 139 422", t.pale, 2.1, .75)
        elif n == 21:
            crest = ("M-48 42Q-26 57-5 65Q16 79 67 101L64 135Q50 121 28 136"
                     "Q20 102-16 115Q-18 84-53 94Q-52 78-75 76Z")
            out += t.piece(crest)
            out += pleat("M-43 52L-51 93Q-38 77-43 52M-16 63L-20 112Q0 93-16 63"
                         "M18 85L24 133Q38 123 18 85M52 99L63 134Q64 111 52 99")
            out += pen("M-72 76Q-53 77-54 94Q-17 83-16 115Q20 102 28 136Q49 122 63 135",
                       IVORY, 2.5, .9)
            out += waistline(b.paint, 15, 194)
            out += pair(pleat("M-33 205Q-63 272-66 340Q-46 258-33 205Z"))
        elif n == 22:
            out += t.piece("M-79 93Q0 102 79 93L84 113Q0 124-84 113Z", shadow=False)
            out += inside(ruche(76, 252, -1, 3, 88))
            out += path("M-12 120L-9 168H9L12 120Z", t.deep, opacity=.46)
            for i in range(3):
                y = 124 + 13*i
                out += pair(charm(-11, y, 2.25, SILVER))
                out += pair(border(f"M-11 {y}L11 {y+12}", IVORY, 2.2))
            out += t.stitch("M-74 294Q0 311 74 294")
        elif n == 23:
            out += collar(t)
            out += border("M-25 42Q0 52 25 42M-26 56Q0 68 26 56", GOLD, 1.9)
            out += path("M0 69C-18 94 18 94 0 69Z", "#f5f5f3", GOLD, 2.35)
            out += border("M0 89Q20 108 62 117M-65 382Q0 389 65 382M65 384L69 347", GOLD, 2.8)
            out += pair(dart("M-34 121Q-23 176-33 219T-39 384"))
            for x, y in [(0, 62), (10, 96), (38, 110)]:
                out += translate(pen("M0 0C-17-10-17 8 0 0C17-10 17 8 0 0", GOLD, 2.8, 1)
                                + charm(0, 0, 3.2), x, y)
        elif n == 24:
            out += t.pipe("M-25 42C-22 83 22 83 25 42", 5)
            out += pair(dart("M-35 114Q-23 153-34 179"))
            out += waistline(b.deep, 11, 192)
            out += buckle(0, 194, 25, 12, SILVER)
            out += pair(dart("M-26 200Q-33 231-33 249", b)) + b.stitch("M-61 339H61")

        # Overlay garments, including unbroken underlayers and localized mesh.
        elif n == 25:
            out += t.pipe("M-35 45L-34 91Q0 94 34 91L35 45", 4.1)
            out += pair(dart("M-29 96Q-40 109-25 170"))
            out += waistline(t.paint, 25, 185)
            out += pen("M-115 291Q0 315 115 291M-118 299Q0 324 118 299", IVORY, 2.25, .94)
        elif n == 26:
            out += t.pipe("M-46 99Q-25 79 0 103Q25 79 46 99", 4.3)
            out += pair(dart("M-29 94Q-42 135-25 177Q-29 207-36 232"))
            out += inside(path("M-70 349Q0 360 70 349V389H-70Z", "url(#lace)", opacity=.61))
            out += pen("M-62 378Q0 384 62 378", t.deep, 9, .89, ".4 8")
            out += pen("M-62 378Q0 384 62 378", t.color, 6.1, .97, ".4 8")
        elif n == 27:
            out += pen("M-39 88L0 108L39 88", INK, 4, .65, ".6 5")
            out += pen("M-39 87L0 107L39 87", IVORY, 3.2, .94, ".6 5")
            out += pair(dart("M-32 100Q-43 136-23 180"))
            voile = "M-50 184Q-127 344-136 430Q-46 449 0 437Q56 449 136 430Q127 344 50 184Z"
            out += b.piece(voile, opacity=.42) + self.within(voile, group(self.flutes(184, 453), opacity=.8))
            out += border("M-136 430Q-46 449 0 437Q56 449 136 430", "#306387", 2.3)
            out += waistline(t.paint, 7)
        elif n == 28:
            cape_l = "M-31 47Q-103 36-148 251Q-80 287-12 214Q-57 125-31 47Z"
            out += pair(t.piece(cape_l, opacity=.49) +
                        self.within(cape_l, group(self.flutes(46, 278), "translate(-73 0)", .8)))
            out += pair(pen("M-145 244Q-78 281-16 211", t.deep, 1.65, .91))
            out += pair(daisy(-34, 57, "#fedcc1", .85, 10))
            out += pair(dart("M-26 101C-42 161-16 156-27 194Q-42 245-36 298"))
        elif n == 29:
            out += collar(t) + tuck(0, 62, 5.2, 136, 7)
            overlay = "M-48 145L-22 186L-48 227L-50 186Z"
            out += inside(pair(path(overlay, "#eee5dd") +
                         t.piece(overlay, "net", .72, .37) + path(overlay, "url(#gleam)") +
                         star(-42, 184, .88, IVORY) + star(-38, 201, .59, GOLD)))
            out += dart("M-70 219Q-36 278-56 432M70 219Q36 278 56 432")
            out += pen("M-76 427Q0 436 76 427", GOLD, 2.3)
        elif n == 30:
            hem = "M-39 90L0 126L39 90M-70 299Q0 303 70 299"
            out += pen(hem, "#81334e", 4, 1) + pen(hem, "#70223d", 8.6, 1, ".4 8")
            out += pen(hem, "#ce8795", 5, 1, ".4 8")
            out += pair(dart("M-29 105Q-42 122-26 187Q-39 249-38 292"))
        elif n == 31:
            out += pair(pleat("M-48 50L-51 105Q-57 89-48 50M-53 55L-56 81L-59 80Z"))
            out += t.pipe("M30 44Q10 114-53 176M-33 45L-7 109", 5.5)
            out += ribbon(-51, 175, t.paint, .78, -11)
            out += waistline(b.paint, 15, 194) + charm(0, 196, 3.3)
            out += pair(dart("M-32 203L-43 305", b))
            out += pair(b.stitch("M-77 301Q-51 307-8 301"))
        elif n == 32:
            mesh = ("M-64 121Q-61 161-51 186Q-103 289-116 381Q0 404 116 381"
                    "Q103 289 51 186Q61 161 64 121Q48 110 45 89H-45Q-48 110-64 121Z")
            out += b.piece(mesh, "gleam", .89, .3) + self.within(mesh, group(self.flutes(189, 404), opacity=.61))
            out += pen("M-115 375Q0 399 115 375", SILVER, 2.2, .89)
            out += waistline(b.color, 7) + star(0, 186, 1.24, SILVER)


        # Shorts, separates and short skirts.
        elif n == 33:
            out += border("M-33 45L0 122L33 45M0 122L-51 155", IVORY, 3.3)
            out += t.pipe("M-47 158Q-15 177 51 159", 5.2) + ribbon(49, 159, t.paint, .68, 18)
            out += waistline(b.paint, 13, 194)
            out += pair(pocket("M-28 200Q-35 225-65 224"))
            out += charm(0, 196) + dart("M1 202V247Q18 244 18 201", b)
            out += pair(b.piece("M-76 276Q-45 281-6 276L-4 295Q-39 300-80 296Z", "twill", .62, shadow=False))
            out += pair(pen("M-73 292H-12", "#e4bb7b", 1.1, .96, "3 2"))
        elif n == 34:
            out += collar(t) + zipline("M0 44V113") + pull(51)
            out += inside(pair(path("M-67 114L-50 106L-39 181L-55 167Z", IVORY) +
                               pen("M-41 106L-32 173", IVORY, 2.9, .93)))
            out += waistline(IVORY, 13, 194)
            out += pen("M-101 282Q0 307 101 282M-104 288Q0 313 104 288", t.color, 3.3, .92)
        elif n == 35:
            out += zipline("M-38 77L31 186") + translate(pull(0), -34, 82, 1, -30)
            out += t.piece("M-24 41L-57 68L-42 76L-58 84L-5 118L-17 73Z", shadow=False)
            out += t.piece("M24 41L50 58L43 65L61 81L5 116L17 75Z", shadow=False)
            out += pair(charm(-47, 85, 3.55, SILVER) + charm(-40, 66, 3.05, SILVER))
            out += pair(zipline("M-51 147L-28 159"))
            out += waistline(t.deep, 16, 196) + buckle(0, 197, 24, 17, SILVER)
            out += pair(pocket("M-62 224L-34 216") + charm(-46, 230, 3.8, SILVER))
            out += pair(b.stitch("M-72 289Q-45 295-8 289"))
        elif n == 36:
            out += collar(t) + border("M0 59Q-9 95 62 122M-25 41Q0 48 25 41", IVORY, 2.4)
            for x, y, angle in [(0, 62, 1), (9, 88, -26), (35, 108, -55)]:
                small_loop = pen("M0 0C-6-12-19 1-11 2Q-6 3 0 0C6-12 19 1 11 2Q6 3 0 0", IVORY, 2.7, 1)
                out += translate(small_loop + charm(0, 0, 2.85, IVORY), x, y, .87, angle)
            out += waistline(b.paint, 15, 193)
            out += pen("M-99 297Q0 321 99 297", t.color, 4.1, .97)
            out += pen("M-47 160Q-66 195-71 221", GOLD, 3.1, .9)
            out += charm(-71, 221, 4.7)
            out += "".join(pen(f"M-71 223L{-71+i} 251", t.deep, 1.5, .88) for i in range(-6, 7, 2))
        elif n == 37:
            out += pair(t.piece("M-28 40L-43 66L-20 79L0 60Z", shadow=False))
            out += t.pipe("M0 65V185", 7.2)
            out += "".join(charm(0, y, 3.6, "#77391f") for y in range(76, 174, 19))
            out += pair(t.piece("M-51 96H-13V137L-32 143L-51 137Z", "twill", shadow=False) +
                        tab(-52, 96, 40, t.paint))
            out += waistline(t.paint, 19) + buckle(0, 186, 26, 17, "#623325")
            out += pair(pocket("M-30 200L-67 225"))
            out += pair(t.piece("M-83 290L-5 291V311L-87 310Z", "twill", shadow=False))
            out += pair(t.stitch("M-82 305L-12 305"))
        elif n == 38:
            out += t.pipe("M-39 87H39M-51 165Q0 173 51 165", 6.6)
            out += waistline(b.paint, 15, 193)
            out += pair(dart("M-26 203Q-43 230-37 289", b))
            out += "".join(oval(-16 + j*4.1, 192 + math.sin(j/17*math.pi)*21, 3.8, 2.65,
                                "none", GOLD, 2.03) for j in range(18))
            out += charm(-17, 193) + charm(49, 193)
        elif n == 39:
            out += border("M-30 44C-30 113 30 113 30 44M-51 156Q0 162 51 156", b.color, 5)
            out += pair(border("M-48 53Q-39 97-64 122", b.color, 4))
            out += waistline(b.paint, 20, 197)
            out += inside(pair(pen("M-53 198Q-63 244-63 331", t.color, 7, 1) +
                               b.stitch("M-68 326Q-36 330-9 326")), self.bottom)
        elif n == 40:
            train = "M-52 181Q-81 214-130 385Q-59 353 52 208L49 182Z"
            out += b.piece(train, opacity=.5)
            out += self.within(train, pleat("M-40 195L-129 380Q-68 282-40 195Z"
                                          "M-39 208L-95 380Q-59 313-39 208Z"
                                          "M-11 193L-51 342Q-25 299-11 193Z"))
            out += pen("M-124 376Q-59 345 48 208", b.pale, 2.5, .9)
            out += waistline(b.paint, 10, 188)
            out += inside(ruche(-61, 72, 1, 5, 94))
            out += daisy(-43, 60, "#a22d5d", 1.8, -15) + daisy(-43, 60, "#eb799b", 1.26, 22)
            out += charm(-43, 60, 4.2, "url(#pearl)")

        # Swim pieces: bonded edges, secured lining, cover-ups and straps.
        elif n == 41:
            d = "M-19 43L0 113L20 43M0 113L-50 174"
            out += border(d, IVORY, 4.6)
            out += inside(ruche(-55, 155, 1, 4, 91))
            out += waistline(t.paint, 12)
            wave = "M-90 289q11-8 22 0t22 0t22 0t22 0t22 0t22 0t22 0t22 0"
            out += inside(pen(wave, IVORY, 3.6, 1) + group(pen(wave, IVORY, 3.6, 1), "translate(0 10)"))
        elif n == 42:
            out += border("M-39 87Q0 125 39 87M-60 148Q0 155 60 148", IVORY, 4.1)
            out += pair(dart("M-59 125Q-30 148 0 131"))
            out += waistline(b.paint, 18, 195)
            out += pair(border("M-70 285Q-42 271-8 286", IVORY, 3.9))
            out += pair(pen("M-69 279Q-42 266-9 280", IVORY, 2.6, .99))
        elif n == 43:
            stripe = "M-68 105Q-64 186-79 298H-57C-26 218-22 150-50 104Z"
            out += inside(pair(path(stripe, "#f3efe2", t.deep, 1.15)))
            out += path("M-64 94Q0 90 64 94V116Q0 111-64 116Z", IVORY, t.deep, 1.55)
            out += pair(pen("M-60 116L-49 151", INK, 2.3, .44))
            out += pair(t.stitch("M-71 289Q-36 295-7 289"))
        elif n == 44:
            out += t.pipe("M-39 87C-27 139 27 139 39 87", 4.3)
            outer = "M-53 180Q-98 235-97 366L-71 386Q22 387 96 332L70 213L52 186Z"
            upper = "M-53 182Q-101 221-100 371Q-15 343 80 244L54 186Z"
            out += b.piece(outer, "palm", .63, .69)
            out += b.piece(upper, "palm", .77, .65)
            out += pleat("M55 187Q-66 273-90 353Q-39 255 55 187Z"
                         "M57 185Q-34 240-74 275Q-9 238 57 185Z")
            out += ribbon(53, 192, b.paint, .9, -23)
            out += border("M-98 366Q-15 337 78 240", "#e0f1da", 2.8)
        elif n == 45:
            out += t.pipe("M-40 47Q-1 89 62 101", 4.5)
            out += eyelet(-45, 64, 11)
            out += t.pipe("M-51 186Q-26 167-59 151", 4.1)
            out += inside(ruche(74, 224, -1, 6, 96))
            out += ribbon(68, 247, t.paint, .68, -24)
            out += t.stitch("M-87 298Q-4 319 82 284")
        elif n == 46:
            out += pair(border("M-22 45Q-47 94-63 120", "#6dc5cf", 7.8))
            out += collar(t) + zipline("M0 44V137") + pen("M0 46V135", IVORY, 2.6, .97) + pull(53)
            out += t.pipe("M-51 196Q0 203 51 196", 5)
            out += inside(pair(pen("M-52 200Q-67 229-72 311", "#6dc5cf", 7, .9)), self.bottom)
            out += pair(b.stitch("M-77 305Q-43 311-7 305"))
        elif n == 47:
            drape = "M-71 58Q-91 121-67 199Q-35 201-4 185Q-47 136-32 40Z"
            out += waistline(b.paint, 12, 193)
            out += pair(b.piece(drape, opacity=.71) +
                        pen("M-32 42Q-47 136-4 185", b.pale, 5.1, .97) +
                        pen("M-45 55Q-78 142-33 186", b.deep, 1.1, .46))
            out += ribbon(0, 186, b.paint, .84)
            out += pair(b.stitch("M-85 295L-11 298"))
        elif n == 48:
            out += border("M-38 90Q-17 82 0 101Q17 82 38 90", IVORY, 4)
            out += ribbon(0, 101, IVORY, .68)
            out += waistline(IVORY, 16) + buckle(0, 186, 18, 15)
            out += border("M-112 300Q0 326 112 300", IVORY, 6)
        return out

    def render(self):
        end = [345, 306, 441, 442, 310, 388, 315, 442, 441, 324, 350, 306,
               399, 442, 315, 442, 393, 441, 306, 443, 441, 311, 390, 348,
               322, 384, 443, 309, 441, 308, 313, 393, 299, 312, 302, 320,
               314, 295, 337, 385, 320, 296, 301, 391, 314, 318, 308, 320][self.n-1]
        start = {14: 23, 18: 88, 22: 89, 43: 91}.get(self.n, 32)
        room = {2: 1.13, 7: 1.13, 19: 1.12, 22: 1.08, 24: 1.13, 25: 1.26, 28: 1.12,
                31: 1.07, 35: 1.13, 40: 1.07, 46: 1.13, 47: 1.06}.get(self.n, 1.36)
        zoom = min(room, 409 / (end - start))
        x = {19: 209, 40: 194}.get(self.n, 180)
        shift = f"translate({x} 236) scale({zoom:.4f}) translate(0 {-((end+start)/2):.1f})"
        return group(self.construct() + self.detail(), shift)


def check_bounds(svg, cards):
    """Ask Inkscape for the painted bounds, excluding each flat's paper."""
    output = subprocess.run(
        ["inkscape", str(svg), "--query-all"], check=True, stdout=subprocess.PIPE, text=True
    ).stdout
    bounds = {}
    for row in output.splitlines():
        code, *coords = row.split(",")
        if re.fullmatch("T[0-9]{2}", code):
            bounds[code] = tuple(map(float, coords))
    margins = []
    for card in cards:
        i, code = card["index"], card["code"]
        x, y, width, height = bounds[code]
        x -= i % COLS * W
        y -= i // COLS * H
        margin = min(x, y, W - x - width, H - y - height)
        if margin < 0 or min(width, height) <= 0:
            raise ValueError(f"{code} has invalid drawing bounds {bounds[code]}")
        margins.append(margin)
    print(f"{len(cards)} flats, smallest cell margin {min(margins):.1f} px")


def sheet(cards):
    cells = []
    defs = [notions()]
    for card in cards:
        flat = Flat(card)
        i = card["index"]
        paper = ("#f7f5f2", "#faf6f2", "#f6f2ee", "#f5f5f3")[(i + i // 8) % 4]
        name = escape(card["name"])
        art = f'<title>{card["code"]} · {name}</title><rect width="360" height="480" fill="{paper}"/>'
        art += f'<g id="{flat.key}">{flat.render()}</g>'
        defs.extend(flat.defs)
        cells.append(group(art, f"translate({i % COLS * W} {i // COLS * H})"))
    width, height = W * COLS, H * len(ROWS)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" '
            f'viewBox="0 0 {width} {height}" stroke-linejoin="round" stroke-linecap="round">'
            + "<defs>" + "".join(defs) + "</defs>\n" + "\n".join(cells) + "</svg>")


if __name__ == "__main__":
    main()
