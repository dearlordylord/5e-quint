"""Disadvantage for a wielder with a score below 13. Nothing says that for one weapon only, so such a
creature does not get the weapon."""
from core import maps


@maps("property", "heavy")
def heavy(node, ranged):
    node.record.cut("a wielder with a score below 13, who has Disadvantage")
