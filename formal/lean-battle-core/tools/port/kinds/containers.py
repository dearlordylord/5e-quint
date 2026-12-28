"""Records that only list others: what they grant is a record of its own, and the rest is on the sheet
before the battle starts."""
from core import maps


@maps("record", "class", "subclass", "background")
def container(node, out):
    node.record.outside = "a list of features, proficiencies and equipment for making a character"
