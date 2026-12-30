"""Damage at the start of each turn of the target, and maybe a save that ends it."""
from core import Missing, maps
from kinds import later
from kinds.effect_damage import damage_packet
from kinds.effect_grant_temp_hp import temp_hp
from rule import Eff


@maps("operation", "on_attached_turn_start")
def on_attached_turn_start(trigger, op, place):
    rule, record = place.rule, trigger.record
    if op["effect"].kind == "grant_temp_hp" and not (place.mark or place.own or place.area):
        # Heroism: at the start of each of the target's turns, with the numbers of the caster.
        eff = place.effect("operations")
        eff.keep = True
        rule.later_starts.append((eff, temp_hp(op["effect"], rule)))
        return
    if place.mark or place.own or not rule.hit:
        raise Missing("operation:on_attached_turn_start(area)")
    if place._eff is None:
        place._eff = Eff(rule.duration.need("operations"))
        place._eff.keep = True
    body = []
    for e in later.parts(op["effect"]):
        if e.kind == "damage":
            body.append("{ op := .damage [" + damage_packet(e, rule) + "] }")
        elif e.kind == "save_gate" and e["onFail"].kind == "none" and e["onSuccess"].kind == "end_current_effect":
            body += [f"{{ op := .saveRoll .{e['ability']} {record.map('dc', e['dc'], rule)} }}", rule.ending(0, "saved")]
        else:
            raise Missing(f"operation:on_attached_turn_start({e.kind})")
    rule.derived.append(("burn", "ReactionSpec", rule.forced(".turnStarts", 0, body)))
