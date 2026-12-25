"""One packet of damage: dice, a fixed part, a type."""
from core import Missing, maps
from kinds.damage_type import damage_type
from rule import Duration, Eff, packet as lean_packet


def damage_packet(node, rule):
    if "timing" in node:
        raise Missing(f"effect:damage(timing {node['timing']})", "damage at a later turn boundary")
    return plain_packet(node, rule)


def plain_packet(node, rule):
    dice, sides, bonus = node.record.try_map("amount", node["amount"], rule)
    type_ = damage_type(node["damageType"], rule)
    return lean_packet(f".dice {dice} {sides}", f".fixed {type_}", bonus)


@maps("effect", "damage")
def damage(node, place):
    if "timing" in node and node["timing"] == "end_of_next_turn" and place.guard:
        eff = Eff(Duration(".never"))
        eff.keep = True
        place.lasting(eff)
        packet = plain_packet(node, place.rule)
        if "slot" in packet:
            place.rule.by_slot = True
        place.rule.later_damage.append((eff, packet))
        return
    place.packets.append(damage_packet(node, place.rule))
