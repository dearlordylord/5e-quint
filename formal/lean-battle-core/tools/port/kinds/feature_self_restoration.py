"""SRD "Self-Restoration": "you can remove one of the following conditions from yourself at the end of each of your turns"."""
from core import Missing, maps
from kinds.feature_answers import grant


@maps("feature", "self_restoration")
def self_restoration(node, out):
    record, base = out.record, out.record.base
    node.want("timing", "end_of_your_turn")
    if node["foodAndDrinkExhaustionPrevented"] is not True:
        raise Missing("value:self_restoration")
    record.ignored["self_restoration:food"] = "food and drink are not part of a battle"
    for k, c in enumerate(node["removableConditions"]):
        # The mark: one of them.
        out.reactions.append(f"{{ id := ⟨{base + k}⟩, magic := .mundane, trigger := .turnEnds, role := .source, requires := [.hasFeature ⟨{base}⟩, .has .{c}], "
                             f"aim := .self, cost := {{ marks := [{{ id := {base} }}] }}, body := [{{ op := .endEffect (.condition .{c}) .target }}] }}")
        out.verbs.append((f"srd-{record.word}/{c}", "reaction", base + k))
    grant(out)
