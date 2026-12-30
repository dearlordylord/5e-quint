"""An area. The caller names the creatures in it, so its shape and place are not part of the rule."""
from core import maps
from kinds.selection import creatures


@maps("attachment", "area")
def area(node, rule):
    if "unaffectedCreatures" in node:
        spared = node["unaffectedCreatures"]
        spared.want("designatedAt", "casting"), spared.want("designatedBy", "caster")
        node.record.ignored["area.unaffectedCreatures"] = "the caller says who is in the area, and leaves out whom the caster has designated"
    if "selection" in node:
        return creatures(node["selection"], rule)
    return ".creatures everybody"
