"""Cut blanks and repeated takes out of a talking video (2026-10-23).

Usage:
  python3 -I scripts/cut_silences.py VIDEO CAPTIONS.json OUT_DIR [--gap 0.45] [--render]

CAPTIONS.json: word timings in the Remotion Caption format (from scripts/transcribe_cloud.py
or the Mac tool). Writes to OUT_DIR:
  cut_list.md        the list the user checks before anything is rendered
  keep.json          the parts that stay ([start, end] in seconds of the original)
  captions_cut.json  the word timings moved to match the cut video
  cut.mp4            (with --render) the cut video. Picture is re-encoded only; no filters,
                     colours untouched; 15 ms sound fades at each cut to avoid clicks.

Rules:
  - Blank: a gap between two words longer than --gap seconds. A little air is kept
    (0.10 s before speech, 0.15 s after) so cuts do not feel rushed.
  - Repeat: a phrase that starts the same way as the next phrase (first 3 words equal, or
    80% alike over the shorter one). The earlier one is cut, the last take is kept.
  - Restart inside one phrase: "this is by far the this is by far the best" -> the first
    attempt is cut when 3 words in a row come back within 12 words.
"""
import argparse, difflib, json, os, re, subprocess

PAD_BEFORE, PAD_AFTER, FADE = 0.10, 0.15, 0.015

ap = argparse.ArgumentParser()
ap.add_argument("video")
ap.add_argument("captions")
ap.add_argument("out")
ap.add_argument("--gap", type=float, default=0.45)
ap.add_argument("--render", action="store_true")
a = ap.parse_args()
os.makedirs(a.out, exist_ok=True)

dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", a.video],
                           capture_output=True, text=True, check=True).stdout)
words = [{"text": w["text"].strip(), "s": w["startMs"] / 1000, "e": max(w["endMs"], w["startMs"] + 80) / 1000}
         for w in json.load(open(a.captions)) if w["text"].strip()]
norm = lambda t: re.sub(r"[^a-z0-9']", "", t.lower())
fmt = lambda t: f"{int(t // 60)}:{t % 60:05.2f}"

# 1. phrases: split at pauses longer than 0.3 s or at the end of a sentence
phrases, cur = [], []
for i, w in enumerate(words):
    if cur and (w["s"] - cur[-1]["e"] > 0.3 or re.search(r"[.!?]$", cur[-1]["text"])):
        phrases.append(cur); cur = []
    cur.append(w)
if cur: phrases.append(cur)

drop = set()  # ids of words to cut
reasons = []

# 2. repeated phrases: keep the last take
for i in range(len(phrases) - 1):
    p, q = [norm(w["text"]) for w in phrases[i]], [norm(w["text"]) for w in phrases[i + 1]]
    n = min(len(p), len(q))
    same_start = n >= 3 and p[:3] == q[:3]
    alike = n >= 3 and difflib.SequenceMatcher(None, p[:n], q[:n]).ratio() >= 0.8
    if same_start or alike:
        drop.update(id(w) for w in phrases[i])
        reasons.append((phrases[i][0]["s"], phrases[i][-1]["e"], "repeated take", " ".join(w["text"] for w in phrases[i])))

# 3. restarts inside a phrase
for ph in phrases:
    t = [norm(w["text"]) for w in ph]
    for k in range(3, len(t) - 2):
        for s0 in range(max(0, k - 12), k - 2):
            if t[s0:s0 + 3] == t[k:k + 3] and not any(id(w) in drop for w in ph[s0:k]):
                drop.update(id(w) for w in ph[s0:k])
                reasons.append((ph[s0]["s"], ph[k - 1]["e"], "restart", " ".join(w["text"] for w in ph[s0:k])))
                break

# 4. keep = spoken words not dropped, merged unless the gap is a blank
kept = [w for w in words if id(w) not in drop]
keep = []
for w in kept:
    s, e = max(0, w["s"] - PAD_BEFORE), min(dur, w["e"] + PAD_AFTER)
    if keep and s - keep[-1][1] <= a.gap - PAD_BEFORE - PAD_AFTER:
        keep[-1][1] = max(keep[-1][1], e)
    elif keep and s <= keep[-1][1]:
        keep[-1][1] = max(keep[-1][1], e)
    else:
        keep.append([s, e])

# blanks = everything removed that is not already listed as a repeat or restart
removed, t0 = [], 0.0
for s, e in keep:
    if s - t0 > 0.05: removed.append((t0, s))
    t0 = e
if dur - t0 > 0.05: removed.append((t0, dur))
spans = [(rs, re_) for rs, re_, _, _ in reasons]
for s, e in removed:
    parts = [(s, e)]
    for rs, re_ in spans:  # what is left of the removed part once repeats are taken out
        parts = [q for ps, pe in parts for q in ((ps, min(pe, rs)), (max(ps, re_), pe)) if q[1] - q[0] > 0.05]
    reasons.extend((ps, pe, "blank", "") for ps, pe in parts if pe - ps >= 0.2)
reasons.sort()

# 5. word timings on the cut video
out_caps, offset, prev_end = [], 0.0, 0.0
for s, e in keep:
    offset += s - prev_end; prev_end = e
    for w in kept:
        if s <= w["s"] < e:
            out_caps.append({"text": (" " if out_caps else "") + w["text"], "startMs": round((w["s"] - offset) * 1000),
                             "endMs": round((min(w["e"], e) - offset) * 1000), "timestampMs": round((w["s"] - offset) * 1000), "confidence": None})

new_dur = sum(e - s for s, e in keep)
json.dump([[round(s, 3), round(e, 3)] for s, e in keep], open(f"{a.out}/keep.json", "w"))
json.dump(out_caps, open(f"{a.out}/captions_cut.json", "w"), indent=1)
with open(f"{a.out}/cut_list.md", "w") as f:
    f.write(f"# Cut list: {os.path.basename(a.video)}\n\n")
    f.write(f"Before: {fmt(dur)}. After: {fmt(new_dur)} ({dur - new_dur:.1f} s removed, {len(reasons)} cuts).\n\n")
    f.write("| # | From | To | Why | What was said |\n|---|---|---|---|---|\n")
    for i, (s, e, why, said) in enumerate(reasons, 1):
        f.write(f"| {i} | {fmt(s)} | {fmt(e)} | {why} | {said} |\n")
    f.write("\nKept text: " + " ".join(w["text"] for w in kept) + "\n")
print(open(f"{a.out}/cut_list.md").read())

if a.render:
    fc, cat = "", ""
    for i, (s, e) in enumerate(keep):
        d = e - s
        fc += (f"[0:v]trim={s:.3f}:{e:.3f},setpts=PTS-STARTPTS[v{i}];"
               f"[0:a]atrim={s:.3f}:{e:.3f},asetpts=PTS-STARTPTS,afade=t=in:d={FADE},afade=t=out:st={max(0, d - FADE):.3f}:d={FADE}[a{i}];")
        cat += f"[v{i}][a{i}]"
    fc += f"{cat}concat=n={len(keep)}:v=1:a=1[v][a]"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", a.video, "-filter_complex", fc, "-map", "[v]", "-map", "[a]",
                    "-c:v", "libx264", "-crf", "16", "-preset", "medium", "-pix_fmt", "yuv420p",
                    "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709",
                    "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", f"{a.out}/cut.mp4"], check=True)
    print(f"rendered {a.out}/cut.mp4")
