"""Pull PATCH_NOTES out of the game's scripts/data/world_data.gd and write them as JSON.

    python3 tools/patch_notes.py ../Clean-Mega-Mansion-Game public/data/patch-notes.json

The notes are a GDScript array of dictionaries, which is almost JSON: this drops comments and
trailing commas, then parses it. Gambling lines are kept (the site is not in family mode).
"""
import json
import re
import sys
from pathlib import Path


def extract(src: str) -> list:
    start = src.index("const PATCH_NOTES := [")
    i = src.index("[", start)
    depth, j, in_str, esc = 0, i, False, False
    while True:
        c = src[j]
        if in_str:
            if esc:
                esc = False
            elif c == "\\":
                esc = True
            elif c == '"':
                in_str = False
        elif c == '"':
            in_str = True
        elif c == "[":
            depth += 1
        elif c == "]":
            depth -= 1
            if depth == 0:
                break
        j += 1
    body = src[i : j + 1]
    # drop comment lines outside strings (comments in this array are whole-line)
    body = "\n".join(l for l in body.splitlines() if not l.strip().startswith("#"))
    body = re.sub(r",(\s*[\]}])", r"\1", body)
    return json.loads(body)


def main() -> None:
    game, out = Path(sys.argv[1]), Path(sys.argv[2])
    notes = extract((game / "scripts/data/world_data.gd").read_text(encoding="utf-8"))
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(notes, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{len(notes)} notes, newest {notes[0]['version']}, oldest {notes[-1]['version']} -> {out}")


if __name__ == "__main__":
    main()
