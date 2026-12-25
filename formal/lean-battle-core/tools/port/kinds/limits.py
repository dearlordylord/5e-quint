"""What a limited ability of a stat block costs besides its action."""
from core import Missing


def limits(refs, monster):
    """The mark or the use in the price of something that is limited."""
    if refs.kind != "some":
        return None, None
    ordinals = refs["ordinals"]
    if len(ordinals) == 1 and ordinals[0] in monster.recharges:
        return f"[{monster.recharges[ordinals[0]]}]", None
    if len(ordinals) == 1 and ordinals[0] in monster.resources:
        return None, f"some ({monster.resources[ordinals[0]][0]}, 1)"
    raise Missing("procedure:limited uses(two at once)")
