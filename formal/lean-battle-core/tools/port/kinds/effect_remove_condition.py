"""Ends the effects that impose the condition."""
from core import maps
from kinds.effect_apply_condition import condition_terms


@maps("effect", "remove_condition")
def remove_condition(node, place):
    cost = node.get("poolCost")
    if cost is not None:
        # Lay on Hands: the points that end the condition restore no Hit Points. No operation spends from a pool without healing.
        place.record.cut(f"removing the {node['condition'].capitalize()} condition for {cost} points of the pool")
        return
    for term in condition_terms(node["condition"], place.rule):
        place.op(f".endEffect (.condition {term}) .target")
