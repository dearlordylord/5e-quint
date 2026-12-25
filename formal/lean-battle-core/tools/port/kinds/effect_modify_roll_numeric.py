"""A bonus or penalty to attack rolls and saves."""
from core import Missing, maps
from kinds.numbers import signed
from kinds.rolls import check_abilities, seen_rolls, some_checks
from lean import struct


def own_weapon(which):
    """Is it the item itself, which is the weapon in hand?"""
    return which.kind == "source_item" or which.kind == "specific_item" and which["itemId"] == which.record.id


@maps("effect", "modify_roll_numeric")
def modify_roll_numeric(node, place):
    if node["on"] == ["spell_attack_roll"]:
        n, dice = signed(node["delta"])
        if dice or not getattr(place, "passive", False):
            raise Missing("roll:spell_attack_roll")
        place.changes["spellAttackBonus"] = f"c.spellAttackBonus + {n}"
        return
    rolls = seen_rolls(node)
    if not rolls:
        node.record.close(node)
        return
    if "weaponFilter" in node and node["weaponFilter"].kind == "weapon_category":
        n, dice = signed(node["delta"])
        category = node["weaponFilter"]["category"]
        if dice or rolls != ["attack_roll"] or category not in ("ranged", "melee"):
            raise Missing("effect:modify_roll_numeric(weaponFilter)")
        with_tag = ".withTag" if category == "ranged" else ".withoutTag"
        place.effect("modify_roll_numeric").put("modifiers", f"{{ of := [.weapon, {with_tag} .ranged], toHit := .flat {n} }}")
        return
    if "weaponFilter" in node and own_weapon(node["weaponFilter"]) and hasattr(place, "weapon"):
        n, dice = signed(node["delta"])
        if dice or rolls != ["attack_roll"]:
            raise Missing("effect:modify_roll_numeric(weaponFilter)")
        place.weapon["toHit"] = n
        return
    if "abilityFilter" in node and rolls != ["ability_check"]:
        raise Missing("effect:modify_roll_numeric(abilityFilter)")
    for key in ("weaponFilter", "saveAbilityFilter"):
        if key in node:
            raise Missing(f"effect:modify_roll_numeric({key})")
    n, dice = signed(node["delta"])
    eff = place.effect("modify_roll_numeric")
    for roll in rolls:
        if roll == "ability_check":
            which = some_checks(node, place.rule)
            if which:
                if not dice:
                    raise Missing("effect:a bonus to one skill")
                which["dice"] = dice
                eff.put("checks", struct(which))
            if which != {}:
                continue
            abilities = check_abilities(node, place.rule)
            if dice and "abilityFilter" in node:
                raise Missing("effect:dice for the checks of one ability")
            eff.once("checkDice", dice) if dice else eff.check_bonus(abilities, n)
        elif dice:
            eff.once({"attack_roll": "attackDice", "saving_throw": "saveDice"}[roll], dice)
        else:
            eff.add({"attack_roll": "attackBonus", "saving_throw": "saveBonus"}[roll], n)
