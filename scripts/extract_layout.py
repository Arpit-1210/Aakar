"""
Step 1 of the data pipeline: find every stall rectangle on the organiser's floor-plan PDF and OCR its labels.

The plan is a CorelDRAW export at 1 m = 28.3465 pt with all text converted to curves, so:
  1. render the page, treat dark strokes as walls, and keep enclosed rectangular regions >= 1.8 m (stalls)
  2. OCR red text (stall numbers) and dark text (company name, size) inside each one

Writes scripts/raw_extract.json. Then run build_data.py, which applies manual corrections and builds the app data.
Needs: pip install pymupdf opencv-python-headless pytesseract numpy, plus the tesseract binary.
Usage: python3 scripts/extract_layout.py scripts/layout.pdf
"""
import json, os, sys
from multiprocessing import Pool
import cv2, numpy as np, pymupdf, pytesseract

HERE = os.path.dirname(os.path.abspath(__file__))
PDF = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "layout.pdf")
M = 28.3465


def segment():
    page = pymupdf.open(PDF)[0]
    c = np.frombuffer(page.get_pixmap(matrix=pymupdf.Matrix(1, 1), alpha=False).samples, np.uint8)
    pix = page.get_pixmap(matrix=pymupdf.Matrix(1, 1), alpha=False)
    c = c.reshape(pix.height, pix.width, 3)
    g = cv2.cvtColor(c, cv2.COLOR_RGB2GRAY)
    r, gg, b = c[..., 0].astype(int), c[..., 1].astype(int), c[..., 2].astype(int)
    wall = (g < 140).astype(np.uint8)
    wall[(r > 170) & (gg < 120) & (b < 120)] = 0  # red stall numbers are not walls
    n, lab, st, _ = cv2.connectedComponentsWithStats(1 - wall, connectivity=4)
    out = []
    for i in range(1, n):
        x, y, w, h, _a = st[i]
        if w < 1.8 * M or h < 1.8 * M or w > 60 * M or h > 60 * M:
            continue
        m = (lab[y:y + h, x:x + w] == i).astype(np.uint8)
        cnts, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        filled = np.zeros_like(m)
        cv2.drawContours(filled, cnts, -1, 1, -1)
        fr = filled.sum() / (w * h)
        if fr >= 0.93:
            out.append(dict(x=int(x), y=int(y), w=int(w), h=int(h), fr=round(float(fr), 3)))
    return out


R = []


def ocr(i):
    page = pymupdf.open(PDF)[0]
    o = R[i]
    clip = pymupdf.Rect(o["x"] + 2, o["y"] + 2, o["x"] + o["w"] - 2, o["y"] + o["h"] - 2)
    pix = page.get_pixmap(matrix=pymupdf.Matrix(4, 4), clip=clip, alpha=False)
    im = np.frombuffer(pix.samples, np.uint8).reshape(pix.height, pix.width, 3)
    r, g, b = im[..., 0].astype(int), im[..., 1].astype(int), im[..., 2].astype(int)
    red = (r > 170) & (g < 120) & (b < 120)
    dark = (cv2.cvtColor(im, cv2.COLOR_RGB2GRAY) < 110) & ~red
    pad = lambda a: cv2.copyMakeBorder(np.where(a, 0, 255).astype(np.uint8), 20, 20, 20, 20, cv2.BORDER_CONSTANT, value=255)
    nums = pytesseract.image_to_string(pad(red), config="--psm 11 -c tessedit_char_whitelist=0123456789ABab").split()
    txt = pytesseract.image_to_string(pad(dark), config="--psm 6")
    return dict(i=i, nums=nums, txt=txt.strip(), redpx=int(red.sum()), darkpx=int(dark.sum()))


if __name__ == "__main__":
    R = segment()
    print(len(R), "rectangles")
    with Pool(os.cpu_count() or 2, initializer=lambda r: globals().__setitem__("R", r), initargs=(R,)) as p:
        res = p.map(ocr, range(len(R)), chunksize=8)
    json.dump({"rects": R, "ocr": res}, open(os.path.join(HERE, "raw_extract.json"), "w"))
    print("wrote scripts/raw_extract.json")
