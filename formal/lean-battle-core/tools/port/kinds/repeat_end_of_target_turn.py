"""A save at the end of each turn of the target: a forced reaction."""
from core import maps


@maps("repeat", "end_of_target_turn")
def end_of_target_turn(node, rule):
    node.want("onSuccess", "ends_on_target", "ends_condition")
    return ".turnEnds"
