"""SRD "Warding Bond": the caster and its target. See `family_ongoing_effect.bind`."""
from core import maps


@maps("attachment", "caster_target_bond")
def caster_target_bond(node, rule):
    node["range"]["feet"], node["range"].kind
    targeting = node.record.map("attachment", node["target"], rule)
    if targeting == ".creatures 1":
        return targeting + " (others := true)"
    return targeting


@maps("early", "caster_drops_to_0_hp", "attached_bond_exceeds_range", "spell_cast_again_on_connected_creature")
def ends(node):
    return []


@maps("operation", "on_attached_damaged")
def on_attached_damaged(trigger, op, place):
    e = op["effect"]
    if e.kind != "share_damage_to_caster" or not place.bond:
        from core import Missing
        raise Missing("operation:on_attached_damaged")
    e.want("amount", "same_as_attached_damage_taken")
    place.shares = True
