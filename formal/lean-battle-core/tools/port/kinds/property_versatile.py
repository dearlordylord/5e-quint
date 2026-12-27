"""Other dice with two hands: a word of its own on the sheet."""
from core import maps
from kinds.record_weapon import damage


@maps("property", "versatile")
def versatile(node, ranged):
    node.record.cut("changing between one and two hands during a battle")
    return damage(node["damage"])
