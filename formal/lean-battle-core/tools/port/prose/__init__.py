"""The prose of the stat blocks, read by a closed grammar.

`executable` is the only thing that the translator calls. It takes the records and gives them back with each text entry that is
understood, and that Lean has the words for, as an executable one. Everything else stays text, with the reason in `status.json`."""
import copy

from core import Missing
from prose import text
from prose.entry import Entry
from prose.grammar import Ambiguous, Mismatch, Unparsed

NO_ATTACK = "Multiattack: a part of it is no attack that is in the model"
REPORT = {}      # (record, section, name) -> what became of it
FIRST = {"attack_roll": 0, "attack_roll_against_the_held": 0, "multiattack": 2, "multiattack_with_options": 2}


def parse(raw, section, e, names, check_source=True):
    """(procedure or None, report)."""
    x = Entry(raw, section, e, names, check_source)
    report = {"state": "parsed"}
    try:
        procedure = x.procedure()
    except (Unparsed, Mismatch, Ambiguous) as err:
        procedure = None
        report = {"state": {"Unparsed": "unparsed", "Mismatch": "mismatch", "Ambiguous": "ambiguous"}[type(err).__name__], "why": str(err)}
    report["patterns"] = list(dict.fromkeys(x.used))
    report["checks"] = dict(x.checks)
    if x.notes:
        report["notes"] = x.notes
    return procedure, report


def names_of(recs):
    """The closed lists of names that the grammar looks up."""
    return {kind: {r["name"]: r["id"] for r in recs.values() if r["kind"] == kind} for kind in ("spell", "weapon")}


def place(raw, section, i):
    sb = raw["statBlock"]
    return sb["legendaryActions"]["entries"] if section == "legendaryActions" else sb[section], i


def executable(recs, translate):
    """`translate(raw)` gives the `Record` and the `Module` of a try. An entry is taken if nothing new is missing with it."""
    REPORT.clear()
    names, out = names_of(recs), dict(recs)
    for rid, raw in sorted(recs.items()):
        if raw["kind"] != "statBlock":
            continue
        found = []
        for section, i, e in text.entries(raw):
            if section == "traits":
                continue
            procedure, report = parse(raw, section, e, names)
            REPORT[rid, section, e["name"]] = report
            if procedure:
                found.append((section, i, e, procedure, report))
        if found:
            out[rid] = accept(raw, found, translate)
    return out


def accept(raw, found, translate):
    """Puts in one entry after the other. Attacks come first and legendary actions last, because others refer to them, and what is refused is
    tried once more at the end."""
    found.sort(key=lambda f: (f[0] == "legendaryActions", FIRST.get(f[3]["kind"], 1)))
    now, (base, module) = raw, translate(raw)
    waiting = found
    for _ in range(4):
        again = []
        for section, i, e, procedure, report in waiting:
            if procedure["kind"] == "attack_roll" and "advantageWhen" in procedure:
                procedure = {**procedure, "kind": "attack_roll_against_the_held"}
            new = copy.deepcopy(now)
            items, k = place(new, section, i)
            # A list of spells has the uses in its lines.
            refs = {"kind": "none"} if procedure["kind"] == "spellcasting" else e["resourceRefs"]
            items[k] = {"kind": "executable", "procedure": procedure, "procedureOrdinal": e["procedureOrdinal"], "resourceRefs": refs}
            got, made = translate(new)
            words = {w: why for w, why in got.missing.items() if w not in base.missing}
            if NO_ATTACK in got.cuts and NO_ATTACK not in base.cuts:
                words[NO_ATTACK] = "the mapper of the production form cuts the whole Multiattack"
                if procedure["kind"] == "multiattack":
                    # The form with options can leave out one of `A or B`.
                    again.append((section, i, e, {**procedure, "kind": "multiattack_with_options"}, report))
                    report.update(state="no word", missing=sorted(words))
                    continue
            if procedure["kind"] in ("spellcasting", "action_option") and len(made.actions) == len(module.actions) and not words:
                # These mappers cut what they cannot say. Here nothing is left.
                words["nothing of it: " + "; ".join(c for c in got.cuts if c not in base.cuts)] = ""
            if words:
                report.update(state="no word", missing=sorted(words))
                again.append((section, i, e, procedure, report))
            else:
                report.pop("missing", None)
                report.update(state="translated", cuts=[c for c in got.cuts if c not in base.cuts and "legendary" not in c])
                now, base, module = new, got, made
        if [a[3]["kind"] for a in again] == [w[3]["kind"] for w in waiting]:
            break
        waiting = again
    return now


def lines():
    """The report as a table, for `status.json` of this folder."""
    return {" / ".join(k): v for k, v in sorted(REPORT.items())}


def unasked(modules):
    """The answers that come from prose, by word: the other engine has them as text and never asks for them. See `tools/port/bulk.py`."""
    return {word: ident for m in modules if m.record.kind == "statBlock" for word, sort, ident in m.verbs
            if sort == "reaction" and 40 <= ident - m.record.base < 60}
