"""What a hit does to its target for a moment, as data: the forms that the prose has as well (`prose/shapes.Setting`)."""
from core import Node, maps
from prose.shapes import Setting


def like_prose(node, after, monster, **said):
    after.append((Setting(monster, "actions").does(Node({**said, "expiresAt": {"kind": node["expiresAt"].kind}}, "", node.record)), None))


@maps("onHit", "next_attack_roll_advantage")
def next_attack_roll_advantage(node, riders, after, monster):
    whose = {"rolls_by_source": {"by": "source"}, "rolls_against_target": {"against": "target"}}[node.want("appliesTo", "rolls_by_source", "rolls_against_target")]
    like_prose(node, after, monster, kind="next_attack_roll", mode="advantage", **whose)


@maps("onHit", "next_attack_roll_disadvantage")
def next_attack_roll_disadvantage(node, riders, after, monster):
    like_prose(node, after, monster, kind="next_attack_roll", mode="disadvantage", by="target")


@maps("onHit", "prevent_reactions")
def prevent_reactions(node, riders, after, monster):
    like_prose(node, after, monster, kind="cannot_use", counters=["reaction"])


@maps("onHit", "decrease_speed")
def decrease_speed(node, riders, after, monster):
    like_prose(node, after, monster, kind="speed", change=-node["feet"])


@maps("onHit", "start_burning")
def start_burning(node, riders, after, monster):
    node.want("flammableObjects", "any", "not_worn_or_carried")
    node.record.ignored.setdefault("onHit:start_burning.flammableObjects", "objects are not part of the model")
    if "creaturesAreUnaffected" in node:
        node.want("creaturesAreUnaffected", True)
        return
    after.append((Setting(monster, "actions").does(Node({"kind": "burning"}, "", node.record)), None))
