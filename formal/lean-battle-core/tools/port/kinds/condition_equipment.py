"""Something worn, held or not worn. Whoever makes the sheet knows it. Changing it in the middle of a battle
is something that a creature may do, and it is left out. The answer is a list of `Like`: armor and a Shield are on the sheet, so
what asks for them is asked of the bearer. That it has the item itself is what the grant says."""
from core import Missing, maps

FACET = "changing what it wears or holds during a battle"
EVERY = ["heavy", "light", "medium"]


@maps("condition", "wearing_item", "holding_item", "item_on_person")
def equipment(node):
    node.record.cut(FACET)
    return []


@maps("condition", "unarmored")
def unarmored(node):
    node.record.cut(FACET)
    return [".unarmored"]


@maps("condition", "not_wielding_shield")
def not_wielding_shield(node):
    node.record.cut(FACET)
    return [".unshielded"]


@maps("condition", "wearing_armor", "not_wearing_armor")
def armor(node):
    worn = sorted(node["categories"])
    node.record.cut(FACET)
    if worn == EVERY:
        return [".armored" if node.kind == "wearing_armor" else ".unarmored"]
    if worn == ["heavy"] and node.kind == "not_wearing_armor":
        return [".notHeavy"]
    raise Missing(f"condition:{node.kind}({', '.join(worn)})")


@maps("condition", "all_of")
def all_of(node):
    return [like for p in node["predicates"] for like in node.record.map("condition", p) or []]
