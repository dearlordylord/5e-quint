"""Range and sight of the damager are caller facts (`no-<reaction>`)."""
from core import maps


@maps("trigger", "takes_damage_from_creature")
def takes_damage_from_creature(node, rule):
    return {"trigger": ".damaged", "role": ".target", "aim": ".source"}
