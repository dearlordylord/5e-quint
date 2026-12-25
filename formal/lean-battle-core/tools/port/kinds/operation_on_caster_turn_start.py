"""What an area does by itself at the start of a turn of its caster: a storm that changes from turn to turn, a cloud that
moves. The caller says who is in it with the end of the turn before."""
from core import Missing, maps
from kinds import later
from kinds.effect_damage import damage_packet
from lean import lst

# What the caller knows and the model does not, in the words of the record.
TOLD = {
    "area_is_difficult_terrain": "the caller counts the steps of a path",
    "area_is_heavily_obscured": "sight is a caller fact (`unseen`, `blind-to-me`)",
    "prevent_ranged_weapon_attacks": "whom nobody can shoot at is a caller fact (`total-cover`, `out-of-range`)",
    "area_has_strong_wind": "wind is not part of the model",
}


@maps("operation", "on_caster_turn_start")
def on_caster_turn_start(trigger, op, place):
    rule, record, e = place.rule, trigger.record, op["effect"]
    if e.kind == "move_area" and "turnWindow" not in trigger:
        e["direction"], e["distanceFeet"]
        record.ignored["effect:move_area"] = "places are not part of the model: the caller says whom the area reaches when it moves"
        place.moves = "(.turnStarts)"
        return
    if not getattr(place, "area", False) or "turnWindow" not in trigger:
        raise Missing("operation:on_caster_turn_start(other)")
    window = trigger["turnWindow"]
    first, last = (window["turn"],) * 2 if window.kind == "effect_turn" else (window["from"], window["to"])
    if rule.duration.expiry != ".startOfSource 10":
        raise Missing("operation:on_caster_turn_start(duration)")
    fact, most = ".inside", None
    if "targetLimit" in op:
        limit = op["targetLimit"]
        limit.want("distinct", True), limit["targetTypes"]
        record.cut("objects as targets")
        fact, most = ".enters", f"some {limit['count']}"
    parts = []
    for p in later.parts(e):
        if p.kind in TOLD:
            record.ignored[f"effect:{p.kind}"] = TOLD[p.kind]
        else:
            parts.append(p)
    if len(parts) != 1:
        raise Missing("operation:on_caster_turn_start(several effects)")
    if parts[0].kind == "damage":
        shared, body = [damage_packet(parts[0], rule)], ["{ op := .land false }"]
    else:
        done = later.phase(parts[0], rule)
        if not done:
            return
        shared, body = done[1], done[2]
    rule.anchored = True
    record.cut("the caster in its own area")
    rule.derived.append((f"turn{first}", "ReactionSpec", {
        "magic": rule.after_magic, "trigger": ".turnStarts", "role": ".target",
        "requires": f"[.hasEffect §0§.id, .turnsLeft §0§.id {11 - last} {11 - first}]", "aim": f".each (.told ({fact} §0§.id))",
        "most": most, "shared": lst(shared), "forced": "true", "body": lst(body)}))
    rule.facts.append(("in" if fact == ".inside" else "into", fact))
