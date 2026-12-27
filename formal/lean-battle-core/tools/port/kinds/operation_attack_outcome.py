"""Extra damage of attacks that hit: a rider, of the bearer or against the marked creature."""
from core import Missing, maps
from kinds import later
from kinds.effect_damage import damage_packet


@maps("operation", "attack_outcome")
def attack_outcome(trigger, op, place):
    trigger.want("on", "attack_hit")
    needs = None
    if "filter" in trigger:
        for one in trigger["filter"]["anyOf"]:
            if set(one.raw) <= {"target", "attackSource"} and one.get("target", "creature") == "creature" and one.get("attackSource") == "weapon":
                needs = ".of [.weapon]"
                continue
            if set(one.raw) != {"target"} or one["target"] != "creature":
                raise Missing(f"filter:{'+'.join(sorted(one.raw))}", "riders join every attack roll that hits, also spell attacks")
    effect = op["effect"]
    if effect.kind != "damage":
        raise Missing(f"rider:{effect.kind}")
    if "usageLimit" in op:
        raise Missing("rider:usageLimit")
    if place.mark:
        field = "markRiders"
    elif place.own:
        field = "riders"
    elif getattr(place, "area", False):
        # "Any attack you make deals more damage when you hit a creature in the Emanation."
        if needs:
            raise Missing("rider:attachment")
        rule = place.rule
        later.anchor(rule).put("riders", damage_packet(effect, rule)[:-2] + ", needs := .of [.targetIn §here§] }")
        rule.by_slot = rule.slots is not None and "slot" in rule.anchor.lists["riders"][-1]
        rule.facts.append(("in", ".inside"))
        if rule.choice:
            rule.record.cut("a new choice of the damage type with each attack: it is made when the spell is cast")
        return
    else:
        raise Missing("rider:attachment")
    place.effect("riders").put(field, damage_packet(effect, place.rule)[:-2] + (f", needs := {needs} }}" if needs else " }"))
