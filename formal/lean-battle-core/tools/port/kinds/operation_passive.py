"""An operation that holds as long as the spell lasts."""
from core import maps


@maps("operation", "passive")
def passive(trigger, op, place):
    trigger.record.map("effect", op["effect"], place)
