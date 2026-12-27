"""Moonbeam: a shape-shifter that fails its save goes back to its own shape and stays in it while it is in the area. The effect
goes with its first step outside, and it counts only as long as the caster has the area."""
from core import Missing, maps
from rule import Duration, Eff


@maps("effect", "revert_shape_shift_to_true_form")
def revert(node, place):
    node.want("onlyIfTargetIsShapeShifted", True)
    place.op(".revert .target", late=True)


@maps("effect", "suppress_shape_shifting_while_in_area")
def keep(node, place):
    node.want("onlyIfTargetIsShapeShifted", True)
    rule = place.rule
    if not rule.fixed:
        eff = Eff(Duration(".never"))
        eff.pins = "§zones§"
        rule.fixed.append((eff, "held"))
        rule.derived.append(("leaves", "ReactionSpec", {
            "magic": rule.after_magic, "trigger": "(.announced stepTag)", "role": ".anyone", "requires": "[.hasEffect §0§.id]",
            "targetRequires": "[.hasEffect held.id]", "occasions": "[[.untold (.inside §0§.id), .untold (.enters §0§.id)]]", "aim": ".target",
            "forced": "true", "body": "[{ op := .endEffect (.kind held.id) .target }]"}))
        rule.facts += [("in", ".inside"), ("into", ".enters")]
    elif len(rule.fixed) != 1:
        raise Missing("effect:suppress_shape_shifting_while_in_area(with others)")
    place.op(".applyEffect held .target", late=True)
