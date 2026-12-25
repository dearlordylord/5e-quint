"""Recharge 5-6: a mark that a d6 at the start of its turn takes away."""
from core import maps


@maps("limit", "recharge")
def recharge(node, monster, ordinal):
    monster.recharges[ordinal] = f"{{ id := {monster.ident(ordinal)}, scope := .recharge {node['minimumRoll']} }}"
    return None
