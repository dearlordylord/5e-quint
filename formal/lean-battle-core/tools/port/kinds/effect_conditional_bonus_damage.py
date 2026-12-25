"""More damage against some types of creatures, for a Smite."""
from core import Missing, maps
from kinds.effect_damage import damage_packet


@maps("effect", "conditional_bonus_damage")
def conditional_bonus_damage(node, place):
    when = node["when"]
    if when.kind != "target_creature_type" or not place.rule.hit:
        raise Missing(f"effect:conditional_bonus_damage({when.kind})")
    place.rule.against = [f".{t}" for t in when["types"]], damage_packet(node, place.rule)
