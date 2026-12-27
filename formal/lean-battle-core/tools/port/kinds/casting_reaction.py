"""Casting time: a Reaction to something. The trigger says to what."""
from core import maps


@maps("casting", "reaction")
def reaction(node, rule):
    rule.cost = {"reactions": 1}
    rule.reaction = node.record.map("trigger", node["trigger"], rule) or {"trigger": "?", "role": "?", "aim": "?"}
