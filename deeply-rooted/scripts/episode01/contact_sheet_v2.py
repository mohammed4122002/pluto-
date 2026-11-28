"""v2 contact sheet: one frame from the middle of each of the 30 shots (src/data/episode01/shots_v2.json),
taken from a finished master of either format, labelled with time + shot.
python3 scripts/episode01/contact_sheet_v2.py <video> <out.jpg>"""
import json
import os
import subprocess
import sys

import cv2
import numpy as np

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
SHOTS = json.load(open(os.path.join(ROOT, "src/data/episode01/shots_v2.json")))


def size(video):
    out = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", video], capture_output=True, text=True).stdout
    w, h = out.strip().split(",")
    return int(w), int(h)


def main(video, out):
    w, h = size(video)
    vertical = h > w
    tw, th, cols = (240, 427, 6) if vertical else (480, 270, 5)
    tiles = []
    for s in SHOTS:
        f = (s["from"] + s["to"]) // 2
        raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-ss", f"{f / 30:.3f}", "-i", video, "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "bgr24", "-"], capture_output=True).stdout
        im = cv2.resize(np.frombuffer(raw, np.uint8).reshape(h, w, 3), (tw, th), interpolation=cv2.INTER_AREA)
        ov = im.copy()
        cv2.rectangle(ov, (0, 0), (tw, 38 if vertical else 24), (10, 12, 16), -1)
        im = cv2.addWeighted(ov, 0.6, im, 0.4, 0)
        t = f"{f // 1800}:{f / 30 % 60:04.1f}"
        if vertical:
            cv2.putText(im, t, (6, 15), cv2.FONT_HERSHEY_SIMPLEX, 0.42, (235, 238, 240), 1, cv2.LINE_AA)
            cv2.putText(im, s["id"][:28], (6, 32), cv2.FONT_HERSHEY_SIMPLEX, 0.38, (235, 238, 240), 1, cv2.LINE_AA)
        else:
            cv2.putText(im, f"{t}  {s['id']}", (8, 17), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (235, 238, 240), 1, cv2.LINE_AA)
        tiles.append(im)
    while len(tiles) % cols:
        tiles.append(np.zeros((th, tw, 3), np.uint8))
    rows = [np.hstack(tiles[r : r + cols]) for r in range(0, len(tiles), cols)]
    cv2.imwrite(out, np.vstack(rows), [cv2.IMWRITE_JPEG_QUALITY, 88])
    print("wrote", out)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
