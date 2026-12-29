"""Speeds of a stat block, in steps of 5 feet. How many steps a path takes is the caller's business."""
from core import Missing, maps


@maps("speed", "walk")
def walk(node, monster):
    feet = node.record.number(node["feet"])
    if "availability" in node:
        node.record.cut(f"walking {feet} feet in another form")
        node.record.close(node["availability"])
    else:
        monster.speed = feet // 5


@maps("speed", "fly", "swim", "climb", "burrow")
def other(node, monster):
    record = node.record
    feet = record.number(node["feet"])
    if "availability" in node:
        record.cut(f"a {node.kind} Speed in another form")
        record.close(node["availability"])
        return
    if feet % 5:
        raise Missing("speed:not in steps of 5 feet")
    monster.speeds.append((node.kind, feet // 5))
    if node.get("hover", False):
        monster.hover = True


@maps("speed", "gm_choice")
def gm_choice(node, monster):
    node.record.cut("another Speed that the GM chooses")
    node.record.close(node)
