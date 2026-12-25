"""See `Rule.endings`."""
from core import maps


@maps("early", "target_deals_damage")
def harms(node):
    return ["harms"]
