"""Places every caption just under the face.

Usage: python3 scripts/captions_under_face.py timeline.json face.json [gap_px]
face.json comes from scripts/face_track.py (face boxes every 0.1 s, in px of the 1080x1920 frame,
times in seconds from the start of the video). For each caption the lowest face edge during the
caption + gap becomes props.under. Captions with no face found keep their old position.
"""
import json, sys

timeline_path, face_path = sys.argv[1], sys.argv[2]
gap = int(sys.argv[3]) if len(sys.argv) > 3 else 30
faces = [f for f in json.load(open(face_path)) if "y" in f]
timeline = json.load(open(timeline_path))
for track in timeline["tracks"]:
    if track["kind"] != "captions":
        continue
    for item in track["items"]:
        a, b = item["start"] - 0.05, item["start"] + item["duration"] + 0.05
        seen = [f["y"] + f["h"] for f in faces if a <= f["t"] <= b]
        if seen:
            item["props"]["under"] = max(seen) + gap
        else:
            item["props"].pop("under", None)
        print(f'{item["start"]:6.2f}  {item["props"]["text"][:30]:30}  under={item["props"].get("under")}')
json.dump(timeline, open(timeline_path, "w"), indent=1)
