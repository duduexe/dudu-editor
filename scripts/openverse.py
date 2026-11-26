"""Openverse: find and download free sounds and pictures for a video, with their licence.

Openverse (openverse.org, run by WordPress) searches about 800 million openly licensed
pictures and sounds (Flickr, Wikimedia, Freesound, Jamendo and more). Free, no key, no account.

    python3 scripts/openverse.py search audio "whoosh"            # sound effects
    python3 scripts/openverse.py search audio "jazz" --music       # music
    python3 scripts/openverse.py search images "robot" --tall      # pictures (tall = phone format)
    python3 scripts/openverse.py get audio 3                       # download result 3 of the last search
    python3 scripts/openverse.py get images <openverse id> --name robot_arm

Search options:
    --n 10              how many results (at most 20)
    --cc0               only CC0 and public domain (no credit needed)
    --any-licence       also allow CC BY-SA (share alike: riskier for a monetised video; ask first)
    --sfx / --music     audio only: sound effects or music
    --max-seconds 5     audio only: drop sounds longer than this
    --tall / --wide / --square, --photo / --illustration     pictures only
Default licences: CC0, public domain mark and CC BY. All of them allow commercial use and edits.
CC BY needs a credit line in the caption: "get" prints it and saves it in SOURCES.md.
Never non-commercial (NC) or no-derivatives (ND) licences.

Downloads go to public/openverse/audio or public/openverse/images (use in the editor as
openverse/audio/<file>), named YYMMDD_<name>_v01, never overwriting. Each file gets a .json
next to it with title, creator, licence, link and credit line, and one row in
public/openverse/SOURCES.md. Moving a sound into the sound library (public/sounds/library.json)
is the the builder's choice.
"""
import json, os, re, sys, urllib.parse, urllib.request
from datetime import datetime

API = "https://api.openverse.org/v1"
UA = "DuduEditor/1.0 (open video editor; openverse.py)"
ROOT = os.environ.get("DUDU_OPENVERSE_DIR") or os.path.normpath(  # tests: DUDU_OPENVERSE_DIR=_test/openverse
    os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "openverse"))
LAST = os.path.join(ROOT, "last_search.json")
SAFE = "cc0,pdm,by"
WIDER = "cc0,pdm,by,by-sa"
KINDS = {"audio": "audio", "sound": "audio", "sounds": "audio", "images": "images", "image": "images", "pictures": "images"}


def fetch_json(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def take(args, flag, has_value=False):
    if flag not in args:
        return None
    i = args.index(flag)
    if has_value:
        val = args[i + 1]
        del args[i:i + 2]
        return val
    del args[i]
    return True


def licence_label(item):
    lic = (item.get("license") or "").lower()
    ver = item.get("license_version") or ""
    if lic in ("cc0", "pdm"):
        return {"cc0": "CC0", "pdm": "Public domain"}[lic]
    return f"CC {lic.upper()} {ver}".strip()


def needs_credit(item):
    return (item.get("license") or "").lower() not in ("cc0", "pdm")


def credit_line(item):
    title = item.get("title") or "Untitled"
    who = item.get("creator") or "unknown creator"
    src = item.get("source") or item.get("provider") or "Openverse"
    return f"\"{title}\" by {who} ({src}), {licence_label(item)}"


def describe(n, kind, item):
    extra = ""
    if kind == "audio" and item.get("duration"):
        extra = f"{item['duration'] / 1000:.1f} s"
    elif kind == "images" and item.get("width"):
        extra = f"{item['width']}x{item['height']}"
    credit = "credit needed" if needs_credit(item) else "no credit needed"
    return (f"{n:>2}. {item.get('title') or 'Untitled'}  |  {item.get('creator') or '?'}  |  {licence_label(item)} ({credit})"
            f"  |  {extra}  |  {item.get('source')}\n    {item.get('foreign_landing_url')}\n    id {item['id']}")


def search(kind, query, args):
    n = min(max(int(take(args, "--n", True) or 10), 1), 20)
    params = {"q": query, "page_size": "20", "mature": "false"}  # 20 = most an anonymous search may ask
    if take(args, "--cc0"):
        params["license"] = "cc0,pdm"
    elif take(args, "--any-licence"):
        params["license"] = WIDER
    else:
        params["license"] = SAFE
    max_s = take(args, "--max-seconds", True)
    if kind == "audio":
        if take(args, "--sfx"):
            params["source"] = "freesound"  # Openverse leaves Freesound sounds without a category
        if take(args, "--music"):
            params["category"] = "music"  # Jamendo
        if max_s and float(max_s) <= 30:
            params["length"] = "shortest"  # Openverse: shortest = under 30 s (short = 30 s to 2 min)
    else:
        for flag in ("tall", "wide", "square"):
            if take(args, "--" + flag):
                params["aspect_ratio"] = flag
        if take(args, "--photo"):
            params["category"] = "photograph"
        if take(args, "--illustration"):
            params["category"] = "illustration"
    if args:
        sys.exit(f"Unknown option(s): {' '.join(args)}")
    data = fetch_json(f"{API}/{kind}/?{urllib.parse.urlencode(params)}")
    results = data.get("results", [])
    if max_s and kind == "audio":
        results = [r for r in results if r.get("duration") and r["duration"] / 1000 <= float(max_s)]
    results = results[:n]
    os.makedirs(ROOT, exist_ok=True)
    with open(LAST, "w") as f:
        json.dump({"kind": kind, "query": query, "params": params, "results": results}, f, indent=1)
    print(f"Openverse {kind}: \"{query}\", {data.get('result_count', 0)} found, showing {len(results)} ({params['license']}):\n")
    for i, item in enumerate(results, 1):
        print(describe(i, kind, item))
    if results:
        print(f"\nDownload one: python3 scripts/openverse.py get {kind} <number or id> [--name short_name]")


def slug(text):
    s = re.sub(r"[^a-z0-9]+", "_", (text or "openverse").lower()).strip("_")
    return s[:40] or "openverse"


def free_name(folder, base, ext):
    day = datetime.now().strftime("%y%m%d")
    v = 1
    while True:
        name = f"{day}_{base}_v{v:02d}.{ext}"
        if not os.path.exists(os.path.join(folder, name)):
            return name
        v += 1


def get(kind, ref, args):
    name = take(args, "--name", True)
    if args:
        sys.exit(f"Unknown option(s): {' '.join(args)}")
    item = None
    if ref.isdigit() and os.path.exists(LAST):
        last = json.load(open(LAST))
        if last["kind"] != kind:
            sys.exit(f"The last search was for {last['kind']}, not {kind}.")
        res = last["results"]
        if not 1 <= int(ref) <= len(res):
            sys.exit(f"The last search has {len(res)} results.")
        item = res[int(ref) - 1]
    else:
        item = fetch_json(f"{API}/{kind}/{urllib.parse.quote(ref)}/")
    lic = (item.get("license") or "").lower()
    if "nc" in lic.split("-") or "nd" in lic.split("-"):
        sys.exit(f"Refused: {licence_label(item)} does not allow commercial use or edits.")
    url = item["url"]
    ext = (item.get("filetype") or os.path.splitext(urllib.parse.urlparse(url).path)[1].lstrip(".") or ("mp3" if kind == "audio" else "jpg")).lower()
    folder = os.path.join(ROOT, kind)
    os.makedirs(folder, exist_ok=True)
    fname = free_name(folder, slug(name or item.get("title")), ext)
    path = os.path.join(folder, fname)
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=60) as r, open(path, "xb") as out:
        out.write(r.read())
    now = datetime.now().strftime("%Y-%m-%d %H:%M")
    info = {
        "file": f"openverse/{kind}/{fname}", "downloaded": now, "openverse_id": item["id"],
        "title": item.get("title"), "creator": item.get("creator"), "creator_url": item.get("creator_url"),
        "licence": licence_label(item), "licence_url": item.get("license_url"),
        "credit_needed": needs_credit(item), "credit_line": credit_line(item),
        "source": item.get("source"), "page": item.get("foreign_landing_url"), "file_url": url,
        "duration_s": round(item["duration"] / 1000, 2) if item.get("duration") else None,
        "size": f"{item['width']}x{item['height']}" if item.get("width") else None,
    }
    with open(os.path.splitext(path)[0] + ".json", "x") as f:
        json.dump(info, f, indent=1, ensure_ascii=False)
    log = os.path.join(ROOT, "SOURCES.md")
    new = not os.path.exists(log)
    with open(log, "a") as f:
        if new:
            f.write("# Openverse downloads\n\nEvery picture and sound pulled from Openverse, with its licence. "
                    "Rows with \"credit needed\" must be credited in the post caption.\n\n"
                    "| Date | File | Licence | Credit line | Page |\n|---|---|---|---|---|\n")
        cred = info["credit_line"] if info["credit_needed"] else "no credit needed"
        f.write(f"| {now} | {info['file']} | {info['licence']} | {cred} | {info['page']} |\n")
    print(f"Saved: public/{info['file']}  (use it in the editor as {info['file']})")
    print(f"Licence: {info['licence']}. " + (f"Credit in the caption: {info['credit_line']}" if info["credit_needed"] else "No credit needed."))


def main():
    args = sys.argv[1:]
    if len(args) < 3 or args[0] not in ("search", "get") or args[1] not in KINDS:
        print(__doc__)
        sys.exit(1)
    cmd, kind, ref = args[0], KINDS[args[1]], args[2]
    try:
        (search if cmd == "search" else get)(kind, ref, args[3:])
    except urllib.error.HTTPError as e:
        sys.exit(f"Openverse answered {e.code}: {e.reason}. (Too many searches in a short time gives 429: wait a minute.)")
    except urllib.error.URLError as e:
        sys.exit(f"Could not reach Openverse: {e.reason}")


if __name__ == "__main__":
    main()
