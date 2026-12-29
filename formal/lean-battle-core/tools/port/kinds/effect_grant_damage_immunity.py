from core import maps
from kinds.damage_type import damage_type


@maps("effect", "grant_damage_immunity")
def grant_damage_immunity(node, place):
    place.effect("grant_damage_immunity").put("immunities", damage_type(node["damageType"], place.rule))
