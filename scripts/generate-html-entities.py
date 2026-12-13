"""Regenerate the decoder's named character references from Python's HTML5 table."""

import json
from html.entities import html5
from pathlib import Path


def main():
    root = Path(__file__).resolve().parents[1]
    output = root / "src/app/tools/decoder/engine/codecs/entity-names.json"
    names = {name[:-1]: value for name, value in sorted(html5.items()) if name.endswith(";")}
    output.write_text(json.dumps(names, indent=2) + "\n", encoding="utf-8", newline="\n")


if __name__ == "__main__":
    main()
