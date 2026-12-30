"""`ongoing_effect`: an effect with operations on what it is attached to. What happens later, on the caster's turns
or to whoever is in an area, hangs on an effect on the caster that lasts as long as the spell."""
from core import MAPPERS, Missing, maps
from kinds.family_activation import add_phase
from kinds.later import anchor
from kinds.operation_zone import slower
from lean import per_ability
from rule import Eff, Place


@maps("family", "ongoing_effect")
def ongoing_effect(node, rule):
    record = node.record
    area = False
    for m in node.get("authoredConditionalMechanics", []):
        if m.kind != "camouflaged_area_recognition":
            raise Missing(f"authoredConditionalMechanics:{m.kind}")
        record.close(m)
        record.ignored["authoredConditionalMechanics:camouflaged_area_recognition"] = "what somebody knows of a place is not part of a battle of the model"
    if "initialPhase" in node:
        rule.quiet = any(op.raw["trigger"]["kind"].startswith("on_creature_") for op in node["operations"])
        done = record.map("phase", node["initialPhase"], rule)
        if done:
            add_phase(rule, *done)
            area = done[0] == ".creatures everybody" and bool(done[2])
    first = len(rule.effects)        # those that the spell puts on somebody when it is cast
    attachment = node.raw["attachment"]
    value = attachment.get("value", attachment)
    targeting = record.map("attachment", node["attachment"], rule)
    place = Place(rule)
    attachment_node = node["attachment"]
    if attachment_node.kind == "hole":
        attachment_node = attachment_node["value"]
    if value["kind"] == "mark" and "isCurse" in attachment_node:
        if attachment_node["isCurse"] is not True:
            raise Missing("value:mark.isCurse", "isCurse must be literal true when present")
        place.effect("curse").more["isCurse"] = "true"
    place.mark, place.own, place.area = value["kind"] == "mark", value["kind"] == "self", value["kind"] in ("area", "spell_spatial_manifestation")
    place.bond = value["kind"] == "caster_target_bond"
    if place.area and value.get("origin", {}).get("kind") == "self":
        place.moves = "(.announced stepTag)"        # an Emanation goes where the caster goes
    for op in node["operations"]:
        if place.area and op["trigger"].kind == "passive" and op["effect"].kind == "set_speed_ratio":
            slower(op, place)
            continue
        if place.area and op["trigger"].kind == "passive" and op["effect"].kind == "modify_roll_advantage" and "predicate" not in op:
            guards(op["effect"], rule)
            continue
        if place.area and op["trigger"].kind == "passive" and op["effect"].kind == "area_of_silence":
            silence(op["effect"], rule)
            continue
        if "predicate" in op:
            predicate = op["predicate"]
            if (predicate.kind, op["trigger"].kind) == ("has_condition", "on_attached_turn_end"):
                place.predicate = f".has .{predicate['condition']}"
                record.map("operation", op["trigger"], op, place)
                continue
            if predicate.kind == "caster_within_feet_of_attachment" and op["trigger"].kind == "passive":
                near(predicate, op, place)
                continue
            if predicate.kind == "attached_bond_within_range" and place.bond:
                # Out of that range the spell ends, so as long as it lasts they are within it.
                record.ignored["predicate:attached_bond_within_range"] = "the caller says `apart` as soon as they are too far from each other, and the spell ends"
            elif predicate.kind != "spell_created_held_object_active":
                record.fail(Missing(f"predicate:{predicate.kind}"))
                record.close(predicate)
        trigger = op["trigger"]
        if ("operation", trigger.kind) not in MAPPERS:
            record.close(op)
        known = len(record.missing)
        record.map("operation", trigger, op, place)
        if len(record.missing) > known:
            record.close(op)
    if place.bond and not record.missing:
        bind(place)
    before, damage, after = place.close()
    if place.bond and before:
        before = before[1:3] + before[:1] + before[3:]        # the old one ends before the new one comes
    if (before or damage or after) and value["kind"] == "area":
        raise Missing("zone:lasting effect on whoever is in the area",
                      "who is in the area changes, and being there does something all the time")
    if damage:
        raise Missing("effect:damage(passive operation)")
    if rule.anchored and not record.missing:
        # What lasts only for the rest of a turn has its place behind the effect on the caster.
        if any(e.expiry != ".endOfTurn" and not (e.fixed or rule.lasting_late) for e, _ in rule.effects[first:]) or before or after or (first and rule.repeats):
            raise Missing("rule:an effect on somebody and one on the caster")
        # A cast without a target is for a place, and then nobody is named.
        for k in reversed(range(first)):
            rule.body = [t.replace(f"§{k}§", f"§{k + 1}§") for t in rule.body]
        rule.effects.insert(0, (rule.anchor or Eff(rule.duration.need("operations")), "effect"))
        rule.effects = [(e, rule.prefix("effect" if k == 0 else f"effect{k + 1}")) for k, (e, _) in enumerate(rule.effects)]
        rule.body.insert(0, "{ op := .applyEffect §0§ .source }")
        rule.targeting = rule.targeting or ".self"
        if rule.turn_mark:
            rule.body.insert(1, f"{{ op := .mark {rule.turn_mark} .source }}")
        if area:
            record.cut("casting it where nobody stands")
        return
    add_phase(rule, targeting, [], before + after)


def guards(e, rule):
    """Holy Aura: whoever the caller says is inside has this all the time."""
    mode = "{ %s := 1 }" % {"advantage": "adv", "disadvantage": "dis"}[e["mode"]]
    if e["on"] == ["saving_throw"]:
        field = f"saveModes := .all {mode}"
    elif e["on"] == ["attack_roll"] and e.get("affects", None) == "rolls_against_self":
        field = f"defenseModes := {mode}"
    else:
        raise Missing("zone:lasting effect on whoever is in the area", "who is in the area changes, and being there does something all the time")
    e.record.ignored["creatures of your choice"] = "the caller says who is in the area, and leaves out whom the caster has not chosen"
    anchor(rule).put("auras", f"{{ zone := §here§, members := .whoever, awake := false, {field} }}")
    rule.facts.append(("in", ".inside"))


def silence(e, rule):
    """"Any creature or object entirely inside the Sphere is immune to Thunder damage, and creatures have the Deafened condition while entirely inside it.
    Casting a spell that includes a Verbal component is impossible there." """
    e.want("appliesWhen", "entirely_inside_area"), e.want("imposesCondition", "deafened"), e.want("preventsSpellComponent", "verbal")
    e.want("soundBoundary", "blocks_creation_and_passage")
    e.record.ignored["silence:deafened"] = "no rule of the model asks whether somebody is Deafened: what cannot be heard the caller knows"
    anchor(rule).put("auras", f"{{ zone := §here§, members := .whoever, awake := false, immunities := [.{e['grantsDamageImmunity']}], mute := true }}")
    rule.anchored = True
    rule.facts.append(("in", ".inside"))


def bind(place):
    """Warding Bond. What ends it: the caster at 0 Hit Points, the two too far from each other, and the spell cast again on either of them."""
    rule, eff = place.rule, place.effect("a bond")
    tag, k = rule.record.base + rule.block, len(rule.effects)
    eff.more["clinging"] = "true"
    eff.per_source = False
    place.before = [("op", f".deed (.announce {tag})"), ("op", f".endEffect (.kind §{k}§.id) .target")] + place.before
    lose = f"[{{ op := .deed (.release (.kind §{k}§.id)) }}]"
    rule.derived += [
        ("again", "ReactionSpec", {"magic": rule.after_magic, "trigger": f"(.announced {tag})", "role": ".target", "aim": f".bearer §{k}§.id",
                                   "forced": "true", "body": lose}),
        ("apart", "ActionSpec", {"magic": ".mundane", "cost": "{ budget := { extras := 1 } }", "targeting": ".creatures 1",
                                 "targetRequires": f"[.hasEffect §{k}§.id]", "body": f"[{{ op := .endEffect (.kind §{k}§.id) .target }}]"})]
    if getattr(place, "shares", False):
        rule.derived.append(("suffer", "ReactionSpec", {
            "magic": rule.after_magic, "trigger": ".damaged", "role": ".anyone", "mine": f"some §{k}§.id", "aim": ".self", "compulsory": "true",
            "cost": "{ budget := { extras := 1 } }", "body": "[{ op := .deed .suffer }]"}))


def near(predicate, op, place):
    """What the caster has while it is near the place that the spell has made."""
    predicate["feet"]
    e, rule = op["effect"], place.rule
    if e.kind != "modify_roll_advantage" or e["on"] != ["saving_throw"] or e.want("affects", "self_roll") != "self_roll":
        raise Missing("predicate:caster_within_feet_of_attachment")
    modes = per_ability("{}", {a: "{ %s := 1 }" % {"advantage": "adv", "disadvantage": "dis"}[e["mode"]] for a in e["saveAbilityFilter"]})
    anchor(rule).put("auras", f"{{ zone := §here§, members := .selfInside, awake := false, saveModes := {modes} }}")
    rule.facts.append(("in", ".inside"))
