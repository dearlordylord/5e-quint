#!/usr/bin/env python3
"""Compares what the parser and the mappers make of 40 entries with what `hand.py` says.   tools/port/prose/handcheck.py"""
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))

import prose  # noqa: E402
from content import records  # noqa: E402
from lean import camel  # noqa: E402
from prose import text  # noqa: E402
from prose.hand import HAND  # noqa: E402

CONTENT = os.path.join(HERE, "../../../Dnd/Content")


def definitions(module):
    """name -> text of each definition with its comment."""
    parts = re.split(r"\n\n", module)
    return {m[1]: p for p in parts if (m := re.search(r"^def (\w+)", p, re.M))}


def of_entry(module, name):
    """The definitions of the entry, and those of effects and consequences that they name."""
    defs = definitions(module)
    bare = text.bare(name)
    if bare == "Multiattack":
        return "\n".join(l for l in module.split("\n") if "multiattack :=" in l)
    first = [n for n, d in defs.items() if re.match(rf"/-- (?:Attack \d+: )?{re.escape(bare)}(?: \([^()]*\))?[.:]", d)]
    out = [defs[n] for n in first]
    for n in first:
        if m := re.match(r"attack(\d+)$", n):
            out += [p for p in re.findall(r"\{? ?Basic\.onHit .*?(?=, (?:Basic|\{ Basic|\w+(?:,|\]))|\]\n)", module) if re.match(rf"\{{? ?Basic\.onHit \d+ ⟨\d+⟩ {m[1]} ", p)]
    body = "\n".join(out)
    if not first:
        body = "\n".join(l for l in module.split("\n") if ".innate" in l and "reactions :=" in l)
    ops = body.count("{ op :=")
    more = {n for n in defs if re.match(r"(?:lasting|effect|after|wake)\d+$", n) and re.search(rf"\b{n}\b", body)}
    more |= {n for n in defs if any(re.search(rf"\b{k}\.id\b", defs[n]) for k in more)}
    return body + "\n" + "\n".join(defs[n] for n in sorted(more)), ops


def main():
    recs = records()
    spells, state = prose.names_of(recs), json.load(open(os.path.join(HERE, "status.json"), encoding="utf8"))
    bad = 0
    for rid, section, name in json.load(open(os.path.join(HERE, "sample.json"), encoding="utf8")):
        want = HAND[rid.removeprefix("stat_block_"), name]
        e = next(e for s, _, e in text.entries(recs[rid]) if s == section and e["name"] == name)
        got, _ = prose.parse(recs[rid], section, e, spells)
        got = {k: v for k, v in (got or {}).items() if k != "name"}
        problems = [] if got == want["procedure"] else ["parsed: " + difference(want["procedure"], got)]
        now = state[f"{rid} / {section} / {name}"]
        if isinstance(want["lean"], str):
            verdict = f"no word ({', '.join(now.get('missing', []))})"
            if now["state"] == "translated":
                problems.append(f"Lean: has it, and the hand says: {want['lean']}")
        elif now["state"] != "translated":
            verdict = now["state"]
            problems.append(f"Lean: {now['state']} {now.get('missing', '')}")
        else:
            verdict = "in Lean"
            found = of_entry(open(os.path.join(CONTENT, camel(rid) + ".lean"), encoding="utf8").read(), name)
            found, ops = found if isinstance(found, tuple) else (found, 0)
            lacking = [w for w in want["lean"] if w not in found]
            if lacking or ops != want["ops"]:
                problems.append(f"Lean: not there: {lacking}; operations {ops}, by hand {want['ops']}")
        bad += bool(problems)
        print(("DIFF " if problems else "same ") + f"{rid.removeprefix('stat_block_')} / {name}: {verdict}" + "".join("\n     " + p for p in problems))
    print(f"{len(HAND)} entries, {bad} with a difference")
    return bad


def difference(a, b, path=""):
    if isinstance(a, dict) and isinstance(b, dict):
        return "; ".join(filter(None, (difference(a.get(k), b.get(k), f"{path}.{k}") for k in {**a, **b} if a.get(k) != b.get(k))))
    if isinstance(a, list) and isinstance(b, list) and len(a) == len(b):
        return "; ".join(filter(None, (difference(x, y, f"{path}[{i}]") for i, (x, y) in enumerate(zip(a, b)) if x != y)))
    return f"{path}: by hand {json.dumps(a)}, parsed {json.dumps(b)}"


if __name__ == "__main__":
    sys.exit(1 if main() else 0)
