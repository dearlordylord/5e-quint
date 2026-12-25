"""Answers to a roll that has been seen: a die added to it or taken off, or one that is rolled again. Not a mapper."""
from lean import lst, where

CHECKS = "ability checks: nobody is asked about them"


def answer(out, offset, name, trigger, role, body, cost, requires, occasions=None, **more):
    """A choice that changes a roll. The feature of the record is `requires`."""
    base = out.record.base
    fields = {"id": f"⟨{base + offset}⟩", "magic": ".mundane", "trigger": trigger, "role": role, "requires": lst(requires),
              "occasions": occasions, "aim": ".self", "cost": cost, "body": more.pop("body_term", None) or lst(body), **more}
    out.defs.append(where(f"{name} : ReactionSpec", fields))
    out.reactions.append(name)
    out.verbs.append((f"srd-{out.record.word}" + ("" if offset == 0 else f".{name}"), "reaction", base + offset))


def own_roll(out, body, cost, requires, attacks=True, occasions=None):
    """About a roll of its own that has failed: a save, and an attack roll."""
    answer(out, 0, "save", ".saveFailed", ".target", body, cost, requires, occasions)
    if attacks:
        answer(out, 1, "attack", ".attackMissed", ".source", body, cost, requires, occasions)


def dice(expr):
    """`{dice: 1, dieSize: 10}`"""
    return f"(.dice (.flat {expr['dice']}) {expr['dieSize']})"


def by_level(die):
    """A die that grows with the level of a class."""
    from core import Missing
    if die.kind != "threshold_tiers":
        raise Missing(f"die:{die.kind}")
    die.want("axis", "class")
    count, sides = die["base"]["dice"], die["base"]["dieSize"]
    steps = [(0, count, sides)]
    for t in die["tiers"]:
        steps.append((t["atLevel"], count, t["override"]["dieSize"]))
    return "(.byLevel [" + ", ".join(f"({a}, {n}, {s})" for a, n, s in steps) + "])"
