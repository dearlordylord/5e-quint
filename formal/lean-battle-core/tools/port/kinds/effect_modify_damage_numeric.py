"""A bonus to the damage of one weapon, on the sheet."""
from core import Missing, maps
from kinds.effect_modify_roll_numeric import own_weapon
from kinds.numbers import signed


@maps("effect", "modify_damage_numeric")
def modify_damage_numeric(node, place):
    if "weaponFilter" in node and own_weapon(node["weaponFilter"]) and hasattr(place, "weapon"):
        n, dice = signed(node["delta"])
        if not dice:
            place.weapon["flat"] = n
            return
    if "damageSourceFilter" in node and not getattr(place, "passive", False):
        f = node["damageSourceFilter"]
        n, dice = signed(node["delta"])
        f.want("attackRollFilter", "weapon_or_unarmed_strike")
        if f.kind == "attack_hit" and dice:
            how = node["delta"]
            roll = f".dice (.flat {how['dice']}) {how['dieSize']}"
            if how["sign"] == "+":
                place.effect("damage").put("riders", f"{{ dice := {roll}, type := .weapon, needs := .of [.strike] }}")
                return
            node.want("minimumDamageTotal", 1)
            # A die off the damage: the bearer rolls it when it has hit.
            place.effect("damage").answers.append(("shaves", {
                "trigger": ".attackHit", "role": ".source", "occasions": "[[.weapon], [.withTag .unarmed]]",
                "body": f"[{{ op := .adjust .shave ({roll}) }}]"}))
            return
    raise Missing("effect:modify_damage_numeric", "a bonus or penalty to the damage of some attacks")
