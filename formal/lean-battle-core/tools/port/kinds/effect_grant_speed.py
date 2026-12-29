"""Another way to move. A sheet has a list of Speeds. An effect can grant one."""
from core import Missing, maps


@maps("effect", "grant_speed")
def grant_speed(node, place):
    kind, feet = node["speedKind"], node["feet"]
    feet = getattr(feet, "kind", feet)
    if kind not in ("climb", "swim", "burrow", "fly"):
        raise Missing(f"speed:{kind}")
    if feet != "walk_speed" and (not isinstance(feet, int) or feet % 5):
        raise Missing("effect:grant_speed(feet)")
    if not getattr(place, "passive", False):
        steps = "none" if feet == "walk_speed" else f"some {feet // 5}"
        place.effect("another Speed").speed.setdefault("grants", []).append(f"(.{kind}, {steps})")
        if node.get("hover", False):
            node.record.ignored["effect:grant_speed.hover"] = "nobody falls in the model"
        return
    place.speeds.append((kind, "c.speed" if feet == "walk_speed" else str(feet // 5)))
    if node.get("hover", False):
        place.changes["hover"] = "true"
