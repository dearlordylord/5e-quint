#!/usr/bin/env python3
"""Tests the closed-world rule on the real records.

Puts a field that nobody knows into every object of every translated record, one at a time, and renames every
node kind. The record has to become `blocked`. Where it does not, somebody has taken a whole object as read. All
those places go to `selftest.tsv`: each has to be an ignored field or kind, or a facet that is cut. A crash fails.
"""
import collections
import copy
import os
import sys

from content import records
from core import HERE, load, load_mappers
from port import status, translate


def objects(value, path, out):
    if isinstance(value, dict):
        kind = value.get("kind")
        here = path + (f"<{kind}>" if isinstance(kind, str) and path else "")
        out.append((value, here))
        for k, v in value.items():
            if k != "provenance":
                objects(v, f"{here}.{k}", out)
    elif isinstance(value, list):
        for v in value:
            objects(v, path, out)
    return out


def main():
    load_mappers()
    recs, ids, ignore, gaps = records(), load("ids.json"), load("ignore.json"), load("gaps.json")
    state = load("status.json")
    tried, slipped = 0, collections.Counter()
    for rid, raw in recs.items():
        if state[rid]["status"] not in ("ported", "partial"):
            continue
        for i in range(len(objects(raw, "", []))):
            for change in ("field", "kind"):
                broken = copy.deepcopy(raw)
                node, path = objects(broken, "", [])[i]
                if change == "field":
                    node["nobody knows this"] = 1
                elif path and isinstance(node.get("kind"), str):
                    node["kind"] = "nobody_knows_this"
                else:
                    continue
                tried += 1
                try:
                    done = status(*translate(broken, ids, ignore, gaps, recs))
                except Exception as e:  # noqa: BLE001 - a crash is loud, but it is no answer
                    done = f"crash {type(e).__name__}"
                if done != "blocked":
                    slipped[(change, done if done.startswith("crash") else "", path)] += 1
    print(f"{tried} changes, {sum(slipped.values())} not noticed, in {len(slipped)} places")
    rows = [f"{n}\t{change}\t{crash}\t{path}" for (change, crash, path), n in sorted(slipped.items(), key=lambda x: (x[0][2], x[0][0]))]
    with open(os.path.join(HERE, "selftest.tsv"), "w", encoding="utf8") as f:
        f.write("times\tchange\tcrash\tplace\n" + "\n".join(rows) + "\n")
    return 1 if any(crash for _, crash, _ in slipped) else 0


if __name__ == "__main__":
    sys.exit(main())
