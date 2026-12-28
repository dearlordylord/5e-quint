"""Counterspell: the spell ends with all it still had to do."""
from core import maps


@maps("effect", "negate_triggering_spell")
def negate_triggering_spell(node, place):
    place.op(".cancel")
