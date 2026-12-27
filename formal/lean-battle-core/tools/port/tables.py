"""Accounting: status.json, the table of words, and the answers for `--record` and `--kind`."""
import collections
import fnmatch
import json
import os
import re

from core import HERE, MAPPERS, load

STATES = ["ported", "partial", "blocked", "not-battle"]
TITLES = {"ported": "ported", "partial": "partial", "blocked": "blocked", "not-battle": "not battle-relevant"}


def entry(record, module, state):
    out = {"kind": record.kind, "status": state}
    if state == "blocked":
        out["missing"] = {k: record.missing[k] for k in sorted(record.missing)}
    if state in ("ported", "partial") and module.price_only:
        out["priceOnly"] = True
    if state in ("ported", "partial"):
        seen, unseen = evidence(record)
        if seen:
            out["oracle"] = seen
        if unseen or not seen:
            out["proofsAndScenariosOnly"] = unseen or ["all of it"]
    if state != "not-battle" and record.cuts:
        out["cut"] = record.cuts
    if state == "not-battle":
        out["why"] = record.outside or sorted(set(record.ignored.values()))
    return out


def bulk():
    path = os.path.join(os.path.dirname(os.path.dirname(HERE)), "oracle", "bulk.tsv")
    if not os.path.exists(path):
        return {}
    with open(path, encoding="utf8") as f:
        return dict(l.split("\t")[:2] for l in f.read().splitlines()[1:])


BULK, CASES = bulk(), load("evidence.json")


def evidence(record):
    """What an oracle case has shown to agree with the engine, and what no engine has said a word about."""
    word = record.word
    own = {"spell": [f"spell-{word}", f"spell-{word}-slot9"]}.get(record.kind)
    if own is None:
        own = [c for c in BULK if c == word or c.startswith((word + "--", word + "-two-handed"))]
    seen = [c for c in own if BULK.get(c) == "ok"] + CASES.get(record.id, [])
    return seen, [c for c in own if BULK.get(c) == "SKIP"] if record.kind == "statBlock" else []


def summary(done):
    count = collections.Counter(state for _, _, state in done.values())
    return ", ".join(f"{TITLES[s]} {count[s]}" for s in STATES)


def unlocks(done):
    """For each missing word: who needs it, and who needs nothing else."""
    need, only = collections.defaultdict(list), collections.defaultdict(list)
    for rid, (record, _, state) in done.items():
        if state == "blocked":
            for what in record.missing:
                need[what].append(rid)
                if len(record.missing) == 1:
                    only[what].append(rid)
    return need, only


NOTES = load("missing.json")


def primitive(word):
    """The missing primitive that a missing word waits for: the first pattern of `missing.json` that fits."""
    return next(name for pattern, name in NOTES["words"] if fnmatch.fnmatchcase(word, pattern))


# ---------------------------------------------------------------- the plan for PORT-SWARM.md

def by(name):
    return NOTES["primitives"][name]["by"]


def plan(done):
    """What each blocked record waits for, by primitive."""
    return {rid: {primitive(w) for w in r.missing} for rid, (r, _, s) in done.items() if s == "blocked"}


def greedy(left):
    """The order of the vocabulary changes in which each step opens the most records. Records that wait for
    production, for a decision or for a rule of their own never open."""
    left, out = {rid: set(n) for rid, n in left.items()}, []
    while True:
        gain, near = collections.Counter(), collections.Counter()
        for needs in left.values():
            if any(by(n) != "vocabulary" or n == OWN for n in needs):
                continue
            if len(needs) == 1:
                gain[next(iter(needs))] += 1
            for n in needs:
                near[n] += 1 / len(needs) ** 2
        if not near:
            return out
        best = max(near, key=lambda n: (gain[n], near[n], n))
        out.append((best, sorted(rid for rid, needs in left.items() if needs == {best})))
        for needs in left.values():
            needs.discard(best)
        left = {rid: needs for rid, needs in left.items() if needs}


OWN = "one record's own rule"


def names(rids, most=6):
    return ", ".join(rids[:most]) + (f", … ({len(rids)})" if len(rids) > most else "")


def swarm(done):
    """The generated part of PORT-SWARM.md."""
    left = plan(done)
    need, _ = unlocks(done)
    mapper = {n for n in NOTES["primitives"] if by(n) == "mapper"}
    md = ["### (a) Words that need only a mapper", "",
          "\"Alone\" counts the records that need nothing but this word. Sorted by it.", "",
          "| Word | Needed by | Alone | Records |", "|---|--:|--:|---|"]
    rows = [(w, r, [x for x in r if len(done[x][0].missing) == 1]) for w, r in need.items() if primitive(w) in mapper]
    for w, rids, alone in sorted(rows, key=lambda x: (-len(x[2]), -len(x[1]), x[0])):
        md.append(f"| `{w}` | {len(rids)} | {len(alone)} | {names(rids)} |")
    opened = sorted(rid for rid, needs in left.items() if needs <= mapper)
    md += ["", f"All of them together open {len(opened)} records.", ""]
    after = {rid: needs - mapper for rid, needs in left.items() if not needs <= mapper}
    md += ["### (b) Changes of the vocabulary, in order", "",
           "One author, one after the other. The order is greedy: each step opens the most records, if (a) and the steps before it",
           "are done. \"Needed by\" counts all blocked records that wait for it, also those that wait for more.", "",
           "| Step | Primitive | Opens | Sum | Needed by | What it carries | When it acts | Words |", "|--:|---|--:|--:|--:|---|---|---|"]
    total = 0
    waits = collections.Counter(n for needs in left.values() for n in needs)
    for i, (name, rids) in enumerate(greedy(after), 1):
        total += len(rids)
        n = NOTES["primitives"][name]
        words = sorted((w for w in need if primitive(w) == name), key=lambda w: -len(need[w]))
        md.append(f"| {i} | {name} | {len(rids)} | {total} | {waits[name]} | {n['data']} | {n['when']} | "
                  + ", ".join(f"`{w}`" for w in words[:4]) + (", …" if len(words) > 4 else "") + " |")
    md += ["", "### (c) Records that no step above opens", "", "| Waits for | Records | |", "|---|--:|---|"]
    for name in NOTES["primitives"]:
        if by(name) in ("content", "decision", "law", "other records") or name == OWN:
            rids = sorted(r for r, needs in left.items() if name in needs)
            if rids:
                md.append(f"| {name} | {len(rids)} | {NOTES['primitives'][name]['data']} |")
    return "\n".join(md) + "\n"


BEGIN, END = "<!-- generated by tools/port/port.py -->\n", "<!-- end -->\n"


def status(done):
    return {rid: entry(r, m, s) for rid, (r, m, s) in done.items()}


def outputs(done):
    table = status(done)
    text = "{\n" + ",\n".join(f" {json.dumps(k)}: {json.dumps(v, ensure_ascii=False)}" for k, v in table.items()) + "\n}\n"
    files = {os.path.join(HERE, "status.json"): text, os.path.join(HERE, "STATUS.md"): report(done)}
    path = os.path.join(os.path.dirname(os.path.dirname(HERE)), "PORT-SWARM.md")
    with open(path, encoding="utf8") as f:
        before, rest = f.read().split(BEGIN)
    files[path] = before + BEGIN + swarm(done) + END + rest.split(END)[1]
    return files


def report(done):
    kinds = collections.Counter(r.kind for r, _, _ in done.values())
    count = collections.Counter((r.kind, s) for r, _, s in done.values())
    total = collections.Counter(s for _, _, s in done.values())
    md = ["# Status of the translation", "", "Written by `tools/port/port.py`. Do not edit. `status.json` has every record.", "",
          "| Record kind | " + " | ".join(TITLES[s] for s in STATES) + " | all |", "|---|" + "--:|" * 5]
    for k, n in kinds.most_common():
        md.append(f"| {k} | " + " | ".join(str(count[k, s]) for s in STATES) + f" | {n} |")
    md += [f"| **all** | " + " | ".join(f"**{total[s]}**" for s in STATES) + f" | **{len(done)}** |", ""]

    price = sorted(rid for rid, (_, m, s) in done.items() if s in ("ported", "partial") and m.price_only)
    md += [f"{len(price)} of the ported and partial ones are \"price only\": all that a battle of the model sees is the action, the slot and the",
           "Concentration, because the rest is a caller fact, or no part of a battle: " + ", ".join(price) + ".", ""]
    need, only = unlocks(done)
    md += ["## Missing words", "", f"{len(need)} words block {total['blocked']} records. "
           "\"Alone\": records that need nothing else.", "", "| Word | Needed by | Alone | Needs | Primitive |", "|---|--:|--:|---|---|"]
    for w in sorted(need, key=lambda w: (-len(only[w]), -len(need[w]), w)):
        name = primitive(w)
        md.append(f"| `{w}` | {len(need[w])} | {len(only[w])} | {NOTES['primitives'][name]['by']} | {name} |")

    words = collections.Counter()
    for r, _, _ in done.values():
        words.update(r.words)
    md += ["", "## Mapped and ignored words", "", f"{len(MAPPERS)} words have a mapper.", "", "| Word | Records | |", "|---|--:|---|"]
    for w, n in sorted(words.items(), key=lambda x: (-x[1], x[0])):
        md.append(f"| `{w[0]}` | {n} | {w[1]} |")
    cuts = collections.Counter()
    for r, _, s in done.values():
        if s == "partial":
            cuts.update({generic(c) for c in r.cuts})
    md += ["", "## Facets that are left out", "", "Of records that are `partial`.", "", "| Facet | Records |", "|---|--:|"]
    md += [f"| {c} | {n} |" for c, n in sorted(cuts.items(), key=lambda x: (-x[1], x[0]))]
    return "\n".join(md) + "\n"


def generic(cut):
    for start in ("actions:", "bonusActions:", "reactions:"):
        if cut.startswith(start) and cut.endswith("(text only)"):
            return f"{start} an entry that is text only"
    if cut.startswith("Recharge"):
        return "Recharge: used once in a battle"
    if " Speed of " in cut:
        return " ".join(cut.split()[:3])
    if cut.startswith("casting ") and ", " in cut:
        return "casting a spell that has " + ("no translation" if "translation" in cut or "record" in cut else "changes of its own")
    if cut.startswith("a slot of level"):
        return "a slot of a higher level, which makes it last longer"
    if re.match(r"[a-z_]+: ", cut) and not cut.startswith(("actions", "bonusActions", "reactions")):
        return "what is left out of a spell that it casts"
    if cut.startswith("what "):
        return "what an attack does besides damage when it is an Opportunity Attack"
    return cut


def explain(record, module, state):
    print(f"{record.id}: {TITLES[state]}")
    for what, why in record.missing.items():
        print(f"  missing {what}" + (f"   ({why})" if why else ""))
    for c in record.cuts:
        print(f"  left out: {c}")
    for what, reason in record.ignored.items():
        print(f"  ignored {what}: {reason}")
    if state in ("ported", "partial"):
        print(module.text())


def explain_kind(what, done):
    need, only = unlocks(done)
    print(f"{what}: needed by {len(need[what])}, {len(only[what])} need nothing else")
    for rid in need[what]:
        others = [w for w in done[rid][0].missing if w != what]
        print(f"  {rid}" + (f"   also {', '.join(others)}" if others else ""))
