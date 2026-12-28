from core import maps
from rule import Duration
from kinds.duration_timed import early, turns


def made(raw):
    """The kinds of the effects of a spell."""
    return [e["kind"] for p in raw.get("phases", []) for c in p.get("effects", []) for e in c.get("effects", [c])]


@maps("duration", "concentration")
def concentration(node, rule):
    up_to = node["upTo"]
    if "permanentIfMaintainedFull" in node and rule is not None and all(k in ("create_object", "force_move") for k in made(node.record.raw["mechanics"])):
        # What it makes is an object, and that this one stays the caller knows.
        node["permanentIfMaintainedFull"]
        node.record.ignored["duration.permanentIfMaintainedFull"] = "objects are not part of the model"
    tiers = up_to.get("upcastTiers", [])
    if tiers and rule.slots:
        first = min(t["atSlot"] for t in tiers)
        [t["amount"] for t in tiers]
        rule.slots = [s for s in rule.slots if s < first]
        node.record.cut(f"a slot of level {first} or higher, which makes it last longer")
    return Duration(turns(up_to, node.record), True, early(node, node.record))
