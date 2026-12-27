"""One of several effects, chosen when the spell is cast: a rule for each, see `record_spell`."""
from core import Missing, maps


@maps("effect", "choose_effect_mode")
def choose_effect_mode(node, place):
    if place.rule.mode is None:
        raise Missing("effect:choose_effect_mode(here)")
    for o in node["options"]:
        o["displayName"]
        if o["id"] == place.rule.mode:
            for e in o["effects"]:
                node.record.map("effect", e, place)


@maps("effect", "modify_size_category")
def modify_size_category(node, place):
    sign = {"increase": "", "decrease": "-"}[node["direction"]]
    place.effect("size").size = f"{sign}{node['steps']}"


@maps("effect", "set_size_category")
def set_size_category(node, place):
    """Large Form of a Goliath, who is Medium."""
    node.want("size", "large")
    if node.record.raw.get("species") != "goliath" or getattr(place, "passive", False):
        raise Missing("effect:set_size_category")
    place.effect("size").size = "1"
