"""The prose of the stat blocks: where it stands, its plain form, its sentences, and the SRD that it was copied from."""
import functools
import os
import re

from content import REPO

SECTIONS = ["actions", "bonusActions", "reactions", "legendaryActions", "traits"]


def plain(text):
    """Without markup, and with one sort of minus, dash and blank."""
    text = text.replace("&emsp;", " ").replace("*", "").replace("\u2212", "-").replace("\u2019", "'").replace("\xa0", " ")
    return re.sub(r"\s+", " ", text).strip()


def entries(raw):
    """(section, number in the list, entry) for all that has no structure: `textOnly` entries, and traits without `effect`."""
    sb = raw["statBlock"]
    lists = [("actions", sb.get("actions", [])), ("bonusActions", sb.get("bonusActions", [])), ("reactions", sb.get("reactions", [])),
             ("legendaryActions", sb.get("legendaryActions", {}).get("entries", [])), ("traits", sb.get("traits", []))]
    for section, items in lists:
        for i, e in enumerate(items):
            if e.get("kind") == "textOnly" or (section == "traits" and "effect" not in e):
                yield section, i, e


def bare(name):
    """`Bite` for `Bite (Bear or Hybrid Form Only)`."""
    return re.sub(r" \([^()]*\)$", "", name)


def heading(name):
    """What stands in brackets behind the name."""
    m = re.search(r" \(([^()]*)\)$", name)
    return m.group(1) if m else ""


# A full stop ends a sentence if a capital, a list mark or nothing follows. `ft.` is an abbreviation, except in front of a label.
def sentences(text):
    out, start = [], 0
    for m in re.finditer(r"[.:](?= (?:[A-Z(]|- )|$)", text):
        if text[:m.end()].endswith(" ft.") and m.end() != len(text):
            continue
        out.append(text[start:m.end()].strip())
        start = m.end()
    if text[start:].strip():
        out.append(text[start:].strip())
    return out


LABEL = re.compile(
    r"(?:(?P<attack>Melee or Ranged|Melee|Ranged) Attack Roll|(?P<save>Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) Saving Throw"
    r"|(?P<word>Hit or Miss|Hit|First Failure|Second Failure|Failure or Success|Failure by 5 or More|Subsequent Failures|Failure|Success|Trigger|Response))"
    r"(?::|(?<=Response)\u2014)")


def segments(text):
    """[(label, detail, content)]. The label of what stands in front of the first one is `intro`."""
    marks = list(LABEL.finditer(text))
    out = [("intro", "", text[:marks[0].start()].strip() if marks else text)]
    for i, m in enumerate(marks):
        end = marks[i + 1].start() if i + 1 < len(marks) else len(text)
        kind = "attack" if m["attack"] else "save" if m["save"] else m["word"]
        out.append((kind, m["attack"] or m["save"] or "", text[m.end():end].strip()))
    return [s for s in out if s[0] != "intro" or s[2]]


# ---------------------------------------------------------------- the source

@functools.cache
def srd_lines(file):
    path = os.path.join(REPO, ".references/srd-5.2.1", file)
    if not os.path.exists(path):
        return None
    with open(path, encoding="utf8") as f:
        return f.read().split("\n")


def source(raw):
    """name with heading -> text, for each entry of the stat block as the SRD prints it. `None` if the source is not at hand."""
    m = re.fullmatch(r"(.+\.md):(\d+)-(\d+)", raw["provenance"].get("section", ""))
    lines = srd_lines(m[1]) if m else None
    if lines is None:
        return None
    block = "\n".join(lines[int(m[2]) - 1:int(m[3])])
    block = re.sub(r"<[^>\n]*>", "", re.sub(r"^#+ .*$", "@@", block, flags=re.M))
    parts = re.split(r"\*\*_(.+?)\._\*\*", block)
    return {plain(name.replace("_", "")): plain(body.split("@@")[0].replace("_", "")) for name, body in zip(parts[1::2], parts[2::2])}
