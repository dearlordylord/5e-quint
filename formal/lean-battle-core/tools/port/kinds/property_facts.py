"""Properties that are about distance or hands."""
from core import maps


@maps("property", "reach")
def reach(node, ranged):
    node.record.ignored["property:reach"] = "reach is a caller fact (`far`, `out-of-range`)"


@maps("property", "thrown")
def thrown(node, ranged):
    node["range"]
    node.record.close(node["range"])
    node.record.ignored["property:thrown"] = "range is a caller fact (`out-of-range`, `long-range`)"


@maps("property", "ammunition")
def ammunition(node, ranged):
    node["ammunition"]
    node.record.close(node["range"])
    node.record.ignored["property:ammunition"] = "range is a caller fact, and without ammunition the caller says `out-of-range`"


@maps("property", "two_handed")
def two_handed(node, ranged):
    if "unless" in node:
        node["unless"]
    node.record.ignored["property:two_handed"] = "the sheet says what is in the other hand"


@maps("property", "finesse")
def finesse(node, ranged):
    """The wielder chooses Strength or Dexterity: a word for each."""
