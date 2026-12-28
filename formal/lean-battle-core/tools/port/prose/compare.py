#!/usr/bin/env python3
"""The entries that the production content has as structure, written by a person, against the same entries read from the prose of the SRD.

The parser never sees the structure. So each entry on which both agree says that parser and author read the sentence the same way.

  tools/port/prose/compare.py            counts, and every difference
  tools/port/prose/compare.py <commit>   only the entries that were text at that commit of this repository: after a move of the pin, a second reading
"""
import collections
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))

import prose  # noqa: E402
from content import records  # noqa: E402
from prose import data_forms, text  # noqa: E402
from prose.handcheck import difference  # noqa: E402

# Links to the gear of the stat block. The entry does not name it.
GEAR = {"ammunition", "thrownWeapon"}


def typed(raw):
    sb = raw["statBlock"]
    for section in ("actions", "bonusActions", "reactions"):
        for e in sb.get(section, []):
            if e["kind"] == "executable":
                yield section, e


def were_text(commit):
    """The entries that the parser had to read then: `record / section / name`."""
    path = f"{commit}:./golden.json"
    return set(json.loads(subprocess.run(["git", "-C", HERE, "show", path], capture_output=True, text=True, check=True).stdout))


def main(argv):
    recs, only = records(), were_text(argv[0]) if argv else None
    spells, seen, diffs = prose.names_of(recs), collections.Counter(), []
    for rid, raw in sorted(recs.items()):
        if raw["kind"] != "statBlock":
            continue
        source = text.source(raw) or {}
        for section, e in typed(raw):
            have = {**e["procedure"]}
            kind, name = have["kind"], text.plain(have["name"])
            if only is not None and f"{rid} / {section} / {have['name']}" not in only:
                continue
            printed = next((k for k in source if text.bare(k) == text.bare(name)), None)
            if printed is None:
                seen[kind, "not in the source"] += 1
                diffs.append((rid, name, "not in the source"))
                continue
            refs = e["resourceRefs"]
            if kind == "spellcasting" and refs["kind"] == "none":     # the uses are in the lines
                used = [o for g in have["groups"] for o in g["resourceRefs"].get("ordinals", [])]
                refs = {"kind": "some", "ordinals": used} if used else refs
            entry = {"name": printed, "description": source[printed], "resourceRefs": refs, "procedureOrdinal": e["procedureOrdinal"]}
            got, report = prose.parse(raw, section, entry, spells)
            if got is None:
                seen[kind, report["state"]] += 1
                diffs.append((rid, name, f"{report['state']}: {report['why'][:200]}"))
                continue
            got = {k: v for k, v in got.items() if k != "name"}
            have.pop("name")
            have = {k: v for k, v in have.items() if k not in GEAR}
            have, got = data_forms.both(have, got, {o["procedureOrdinal"]: text.bare(o.get("name") or o["procedure"]["name"]) for o in raw["statBlock"]["actions"]})
            if got == have:
                seen[kind, "the same"] += 1
            else:
                seen[kind, "different"] += 1
                diffs.append((rid, name, difference(have, got).replace("by hand", "production")))
    for (kind, what), n in sorted(seen.items()):
        print(f"{kind:14} {what:18} {n}")
    for d in diffs:
        print(*d, sep=" / ")


if __name__ == "__main__":
    main(sys.argv[1:])
