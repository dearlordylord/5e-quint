"""Walls and other objects that a spell or an item makes. Whom they keep from whom is a caller fact, see `ignore.json`."""
from core import Missing, maps
from kinds import later


KEEPS = "a barrier: whom it keeps from whom is a caller fact (`out-of-range`, `total-cover`), and the caller moves nobody through it"


@maps("effect", "prevent_creature_passage", "block_travel", "block_ethereal_travel", "block_flying_movement", "block_gases_and_gaseous_creatures",
      "block_projectiles", "block_line_of_sight")
def barrier(node, place):
    node.record.close(node)
    node.record.ignored[f"effect:{node.kind}"] = "light and sight are caller facts" if node.kind == "block_line_of_sight" else KEEPS
    if "initialPhase" in node.record.raw["mechanics"]:
        # The wall lasts, also if nobody stood there when it appeared.
        later.anchor(place.rule)


@maps("effect", "create_object")
def create_object(node, place):
    """What there is to do with it the caller knows. That somebody breaks it is an attack on an object, and nobody has to do that."""
    record = node.record
    for key in ("maxSize", "shape", "consumable"):
        node.get(key)
    if "durability" in node:
        node["durability"].raw
        record.close(node["durability"])
        record.cut("attacking and breaking what it makes, which is an object with Hit Points")
    record.close(node)
    record.ignored["effect:create_object"] = "objects are not part of the model: the caller says whom it covers, holds or keeps away"


@maps("effect", "cannot_be_dispelled_by_spell")
def cannot_be_dispelled(node, place):
    if node["spellId"] != "dispel_magic":
        raise Missing(f"effect:cannot_be_dispelled_by_spell({node['spellId']})")
    later.anchor(place.rule).more["lingers"] = "true"
