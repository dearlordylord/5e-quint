"""Verify the published evidence package, without loading product code."""
from pathlib import Path
import hashlib
import json
import re

root = Path(__file__).parent
manifest = json.loads((root / "artifact-hashes.json").read_text())
for row in manifest:
    data = (root / row["path"]).read_bytes()
    assert len(data) == row["bytes"], row["path"]
    assert hashlib.sha256(data).hexdigest() == row["sha256"], row["path"]
for doc in root.rglob("*.md"):
    for target in re.findall(r"\]\(([^)]+)\)", doc.read_text()):
        if "://" in target or target.startswith("#"):
            continue
        assert (doc.parent / target.split("#")[0]).exists(), (doc, target)
print(f"Verified {len(manifest)} evidence files and relative Markdown links.")
