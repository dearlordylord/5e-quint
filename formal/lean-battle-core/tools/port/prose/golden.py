#!/usr/bin/env python3
"""The intermediate form of every entry, for a look at what a change of the grammar does.

  tools/port/prose/golden.py            says what is different from golden.json (exit status 1)
  tools/port/prose/golden.py --write    writes it
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))

import prose  # noqa: E402
from content import records  # noqa: E402
from prose import text  # noqa: E402

PATH = os.path.join(HERE, "golden.json")


def everything():
    recs = records()
    names, out = prose.names_of(recs), {}
    for rid, raw in sorted(recs.items()):
        if raw["kind"] != "statBlock":
            continue
        for section, _, e in text.entries(raw):
            if section != "traits":
                procedure, report = prose.parse(raw, section, e, names)
                out[f"{rid} / {section} / {e['name']}"] = procedure or {report["state"]: report["why"]}
    return out


def main(argv):
    now = everything()
    if "--write" in argv:
        with open(PATH, "w", encoding="utf8") as f:
            f.write("{\n" + ",\n".join(f" {json.dumps(k, ensure_ascii=False)}: {json.dumps(v, ensure_ascii=False)}" for k, v in now.items()) + "\n}\n")
        return 0
    with open(PATH, encoding="utf8") as f:
        old = json.load(f)
    changed = [k for k in {**old, **now} if old.get(k) != now.get(k)]
    for k in changed[:20]:
        print(k, json.dumps(old.get(k))[:300], "->", json.dumps(now.get(k))[:300], sep="\n   ")
    print(f"{len(now)} entries, {len(changed)} different")
    return 1 if changed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
