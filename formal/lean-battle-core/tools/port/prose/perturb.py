#!/usr/bin/env python3
"""Is every word of a parsed entry read? Changes the prose in one place and reads it again.

* leaves out one word,
* adds 1 to one number,
* puts a sentence behind it that nobody knows.

Each change has to be refused, or to give another result. The ones that make no difference are listed by the word: `perturb.tsv`."""
import collections
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))

import prose  # noqa: E402
from content import records  # noqa: E402
from prose import text  # noqa: E402


def changes(words):
    for i, w in enumerate(words):
        if len(words) > 1:
            yield "word", words, i, " ".join(words[:i] + words[i + 1:])
        for m in re.finditer(r"\d+", w):
            yield "number", words, i, " ".join(words[:i] + [w[:m.start()] + str(int(m[0]) + 1) + w[m.end():]] + words[i + 1:])
    yield "sentence", words, len(words), " ".join(words) + " The target glows."


def main():
    recs = records()
    names, tried, slipped, where = prose.names_of(recs), collections.Counter(), collections.Counter(), {}
    for rid, raw in sorted(recs.items()):
        if raw["kind"] != "statBlock":
            continue
        for section, _, e in text.entries(raw):
            if section == "traits" or prose.parse(raw, section, e, names)[0] is None:
                continue
            printed = next((k for k in text.source(raw) if text.bare(k) == text.bare(text.plain(e["name"]))), e["name"])
            e = {**e, "name": printed}             # with `(Recharge 6)`, which some records leave out
            plain, _ = prose.parse(raw, section, e, names, check_source=False)
            if plain is None:
                raise SystemExit(f"{rid} / {e['name']}: not read without the source")
            for sort, words, i, new in changes(text.plain(e["description"]).split(" ")):
                tried[sort] += 1
                got, report = prose.parse(raw, section, {**e, "description": new}, names, check_source=False)
                if got == plain and not (sort == "number" and "notes" in report):
                    around = " ".join(words[max(0, i - 2):i] + [f"[{words[i]}]" if i < len(words) else "[+]"] + words[i + 1:i + 3])
                    around = re.sub(r"\d+", "N", around)
                    slipped[sort, around] += 1
                    where.setdefault((sort, around), f"{rid.removeprefix('stat_block_')} / {e['name']}")
    print({k: f"{n} tried, {sum(c for (s, _), c in slipped.items() if s == k)} without a difference" for k, n in tried.items()})
    with open(os.path.join(HERE, "perturb.tsv"), "w", encoding="utf8") as f:
        f.write("change\ttimes\tplace\tfirst\n" + "".join(f"{s}\t{n}\t{a}\t{where[s, a]}\n" for (s, a), n in sorted(slipped.items(), key=lambda x: (x[0][0], -x[1], x[0][1]))))


if __name__ == "__main__":
    main()
