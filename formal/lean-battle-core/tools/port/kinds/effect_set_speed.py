"""Speed 0: nothing can be paid with movement. For good, on a sheet, a higher Speed."""
from core import Missing, maps


@maps("effect", "set_speed")
def set_speed(node, place):
    if getattr(place, "passive", False) and node["feet"] and node["feet"] % 5 == 0:
        steps = node["feet"] // 5
        place.changes["speed"] = f"max c.speed {steps}"
        return
    if node["feet"] != 0 or getattr(place, "passive", False):
        raise Missing("effect:set_speed(value)", "an effect that changes the Speed")
    place.effect("set_speed").put("bars", ".movement")
