"""A casting time of a minute or more does not fit into a battle."""
from core import maps


@maps("casting", "minutes", "hours", "one_minute_rite", "study")
def minutes(node, rule):
    node.record.outside = "casting takes a minute or more"
