"""Census of the content language: which node kinds and fields occur, where, in how many records.

`census.tsv` and `CENSUS.md` are part of the snapshot that `port.py` writes and checks."""
import collections
import os
import re

from content import records

HERE = os.path.dirname(os.path.abspath(__file__))

# Objects that carry `kind` but are no node of the rule language.
RECORD_FIELDS = ("mechanics", "statBlock", "variants")


def shape(value):
    if isinstance(value, dict):
        return "object"
    if isinstance(value, list):
        return "list"
    return type(value).__name__


def walk(value, path, rid, out):
    """`path` names the way down by field and node kind: `phases[]<save_gate>.onFail<damage>.amount`."""
    if isinstance(value, dict):
        kind = value.get("kind")
        if isinstance(kind, str):
            path += f"<{kind}>"
            out["kinds"][(position(path), kind)].add(rid)
        out["paths"][path][0].add(rid)
        for key, v in value.items():
            if key != "kind":
                walk(v, f"{path}.{key}", rid, out)
    elif isinstance(value, list):
        out["paths"][path][0].add(rid)
        for v in value:
            walk(v, path + "[]", rid, out)
    else:
        out["paths"][path][0].add(rid)
        out["paths"][path][1].add(str(value))


def position(path):
    """The field a node stands in, without the way to it: `onHit[]`, `effects[]`, `amount`."""
    last = re.sub(r"<[^<>]*>$", "", path).rsplit(".", 1)[-1]
    return re.sub(r"<[^<>]*>", "", last)


def strings_called_kind(value, out):
    if isinstance(value, dict):
        if isinstance(value.get("kind"), str):
            out.add(value["kind"])
        for v in value.values():
            strings_called_kind(v, out)
    elif isinstance(value, list):
        for v in value:
            strings_called_kind(v, out)


def take():
    recs = records()
    out = {"kinds": collections.defaultdict(set), "paths": collections.defaultdict(lambda: (set(), set()))}
    anywhere = set()
    for rid, r in recs.items():
        strings_called_kind(r, anywhere)
        for key, v in r.items():
            if key in ("id", "name"):
                continue
            if key == "kind":
                out["paths"]["(record)"][0].add(rid)
                out["paths"]["(record)"][1].add(v)
            elif key == "provenance":
                walk(v, "(record).provenance", rid, out)
            else:
                walk(v, f"{r['kind']}:{key}" if key not in RECORD_FIELDS else key, rid, out)
    return recs, out, anywhere


def procedures(recs):
    rows = collections.Counter()
    monsters = collections.defaultdict(set)
    for rid, r in recs.items():
        if r["kind"] != "statBlock":
            continue
        sb = r["statBlock"]
        lists = {k: sb.get(k, []) for k in ("actions", "bonusActions", "reactions")}
        lists["legendaryActions"] = sb.get("legendaryActions", {}).get("entries", [])
        for name, entries in lists.items():
            for p in entries:
                what = p["procedure"]["kind"] if p["kind"] == "executable" else "textOnly"
                rows[(name, what)] += 1
                monsters[what].add(rid)
        for t in sb.get("traits", []):
            what = "typed" if "effect" in t else "textOnly"
            rows[("traits", what)] += 1
            monsters["trait " + what].add(rid)
    return rows, monsters


def outputs():
    recs, out, anywhere = take()
    record_kinds = collections.Counter(r["kind"] for r in recs.values())
    by_kind = collections.defaultdict(lambda: collections.defaultdict(set))
    for (pos, kind), rids in out["kinds"].items():
        by_kind[kind][pos] |= rids

    tsv = ["path\trecords\tvalues"]
    for path in sorted(out["paths"]):
        rids, values = out["paths"][path]
        shown = " | ".join(sorted(values)[:6]) + (f" | … ({len(values)})" if len(values) > 6 else "")
        tsv.append(f"{path}\t{len(rids)}\t{shown[:160]}")

    rows, monsters = procedures(recs)
    language = [k for k in by_kind if set(by_kind[k]) != {"provenance"}]
    md = [
        "# Census of the content language", "",
        "Written by `tools/port/port.py`. Do not edit.", "",
        f"{len(recs)} different records in {len(record_kinds)} record kinds: "
        + ", ".join(f"{k} {n}" for k, n in record_kinds.most_common()) + ".", "",
        f"* {len(anywhere)} different strings stand in a field called `kind`.",
        f"* {len(record_kinds)} of them are record kinds, {len(by_kind['srd-5.2.1']) and 1} is a provenance (`srd-5.2.1`).",
        f"* {len(language)} are node kinds, words of the rule language, in {len(set(p for k in language for p in by_kind[k]))}"
        " positions. None is an id. Ids stand in `id`, `unitId`, `spellId`, `holeId` and the like.",
        f"* {sum(1 for k in language if len(set().union(*by_kind[k].values())) == 1)} node kinds are used by one record only,"
        f" {sum(1 for k in language if len(set().union(*by_kind[k].values())) <= 3)} by three or fewer.",
        f"* `census.tsv` has every path with every field: {len(out['paths'])} lines.", "",
        "## Monster entries", "", "| List | Form | Entries |", "|---|---|--:|",
    ]
    md += [f"| {a} | {b} | {n} |" for (a, b), n in sorted(rows.items())]
    text = sum(n for (a, b), n in rows.items() if b == "textOnly" and a != "traits")
    total = sum(n for (a, b), n in rows.items() if a != "traits")
    md += ["", f"{text} of {total} procedures are `textOnly`, in {len(monsters['textOnly'])} of "
           f"{record_kinds['statBlock']} stat blocks. Traits: {rows[('traits', 'textOnly')]} text, {rows[('traits', 'typed')]} typed.",
           "", "## Node kinds", "", "Records that use the word, and the fields it stands in.", "",
           "| Kind | Records | Positions |", "|---|--:|---|"]
    order = sorted(language, key=lambda k: (-len(set().union(*by_kind[k].values())), k))
    for k in order:
        pos = sorted(by_kind[k].items(), key=lambda x: (-len(x[1]), x[0]))
        shown = ", ".join(f"`{p}` {len(r)}" for p, r in pos[:8]) + (f", … ({len(pos)})" if len(pos) > 8 else "")
        md.append(f"| `{k}` | {len(set().union(*by_kind[k].values()))} | {shown} |")

    return {os.path.join(HERE, name): "\n".join(text) + "\n" for name, text in (("census.tsv", tsv), ("CENSUS.md", md))}
