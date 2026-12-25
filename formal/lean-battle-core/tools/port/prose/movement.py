#!/usr/bin/env python3
"""What the parser moves: record statuses and cut facets against a commit.   tools/port/prose/movement.py [commit]"""
import collections
import json
import os
import re
import subprocess
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../..")


def facets(state):
    out = collections.Counter()
    for r in state.values():
        for c in r.get("cut", []):
            out[re.sub(r"casting \w+,", "casting …,", c)] += 1
    return out


def main(commit):
    old = json.loads(subprocess.run(["git", "-C", ROOT, "show", f"{commit}:./tools/port/status.json"], capture_output=True, text=True, check=True).stdout)
    with open(os.path.join(ROOT, "tools/port/status.json"), encoding="utf8") as f:
        new = json.load(f)
    old, new = ({k: v for k, v in s.items() if v["kind"] == "statBlock"} for s in (old, new))
    moves = collections.Counter((old[k]["status"], new[k]["status"]) for k in new)
    for (a, b), n in sorted(moves.items()):
        print(f"{a:8} -> {b:8} {n}")
    done = sorted(k.removeprefix("stat_block_") for k in new if new[k]["status"] == "ported" != old[k]["status"])
    print(f"{len(done)} now ported:", ", ".join(done))
    a, b = facets(old), facets(new)
    text = lambda c: sum(n for k, n in c.items() if "text only" in k)
    print(f"cut facets: {sum(a.values())} -> {sum(b.values())}, of them text only {text(a)} -> {text(b)}")
    for k, _ in (a - b).most_common(25):
        print(f"   {a[k]:4} -> {b[k]:4}  {k}")
    print("   new:")
    for k, _ in (b - a).most_common(15):
        print(f"   {a[k]:4} -> {b[k]:4}  {k}")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "b157b9d")
