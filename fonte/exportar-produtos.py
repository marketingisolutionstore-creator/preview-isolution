"""Exporta o lote de produtos da iSolution em 4:5 e 9:16."""

import json
from pathlib import Path
from runpy import run_path

from PIL import Image, ImageOps


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "fonte" / "lote-produtos.json"
LAYOUT = run_path(str(ROOT / "fonte" / "diagramar-produto.py"))
OUTPUT = ROOT / "artes" / "produtos"


def open_photo(path):
    with Image.open(ROOT / path) as photo:
        return ImageOps.exif_transpose(photo).convert("RGB")


def export(image, name, size, *, centering=(0.5, 0.5)):
    relative = f"artes/produtos/{name}.png"
    target = ROOT / relative
    photo = ImageOps.fit(image, size, Image.Resampling.LANCZOS, centering=centering)
    photo.save(target, compress_level=5)
    with Image.open(target) as written:
        assert written.size == size
        written.verify()
    return relative


def focus_on_detail(image):
    width, height = image.size
    return image.crop((round(width * 0.06), round(height * 0.23),
                       round(width * 0.94), round(height * 0.97)))


def compose_photo(image):
    if image.height > image.width * 1.58:
        return ImageOps.fit(image, (1080, 1350), Image.Resampling.LANCZOS, centering=(0.5, 0.91))
    return image


def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    manifest = json.loads(SOURCE.read_text(encoding="utf-8"))
    records = []
    for entry in manifest:
        key = entry["id"]
        feed_source = compose_photo(open_photo(entry["feed"]))
        feed = export(feed_source, f"{key}-feed", (1080, 1350), centering=(0.5, 0.67))
        stories = []
        for i, story in enumerate(entry["frames"], 1):
            photo = open_photo(story["source"])
            if story.get("final"):
                art = photo
            else:
                detail = i == 2 and story["source"] == entry["frames"][0]["source"]
                if detail:
                    photo = focus_on_detail(photo)
                art = LAYOUT["story"](compose_photo(photo), entry["label"], story["title"], story["note"])
            exported = export(art, f"{key}-story-{i}", (1080, 1920))
            stories.append({"art": exported, "title": story["title"], "note": story["note"],
                            **({"cta": story["cta"]} if "cta" in story else {})})
        records.append({**{k: entry[k] for k in ("id", "title", "specs", "caption", "specSource", "packaging") if k in entry},
                        "feed": feed, "stories": stories})
        print(key, feed, flush=True)
    (ROOT / "fonte" / "produtos-lote.json").write_text(
        json.dumps(records, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


if __name__ == "__main__":
    main()
