"""A change of the Speed. On a sheet it is a number. An effect has a `SpeedShift`."""
from core import Missing, load, maps
from rule import Duration, Eff

DIRECTIONS = load("directions.json")


def shift(node, place):
    """The change of the Speeds of one effect. A record may leave out how long it lasts, and then the SRD text says it."""
    known = DIRECTIONS.get(node.record.id, {}).get("speed")
    if known:
        eff = Eff(Duration(known))
        place.lasting(eff)
    else:
        eff = place.effect("a change of the Speed")
    if eff.speed:
        raise Missing("effect:modify_speed(two in one effect)")
    return eff.speed


@maps("effect", "set_speed_ratio")
def set_speed_ratio(node, place):
    if getattr(place, "passive", False):
        raise Missing("effect:set_speed_ratio(on a sheet)")
    word = {(1, 2): "halved", (2, 1): "doubled"}.get((node["numerator"], node["denominator"]))
    if word is None:
        raise Missing("effect:set_speed_ratio(value)")
    shift(node, place)[word] = "true"


@maps("effect", "modify_speed")
def modify_speed(node, place):
    node.want("unit", "feet")
    delta = node["delta"]
    if not getattr(place, "passive", False):
        if delta % 5:
            raise Missing("effect:modify_speed(value)")
        shift(node, place)["plus"] = delta // 5
        return
    if delta < 0 or delta % 5:
        raise Missing("effect:modify_speed(value)")
    more = str(delta // 5)
    if "scaling" in node:
        # A sheet is made at one level, so it has the number of that level.
        node["scaling"].want("axis", "class")
        tiers = [(t["atLevel"], t["delta"]) for t in node["scaling"]["tiers"]]
        if tiers != sorted(tiers) or any(d < 0 or d % 5 for _, d in tiers):
            raise Missing("effect:modify_speed(scaling)")
        more = "(" + "".join(f"if {n} ≤ c.level then {d // 5} else " for n, d in reversed(tiers)) + more + ")"
    place.changes["speed"] = f"c.speed + {more}"
