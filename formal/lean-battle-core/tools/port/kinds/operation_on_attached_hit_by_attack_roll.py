"""What happens to whoever hits the one that has the spell: damage, or a save. It happens when the hit has done its damage, also
if that has brought the bearer down, so there are two records of it."""
from core import Missing, maps
from rule import Duration, Eff
from kinds.effect_damage import plain_packet
from lean import lst


@maps("operation", "on_attached_hit_by_attack_roll")
def on_attached_hit(trigger, op, place):
    rule, e, record = place.rule, op["effect"], trigger.record
    trigger.want("attackKind", "melee")
    occasion = [".melee"]
    if "attackerWithinFeet" in trigger:
        trigger.want("attackerWithinFeet", 5)
        occasion.append(".untold .far")
    needs = None
    if "attackerTypeFilter" in trigger:
        needs = "[.ofType " + lst([f".{t}" for t in trigger["attackerTypeFilter"]]) + "]"
    if e.kind == "retaliatory_damage":
        e.want("target", "triggering_attacker")
        body = ["{ op := .damage [" + plain_packet(e, rule) + "] }"]
    elif e.kind == "save_gate":
        return blinding(e, op, place, occasion, needs)
    else:
        raise Missing(f"operation:on_attached_hit_by_attack_roll({e.kind})")
    if place.own:
        for name, more in (("retaliates", {}), ("retaliatesDown", {"posthumous": "true"})):
            rule.derived.append((name, "ReactionSpec", {
                "magic": rule.after_magic, "trigger": ".struck", "role": ".target", "requires": "[.hasEffect §0§.id]", "sourceRequires": needs,
                "occasions": lst([lst(occasion)]), "aim": ".source", "forced": "true", "body": lst(body), **more}))
    elif place.area:
        # The caster answers for whoever is inside, itself among them.
        rule.anchored = True
        rule.facts.append(("in", ".inside"))
        rule.derived.append(("retaliates", "ReactionSpec", {
            "magic": rule.after_magic, "trigger": ".struck", "role": ".anyone", "requires": "[.hasEffect §0§.id]", "sourceRequires": needs,
            "occasions": lst([lst(occasion + [".told (.inside §0§.id)"])]), "aim": ".source", "forced": "true", "body": lst(body)}))
    else:
        raise Missing("operation:on_attached_hit_by_attack_roll(of somebody)")


def blinding(e, op, place, occasion, needs):
    """Holy Aura: a condition "until the end of its next turn", whoever's turn it is now."""
    rule, record, fail = place.rule, op.record, e["onFail"]
    if not place.area or fail.kind != "apply_condition" or fail["duration"] != "end_of_next_turn" or e["onSuccess"].kind != "none" or rule.effects:
        raise Missing("operation:on_attached_hit_by_attack_roll(save)")
    dc = record.map("dc", e["dc"], rule)
    rule.anchored = rule.lasting_late = True
    rule.facts.append(("in", ".inside"))
    eff = Eff(Duration(".endOfBearer 1"))
    eff.put("conditions", f".{fail['condition']}")
    rule.effects.append((eff, "dazzled"))
    rule.derived.append(("dazzles", "ReactionSpec", {
        "magic": rule.after_magic, "trigger": ".struck", "role": ".anyone", "requires": "[.hasEffect §0§.id]",
        "sourceRequires": needs, "occasions": lst([lst(occasion + [".told (.inside §0§.id)"])]), "aim": ".source", "forced": "true",
        "body": lst([f"{{ op := .saveRoll .{e['ability']} {dc} }}", "{ op := .applyEffect §1§ .target, guard := .notSaved }"])}))
