#!/usr/bin/env python3
"""How regular is the prose, and how far does the grammar reach? Writes CENSUS.md of this folder.   tools/port/prose/census.py

The first half does not use the grammar: a sentence becomes a template by taking out numbers, names, damage types and the like."""
import collections
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))

import prose  # noqa: E402
from content import records  # noqa: E402
from core import load  # noqa: E402
from prose import text  # noqa: E402
from prose.entry import Entry  # noqa: E402
from prose.grammar import COND, MACROS, SIZES, CREATURE_TYPES, expand  # noqa: E402

NUMBER = r"\b(?:one|two|three|four|five|six)\b"


def template(sentence, entry, spells):
    """The sentence with its details taken out."""
    own = entry.macros
    s = re.sub(rf"\b{dict(own)['self']}\b", "@", sentence)
    s = re.sub("|".join(re.escape(n) for n in spells) + r"(?: \(level \d version\))?", "SPELL", s) if "cast" in s or "Spellcasting to" in s else s
    s = re.sub(expand(r"(?<!\w)<name>(?!\w)", own), "NAME", s)
    s = re.sub(rf"\b{COND}\b(?: and {COND}\b)?", "COND", s)
    s = re.sub(rf"\b{MACROS['type']} damage", "TYPE damage", s)
    s = re.sub(r"\d+ \(\d+d\d+(?: [+-] \d+)?\)|\d+(?= TYPE)", "DICE", s)
    s = re.sub(r"\b(?:Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma)\b", "ABILITY", s)
    s = re.sub("|".join(rf"\b{w}\b" for w in SIZES), "SIZE", s)
    s = re.sub("|".join(rf"\b{w}\b" for w in CREATURE_TYPES), "CTYPE", s)
    s = re.sub(NUMBER, "N", s)
    s = re.sub(r"\d+", "N", s)
    return re.sub(r"^The target|^the target", "The target", s)


def templates(entry, spells):
    out = []
    for label, detail, content in text.segments(text.plain(entry.e["description"])):
        if label == "attack":
            out.append("Attack Roll: " + re.sub(r"\d+", "N", template(content, entry, spells)))
            continue
        for i, s in enumerate(text.sentences(content)):
            head = {"save": "Saving Throw: ", "intro": ""}.get(label, label + ": ") if i == 0 else ""
            out.append(head + template(s, entry, spells))
    return out


def coverage(sets, items):
    """How many entries have all their templates among the first k, by frequency."""
    order = [t for t, _ in items.most_common()]
    rank = {t: i for i, t in enumerate(order)}
    need = sorted(max(rank[t] for t in s) + 1 for s in sets if s)
    return lambda k: sum(1 for n in need if n <= k)


def table(head, rows):
    return ["| " + " | ".join(head) + " |", "|" + "|".join("---" if i == 0 else "--:" for i in range(len(head))) + "|"] + \
        ["| " + " | ".join(str(c).replace("|", "\\|") for c in r) + " |" for r in rows] + [""]


def main():
    recs = records()
    names, ignored, state = prose.names_of(recs), load("traits.json"), load("status.json")
    spells = sorted(names["spell"], key=lambda n: -len(n))
    status = json.load(open(os.path.join(HERE, "status.json"), encoding="utf8"))
    reasons, all_, by_section, traits = collections.Counter(), [], collections.defaultdict(list), collections.defaultdict(list)
    for rid, raw in sorted(recs.items()):
        if raw["kind"] != "statBlock":
            continue
        for section, _, e in text.entries(raw):
            x = Entry(raw, section, e, names)
            t = templates(x, spells)
            by_section[section].append(set(t))
            all_.append((section, rid, e["name"], t))
            reasons[section, e.get("reason", "none given: a trait has no such field")] += 1
            if section == "traits":
                traits[e["name"].split(" (")[0]].append((rid, " ".join(t)))
    out = ["# Census of the prose", "", "Written by `tools/port/prose/census.py`. Do not edit.", "",
           "## Entries, and why the production content leaves them as text", ""]
    out += table(["List", "Reason", "Entries"], [[s, r, n] for (s, r), n in sorted(reasons.items(), key=lambda x: (text.SECTIONS.index(x[0][0]), -x[1]))])
    out += ["## How regular it is", "", "A template is a sentence without its numbers, dice, damage types, conditions, sizes, abilities, spells and names. An entry is covered",
            "if all its sentences are among the k most frequent templates of its list.", ""]
    ks = (5, 10, 20, 50, 100)
    rows = []
    for section in text.SECTIONS + ["all but traits", "all"]:
        sets = [s for sec in text.SECTIONS for s in by_section[sec] if section in (sec, "all") or section == "all but traits" and sec != "traits"]
        items = collections.Counter(t for s in sets for t in s)
        cover = coverage(sets, items)
        rows.append([section, len(sets), len(items), sum(1 for n in items.values() if n == 1)] + [f"{cover(k)} ({100 * cover(k) // len(sets)} %)" for k in ks])
    out += table(["List", "Entries", "Templates", "used once"] + [f"top {k}" for k in ks], rows)
    items = collections.Counter(t for section, _, _, ts in all_ if section != "traits" for t in set(ts))
    out += ["The 40 most frequent templates of actions, Bonus Actions, Reactions and legendary actions:", ""]
    out += table(["Template", "Entries"], [[f"`{t[:230]}`", n] for t, n in items.most_common(40)])

    out += ["## The grammar", "", "The same with the named patterns of `grammar.py`, for the entries that they read.", ""]
    parsed = {k: v for k, v in status.items() if v["state"] in ("translated", "no word")}
    sets = [set(v["patterns"]) for v in parsed.values()]
    items = collections.Counter(p for s in sets for p in s)
    cover = coverage(sets, items)
    out += table(["Patterns", "Entries read", "of 504"], [[f"top {k}", cover(k), f"{100 * cover(k) // 504} %"] for k in (5, 10, 20, 30, 50, len(items))])
    out += table(["Pattern", "Entries"], items.most_common())
    groups = collections.Counter((k.split(" / ")[1], v["state"]) for k, v in status.items())
    states = ["translated", "no word", "unparsed", "ambiguous", "mismatch"]
    out += ["## What becomes of the entries", ""]
    rows = [[s] + [groups[s, st] for st in states] + [sum(groups[s, st] for st in states)] for s in text.SECTIONS[:4]]
    out += table(["List", "in Lean", "read, a Lean word is missing", "a sentence is not read", "read in two ways", "numbers do not fit", "all"],
                 rows + [["**all**"] + [sum(r[i] for r in rows) for i in range(1, 7)]])
    words, alone = collections.Counter(), collections.Counter()
    first = collections.defaultdict(list)
    for k, v in status.items():
        for w in v.get("missing", []):
            words[w] += 1
            alone[w] += len(v["missing"]) == 1
            first[w].append(k.split(" / ")[0].removeprefix("stat_block_") + ": " + k.split(" / ")[2])
    out += ["### Missing words", "", "`Alone`: entries that need nothing else.", ""]
    out += table(["Word", "Entries", "Alone", "Such as"], [[f"`{w}`", n, alone[w], "; ".join(first[w][:3])] for w, n in words.most_common()])
    out += ["### Entries that are not read", "", "The first sentence or part that no pattern takes, or the numbers that do not fit.", ""]
    out += table(["Entry", "", "What"], [[" / ".join(k.removeprefix("stat_block_").split(" / ")[i] for i in (0, 2)), v["state"], v["why"][:260]]
                                        for k, v in status.items() if "why" in v and v["state"] in ("unparsed", "ambiguous", "mismatch")])
    out += ["### Numbers that are not what the formula says", "", "The production text is that of the SRD, so these are the SRD's own.", ""]
    out += table(["Entry", "", ""], [[k.removeprefix("stat_block_"), "", n] for k, v in status.items() for n in v.get("notes", [])])

    out += ["## Traits", "", "The text traits are no part of the grammar: `kinds/text_traits.py` reads those that say something, by whole texts, and `traits.json` names those that mean",
            "nothing in a battle. `Texts`: how many different texts stand under the name, with names and numbers taken out.", ""]
    rows, sums = [], collections.Counter()
    for name, found in sorted(traits.items(), key=lambda x: (-len(x[1]), x[0])):
        known, blocked = ignored.get(name), [r for r, _ in found if any(w.startswith(f"trait:{name}") for w in state[r].get("missing", []))]
        what = "missing word" if blocked else "in Lean" if not known or "contribution" in known else "cut" if "cut" in known else "outside of the model"
        sums[what] += len(found)
        rows.append([name, len(found), len({t for _, t in found}), what])
    out += table(["", "Traits"], sums.most_common()) + table(["Trait", "Stat blocks", "Texts", ""], rows)
    with open(os.path.join(HERE, "CENSUS.md"), "w", encoding="utf8") as f:
        f.write("\n".join(out))
    print("\n".join(out[:32]))


if __name__ == "__main__":
    main()
