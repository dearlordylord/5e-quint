"""A save at the end of each turn of whoever bears the effect of the first phase: damage on a failure, and a success
ends it."""
from core import Missing, maps
from kinds.effect_damage import damage_packet


@maps("operation", "on_attached_turn_end")
def on_attached_turn_end(trigger, op, place):
    rule, record, e = place.rule, trigger.record, op["effect"]
    if len(rule.effects) != 1 or e.kind != "save_gate" or e["onSuccess"].kind != "end_current_effect" or e["onFail"].kind != "damage":
        raise Missing("operation:on_attached_turn_end(other)")
    body = [f"{{ op := .saveRoll .{e['ability']} {record.map('dc', e['dc'], rule)} }}",
            "{ op := .damage [" + damage_packet(e["onFail"], rule) + "], guard := .notSaved }", rule.ending(0, "saved")]
    fields = rule.forced(".turnEnds", 0, body)
    if getattr(place, "predicate", None):
        fields["requires"] = fields["requires"][:-1] + f", {place.predicate}]"
    rule.derived.append(("again", "ReactionSpec", fields))
