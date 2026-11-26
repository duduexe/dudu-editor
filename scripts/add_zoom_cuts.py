"""Add zoom cuts (punch-ins) on the user's face to a timeline.

    python3 scripts/add_zoom_cuts.py timeline.json faces.json [out.json] [--mode pops|lines] [--scale 1.2] [--smooth]

faces.json comes from scripts/face_track.py (face box every 0.1 s, 1080 px wide frame).
--mode pops  (default): zoom in at every big pop word (bigWord graphic), for as long as it shows (max 1.6 s).
--mode lines: zoom in on every second caption line, the classic jump-cut rhythm of talking videos.
Zooms added before are replaced. Only the footage zooms, never graphics or captions.
"""
import json, sys, statistics

def main():
    args = sys.argv[1:]
    mode = "pops"; scale = 1.2; smooth = "--smooth" in args
    if smooth: args.remove("--smooth")
    if "--mode" in args: i = args.index("--mode"); mode = args[i + 1]; del args[i:i + 2]
    if "--scale" in args: i = args.index("--scale"); scale = float(args[i + 1]); del args[i:i + 2]
    src, faces_path = args[0], args[1]; out = args[2] if len(args) > 2 else src
    t = json.load(open(src)); faces = [f for f in json.load(open(faces_path)) if "x" in f]

    def face_centre(a, b):
        pts = [f for f in faces if a <= f["t"] <= b] or faces
        if not pts: return 540, 760
        return (round(statistics.median(f["x"] + f["w"] / 2 for f in pts)), round(statistics.median(f["y"] + f["h"] / 2 for f in pts)))

    windows = []
    if mode == "pops":
        for tr in t["tracks"]:
            if tr["kind"] != "graphics": continue
            for g in tr["items"]:
                if g["type"] == "bigWord": windows.append((g["start"], g["start"] + min(g["duration"], 1.6)))
    else:
        lines = sorted((c for tr in t["tracks"] if tr["kind"] == "captions" for c in tr["items"]), key=lambda c: c["start"])
        windows = [(c["start"], c["start"] + c["duration"]) for c in lines[1::2]]
    windows.sort()
    zooms, last_end = [], -9
    for a, b in windows:
        if a < last_end + 0.8: continue  # leave at least 0.8 s at normal size between zooms
        x, y = face_centre(a, b)
        zooms.append({"start": round(a, 3), "end": round(b, 3), "scale": scale, "x": x, "y": y, "smooth": smooth}); last_end = b

    for tr in t["tracks"]:
        if tr["kind"] != "video": continue
        for clip in tr["items"]:
            a, b = clip["start"], clip["start"] + clip["duration"]
            clip["props"]["zooms"] = [z for z in zooms if a <= z["start"] < b]
    json.dump(t, open(out, "w"), indent=2)
    for z in zooms: print(f'{z["start"]:6.2f}-{z["end"]:5.2f}s  x{z["scale"]} on ({z["x"]},{z["y"]})')
    print(f"{len(zooms)} zoom cuts -> {out}")

main()
