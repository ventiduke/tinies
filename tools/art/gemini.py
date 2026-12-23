"""Pictures from the Gemini API, with the cost shown first and a limit it will not pass.

    python tools/art/gemini.py run art/gemini/targets.json --dry-run     what it would make and cost
    python tools/art/gemini.py run art/gemini/targets.json --yes         make it (add --only NAME,NAME)
    python tools/art/gemini.py count                                     what has been spent so far
    python tools/art/gemini.py sheet OUT.jpg A.jpg B.jpg ...             pictures side by side
    python tools/art/gemini.py cutout IN.png OUT.png                     remove a flat magenta background
    python tools/art/gemini.py tile IN.png OUT.png                       make a texture repeat without seams

A batch is a JSON file: {"shared": "text added to every prompt", "jobs": [{"name", "prompt",
"images": [paths], "aspect": "16:9"}]}. Tries go to art/gemini/raw/ (not in git) with the full
prompt beside each. Every picture made is written to art/gemini/ledger.json, which is what the
limits are counted from.

Needs Pillow and numpy, and GEMINI_API_KEY in the environment. The key is never printed or saved.
"""

import argparse
import base64
import datetime
import io
import json
import os
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

REPO = Path(__file__).resolve().parents[2]
ART = REPO / "art" / "gemini"
RAW, LEDGER = ART / "raw", ART / "ledger.json"

# Dollars, checked 2026-12-22 at https://ai.google.dev/gemini-api/docs/pricing (Standard tier).
MODEL, SIZE, IMAGE_PRICE, INPUT_PER_TOKEN = "gemini-nano-banana-2.1", "1K", 0.0336, 1.50 / 1e6
TEXT_PER_TOKEN = 7.50 / 1e6
INPUT_IMAGE_TOKENS = 1120  # a guess for the estimate; the ledger records what was really used

MAX_IMAGES, MAX_DOLLARS, MAX_TRIES = 40, 2.00, 3


def ledger():
    return json.loads(LEDGER.read_text(encoding="utf-8")) if LEDGER.exists() else []


def spent(rows):
    return sum(r["images"] for r in rows), sum(r["dollars"] for r in rows)


def estimate(job, shared):
    words = len(job["prompt"]) + len(shared)
    return IMAGE_PRICE + (words / 4 + INPUT_IMAGE_TOKENS * len(job.get("images", []))) * INPUT_PER_TOKEN


def encode(path):
    """A reference picture, no larger than it needs to be."""
    img = Image.open(REPO / path).convert("RGB")
    img.thumbnail((1280, 1280))
    buf = io.BytesIO()
    img.save(buf, "JPEG", quality=90)
    return {"inlineData": {"mimeType": "image/jpeg", "data": base64.b64encode(buf.getvalue()).decode()}}


def ask(key, prompt, images, aspect, retries=3):
    """One picture. Tries again when the service is busy, but not when it refuses."""
    body = json.dumps({
        "contents": [{"parts": [{"text": prompt}, *map(encode, images)]}],
        "generationConfig": {"responseModalities": ["IMAGE"], "imageConfig": {"aspectRatio": aspect, "imageSize": SIZE}},
    }).encode()
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent"
    for attempt in range(retries + 1):
        req = urllib.request.Request(url, body, {"Content-Type": "application/json", "x-goog-api-key": key})
        try:
            with urllib.request.urlopen(req, timeout=180) as res:
                data = json.load(res)
        except urllib.error.HTTPError as e:
            text = e.read().decode("utf-8", "replace")
            if e.code in (429, 500, 502, 503, 504) and "free_tier" not in text and attempt < retries:
                time.sleep(15 * (attempt + 1))
                continue
            raise RuntimeError(f"HTTP {e.code}: {text[:400]}") from None
        usage = data.get("usageMetadata", {})
        for c in data.get("candidates", []):
            for part in c.get("content", {}).get("parts", []):
                if part.get("inlineData"):
                    return Image.open(io.BytesIO(base64.b64decode(part["inlineData"]["data"]))).convert("RGB"), usage
        reason = (data.get("candidates") or [{}])[0].get("finishReason") or data.get("promptFeedback")
        raise RuntimeError(f"no picture in the answer ({reason})")


def run(args):
    batch = json.loads(Path(args.batch).read_text(encoding="utf-8"))
    shared, jobs = batch.get("shared", ""), batch["jobs"]
    if args.only:
        jobs = [j for j in jobs if j["name"] in args.only.split(",")]
    rows = ledger()
    images, dollars = spent(rows)
    cost = sum(estimate(j, shared) for j in jobs)
    for j in jobs:
        tries = sum(1 for r in rows if r["name"] == j["name"])
        missing = [p for p in j.get("images", []) if not (REPO / p).exists()]
        print(f"  {j['name']}: try {tries + 1} of {MAX_TRIES}, {len(j.get('images', []))} reference picture(s), about ${estimate(j, shared):.3f}")
        if missing:
            raise SystemExit(f"missing reference: {', '.join(missing)}")
        if tries >= MAX_TRIES:
            raise SystemExit(f"{j['name']} has had {MAX_TRIES} tries. Ask before making more.")
    print(f"{len(jobs)} picture(s) with {MODEL} at {SIZE}: about ${cost:.2f}")
    print(f"So far {images} of {MAX_IMAGES} pictures and ${dollars:.2f} of ${MAX_DOLLARS:.2f}; after this about {images + len(jobs)} and ${dollars + cost:.2f}")
    if images + len(jobs) > MAX_IMAGES or dollars + cost > MAX_DOLLARS:
        raise SystemExit("That would pass the limit. Ask first.")
    if args.dry_run:
        return
    if not args.yes and input("Go ahead? [y/N] ").strip().lower() not in ("y", "yes"):
        raise SystemExit("cancelled")
    key = os.environ.get("GEMINI_API_KEY")
    if not key:
        raise SystemExit("GEMINI_API_KEY is not set")
    RAW.mkdir(parents=True, exist_ok=True)

    def one(j):
        prompt = f"{j['prompt']}\n\n{shared}".strip()
        try:
            return j, prompt, *ask(key, prompt, j.get("images", []), j.get("aspect", "16:9")), None
        except Exception as e:  # keep going with the others, and say so at the end
            return j, prompt, None, {}, e

    failed = 0
    with ThreadPoolExecutor(max_workers=4) as pool:
        for j, prompt, img, usage, err in pool.map(one, jobs):
            if err:
                failed += 1
                print(f"  FAILED {j['name']}: {err}")
                continue
            n = 1 + sum(1 for r in rows if r["name"] == j["name"])
            out = RAW / f"{j['name']}-{n}.png"
            img.save(out)
            out.with_suffix(".txt").write_text(prompt, encoding="utf-8")
            extra = max(0, usage.get("totalTokenCount", 0) - usage.get("promptTokenCount", 0) - 1120)
            rows.append({"name": j["name"], "try": n, "images": 1, "model": MODEL, "size": SIZE, "date": datetime.date.today().isoformat(),
                         "dollars": round(IMAGE_PRICE + usage.get("promptTokenCount", 0) * INPUT_PER_TOKEN + extra * TEXT_PER_TOKEN, 4)})
            LEDGER.write_text("[\n" + ",\n".join("  " + json.dumps(r) for r in rows) + "\n]\n", encoding="utf-8")
            print(f"  {out.relative_to(REPO)} {img.size[0]}x{img.size[1]}")
    count(None)
    sys.exit(1 if failed else 0)


def count(_):
    images, dollars = spent(ledger())
    print(f"{images} of {MAX_IMAGES} pictures, ${dollars:.2f} of ${MAX_DOLLARS:.2f}")


def sheet(args):
    cols = args.cols or (1 if len(args.images) == 1 else 2 if len(args.images) < 5 else 3)
    thumbs = []
    for p in args.images:
        img = Image.open(p).convert("RGB")
        thumbs.append((Path(p).stem, img.resize((args.width, round(img.height * args.width / img.width)), Image.LANCZOS)))
    high = max(t.height for _, t in thumbs) + 26
    lines = -(-len(thumbs) // cols)
    out = Image.new("RGB", (cols * (args.width + 8) + 8, lines * high + 8), "#222")
    draw = ImageDraw.Draw(out)
    for i, (name, t) in enumerate(thumbs):
        x, y = 8 + (i % cols) * (args.width + 8), 8 + (i // cols) * high
        out.paste(t, (x, y))
        draw.text((x + 2, y + t.height + 3), name, fill="#eee", font_size=15)
    out.save(args.out, quality=88)


def cutout(args):
    """Magenta to clear, with a soft edge and the pink taken out of it."""
    a = np.asarray(Image.open(args.image).convert("RGB")).astype(float)
    far = np.linalg.norm(a - np.array([255, 0, 255]), axis=-1)
    alpha = np.clip((far - 60) / 80, 0, 1)
    spill = np.clip(np.minimum(a[..., 0], a[..., 2]) - a[..., 1], 0, None) * (alpha < 0.99)
    a[..., 0] -= spill
    a[..., 2] -= spill
    Image.fromarray(np.dstack([np.clip(a, 0, 255), alpha * 255]).astype(np.uint8), "RGBA").save(args.out)


def tile(args):
    """Blends the picture with a copy moved by half its size, whose edges already meet."""
    a = np.asarray(Image.open(args.image).convert("RGB")).astype(float)
    h, w = a.shape[:2]
    ramp = lambda n: np.clip(1 - np.abs(np.arange(n) - (n - 1) / 2) / (n * 0.25), 0, 1)
    m = np.maximum(ramp(w)[None, :], ramp(h)[:, None])[..., None]
    out = np.roll(a, (h // 2, w // 2), axis=(0, 1)) * (1 - m) + a * m
    Image.fromarray(np.clip(out + 0.5, 0, 255).astype(np.uint8)).save(args.out)


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(required=True)
    r = sub.add_parser("run"); r.add_argument("batch"); r.add_argument("--only"); r.add_argument("--dry-run", action="store_true"); r.add_argument("--yes", action="store_true"); r.set_defaults(do=run)
    sub.add_parser("count").set_defaults(do=count)
    s = sub.add_parser("sheet"); s.add_argument("out"); s.add_argument("images", nargs="+"); s.add_argument("--cols", type=int); s.add_argument("--width", type=int, default=620); s.set_defaults(do=sheet)
    for name, do in (("cutout", cutout), ("tile", tile)):
        c = sub.add_parser(name); c.add_argument("image"); c.add_argument("out"); c.set_defaults(do=do)
    args = p.parse_args()
    args.do(args)


if __name__ == "__main__":
    main()
