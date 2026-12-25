"""Class features, species traits, feats, masteries and magic items: all is in the mechanics."""
from core import Missing, maps


@maps("record", "class_feature", "species_trait", "feat", "mastery", "magic_item")
def feature(node, out):
    if "mechanics" not in node:
        raise Missing("record:no mechanics")
    node.record.map("feature", node.record.family(node["mechanics"]), out)
