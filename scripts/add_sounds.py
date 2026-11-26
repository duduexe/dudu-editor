"""Add sound effects to a timeline automatically, one per graphic, plus optional music.

    python3 scripts/add_sounds.py timeline.json [out.json] [--music sounds/x.mp3] [--music-volume 0.12] [--duck 0.05] [--sfx-volume 0.8]

Each graphic type gets its matching sound from SOUND_MAP (edit it to change the pairing).
Sounds added by this script have ids starting with "auto-" and are replaced on every run,
so sounds you added by hand are kept. Two sounds are never closer than 0.25 s.
Sounds are named as in public/sounds/library.json (our kit + the user's downloads), which also
holds each sound's start trim (skips silence so it hits on cue) and level (evens out loudness).
Music rule: only add music when they asks, and keep it very low (background).
"""
import json, subprocess, sys, os

# graphic type -> list of (sound, when). when = "start", "end", or a prop name holding seconds after the start.
SOUND_MAP = {
    "bigWord": [("pop_small", "start")],
    "transition": [("whoosh_simple", "start")],
    "hookHeadline": [("attention_hit", "start")],
    "promptBox": [("typing_laptop_fast", "typeDelay"), ("message_sent", "sendAt")],
    "searchBar": [("typing_laptop_fast", "start")],
    "checklist": [("ding_soft", "start")],
    "bigNumber": [("reveal", "start")],
    "callout": [("pop_bubble", "start")],
    "disagree": [("wrong_buzzer", "start")],
    "stickerOutline": [("pop_bubble", "start")],
    "tapedPhoto": [("camera_shutter", "start")],
    "paperNote": [("whoosh_light", "start")],
    "thoughtBubble": [("pop_bubble", "start")],
    "folderFiles": [("whoosh_light", "start")],
    "fileCard": [("whoosh_light", "start")],
    "exeWindow": [("option_select", "start")],
    "toolPills": [("pop_small", "start")],
    "phoneMessages": [("message_sent", "start")],
    "lottie": [("pop_bubble", "start")],
    "reelEffect": [("whoosh_light", "start")],
    "releasePage": [("whoosh_light", "start")],
}
TYPING_MAX = 2.5  # seconds of typing sound at most

def length(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path], capture_output=True, text=True, check=True)
    return float(out.stdout.strip())

def main():
    args = sys.argv[1:]
    opt = {}
    for k in ["--music", "--music-volume", "--duck", "--sfx-volume"]:
        if k in args:
            i = args.index(k); opt[k] = args[i + 1]; del args[i:i + 2]
    src = args[0]; out = args[1] if len(args) > 1 else src
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public")
    library = json.load(open(os.path.join(root, "sounds", "library.json")))
    sfx_vol = float(opt.get("--sfx-volume", 0.8))
    t = json.load(open(src))
    end = max(i["start"] + i["duration"] for tr in t["tracks"] for i in tr["items"])
    audio = next((tr for tr in t["tracks"] if tr["kind"] == "audio"), None)
    if audio is None:
        audio = {"id": "audio-main", "kind": "audio", "items": []}; t["tracks"].append(audio)
    audio["items"] = [i for i in audio["items"] if not i["id"].startswith("auto-")]
    taken = [i["start"] for i in audio["items"]]
    added = []
    graphics = sorted((g for tr in t["tracks"] if tr["kind"] == "graphics" for g in tr["items"]), key=lambda g: g["start"])
    for g in graphics:
        for name, when in SOUND_MAP.get(g["type"], []):
            if when == "start": at = g["start"]
            elif when == "end": at = g["start"] + g["duration"]
            else: at = g["start"] + float(g["props"].get(when, 0))
            if any(abs(at - x) < 0.25 for x in taken): continue
            snd = library[name]; f = snd["src"]
            dur = length(os.path.join(root, f)) - snd["trimStart"]
            if "typing" in name:
                p = g["props"]; text = p.get("prompt") or p.get("query") or ""
                cps = float(p.get("charsPerSecond", 18))
                dur = min(dur, TYPING_MAX, max(0.5, len(text) / cps)) if text else min(dur, TYPING_MAX)
            dur = min(dur, end - at)
            if dur <= 0: continue
            item = {"id": f"auto-{name}-{g['id']}", "start": round(at, 3), "duration": round(dur, 3), "props": {"src": f, "trimStart": snd["trimStart"], "volume": round(min(2, sfx_vol * snd["volume"]), 2), "fadeOut": 0.15 if "typing" in name else 0}}
            audio["items"].append(item); taken.append(at); added.append(item)
    if "--music" in opt:
        audio["items"].append({"id": "auto-music", "start": 0, "duration": round(end, 3), "props": {
            "src": opt["--music"], "volume": float(opt.get("--music-volume", 0.12)), "duckTo": float(opt.get("--duck", 0.05)),
            "loop": True, "fadeIn": 0.5, "fadeOut": 1.0}})
        added.append(audio["items"][-1])
    audio["items"].sort(key=lambda i: i["start"])
    json.dump(t, open(out, "w"), indent=2)
    for i in added: print(f'{i["start"]:6.2f}s  {i["props"]["src"]}')
    print(f"{len(added)} sounds added -> {out}")

main()
