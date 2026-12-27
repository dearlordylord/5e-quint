"""How often something can be used before a rest. The number is read off the sheet when it gets the feature."""
from core import Missing, maps
from kinds.procedure_attack_roll import printed_dice


def number(cap):
    """A number as a term in `c`."""
    if cap.kind == "fixed":
        return str(cap["uses"])
    if cap.kind == "threshold_tiers":
        if cap["axis"] != "class":
            raise Missing(f"cap:threshold_tiers({cap['axis']})")
        text = str(cap["base"])
        for t in cap["tiers"]:
            text = f"(if {t['atLevel']} ≤ c.level then {t['value']} else {text})"
        return text
    if cap.kind == "ability_modifier":
        return f"(max {cap['minimum']} (abilityMod c.abilities.{cap['ability']})).toNat"
    if cap.kind == "proficiency_bonus":
        return "profBonus c.level"
    if cap.kind == "linear_per_level":
        cap.want("axis", "class")
        base, per, start = cap["base"], cap["perLevel"], cap["startingAtLevel"]
        return f"{per} * c.level" if base == per * start else f"({base} + {per} * (c.level - {start}))"
    raise Missing(f"cap:{cap.kind}")


@maps("uses", "use_count")
def use_count(node, rule):
    if node["cap"].kind == "unlimited":
        return
    rule.uses = number(node["cap"])
    rule.resource = (f"⟨{rule.record.base}⟩", 1)


@maps("uses", "charge_pool")
def charge_pool(node, rule):
    """Charges. A use that costs one is a use like any other. The initial number is the most there is."""
    if "initialCount" in node:
        # It was rolled when the item was found. The highest roll is an item that there can be.
        dice, sides, flat = printed_dice({"amount": node["initialCount"]})
        if node["cap"].kind != "fixed" or dice * sides + flat != node["cap"]["uses"]:
            raise Missing("uses:charge_pool(initial count)")
        node.record.cut("fewer charges than the most that it can have when it is found")
    rule.uses = number(node["cap"])
    rule.resource = (f"⟨{rule.record.base}⟩", 1)
