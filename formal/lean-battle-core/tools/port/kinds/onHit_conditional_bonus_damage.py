from core import Missing, maps
from kinds.damage_type import damage_type
from kinds.procedure_attack_roll import printed_dice, rider


@maps("onHit", "conditional_bonus_damage")
def conditional_bonus_damage(node, riders, after, monster):
    if node["when"].kind != "attack_roll_had_advantage":
        raise Missing(f"onHit:conditional_bonus_damage({node['when'].kind})")
    dice, sides, flat = printed_dice(node)
    riders.append(rider(dice, sides, flat, damage_type(node["damageType"], None), ".advantage"))
