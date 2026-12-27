"""The authored content of the production project, read only: the checkout in `DND_REPO`, or else the repository in which this project lies
as `formal/lean-battle-core/`. No commit is prescribed. `commit()` is for what a run writes down."""
import glob
import json
import os
import subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
REPO = os.path.abspath(os.path.expanduser(os.environ.get("DND_REPO") or os.path.join(ROOT, "..", "..")))
CONTENT = os.path.join(REPO, "packages/surface/content")
SRD = os.path.join(REPO, ".references/srd-5.2.1")


def git(*args):
    return subprocess.run(["git", "-C", REPO, *args], capture_output=True, text=True).stdout.strip()


def commit():
    """The commit of the checkout, with `+changes` if the content, the SRD or the engine has local ones."""
    return (git("rev-parse", "HEAD")[:9] or "no-commit") + ("+changes" if git("status", "--porcelain", "--", "packages", ".references/srd-5.2.1") else "")


def files():
    found = sorted(glob.glob(os.path.join(CONTENT, "*.json")))
    if not found:
        raise SystemExit(f"no content in {CONTENT}: set DND_REPO to a checkout of dearlordylord/5e-quint")
    return found


def records():
    """Every record once, by id. Two files are lists of stat blocks, and some of those have a file of
    their own too: a second record under one id has to be the same."""
    found = {}
    for path in files():
        with open(path, encoding="utf8") as f:
            data = json.load(f)
        for r in data if isinstance(data, list) else [data]:
            if r["id"] in found and found[r["id"]] != r:
                raise SystemExit(f"two different records with the id {r['id']}")
            found[r["id"]] = r
    return found
