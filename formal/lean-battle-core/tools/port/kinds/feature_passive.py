"""`passive`: grants that hold as long as somebody has it. Bonuses are a `Passive`. Resistances, immunities
and the like become part of the sheet."""
from core import Missing, maps
from kinds.sheet_changes import SheetPlace


@maps("feature", "passive")
def passive(node, out):
    read(node, out)


def read(node, out, word=None, offset=0, armor_class=0):
    record = node.record
    place = SheetPlace(record, out, word, offset)
    if "condition" in node:
        place.whilst += record.map("condition", node["condition"]) or []
    for s in node.get("suppressedBy", []):
        if s.kind == "condition_active":
            place.whilst += [f".hasNot .{c}" for c in s["conditions"]]
            continue
        record.fail(Missing(f"suppressedBy:{s.kind}", "a passive feature that stops for a while"))
        record.close(s)
    if armor_class:
        place.effect("shield").add("acBonus", armor_class)
    for grant in node.get("grants", []):
        record.map("effect", grant, place)
    place.finish()
