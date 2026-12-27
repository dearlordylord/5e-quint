from core import maps
from kinds.damage_type import damage_type


@maps("effect", "grant_resistance")
def grant_resistance(node, place):
    value = node["damageType"]
    if not isinstance(value, str) and value.kind == "all_damage_types" or value == "all_damage_types":
        place.effect("grant_resistance").put("resistances", "DamageType.all")
        return
    place.effect("grant_resistance").put("resistances", damage_type(value, place.rule))
