"""Monta os pacotes locais por data a partir dos Stories exibidos no preview."""

import json
from pathlib import Path
from zipfile import ZIP_STORED, ZipFile


ROOT = Path(__file__).resolve().parents[1]
MIN_DATE, MAX_DATE = "2026-12-07", "2026-12-31"


def main():
    page = (ROOT / "index.html").read_text(encoding="utf-8")
    index = page.index("const DATA=") + len("const DATA=")
    data, _ = json.JSONDecoder().raw_decode(page[index:])
    folder = ROOT / "pacotes"
    folder.mkdir(exist_ok=True)
    total = 0
    for day in data["planejamento"]["dias"]:
        if not MIN_DATE <= day["data"] <= MAX_DATE:
            continue
        stories = [story for story in day["stories"] if not story.get("excluir_download")]
        if day.get("pares_de_produtos"):
            stories = [story for story in stories if story.get("arte_final")]
        if not stories or any(not story.get("arte_final") for story in stories):
            continue
        target = folder / f"stories-{day['data']}.zip"
        with ZipFile(target, mode="w", compression=ZIP_STORED) as archive:
            for i, story in enumerate(stories, 1):
                relative = story["arte_final"]
                if not relative.startswith("../"):
                    raise ValueError(relative)
                source = (ROOT / relative[3:]).resolve()
                if not source.is_relative_to(ROOT) or not source.is_file():
                    raise FileNotFoundError(source)
                archive.write(source, f"{i:02d}-{source.name}")
        with ZipFile(target) as archive:
            assert archive.testzip() is None
            assert len(archive.infolist()) == len(stories)
        total += 1
    print(f"{total} pacotes de Stories verificados.")


if __name__ == "__main__":
    main()
