#!/usr/bin/env python3
"""What has become of the translation since somebody last looked: the content of today against the committed snapshot. Writes nothing.

  tools/port/drift.py      the report. Exit status 1 if the snapshot is out of date

The nightly workflow runs it as a job of its own. What to do then is in PORT-SWARM.md, "When the content moves".
"""
import collections
import json
import os
import sys

import content
import port
import prose
import tables
from core import HERE, load, load_mappers

THEN = (port.read(port.CHECKED) or "").strip().removesuffix("+changes")
ORDER = ["not-battle", "blocked", "partial", "ported"]


def some(rids, most=8):
    return tables.names(sorted(rids), most)


def moves(old, new, done):
    """Status changes in both directions, and what each record that drops now waits for."""
    changed = collections.defaultdict(list)
    for rid in old.keys() & new.keys():
        if old[rid]["status"] != new[rid]:
            changed[old[rid]["status"], new[rid]].append(rid)
    for title, up in (("Drops", False), ("Rises", True)):
        rows = [(k, v) for k, v in changed.items() if (ORDER.index(k[1]) > ORDER.index(k[0])) == up]
        print(f"\n## {title}: {sum(len(v) for _, v in rows)}")
        for (a, b), rids in sorted(rows):
            print(f"{a} -> {b}: {len(rids)}")
            for rid in sorted(rids):
                print(f"  {rid}" + (f"   {', '.join(sorted(done[rid][0].missing))}" if b == "blocked" else ""))


def words(old, done):
    before = collections.Counter(w for e in old.values() for w in e.get("missing", {}))
    need, only = tables.unlocks(done)
    fresh = {w: r for w, r in need.items() if w not in before}
    print(f"\n## New missing words: {len(fresh)}\n  records  alone  word")
    for w, rids in sorted(fresh.items(), key=lambda x: (-len(x[1]), x[0])):
        print(f"  {len(rids):7} {len(only[w]):6}  {w}   {some(rids, 3)}")
    gone = sorted(set(before) - set(need))
    print(f"\n## Missing words that are gone: {len(gone)}")
    for w in gone:
        print(f"  {w} ({before[w]})")


def changed_records(recs):
    folder = "packages/surface/content"
    if content.git("cat-file", "-t", THEN) != "commit":
        print(f"\nchanged records: unknown, because {THEN} is not in this checkout (git fetch origin {THEN})")
        return
    files = content.git("diff", "--name-only", THEN, "--", f"{folder}/*.json")
    old = {}
    for path in files.split("\n") if files else []:
        text = content.git("show", f"{THEN}:{path}")
        data = json.loads(text) if text else []
        old.update({r["id"]: r for r in (data if isinstance(data, list) else [data])})
    kinds = collections.Counter(recs[rid]["kind"] for rid, r in old.items() if rid in recs and recs[rid] != r)
    print(f"\nchanged records: {sum(kinds.values())}" + "".join(f", {k} {n}" for k, n in kinds.most_common()))
    # What a person wrote down about the old record may be wrong about the new one.
    for name in ("gaps.json", "one_round.json", "later_turns.json", "directions.json"):
        stale = [rid for rid in load(name) if rid in old and rid in recs and old[rid] != recs[rid]]
        if stale:
            print(f"  read again, {name} was written for the old text of: {', '.join(stale)}")


def report():
    old, before = load("status.json"), load(os.path.join("prose", "status.json"))
    ids, done = port.run()
    new = {rid: state for rid, (_, _, state) in done.items()}
    print(f"# The content of {THEN}, as the snapshot has it, and of {content.commit()}\n")
    kinds = sorted({e["kind"] for e in old.values()} | {r.kind for r, _, _ in done.values()})
    count = collections.Counter((e["kind"], e["status"], 0) for e in old.values())
    count.update((done[rid][0].kind, s, 1) for rid, s in new.items())
    print(f"{'':16}" + "".join(f"{s:>16}" for s in tables.STATES))
    for k in kinds:
        print(f"{k:16}" + "".join(f"{count[k, s, 0]:>9} -> {count[k, s, 1]:<3}" for s in tables.STATES))
    print(f"{'all':16}" + "".join(f"{sum(count[k, s, 0] for k in kinds):>9} -> {sum(count[k, s, 1] for k in kinds):<3}" for s in tables.STATES))
    changed_records(content.records())
    for title, a, b in (("added", new, old), ("removed", old, new)):
        rids = sorted(set(a) - set(b))
        print(f"records {title}: {len(rids)}" + "".join(f"\n  {rid}   {new.get(rid, '')}" for rid in rids))
    after = prose.lines()
    print("prose entries: " + ", ".join(f"{s} {sum(e['state'] == s for e in before.values())} -> {sum(e['state'] == s for e in after.values())}"
                                        for s in ("translated", "no word", "unparsed", "mismatch", "ambiguous"))
          + f"; now data: {len(set(before) - set(after))}, new as text: {len(set(after) - set(before))}")
    moves(old, new, done)
    words(old, done)
    late = port.stale(port.snapshot(ids, done))
    print(f"\n## Files of the snapshot that are out of date: {len(late)}", *(os.path.relpath(p, content.ROOT) for p in late), sep="\n  ")
    return 1 if late else 0


if __name__ == "__main__":
    load_mappers()
    sys.exit(report())
