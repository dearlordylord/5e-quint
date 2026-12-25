from core import Missing, maps
from kinds.numbers import signed


@maps("effect", "modify_ac")
def modify_ac(node, place):
    n, dice = signed(node["delta"])
    if dice:
        raise Missing("effect:modify_ac(dice)")
    place.effect("modify_ac").add("acBonus", n)
