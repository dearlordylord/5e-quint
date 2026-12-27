"""More Hit Points on the sheet."""
from core import Missing, maps


@maps("effect", "modify_max_hp")
def modify_max_hp(node, place):
    if not getattr(place, "passive", False) and node.want("direction", "increase", "decrease") == "decrease":
        # "Its Hit Point maximum is reduced by an amount equal to the damage it took."
        link = node["delta"]
        if link.kind != "linked" or link["link"].kind != "damage_taken" or link["link"]["scale"] != "full" or len(place.packets) != 1:
            raise Missing("effect:modify_max_hp(for a while)")
        place.drain = node["floor"]
        return
    if not getattr(place, "passive", False):
        raise Missing("effect:modify_max_hp(for a while)", "an effect that changes the Hit Point maximum")
    node.want("direction", "increase")
    delta = node["delta"]
    if delta.kind != "linear_per_level":
        raise Missing(f"effect:modify_max_hp({delta.kind})")
    delta.want("axis", "class", "character")
    base, per = delta["base"], delta["perLevel"]
    dice = base["dice"], base["dieSize"], base["flat"]
    if dice[0] or set(per.raw) != {"flat"}:
        raise Missing("effect:modify_max_hp(dice)")
    more = f"({dice[2]} + {per['flat']} * (c.level - {delta['startingAtLevel']}))"
    place.changes["maxHp"], place.changes["hp"] = f"c.maxHp + {more}", f"c.hp + {more}"
