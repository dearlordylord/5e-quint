"""Which d20 rolls a modifier is about. The caller gives the order of turns, so Initiative is no roll of the
model. Ability checks are, and some rule has to ask for them. `Contribution` has them by ability, not by skill."""
from core import Missing
from kinds.skills import lean
from lean import lst

# Skills that some rule of the model tests: Grappling, escapes. A modifier of another skill changes nothing.
TESTED = {"athletics", "acrobatics"}


def note(node, what, why):
    node.record.ignored.setdefault(what, why)


def seen_rolls(node):
    """The rolls in `on` that the model makes. The others are noted as ignored."""
    out = []
    for roll in node["on"]:
        if roll == "initiative":
            note(node, "roll:initiative", "the caller gives the order of turns")
        elif roll == "ability_check":
            if tested(node):
                out.append(roll)
        elif roll in ("attack_roll", "saving_throw", "death_saving_throw"):
            out.append(roll)
        else:
            raise Missing(f"roll:{roll}")
    return out


def tested(node):
    if "contextRangeFeet" in node:
        node["contextRangeFeet"]
    if "skillFilter" not in node:
        return True
    skills = node["skillFilter"]
    if skills.kind == "fixed" and not TESTED & set(skills["skills"]):
        note(node, "roll:ability_check(a skill that nothing tests)", "no rule of the model tests this skill")
        return False
    return True


def some_checks(node, rule):
    """Fields of a `CheckShift`, if the modifier is about some checks only. `None` if no rule makes such a check."""
    out = {}
    if "skillFilter" in node:
        skills = node["skillFilter"]
        if skills.kind == "fixed":
            out["skills"] = lst([f".{lean(s)}" for s in skills["skills"]])
        elif skills.kind == "choice":
            out["skills"] = "[" + rule.choose("Skill", [(o.replace("_", "-"), f".{lean(o)}") for o in skills["options"]]) + "]"
        else:
            raise Missing(f"skillFilter:{skills.kind}")
    if "abilityCheckTrigger" in node:
        t = node["abilityCheckTrigger"]
        if t.kind == "climb":
            note(node, "roll:ability_check(to climb)", "nobody climbs with a check in the model: the caller counts the steps")
            return None
        if t.kind != "condition_end" or t["condition"] not in ("grappled", "restrained"):
            raise Missing("effect:a modifier of some checks only", t.kind)
        out["ends"] = f"some .{t['condition']}"
    return out


def check_abilities(node, rule, key="abilityFilter"):
    """The abilities whose checks it changes, or the choice of one."""
    value = node.get(key, ["str", "dex", "con", "int", "wis", "cha"])
    if isinstance(value, list):
        return value
    if value.kind in ("hole", "per_target_hole"):
        choice = value["value"]
        if choice.kind != "choice":
            raise Missing(f"abilityFilter:{choice.kind}")
        if value.kind == "per_target_hole":
            node.record.cut("a choice for each of several targets")
        return rule.choose("Ability", [(o, f".{o}") for o in choice["options"]])
    raise Missing(f"abilityFilter:{value.kind}")
