"""Legendary Resistance: `HitChoices.legendaryResistance` with the uses of the sheet. In the lair it is one more."""
from core import Missing, maps


@maps("trait", "choose_success_on_failed_saving_throw")
def choose_success(node, monster):
    uses = node["uses"]
    if uses.kind == "fixed":
        n = uses["uses"]
    elif uses.kind == "lair_bonus":
        n = uses["usesOutsideLair"]
        node.record.cut(f"{uses['additionalUsesInLair']} more use of Legendary Resistance in the lair")
    else:
        raise Missing(f"trait:Legendary Resistance({uses.kind})")
    monster.features.append("⟨347⟩")
    monster.pools.append(("⟨347⟩", n))
    monster.out.imports.add("Dnd.Features.HitChoices")
