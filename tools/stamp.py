"""Copy the shared footer (tools/partials/footer.html) into every page.

    python3 tools/stamp.py

Each page marks the spot with <!-- footer --> ... <!-- /footer --> (or a bare FOOTER line the
first time). The site has no build step, so the pages keep a real copy: run this after editing
the partial and commit the pages.
"""
import re
from pathlib import Path

root = Path(__file__).resolve().parent.parent
foot = (root / "tools/partials/footer.html").read_text(encoding="utf-8").rstrip("\n")
block = "<!-- footer -->\n" + foot + "\n<!-- /footer -->"
for page in sorted((root / "public").rglob("*.html")):
    if "/jei/" in page.as_posix():
        continue
    t = page.read_text(encoding="utf-8")
    n = re.sub(r"<!-- footer -->.*?<!-- /footer -->", lambda m: block, t, flags=re.S)
    n = re.sub(r"^FOOTER$", lambda m: block, n, flags=re.M)
    if n != t:
        page.write_text(n, encoding="utf-8")
        print("stamped", page.relative_to(root))
