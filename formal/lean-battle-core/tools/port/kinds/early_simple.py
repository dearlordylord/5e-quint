"""Things that end an effect early and that a battle of the model has no word for, or that need no word."""
from core import maps

EFFECT = "wind is not part of the model"


@maps("early", "area_dispersed_by_strong_wind")
def wind(node):
    node.record.ignored["early:area_dispersed_by_strong_wind"] = "the caller names the creatures in an area, and wind is not part of the model"
    return []


@maps("early", "target_dons_armor")
def dons_armor(node):
    node.record.ignored["early:target_dons_armor"] = "nobody dons armor in a battle of the model: it takes a minute at least"
    return []
