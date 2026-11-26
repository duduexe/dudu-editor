"""Builds a timeline from a transcript: one-word-at-a-time bottom captions, big pop words,
and a "people disagreeing" animation, all placed around the face.

Usage:
  python3 -I scripts/face_track.py video.mp4 face.json
  python3 -I scripts/captions_to_timeline.py captions.json audio16k.wav face.json video_src out.json "pop1,pop2" [duration]
Only reads the sound and the picture; the video is never changed.
"""
import json, re, sys, wave
import numpy as np

cap_path, wav_path, face_path, video_src, out_path, pops = sys.argv[1:7]
duration = float(sys.argv[7]) if len(sys.argv) > 7 else None
pops = [p.strip().lower() for p in pops.split(",") if p.strip()]

# ---------- voice: snap word starts to real speech ----------
words = json.load(open(cap_path))
w = wave.open(wav_path)
a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(float)
fs = w.getframerate()
hop = int(fs * 0.01)
rms = np.array([np.sqrt(np.mean(a[i:i + hop] ** 2)) for i in range(0, len(a) - hop, hop)])
voiced = rms > max(rms.max() * 0.06, 1)

def next_voiced(ms):
    i = int(ms / 10)
    while i < len(voiced) - 3 and not voiced[i:i + 3].all():
        i += 1
    return i * 10

# Whisper puts each word right after the previous one, so after a pause the next word shows
# up early. If a word starts in silence, move it to the next real voice onset.
ws, prev = [], -1000
for x in words:
    s = max(x["startMs"], prev + 60)
    if not voiced[min(int(s / 10), len(voiced) - 1)]:
        s = next_voiced(s)
    ws.append({"text": x["text"].strip(), "start": s / 1000, "end": max(x["endMs"], s + 80) / 1000})
    prev = s
end_all = duration or ws[-1]["end"] + 0.1
for i, x in enumerate(ws):
    nxt = ws[i + 1]["start"] if i + 1 < len(ws) else end_all
    # A word stays until it is said (+0.12 s); if the next word follows quickly, it hands over.
    x["until"] = nxt if nxt - x["end"] < 0.2 else min(x["end"] + 0.12, nxt)
    x["until"] = max(x["until"], x["start"] + 0.15)

# ---------- face: where is it, over time ----------
faces = json.load(open(face_path))
known = [f for f in faces if "x" in f]
def face_at(t0, t1, pad=0.15):
    """Union of the face boxes between t0 and t1 (head top estimated 0.28 h above the box)."""
    sel = [f for f in known if t0 - pad <= f["t"] <= t1 + pad] or [min(known, key=lambda f: abs(f["t"] - t0))]
    return {
        "headTop": min(f["y"] - 0.28 * f["h"] for f in sel),
        "chin": max(f["y"] + f["h"] + 20 for f in sel),
        "left": min(f["x"] for f in sel),
        "right": max(f["x"] + f["w"] for f in sel),
    }

CAP_FONT = 64
CAP_H = round(CAP_FONT * 1.2)
CAP_DEFAULT_BOTTOM_EDGE = 1450   # the user 18:30: captions lower than the TikTok safe zone default (1240)
# One fixed level for the whole video, low enough to stay under the face in every scene.
CAP_EDGE = int(min(1600, max(CAP_DEFAULT_BOTTOM_EDGE, max(f["y"] + f["h"] + 20 for f in known) + 15 + CAP_H)))

# ---------- caption lines (groups of words; placement is per group) ----------
lines, cur = [], []
for x in ws:
    cand = " ".join(y["text"] for y in cur + [x])
    if cur and (len(cand) > 26 or re.search(r"[.!?]$", cur[-1]["text"])):
        lines.append(cur); cur = []
    cur.append(x)
if cur: lines.append(cur)

cap_items, cap_spans = [], []
for n, ln in enumerate(lines):
    st, en = ln[0]["start"], ln[-1]["until"]
    edge = CAP_EDGE
    cap_spans.append((st, en, edge - CAP_H))
    cap_items.append({
        "id": f"cap-{n + 1}", "start": round(st, 3), "duration": round(en - st, 3),
        "props": {"text": " ".join(y["text"] for y in ln), "pop": [], "fontSize": CAP_FONT, "bottom": int(1920 - edge),
                  "words": [{"text": y["text"], "at": round(y["start"] - st, 3), "until": round(y["until"] - st, 3)} for y in ln]},
    })

def caption_top(t0, t1):
    tops = [top for (s, e, top) in cap_spans if s < t1 and e > t0]
    return min(tops) if tops else CAP_DEFAULT_BOTTOM_EDGE - CAP_H

# ---------- big pop words: above the head if there is room, else between chin and caption ----------
gfx, notes = [], []
for x in ws:
    clean = re.sub(r"[^\w']", "", x["text"]).lower()
    if clean not in pops:
        continue
    dur = round(min(1.1, end_all - x["start"]), 3)
    # Do not overlap the next big word: it takes over (the old one is already lifting away).
    later = [y["start"] for y in ws if y["start"] > x["start"] and re.sub(r"[^\w']", "", y["text"]).lower() in pops]
    if later:
        dur = round(min(dur, later[0] - x["start"] + 0.1), 3)
    TOP_NEEDED = 80   # px of free wall above the head for a big word
    TOP_MIN, TOP_GAP = 200, 20
    def top_room(t):
        return face_at(t, t, pad=0.06)["headTop"] - TOP_GAP - TOP_MIN
    # How long does the wall above the head stay free? (The head can move up mid-word.)
    free_until = x["start"]
    while free_until < x["start"] + dur and top_room(free_until) >= TOP_NEEDED:
        free_until += 0.05
    free_for = free_until - x["start"]
    shift = 0.0
    if free_for < min(dur, 0.6) - 1e-6:
        # The head moves up soon after the word: start up to 0.25 s early so the word
        # still has time to land and read.
        shift = min(0.25, 0.65 - free_for)
        if top_room(x["start"] - shift) >= TOP_NEEDED:
            free_for += shift
        else:
            shift = 0.0
    if free_for >= min(dur, 0.6) - 1e-6:
        x = dict(x, start=x["start"] - shift)
        dur = round(min(dur, free_for + 0.1), 3)
        f = face_at(x["start"], x["start"] + max(0.0, free_for - 0.05), pad=0.06)
        size, y, zone = min(200, int((f["headTop"] - TOP_GAP - TOP_MIN) / 0.8)), int((TOP_MIN + f["headTop"] - TOP_GAP) / 2), "above head"
    else:
        f = face_at(x["start"], x["start"] + dur)
        ytop, ybot = f["chin"] + 5, caption_top(x["start"], x["start"] + dur) - 12
        size = int(max(80, min(140, (ybot - ytop) / 0.8)))
        y, zone = int((ytop + ybot) / 2), "under chin"
    gfx.append({"id": f"pop-{clean}", "type": "bigWord", "start": round(x["start"], 3), "duration": dur,
                "props": {"word": re.sub(r"[^\w']", "", x["text"]), "color": "sunset", "font": "title", "size": size, "y": y}})
    notes.append(f"  pop {x['start']:.2f} {clean}: {zone}, size {size}, y {y}")

# ---------- "people disagreeing": to the right of the face, while "arguing" is said ----------
arg = next((x for x in ws if re.sub(r"[^\w']", "", x["text"]).lower() == "arguing"), None)
if arg:
    t0 = arg["start"]
    t1 = min(end_all - 0.3, t0 + 2.1)
    f = face_at(t0, t1)
    lb, rb = f["right"] + 25, 1050
    width = min(340, rb - lb)
    if width >= 200:
        gfx.append({"id": "disagree-1", "type": "disagree", "start": round(t0, 3), "duration": round(t1 - t0, 3),
                    "props": {"left": "NO!", "right": "YES!", "x": int((lb + rb) / 2), "y": 600, "width": int(width), "beat": 0.55}})
        notes.append(f"  disagree {t0:.2f}-{t1:.2f}: right of the face, x {int((lb + rb) / 2)}, width {int(width)}")
    else:
        notes.append("  disagree skipped: no room beside the face")

tl = {
    "version": 1, "format": {"width": 1080, "height": 1920, "fps": 30},
    "tracks": [
        {"id": "video-main", "kind": "video", "items": [
            {"id": "clip-1", "start": 0, "duration": round(end_all, 3), "props": {"src": video_src, "trimStart": 0, "volume": 1}}]},
        {"id": "graphics-main", "kind": "graphics", "items": gfx},
        {"id": "captions-main", "kind": "captions", "items": cap_items},
        {"id": "audio-main", "kind": "audio", "items": []},
    ],
}
json.dump(tl, open(out_path, "w"), indent=2)
print(f"{len(cap_items)} caption groups, {len(gfx)} graphics -> {out_path}")
for c, (s, e, top) in zip(cap_items, cap_spans):
    print(f"  {s:.2f}-{e:.2f} caption top y={top}  {c['props']['text']}")
print("\n".join(notes))
