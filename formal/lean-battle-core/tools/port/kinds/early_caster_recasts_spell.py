"""See `Rule.endings`."""
from core import maps


@maps("early", "caster_recasts_spell")
def recasts(node):
    return ["recasts"]
