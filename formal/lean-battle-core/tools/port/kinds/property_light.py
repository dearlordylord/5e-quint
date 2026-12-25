"""The extra attack with another Light weapon is a rule of its own, `AttackAction.light`. The tag of the weapon allows it."""
from core import maps


@maps("property", "light")
def light(node, ranged):
    pass
