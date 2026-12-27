"""A higher spell save DC as long as an effect lasts."""
from core import Missing, maps
from kinds.numbers import signed


def own_spells(node):
    """Whose spells: those of one class. A sheet of the model has one class."""
    if "spellSourceFilter" in node:
        node["spellSourceFilter"]["className"]
        if set(node["spellSourceFilter"].raw) != {"className"}:
            raise Missing("field:spellSourceFilter")
        node.record.ignored["spellSourceFilter.className"] = "a sheet has one class"


@maps("effect", "modify_save_dc")
def modify_save_dc(node, place):
    own_spells(node)
    n, dice = signed(node["delta"])
    if dice or n < 0:
        raise Missing("effect:modify_save_dc")
    if getattr(place, "passive", False):
        place.changes["dcBonus"] = f"c.dcBonus + {n}"
        return
    place.effect("modify_save_dc").spell_dc = n
