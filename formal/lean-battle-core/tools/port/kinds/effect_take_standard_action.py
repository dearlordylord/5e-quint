"""Dash as a part of something else: as many steps more as the Speed."""
from core import Missing, maps


@maps("effect", "take_standard_action")
def take_standard_action(node, place):
    node.want("action", "dash")
    node.want("cost", "included_in_effect")
    node.record.cut("Dash with another Speed than walking")
    place.op(".gain .movement (.speed .walk)")
