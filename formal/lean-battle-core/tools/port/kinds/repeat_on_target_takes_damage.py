"""A save whenever the target takes damage: a forced reaction."""
from core import maps


@maps("repeat", "on_target_takes_damage")
def on_target_takes_damage(node, rule):
    node.want("onSuccess", "ends_on_target")
    return ".damaged"
