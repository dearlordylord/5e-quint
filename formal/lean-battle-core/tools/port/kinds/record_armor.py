"""Armor sets the Armor Class of a sheet, and lowers the Speed of whoever is too weak for it."""
from core import Missing, maps


@maps("record", "armor")
def armor(node, out):
    formula = node["acFormula"]
    if formula.kind == "heavy_fixed":
        ac = str(formula["ac"])
    elif formula.kind == "medium_dex_max_2":
        ac = f"({formula['base']} + min 2 (abilityMod c.abilities.dex)).toNat"
    elif formula.kind == "light_dex":
        ac = f"({formula['base']} + abilityMod c.abilities.dex).toNat"
    else:
        raise Missing(f"formula:{formula.kind}")
    changes = f"armorClass := {ac}, armored := true"
    if formula.kind == "heavy_fixed":
        changes += ", heavy := true"
    if "strengthRequirement" in node:
        slow = f"if {node['strengthRequirement']} ≤ c.abilities.str then 0 else 2"
        changes += f", speed := c.speed - ({slow})"
    # Without training there is Disadvantage and no spellcasting: only a trained creature may get the word.
    node.record.cut("wearing it without training")
    out.grants.append((f"srd-{node.record.word}", f"fun c => {{ c with {changes} }}"))
