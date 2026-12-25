"""What the bearer of a spell can do itself, and dice at the end of the caster's turns."""
from core import Missing, load, maps
from kinds import later
from lean import lst
from rule import Duration, Eff

SKILLS = load("later_turns.json")


@maps("operation", "on_creature_studies")
def on_creature_studies(trigger, op, place):
    """Maze: "The target can take a Study action to try to escape." """
    e, rule = op["effect"], place.rule
    if e.kind == "ability_check_gate" and "onFail" not in e.raw:
        # To see through an illusion.
        trigger.record.ignored["operation:on_creature_studies"] = trigger.record.ignore_list["kinds"]["operation:on_creature_studies"]
        trigger.record.close(op)
        return
    if e.kind != "ability_check_gate" or e["onFail"].kind != "none" or e["onPass"].kind != "end_current_effect":
        raise Missing("operation:on_creature_studies")
    known = SKILLS.get(trigger.record.id, {})
    skill = f" (some .{known['skill']})" if "skill" in known else ""
    dc = trigger.record.map("dc", e["dc"], rule)
    rule.derived.append(("study", "ActionSpec", {
        "magic": ".mundane", "requires": "[.hasEffect §0§.id]", "cost": "{ budget := { actions := 1 } }", "targeting": ".self",
        "body": lst([f"{{ op := .test .source [.check .{e['ability']}{skill}] (.dc {dc}) }}", rule.ending(0, "saved")])}))


@maps("operation", "on_caster_turn_end")
def on_caster_turn_end(trigger, op, place):
    """Blink: a die at the end of each turn of the caster, and it is away until its next turn starts."""
    e, rule, record = op["effect"], place.rule, trigger.record
    if e.kind != "random_table" or not place.own:
        raise Missing("operation:on_caster_turn_end(other)")
    eff = place.effect("blinking")
    eff.keep = True
    body, sides = [], e["roll"]["die"]
    for o in e["outcomes"]:
        o["label"]
        if "effects" not in o:
            o["min"], o["max"]
            continue
        [phase] = o["effects"]
        if phase.kind != "ethereal_phase" or phase["alreadyAtDestination"].kind != "end_current_effect":
            raise Missing("operation:on_caster_turn_end(table)")
        phase.want("interaction", "ethereal_plane_creatures_only")
        if phase["returnPlan"]["timings"] != ["start_of_next_caster_turn", "effect_end_if_on_destination"]:
            raise Missing("operation:on_caster_turn_end(return)")
        record.close(phase)
        record.ignored["ethereal_phase"] = "what it perceives there and where it comes back is for the caller, and nobody in a battle of the model starts there"
        away = Eff(Duration(".startOfSource 1"))
        away.more["away"] = "true"
        rule.effects.append((away, "ethereal"))
        rule.lasting_late = True
        # It comes first in the list, and the effect of the spell behind it.
        body.append(f"{{ op := .applyEffect §0§ .target, guard := .rolled {o['min']} {o['max']} }}")
    rule.derived.append(("blinks", "ReactionSpec", {
        "magic": rule.after_magic, "trigger": ".turnEnds", "role": ".target", "requires": "[.hasEffect §1§.id]", "aim": ".self", "forced": "true",
        "body": lst([f"{{ op := .roll {sides} }}"] + body)}))


@maps("operation", "on_attached_spends_action")
def on_attached_spends_action(trigger, op, place):
    """Dragon's Breath: the target does it with its own action, against the numbers of the caster. The caller says who is in the area
    with the word `in-…`."""
    rule, record, cost = place.rule, trigger.record, trigger["cost"]
    if cost.kind != "standard_action" or cost["action"] != "magic":
        raise Missing("operation:on_attached_spends_action(cost)")
    known = len(rule.effects)
    targeting = rule.targeting
    done = record.map("phase", op["effect"], rule)
    if done is None:
        return
    rule.targeting = targeting
    if len(rule.effects) != known or rule.repeats:
        raise Missing("operation:on_attached_spends_action(an effect that lasts)")
    if rule.slots:
        rule.by_slot = True
    eff = place.effect("breath")
    eff.keep = True
    rule.derived.append(("breathe", "ActionSpec", {
        "magic": rule.after_magic, "magicAction": "true", "requires": "[.hasEffect §0§.id]", "cost": "{ budget := { actions := 1 } }",
        "targeting": ".self", "body": f"[{{ op := .deed (.announce {rule.tag()}) }}]"}))
    rule.derived.append(("breath", "ReactionSpec", {
        "magic": rule.after_magic, "trigger": f"(.announced {rule.tag()})", "role": ".source", "requires": "[.hasEffect §0§.id]",
        "aim": ".each (.told (.inside §0§.id))", "onBehalf": "some §0§.id", "shared": lst(done[1]), "forced": "true", "body": lst(done[2])}))
    rule.facts.append(("in", ".inside"))
