"""Death Ward: the first time that damage would bring the target down it has 1 Hit Point, and the spell ends."""
from core import Missing, maps


@maps("effect", "prevent_drop_to_0_hp")
def prevent_drop(node, place):
    node.want("consumesEffect", True)
    node.want("replacementHp", 1)
    if getattr(place, "passive", False) or place.rule.derived:
        raise Missing("effect:prevent_drop_to_0_hp(on a sheet)")
    place.effect("ward").keep = True
    place.rule.derived.append(("ward", "ReactionSpec", {
        "magic": ".effect", "trigger": ".wouldDrop", "role": ".target", "requires": "[.hasEffect §0§.id]", "aim": ".self",
        "forced": "true", "body": "[{ op := .survive }, { op := .endEffect (.kind §0§.id) .target }]"}))


@maps("effect", "negate_instant_death")
def negate_instant_death(node, place):
    """Damage that kills outright is damage that brings it down. No other rule of the model kills without damage."""
    node.want("consumesEffect", True)
    if not place.rule.derived:
        raise Missing("effect:negate_instant_death(alone)")
