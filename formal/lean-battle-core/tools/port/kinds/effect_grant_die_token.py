"""Bardic Inspiration: the target has a die, and may add it to a save or an attack roll that has failed. It is a
die of the Bard, so it goes by the level of the Bard."""
from core import maps
from kinds.answers import CHECKS, by_level
from rule import Duration, Eff


@maps("effect", "grant_die_token")
def grant_die_token(node, place):
    record, rule = node.record, place.rule
    rule.effect_name = "bardic-inspiration"
    rule.others = True  # SRD: "you can inspire another creature"
    node.want("maxHeld", 1), node.want("trigger", "failed_d20_test")
    node["duration"].want("unit", "hour"), node["duration"].want("amount", 1)
    eff = Eff(Duration(".never"))
    eff.keep = True
    place.lasting(eff)
    rule.target_requires.append(".lacksEffect §0§.id")
    # SRD classes.md:856 requires seeing OR hearing the Bard; Unconscious
    # makes the target unaware (rules-glossary.md:1517). This is the necessary
    # awareness admission only, not the separate contextual sight/hearing gate.
    rule.target_requires.append(".hasNot .unconscious")
    die = by_level(node["die"])
    for name, trigger, role in (("save", ".saveFailed", ".target"), ("attack", ".attackMissed", ".source")):
        rule.derived.append((name, "ReactionSpec", {
            "magic": ".mundane", "trigger": trigger, "role": role, "requires": "[.hasEffect §0§.id]", "aim": ".self",
            "onBehalf": "some §0§.id", "body": f"[{{ op := .adjust .raise {die} }}, {{ op := .endEffect (.kind §0§.id) .target }}]"}))
    record.cut(CHECKS)
