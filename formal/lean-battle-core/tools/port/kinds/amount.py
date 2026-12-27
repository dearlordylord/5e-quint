"""Numbers of dice. Every mapper of an amount gives (count, sides, fixed part)."""
from core import Missing, maps
from lean import int_


def dice_parts(expr, rule):
    """`{dice, dieSize, flat, spellcastingMod}` as it is, for the lowest slot."""
    dice, sides = expr["dice"], expr["dieSize"]
    flat, mod = expr.get("flat", 0), expr.get("spellcastingMod", False)
    if "abilityModifier" in expr:
        raise Missing("amount:abilityModifier")
    if dice and sides == 1:
        raise Missing("amount:dice with one side")
    if mod and flat:
        raise Missing("amount:ability modifier and a fixed part")
    if mod:
        rule.ability = True
    return dice, sides, flat, mod


def bonus(flat, mod):
    # `.spell`: a stat block casts it with its own numbers.
    return "(.spell a)" if mod else f"(.flat {int_(flat)})" if flat else None


@maps("amount", "fixed")
def fixed(node, rule):
    dice, sides, flat, mod = dice_parts(node["expr"], rule)
    return f"(.flat {dice})", sides, bonus(flat, mod)


@maps("amount", "proficiency_bonus")
def proficiency_bonus(node, rule):
    return "(.flat 0)", 1, "(.proficiency)"


@maps("amount", "linear_per_level")
def linear_per_level(node, rule):
    """More dice for a higher slot."""
    axis = node.want("axis", "slot", "class")
    if axis == "class":
        # `1d10 + 1, and 1 more per level` is 1d10 + level.
        base, per = node["base"], node["perLevel"]
        if (set(per.raw), per["flat"], base["flat"], node["startingAtLevel"]) == ({"flat"}, 1, 1, 1):
            return f"(.flat {base['dice']})", base["dieSize"], ".level"
        raise Missing("amount:linear_per_level(class)")
    dice, sides, flat, mod = dice_parts(node["base"], rule)
    per, start = node["perLevel"], node["startingAtLevel"]
    # Some records say from which level on the text gives more, and some the level of the spell. Both mean "for each level above that of the spell".
    if start not in (rule.level, rule.level + 1):
        raise Missing("value:linear_per_level.startingAtLevel", f"it is {start}, and the spell has level {rule.level}")
    if "dieSize" in per and per["dieSize"] != sides:
        raise Missing("amount:linear_per_level(other die)")
    more = per.get("dice", 0)
    if per.get("flat", 0):
        if more or mod or rule.reaction:
            raise Missing("amount:linear_per_level(flat)")
        rule.scaled = True
        return f"(.flat {dice})", sides, f"(.flat ({int_(flat)} + {per['flat']} * (slot - {rule.level})))"
    if rule.reaction or not more:
        return f"(.flat {dice})", sides, bonus(flat, mod)
    rule.scaled = True
    return f"(.flat ({dice} + {'' if more == 1 else f'{more} * '}(slot - {rule.level})))", sides, bonus(flat, mod)


@maps("amount", "resource_spent_linear")
def resource_spent_linear(node, rule):
    """Necklace of Fireballs: so many dice for one, and one more for each more that is spent. `slot` is how many. What is more than the
    maximum adds nothing, and nobody has to spend it."""
    dice, sides, flat, mod = dice_parts(node["base"], rule)
    most, per = node["maximum"], node["perResource"]
    if flat or mod or rule.level is not None or rule.resource is None or most["dieSize"] != sides or set(per.raw) != {"dice"} or per["dice"] != 1:
        raise Missing("amount:resource_spent_linear")
    # SRD: "increase the damage by 1d6 for each bead after the first". The record counts from none.
    rule.slots = list(range(1, most["dice"] - dice + 1))
    rule.charges = (rule.resource[0], 1, 1)
    rule.scaled = True
    rule.record.cut(f"spending more than {len(rule.slots)} at once, which adds nothing")
    return f"(.flat ({dice} + slot))", sides, None


@maps("amount", "threshold_tiers")
def threshold_tiers(node, rule):
    """The dice of a cantrip: 1, 2, 3, 4 at levels 1, 5, 11, 17 of the character."""
    node.want("axis", "character")
    dice, sides, flat, mod = dice_parts(node["base"], rule)
    tiers = [(t["atLevel"], t["override"]["dice"], len(t.raw["override"])) for t in node["tiers"]]
    if dice != 1 or tiers != [(5, 2, 1), (11, 3, 1), (17, 4, 1)]:
        raise Missing("amount:threshold_tiers(other steps)")
    return ".cantrip", sides, bonus(flat, mod)
