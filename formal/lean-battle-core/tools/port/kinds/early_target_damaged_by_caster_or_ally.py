"""Until the caster or an ally of the caster does damage to the target. Two forced answers end the effect, see
`Rule.endings`."""
from core import maps


@maps("early", "target_damaged_by_caster_or_ally")
def side_harm(node):
    return ["sideHarm"]
