"""A Bonus Action "immediately after hitting": a choice about one's own hit, before the damage is rolled."""
from core import Missing
from lean import lst

USAGE = {"melee": ".withoutTag .ranged", "ranged": ".withTag .ranged"}
PROPERTY = {"finesse": ".withTag .finesse"}


def occasions(trigger):
    """What the attack has to be, as `Occasion`s. A mastery property is one of the weapon in hand."""
    if trigger.kind != "attack_outcome":
        raise Missing(f"casting:after {trigger.kind}")
    trigger.dealt = trigger.want("on", "attack_hit", "attack_damage_dealt") == "attack_damage_dealt"
    out = []
    for one in trigger["filter"]["anyOf"]:
        source = one.want("attackSource", "weapon", "unarmed_strike", "wild_shape_form_attack")
        if source == "wild_shape_form_attack":
            # In another shape the attacks of the stat block are those of the shape.
            one.get("target"), one.get("turn")
            continue
        if source == "unarmed_strike":
            one.get("target")
            out.append([".withTag .unarmed"] + [".didDamage"] * trigger.dealt)
            continue
        parts = [".weapon"]
        for key in one.raw:
            if key == "target":
                one.want("target", "creature")
            elif key == "turn":
                one.want("turn", "your_turn")
                trigger.own_turn = True
            elif key == "attackRange":
                parts.append(USAGE[one.want("attackRange", *USAGE)])
            elif key == "weaponUsage":
                parts.append(USAGE[one.want("weaponUsage", *USAGE)])
            elif key == "weaponProperties":
                parts += [PROPERTY[p] if p in PROPERTY else unknown(p) for p in one["weaponProperties"]]
            elif key != "attackSource":
                raise Missing(f"filter:{key}")
        if trigger.dealt:
            parts.append(".didDamage")
        if trigger.record.kind == "mastery":
            parts.append(f".withTag (.mastery {trigger.record.base})")
        out.append(parts)
    return out


def unknown(p):
    raise Missing(f"filter:{p}")


def lean(all_of):
    return lst([lst(o) for o in all_of])
