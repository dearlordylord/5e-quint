"""Somebody ends the effect with an action. Being within reach is a caller fact."""
from core import maps


@maps("effect", "target_effect_escape_action")
def target_effect_escape_action(node, place):
    node.want("actor", "another_creature")
    node.want("cost", "action")
    node.want("method", "shake_awake")
    node.want("outcome", "end_current_effect")
    place.escape = True
