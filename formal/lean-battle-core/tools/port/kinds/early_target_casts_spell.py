"""See `Rule.endings`."""
from core import maps


@maps("early", "target_casts_spell")
def casts(node):
    return ["casts"]
