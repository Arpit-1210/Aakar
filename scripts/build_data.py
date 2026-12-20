"""
Builds the app's venue data from the organiser's floor-plan PDF.

Inputs
  scripts/raw_extract.json   stall rectangles + OCR (made by scripts/extract_layout.py)
  the floor-plan PDF          for walls, coloured blocks and premium (red star) marks

Outputs (src/data/)
  stalls.json    every stall: number, hall, position/size in metres, exhibitor, sector, status
  venue.json     halls, zones, walls, gates, amenities, bounds
  navgrid.json   0.5 m walkability grid used by the A* router (run-length encoded)
  sectors.json   sector list with colours

Usage: python3 scripts/build_data.py path/to/layout.pdf
"""
import json, re, sys, math, os
import numpy as np
import pymupdf, cv2

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "src", "data")
PDF = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "layout.pdf")
M = 28.3465  # PDF points per metre (plan is 1:100 cm grid)

raw = json.load(open(os.path.join(HERE, "raw_extract.json")))
R, O = raw["rects"], raw["ocr"]
doc = pymupdf.open(PDF)
page = doc[0]

# --------------------------------------------------------------- corrections
DROP = {0, 1, 2, 3, 145, 146, 268, 269}          # sponsor logos / tiny symbols
SERVICE = {102: ("office", "Account Office"), 300: None, 301: None, 524: None, 532: None,
           534: ("storage", "Storage for Client"), 535: ("storage", "Storage for Client"),
           536: ("food", "Food Stall"), 537: ("food", "Food Stall"), 538: ("food", "Food Stall"),
           539: ("food", "Food Stall"), 540: ("food", "Food Stall")}
NAME_FIX = {
    22: "STE", 82: "CHANDANI HANDICRAFT", 133: "KAPSUN", 175: "GI",
    296: "JAIN DECOR PVT. LTD.", 297: "MD (logo)", 298: "NVC", 299: "SHIVA CARPETS",
    302: "TENTMART", 303: "WONDERPLAST", 304: "RAJ FLOWERS LLP", 305: "SHUBHAM NON WOVENS (SAHIL INTERNATIONAL)",
    306: "TENTMART", 307: "OBEETEE CARPETS & HOME", 308: "MIHIR FOUNTAINS (MIHIR ENGINEERING CO)",
    309: "GARDEN'S NEED", 310: "AXT", 311: "SAGAR TEXTILES", 312: "MAHALAXMI DYING & TENT WORKS",
    313: "CHAWLA CARPETS", 314: "INTERIORS & MORE", 315: "MARUTI CARPET", 316: "RAJ COOLING SYSTEMS PVT LTD",
    317: "SUNDARAM DHARMESH TEXTILES", 318: "GOLDEN (logo)", 101: "THE LIGHT JWEL", 121: "SPRECH",
    160: "BHARAT", 199: "N LABS", 222: "RAJ FURNITURE", 223: "DESIGNO INTERNATIONAL", 258: "PADAMAVATI",
    295: "CRL", 152: "GINNI DESIGN", 153: "CLASSIC HANDICRAFT", 118: "ZI", 383: "J P FLOWER",
    439: "MAHAJAN STEEL", 457: "MAHAJAN STEEL", 456: "PATEL LIGHTS", 458: "PATEL LIGHTS",
    17: "MT@T", 112: "HIJI TECHNOLOGY", 348: "AANAND HANDLOOM", 476: "SNWAC INC", 477: "SNWAC INC",
    502: "SNWAC INC", 503: "SNWAC INC", 520: "KAN", 82.5: "",
}
NUM_FIX = {138: ["1517"], 305: ["B3"], 306: ["1204"], 311: ["1102"], 316: ["903"], 317: ["902"], 318: ["901"],
           340: ["1107"], 341: ["1107B"]}
EXTRA = [  # vector rects the image segmentation missed (metres)
    dict(nums=["1718"], name="", box=(136.1, 82.8, 146.1, 85.8)),
    dict(nums=["1758"], name="", box=(41.1, 101.9, 50.1, 104.9)),
    dict(nums=["1280"], name="TENTMART", box=(4.6, 220.8, 7.6, 238.8)),
]
BOOKED_NO_NAME = {"BOOKED"}

SECTORS = [
    ("tents-structures", "Tents & Structures", "#7c3aed", ["TENT", "MANDAP", "STRUCTURE", "PREFAB", "TARPAULIN", "HANGER", "KAPSUN", "CANOPY", "PANDAL", "IRON VIEW", "FABRICATOR", "STEEL", "METAL", "WOVEN"]),
    ("fabrics-textiles", "Fabrics & Textiles", "#db2777", ["TEXTILE", "FABRIC", "HANDLOOM", "FURNISHING", "PRINT", "TEX", "DYING", "NON WOVEN", "SUJATA FAB", "JATIN"]),
    ("carpets-flooring", "Carpets & Flooring", "#b45309", ["CARPET", "GRASS", "FLOOR", "RUG"]),
    ("flowers-decor", "Flowers & Décor", "#16a34a", ["FLOWER", "FLEURISTE", "FLORAL", "DECOR", "GARDEN", "PLANT", "BACK DROP", "INTERIORS", "SAJAVAT", "DESIGN", "CANDLE", "WEDDING", "ROSE"]),
    ("lighting-sfx", "Lighting & SFX", "#f59e0b", ["LIGHT", "LED", "LAMP", "JWEL", "ELECTRICAL", "SFX", "FOUNTAIN", "TECHNOLOGY", "DIZITAL", "VISON"]),
    ("furniture", "Furniture", "#0ea5e9", ["FURNITURE", "SOFA", "CHAIR", "WOOD", "BAZAR"]),
    ("cooling", "Coolers & Fans", "#06b6d4", ["COOLER", "AIRCON", "AIR", "FAN", "COOL", "HYDRAULIC", "MOTORS", "FITNESS"]),
    ("catering-crockery", "Catering & Crockery", "#ef4444", ["TABLEWARE", "MELAMINE", "CHEF", "CROCKERY", "KITCHEN", "GLASS", "PLASTIC", "PLAST", "POLYPECK", "MUG", "IMPEX GLASS"]),
    ("handicrafts-art", "Handicrafts & Art", "#a16207", ["HANDICRAFT", "HANDICARAFT", "ART", "CRAFT", "MIRROR", "HAND WORKS", "STAR ART"]),
    ("events-services", "Events & Services", "#64748b", ["EVENT", "ADVERTISEMENT", "PLANNER", "AGENCY", "ENTERPRISE", "TRADERS", "SALES", "INDUSTRIES", "CORPORATION", "EXPORT", "OVERSEAS", "PVT", "SUPPLIER", "ENGINEERING", "BROTHER", "CO"]),
]
OTHER = ("general", "General / To be confirmed", "#94a3b8")
SECTOR_FIX = {  # known exhibitors whose names don't reveal the sector
    "FIBRETECH": "tents-structures", "WPS": "tents-structures", "KHC": "general", "SUPERTEC": "general",
    "WONDERPLAST": "catering-crockery", "NVC": "lighting-sfx", "MD (logo)": "general", "SHUBHAM": "fabrics-textiles",
    "MAHAVIRA TENT": "tents-structures", "NORTH POLE": "cooling", "KHAITAN": "cooling", "HARMAN": "cooling",
    "ECO COOL": "cooling", "CHEERY FAN": "cooling", "JINDAL": "general", "BAYBREEZE": "cooling",
    "SAMIRA TENT": "tents-structures", "SAJID TENT": "tents-structures", "ROYAL MANDAP": "tents-structures",
    "THE DECOR CAFE": "flowers-decor", "THE WOW": "events-services", "MANGO COOLER": "cooling",
    "TENT BAZZAR": "tents-structures", "VIGORUS": "general", "TENTMART": "tents-structures", "MAHALAXMI": "tents-structures",
    "GOLDEN (logo)": "general", "CHAWLA": "carpets-flooring", "OBEETEE": "carpets-flooring",
}


def classify(name):
    if not name:
        return None
    up = name.upper()
    for k, v in SECTOR_FIX.items():
        if k.upper() in up:
            return v
    for slug, _, _, kws in SECTORS:
        for k in kws:
            if re.search(r"(^|[^A-Z])" + re.escape(k) + r"([^A-Z]|$)", up) or (len(k) > 4 and k in up):
                return slug
    return OTHER[0]


def clean_name(txt):
    lines = [l.strip() for l in txt.split("\n") if l.strip()]
    keep = []
    for l in lines:
        if re.fullmatch(r"[\dOoIl/(]{1,3}\s*[xX]\s*[\dOoIl/(]{1,3}.*", l):
            continue  # size label like 12x4
        if len(re.sub(r"[^A-Za-z]", "", l)) < 2:
            continue
        l = re.sub(r"\s*[|~\\/_—\-]+\s*$", "", l)
        l = re.sub(r"^\d+[xX]\d+\s*\|?\s*", "", l)
        keep.append(l)
    n = " ".join(keep).strip()
    n = re.sub(r"\s+", " ", n).strip(" .|")
    return n.upper()


def size_label(w, h):
    a, b = sorted((round(w * 2) / 2, round(h * 2) / 2), reverse=True)
    f = lambda v: str(int(v)) if v == int(v) else str(v)
    return f"{f(a)}x{f(b)}"


# --------------------------------------------------------------- premium stars
pix_cache = {}


def has_star(box):
    x0, y0, x1, y1 = [v * M for v in box]
    s = 1.6 * M
    clip = pymupdf.Rect(x1 - s, y1 - s, x1 + 0.3 * M, y1 + 0.3 * M)
    p = page.get_pixmap(matrix=pymupdf.Matrix(1, 1), clip=clip, alpha=False)
    im = np.frombuffer(p.samples, np.uint8).reshape(p.height, p.width, 3).astype(int)
    red = (im[..., 0] > 190) & (im[..., 1] < 90) & (im[..., 2] < 90)
    return bool(red.sum() > 0.18 * im.shape[0] * im.shape[1])


def is_yellow(box):
    x0, y0, x1, y1 = [v * M for v in box]
    clip = pymupdf.Rect(x0 + 0.3 * M, (y0 + y1) / 2 - 0.3 * M, x0 + 0.9 * M, (y0 + y1) / 2 + 0.3 * M)
    p = page.get_pixmap(matrix=pymupdf.Matrix(1, 1), clip=clip, alpha=False)
    im = np.frombuffer(p.samples, np.uint8).reshape(p.height, p.width, 3).astype(int)
    y = (im[..., 0] > 220) & (im[..., 1] > 200) & (im[..., 2] < 80)
    return y.mean() > 0.4


# --------------------------------------------------------------- stalls
stalls, services = [], []
for o in O:
    i = o["i"]
    if i in DROP:
        continue
    r = R[i]
    box = (r["x"] / M, r["y"] / M, (r["x"] + r["w"]) / M, (r["y"] + r["h"]) / M)
    if i in SERVICE:
        if SERVICE[i]:
            services.append(dict(kind=SERVICE[i][0], name=SERVICE[i][1], box=box))
        continue
    nums = NUM_FIX.get(i) or [re.sub(r"[ab]$", lambda m: m.group(0).upper(), n) for n in o["nums"] if re.match(r"^(\d{3,4}[AB]?|[AB]\d)$", n, re.I)]
    nums = [n.upper() for n in nums]
    if not nums:
        print("skip (no number):", i, o["txt"][:40])
        continue
    name = NAME_FIX.get(i, clean_name(o["txt"]))
    stalls.append(dict(nums=nums, name=name, box=box))
for e in EXTRA:
    stalls.append(dict(nums=e["nums"], name=e["name"], box=e["box"]))

# hall from number / position
lower_x = {}
for s in stalls:
    n = s["nums"][0]
    if n[0].isdigit():
        digits = re.match(r"\d+", n).group(0)
        h = int(digits[:-2])
        s["hall"] = h
        if h in (9, 10, 11, 12):
            cx = (s["box"][0] + s["box"][2]) / 2
            lo, hi = lower_x.get(h, (999, -999))
            lower_x[h] = (min(lo, cx), max(hi, cx))
for s in stalls:
    if "hall" not in s:
        cx = (s["box"][0] + s["box"][2]) / 2
        s["hall"] = min(lower_x, key=lambda h: 0 if lower_x[h][0] <= cx <= lower_x[h][1] else min(abs(cx - lower_x[h][0]), abs(cx - lower_x[h][1])))

used_ids = set()
out_stalls = []
for s in stalls:
    x0, y0, x1, y1 = s["box"]
    sid = s["nums"][0]
    while sid in used_ids:
        sid += "-2"
    used_ids.add(sid)
    name = s["name"]
    status = "booked" if name else "available"
    if name in BOOKED_NO_NAME:
        name, status = "", "booked"
    sector = classify(name) if name else None
    out_stalls.append(dict(
        id=sid, numbers=s["nums"], hall=s["hall"],
        x=round(x0, 2), y=round(y0, 2), w=round(x1 - x0, 2), h=round(y1 - y0, 2),
        size=size_label(x1 - x0, y1 - y0), area=round((x1 - x0) * (y1 - y0)),
        exhibitor=name.title().replace("Pvt. Ltd.", "Pvt. Ltd.") if name else "",
        sector=sector, status=status, premium=bool(has_star(s["box"])), highlight=bool(is_yellow(s["box"])),
    ))

# Title-case cleanup that keeps short acronyms upper case
def nice(n):
    if not n:
        return n
    letters = re.sub(r"[^A-Za-z]", "", n)
    if " " not in n.strip() and len(letters) <= 4:
        return n.upper()
    words = []
    for w in n.split(" "):
        core = re.sub(r"[^A-Za-z]", "", w)
        if core and (not re.search(r"[AEIOUaeiou]", core) or len(core) == 1 or "/" in w or "." in w and len(core) <= 3):
            words.append(w.upper())
        else:
            words.append(w[:1].upper() + w[1:].lower())
    out = " ".join(words)
    return out.replace("Llp", "LLP").replace("(Logo)", "(logo)").replace("Pvt. Ltd.", "Pvt. Ltd.").replace(" Ltd", " Ltd")
POST = {"Twins SKY Fabric": "Twins Sky Fabric", "B -brown Art": "B-Brown Art", "JOGI": "Jogi",
        "Vizamo Plast India (XS": "Vizamo Plast India", "Mihir Fountains (mihir Engineering Co)": "Mihir Fountains (Mihir Engineering Co)",
        "Shubham Non Wovens (sahil International)": "Shubham Non Wovens (Sahil International)", "Snwac Inc": "Snwac Inc.",
        "Jain Decor PVT. LTD.": "Jain Decor Pvt. Ltd.", "Global Fibretech PVT LTD": "Global Fibretech Pvt Ltd",
        "Raj Cooling Systems PVT LTD": "Raj Cooling Systems Pvt Ltd", "Vigorus PVT LTD": "Vigorus Pvt Ltd", "Tentmart": "TentMart",
        "MM Infrastrucure": "MM Infrastructure", "The Wow Suprise": "The Wow Surprise", "Kition Led": "Kition LED"}
for s in out_stalls:
    s["exhibitor"] = nice(s["exhibitor"].upper()) if s["exhibitor"] else ""
    s["exhibitor"] = POST.get(s["exhibitor"], s["exhibitor"])

out_stalls.sort(key=lambda s: (s["hall"], s["id"]))

# --------------------------------------------------------------- venue geometry
REGIONS = {  # walkable areas (metres)
    "top": (9.1, 71.8, 146.1, 108.7),
    "h1415": (9.9, 108.7, 146.1, 195.7),
    "h1617": (146.1, 81.8, 201.6, 166.8),
    "reg": (146.1, 166.8, 201.6, 205.8),
    "lower": (3.6, 205.8, 201.6, 330.8),
}
HALLS = [
    dict(id=17, name="Hall 17", box=(9.1, 71.8, 146.1, 106.8), label=(132, 76)),
    dict(id=15, name="Hall 15", box=(9.9, 108.7, 145.9, 152.0), label=(137, 129)),
    dict(id=14, name="Hall 14", box=(9.9, 152.0, 145.9, 195.7), label=(137, 174)),
    dict(id=16, name="Hall 16", box=(146.1, 81.8, 201.6, 166.8), label=(193, 76)),
    dict(id=12, name="Hall 12", box=(3.6, 205.8, 54.0, 330.8), label=(27, 333)),
    dict(id=11, name="Hall 11", box=(54.0, 205.8, 102.5, 330.8), label=(76, 333)),
    dict(id=10, name="Hall 10", box=(102.5, 205.8, 150.5, 330.8), label=(127, 333)),
    dict(id=9, name="Hall 9", box=(150.5, 205.8, 201.6, 330.8), label=(176, 333)),
]
# fill colours from the vector drawing
teal, green = (0.33, 0.77, 0.81), (0.0, 0.65, 0.32)
washrooms, gates_lower = [], []
for d in page.get_drawings():
    f = d.get("fill")
    if not f:
        continue
    f = tuple(round(v, 2) for v in f)
    r = d["rect"]
    b = (r.x0 / M, r.y0 / M, r.x1 / M, r.y1 / M)
    if f == teal and abs(r.width / M - 8) < 0.3:
        washrooms.append(b)
    if f == green and abs(r.width / M - 7) < 0.3:
        gates_lower.append(b)

amenities = []
for b in washrooms:
    amenities.append(dict(kind="washroom", name="Washroom", box=b))
amenities += [
    dict(kind="washroom", name="Toilets (Gents / Ladies)", box=(9.8, 142.0, 15.1, 152.0)),
    dict(kind="washroom", name="Toilets (Gents / Ladies)", box=(9.8, 153.5, 15.1, 163.5)),
    dict(kind="food", name="AITDWO Langar", box=(9.1, 71.8, 39.6, 89.8)),
    dict(kind="food", name="Visitor Cafeteria", box=(9.1, 89.8, 39.6, 106.8)),
    dict(kind="registration", name="Registration Area", box=REGIONS["reg"]),
    dict(kind="zone", name="SFX Demo Zone (demo allowed)", box=(39.6, 71.8, 90.6, 106.9)),
    dict(kind="service", name="Service block", box=(193.6, 81.8, 201.6, 87.3)),
]
for s in services:
    amenities.append(dict(kind=s["kind"], name=s["name"], box=s["box"]))
gates = []
for b in gates_lower:
    hall = next(h["id"] for h in HALLS if h["box"][0] <= (b[0] + b[2]) / 2 <= h["box"][2] and h["id"] in (9, 10, 11, 12))
    top = b[1] < 260
    gates.append(dict(kind="entry", name=f"Hall {hall} Entry/Exit ({'front' if top else 'back'})", x=round((b[0] + b[2]) / 2, 2), y=205.8 if top else 330.8))
gates += [
    dict(kind="entry", name="Hall 9 Entrance (from Registration)", x=176.0, y=205.8),
    dict(kind="exit", name="Exit (Hall 16 east)", x=201.6, y=98.8),
    dict(kind="exit", name="Exit (Hall 16 east)", x=201.6, y=131.2),
    dict(kind="exit", name="Hall 14 Exit", x=30.1, y=195.9),
    dict(kind="exit", name="Hall 14 Exit", x=79.7, y=195.9),
    dict(kind="exit", name="Hall 14 Exit", x=127.4, y=195.9),
]
START = dict(name="Registration Desk", x=173.9, y=186.0)

# walls: hall 14/15 black strokes from the PDF, simplified to segments
walls = []
for d in page.get_drawings():
    col = d.get("color")
    w = d.get("width") or 0
    if not col or d["type"] not in ("s", "fs"):
        continue
    if max(col) < 0.05 and w >= 1.8:
        for it in d["items"]:
            if it[0] == "l":
                a, b = it[1], it[2]
                L = math.hypot(a.x - b.x, a.y - b.y) / M
                if L >= 0.8:
                    walls.append([round(a.x / M, 2), round(a.y / M, 2), round(b.x / M, 2), round(b.y / M, 2)])
# manual walls: SFX facade, half partition, outer outlines with openings
def hwall(x0, x1, y, gaps=()):
    xs = [x0]
    for g0, g1 in sorted(gaps):
        xs += [g0, g1]
    xs.append(x1)
    return [[xs[k], y, xs[k + 1], y] for k in range(0, len(xs), 2) if xs[k + 1] - xs[k] > 0.2]
def vwall(y0, y1, x, gaps=()):
    return [[a[1], a[0], a[3], a[2]] for a in hwall(y0, y1, x, gaps)]
manual = []
manual += vwall(71.8, 106.8, 39.6, [(77.5, 80.5), (98.0, 101.0)])
manual += vwall(71.8, 106.8, 90.6, [(77.5, 80.5), (98.0, 101.0)])
manual += hwall(146.1, 201.6, 167.2)                                  # half partition (no entry)
gate_gaps = [(g["x"] - 3.5, g["x"] + 3.5) for g in gates if g["kind"] == "entry" and abs(g["y"] - 205.8) < 0.1]
manual += hwall(3.6, 201.6, 205.8, gate_gaps)                          # lower block front
manual += hwall(3.6, 201.6, 330.8, [(g["x"] - 3.5, g["x"] + 3.5) for g in gates if abs(g["y"] - 330.8) < 0.1])
manual += vwall(205.8, 330.8, 3.6) + vwall(205.8, 330.8, 201.6)
manual += hwall(9.1, 146.1, 71.8) + vwall(71.8, 108.4, 9.1) + hwall(146.1, 201.6, 81.8)
manual += vwall(81.8, 205.8, 201.6, [(97.3, 100.3), (129.7, 132.7)])
manual += vwall(71.8, 81.8, 146.1)
manual += vwall(195.7, 205.8, 146.1)
walls += manual

# --------------------------------------------------------------- nav grid (0.5 m)
CELL = 0.5
X0, Y0, X1, Y1 = 2.0, 70.0, 204.0, 333.0
cols, rows = int((X1 - X0) / CELL), int((Y1 - Y0) / CELL)
grid = np.zeros((rows, cols), np.uint8)  # 1 = walkable
def cells(box, shrink=0.0):
    x0, y0, x1, y1 = box
    c0 = max(0, int(math.floor((x0 + shrink - X0) / CELL)))
    c1 = min(cols, int(math.ceil((x1 - shrink - X0) / CELL)))
    r0 = max(0, int(math.floor((y0 + shrink - Y0) / CELL)))
    r1 = min(rows, int(math.ceil((y1 - shrink - Y0) / CELL)))
    return r0, r1, c0, c1
for b in REGIONS.values():
    r0, r1, c0, c1 = cells(b)
    grid[r0:r1, c0:c1] = 1
# obstacles
for s in out_stalls:
    r0, r1, c0, c1 = cells((s["x"], s["y"], s["x"] + s["w"], s["y"] + s["h"]), 0.05)
    grid[r0:r1, c0:c1] = 0
for a in amenities:
    if a["kind"] in ("registration", "zone"):
        continue
    r0, r1, c0, c1 = cells(a["box"], 0.05)
    grid[r0:r1, c0:c1] = 0
wm = np.zeros((rows * 4, cols * 4), np.uint8)
for (ax, ay, bx, by) in walls:
    p1 = (int((ax - X0) / CELL * 4), int((ay - Y0) / CELL * 4))
    p2 = (int((bx - X0) / CELL * 4), int((by - Y0) / CELL * 4))
    cv2.line(wm, p1, p2, 1, 2)
wcell = wm.reshape(rows, 4, cols, 4).max(axis=(1, 3))
grid[wcell > 0] = 0

# connectivity check from the registration desk
from collections import deque
sr, sc = int((START["y"] - Y0) / CELL), int((START["x"] - X0) / CELL)
seen = np.zeros_like(grid)
dq = deque([(sr, sc)]); seen[sr, sc] = 1
while dq:
    r, c = dq.popleft()
    for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        nr, nc = r + dr, c + dc
        if 0 <= nr < rows and 0 <= nc < cols and grid[nr, nc] and not seen[nr, nc]:
            seen[nr, nc] = 1; dq.append((nr, nc))
unreach = []
for s in out_stalls:
    r0, r1, c0, c1 = cells((s["x"], s["y"], s["x"] + s["w"], s["y"] + s["h"]))
    ring = seen[max(0, r0 - 1):r1 + 1, max(0, c0 - 1):c1 + 1]
    if ring.sum() == 0:
        unreach.append(s["id"])
print("walkable cells", int(grid.sum()), "reachable", int(seen.sum()), "unreachable stalls", unreach)
grid = (grid & seen).astype(np.uint8)

flat = grid.flatten()
rle, cur, n = [], int(flat[0]), 0
for v in flat:
    if v == cur:
        n += 1
    else:
        rle.append(n); cur = int(v); n = 1
rle.append(n)

# --------------------------------------------------------------- write
os.makedirs(OUT, exist_ok=True)
sectors = [dict(slug=s[0], name=s[1], color=s[2]) for s in SECTORS] + [dict(slug=OTHER[0], name=OTHER[1], color=OTHER[2])]
rb = lambda b: [round(v, 2) for v in b]
venue = dict(
    event=dict(name="13th AAKAR 2027", subtitle="Tent Decor Asia · SFX & Light Expo", dates="11–14 August 2027",
               startDate="2027-08-11", endDate="2027-08-14", venue="India Expo Mart, Greater Noida",
               halls="Hall 9 · 10 · 11 · 12 · 14 · 15 · 16 · 17", organiser="Aakar Exhibition Pvt. Ltd.",
               supportedBy="All India Tent Dealers Welfare Organisation (Regd.), New Delhi",
               sponsors=["Raj Air Cooler", "Padmawati German Hanger Tent"]),
    bounds=[X0, Y0, X1, Y1],
    regions={k: rb(v) for k, v in REGIONS.items()},
    halls=[dict(id=h["id"], name=h["name"], box=rb(h["box"]), label=list(h["label"])) for h in HALLS],
    amenities=[dict(id=f"{a['kind']}-{k+1}", kind=a["kind"], name=a["name"], box=rb(a["box"])) for k, a in enumerate(amenities)],
    gates=[dict(id=f"gate-{k+1}", **g) for k, g in enumerate(gates)],
    start=START,
    walls=walls,
)
json.dump(out_stalls, open(os.path.join(OUT, "stalls.json"), "w"), indent=1)
json.dump(venue, open(os.path.join(OUT, "venue.json"), "w"))
json.dump(dict(cell=CELL, x0=X0, y0=Y0, cols=cols, rows=rows, rle=rle), open(os.path.join(OUT, "navgrid.json"), "w"))
json.dump(sectors, open(os.path.join(OUT, "sectors.json"), "w"), indent=1)
print(len(out_stalls), "stalls,", sum(1 for s in out_stalls if s["status"] == "available"), "available,",
      sum(1 for s in out_stalls if s["premium"]), "premium; amenities", len(amenities), "gates", len(gates), "walls", len(walls))
