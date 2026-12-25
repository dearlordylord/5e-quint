"""A bonus to one's save DC, and weapons that are magic for a while."""
from core import Missing, maps


@maps("effect", "transfer_weapon_bonus_to_ac")
def transfer(node, place):
    [node[k] for k in ("duration", "from", "maxBonus", "trigger", "weaponFilter")]
    node.record.close(node)
    node.record.cut("moving a part of the bonus to the Armor Class")


@maps("effect", "grant_weapon_attack_enhancement")
def enhancement(node, place):
    """Magic Weapon. The weapon is the one in hand of the creature that is touched, attack number 0."""
    bonus = node["bonus"]
    if bonus.kind != "threshold_tiers" or bonus["axis"] != "slot" or bonus["sign"] != "+":
        raise Missing("bonus:other")
    term = str(bonus["base"])
    for t in bonus["tiers"]:
        term = f"(if {t['atLevel']} ≤ slot then {t['value']} else {term})"
    place.rule.by_slot = place.rule.holder = True
    place.effect("magic weapon").put("modifiers", f"{{ of := [.attack 0], toHit := .flat {term}, damage := .flat {term} }}")
    node.record.cut("a weapon that nobody holds, and passing it on")
