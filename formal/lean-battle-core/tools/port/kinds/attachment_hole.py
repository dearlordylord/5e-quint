"""A target that is chosen when it is used."""
from core import maps


@maps("attachment", "hole")
def hole(node, rule):
    return node.record.map("attachment", node["value"], rule)
