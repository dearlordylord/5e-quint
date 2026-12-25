"""Creatures that the caster chooses."""
from core import maps
from kinds.selection import creatures


@maps("attachment", "target", "mark")
def target(node, rule):
    if "transfer" in node:
        node.record.cut("moving the mark to another creature")
        node.record.close(node["transfer"])
    return creatures(node["selection"], rule)
