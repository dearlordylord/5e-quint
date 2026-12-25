"""Extra Attack."""
from core import Missing, maps


@maps("effect", "scale_attack_count")
def scale_attack_count(node, place):
    if not getattr(place, "passive", False):
        raise Missing("effect:scale_attack_count(for a while)")
    place.extra_attacks = max(place.extra_attacks, node["additional"])
