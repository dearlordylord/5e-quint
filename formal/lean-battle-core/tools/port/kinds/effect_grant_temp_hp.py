"""Temporary Hit Points. They do not add up."""
from core import Missing, maps


def temp_hp(node, rule):
    expr = node["amount"].get("expr", None) if node["amount"].raw["kind"] == "fixed" else None
    if expr is not None and set(expr.raw) == {"abilityModifier", "dice", "dieSize"}:
        # Tireless: "1d8 plus your Wisdom modifier (minimum of 1)". The record leaves the minimum out.
        if node.record.id != "ranger_tireless":
            raise Missing("amount:abilityModifier")
        node["amount"].kind
        return f".gainTempHp (.dice (.flat {expr['dice']}) {expr['dieSize']}) [.ability .{expr['abilityModifier']}] 1"
    dice, sides, bonus = node.record.try_map("amount", node["amount"], rule)
    return f".gainTempHp (.dice {dice} {sides}) {'[' + bonus[1:-1] + ']' if bonus else '[]'} 0"


@maps("effect", "grant_temp_hp")
def grant_temp_hp(node, place):
    if set(node.raw) - {"kind", "amount", "target"} or node.get("target", "self") not in ("self", "target_creature"):
        raise Missing("effect:grant_temp_hp")
    place.op(temp_hp(node, place.rule))
