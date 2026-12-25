"""Another way to work out the base Armor Class, from the scores on the sheet."""
from core import Missing, maps


@maps("effect", "modify_ac_set_base")
def modify_ac_set_base(node, place):
    formula = node["formula"]
    parts = {"base_plus_dex": ["dex"], "base_plus_dex_con": ["dex", "con"], "base_plus_dex_wis": ["dex", "wis"],
             "base_plus_dex_cha": ["dex", "cha"]}.get(formula.kind)
    if parts is None:
        raise Missing(f"formula:{formula.kind}")
    if not getattr(place, "passive", False):
        place.effect("base Armor Class").more["armorBase"] = f"some ({formula['base']}, [{', '.join('.' + p for p in parts)}])"
        # SRD "Mage Armor": "who isn't wearing armor".
        place.rule.target_requires.append(".unarmored")
        return
    place.changes["armorClass"] = f"({formula['base']} + " + " + ".join(f"abilityMod c.abilities.{p}" for p in parts) + ").toNat"
