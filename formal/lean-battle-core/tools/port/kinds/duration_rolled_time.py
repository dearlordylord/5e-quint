"""A time that is rolled. In hours it is longer than any battle, whatever the roll is."""
from core import Missing, maps
from rule import Duration


@maps("duration", "rolled_time")
def rolled_time(node, rule):
    if node["unit"] not in ("hour", "day"):
        raise Missing(f"duration:rolled_time({node['unit']})")
    node.record.close(node["amount"])
    node.record.ignored["duration:rolled_time.amount"] = "an hour is longer than a battle, so the roll does not matter"
    return Duration(".never")
