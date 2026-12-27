"""Uses per day: a day is longer than a battle."""
from core import maps


@maps("limit", "daily")
def daily(node, monster, ordinal):
    return f"⟨{monster.ident(ordinal)}⟩", node["uses"]


@maps("limit", "recharge_after_rest")
def recharge_after_rest(node, monster, ordinal):
    node["rest"]
    return f"⟨{monster.ident(ordinal)}⟩", 1
