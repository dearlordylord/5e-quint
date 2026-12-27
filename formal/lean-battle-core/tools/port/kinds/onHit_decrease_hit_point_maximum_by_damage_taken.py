"""Life Drain: the maximum goes down by what the last packet deals. The blow has one type only, so it is all of it."""
from core import Missing, maps


@maps("onHit", "decrease_hit_point_maximum_by_damage_taken")
def decrease(node, riders, after, monster):
    if "damageType" in node:
        return drain(riders, node["damageType"])
    if len([h for h in monster.hits if h.kind == "damage"]) != 1:
        raise Missing("onHit:decrease_hit_point_maximum_by_damage_taken(two types)")
    monster.drains = True


def drain(riders, damage_type):
    """The part of the blow with this type drains."""
    found = [i for i, r in enumerate(riders) if r.endswith(f"type := .fixed .{damage_type} }}")]
    if len(found) != 1:
        raise Missing("onHit:decrease_hit_point_maximum(which part)")
    riders[found[0]] = riders[found[0]].removesuffix(" }") + ", drains := true }"
