"""Things that are done at once, without dice: `Deed`."""
from core import Missing, load, maps
from kinds.damage_type import damage_type
from kinds.effect_damage import damage_packet
from lean import lst, where
from rule import Duration, Eff

DIRECTIONS = load("directions.json")


@maps("effect", "make_stable")
def make_stable(node, place):
    place.op(".deed .stabilize")


@maps("effect", "heal_to_max_hp")
def heal_to_max_hp(node, place):
    node.want("target", "target_creature")
    place.op(".deed .restore")


@maps("effect", "allow_reaction_stand_up")
def allow_reaction_stand_up(node, place):
    """"If the creature has the Prone condition, it can use its Reaction to stand up." """
    rule = place.rule
    place.op(f".deed (.announce {rule.tag()})", late=True)
    rule.derived.append(("standsUp", "ReactionSpec", {
        "magic": ".mundane", "trigger": f"(.announced {rule.tag()})", "role": ".target", "requires": "[.has .prone]", "aim": ".self",
        "cost": "{ budget := { reactions := 1 } }", "body": "[{ op := .endEffect (.condition .prone) .target }]"}))


@maps("effect", "conditional_by_current_hp")
def conditional_by_current_hp(node, place):
    """Power Words. What is done if the target has few Hit Points comes first and leaves nobody for the other half."""
    node.want("comparison", "lte")
    n, rule, record = node["threshold"], place.rule, node.record
    few, many = f"guard := .target [.hpAtMost {n}]", f"guard := .target [.hpAbove {n}]"
    match, other = node["onMatch"], node["otherwise"]
    if match.kind == "kill_target":
        place.raw(f"{{ op := .deed .slay, {few} }}")
    elif match.kind == "composite":
        first, second = match["effects"]
        if (first.kind, second.kind) != ("apply_condition", "repeat_save_for_condition") or first["condition"] != second["condition"]:
            raise Missing("effect:conditional_by_current_hp(match)")
        second.want("onSuccess", "ends_condition"), second.want("cadence", "end_of_target_turn")
        # It lasts until a save ends it.
        eff = Eff(Duration(".never"))
        eff.put("conditions", "." + first["condition"])
        place.raw(f"{{ op := {rule.apply(eff, 'target')}, {few} }}")
        rule.repeats.append((eff, ".turnEnds", second["ability"], record.map("dc", second["dc"], rule), []))
    else:
        raise Missing(f"effect:conditional_by_current_hp({match.kind})")
    if other.kind == "damage":
        place.raw(f"{{ op := .damage [{damage_packet(other, rule)}], {many} }}")
    elif other.kind == "set_speed":
        still = stopped(other, record)
        place.raw(f"{{ op := {rule.apply(still, 'target')}, {many} }}")
    else:
        raise Missing(f"effect:conditional_by_current_hp({other.kind})")


def stopped(node, record):
    """Speed 0 for a time that the record leaves out."""
    node.want("feet", 0)
    known = DIRECTIONS.get(record.id, {}).get("speed")
    if known is None:
        raise Missing("duration:none(Speed 0)", "the record does not say how long it lasts")
    eff = Eff(Duration(known))
    eff.put("bars", ".movement")
    return eff


# ---------------------------------------------------------------- what an effect keeps its bearer from

def for_a_while(node, place, *bars):
    """The record gives a time of its own, or the SRD text does."""
    known = DIRECTIONS.get(node.record.id, {}).get("bars")
    if known is None:
        place.effect("bars").put("bars", *bars)
        return
    eff = Eff(Duration(known))
    eff.put("bars", *bars)
    place.lasting(eff)


@maps("effect", "deny_opportunity_attack")
def deny_opportunity_attack(node, place):
    if node.record.id not in DIRECTIONS:
        raise Missing("duration:none(no Opportunity Attacks)", "the record does not say how long")
    for_a_while(node, place, ".chasing")


@maps("effect", "prevent_hit_point_regain")
def prevent_hit_point_regain(node, place):
    from kinds.effect_apply_condition import own_duration
    eff = own_duration(node["expiresAt"])
    eff.put("bars", ".healing")
    place.lasting(eff)


@maps("effect", "suppress_condition_self_end")
def suppress_condition_self_end(node, place):
    node.want("condition", "prone")
    place.effect("no standing up").put("bars", ".standing")


@maps("effect", "maximize_healing_received")
def maximize_healing_received(node, place):
    place.effect("healing").once("healMost", "1")


# ---------------------------------------------------------------- away

@maps("effect", "transport_exile")
def transport_exile(node, place):
    """The bearer is away as long as the effect lasts, and comes back by itself."""
    node.want("destination", "demiplane")
    rule = place.rule
    eff = place.effect("away")
    eff.more["away"] = "true"
    if "afterFullDuration" not in node:
        return
    after = node["afterFullDuration"]
    after.want("destination", "plane_associated_with_creature_type")
    if rule.duration.expiry != ".startOfSource 10":
        raise Missing("effect:transport_exile(duration)")
    # The end of the full time is a moment of its own: the start of the caster's tenth turn, with one more to wait.
    eff.expiry = ".startOfSource 11"
    gone = Eff(Duration(".never"))
    gone.more["away"] = "true"
    types = ", ".join("." + t for t in after["creatureTypes"])
    place.exile = gone
    rule.exiles = (eff, gone, f"guard := .target [.ofType [{types}]]")


@maps("family", "stone_merge")
def stone_merge(node, rule):
    """Meld into Stone. Inside the stone the caster reaches nobody, and nobody reaches it."""
    record = node.record
    occupancy = node["occupancy"]
    movement = occupancy["movement"]
    leave = movement["voluntaryExit"]
    if leave["cost"].kind != "movement" or leave["cost"]["feet"] != 5 or leave.want("outcome", "spell_ends") is None:
        raise Missing("family:stone_merge(exit)")
    movement.want("otherwise", "cannot_move"), leave["location"]
    occupancy["selfSpellcasting"].want("target", "self")
    for part in (occupancy, node["target"], node["stoneEventResponses"]):
        record.close(part)
    record.ignored["family:stone_merge(the stone)"] = "objects are not part of the model: nothing in a battle of the model damages the stone"
    eff = Eff(rule.duration.need("merged"))
    eff.more["away"] = "true"
    rule.targeting = ".self"
    rule.body.append("{ op := " + rule.apply(eff, "target") + " }")
    rule.derived.append(("stepOut", "ActionSpec", {
        "magic": ".mundane", "requires": "[.hasEffect §0§.id]", "cost": "{ budget := { movement := 1 } }", "targeting": ".self",
        "body": f"[{rule.ending(0)}]"}))


# ---------------------------------------------------------------- the other ones

@maps("effect", "modify_ac_set_floor")
def modify_ac_set_floor(node, place):
    place.effect("floor").more["armorFloor"] = f"some {node['const']}"


@maps("effect", "creature_type_protection")
def creature_type_protection(node, place):
    types = "[" + ", ".join("." + t for t in node["creatureTypes"]) + "]"
    eff = place.effect("protection")
    for p in node["protections"]:
        if p.kind == "attack_rolls_against_target":
            p.want("mode", "disadvantage")
            eff.more["wary"] = f"[([.ofType {types}], {{ dis := 1 }})]"
        elif p.kind == "relevant_effect_protection":
            tags = "[" + ", ".join("." + c for c in p["conditions"]) + "]"
            p.want("possession", "included")
            node.record.ignored["protection:possession"] = "possession is not part of the model"
            for o in p["outcomes"]:
                if o.kind == "new_applications":
                    o.want("result", "prevented")
                    eff.more["wards"] = f"[({tags}, {types})]"
                elif o.kind == "new_saves_against_existing_effects":
                    o.want("mode", "advantage")
                    eff.put("saves", f"{{ against := {tags}, from_ := {types}, modes := {{ adv := 1 }} }}")
                else:
                    raise Missing(f"protection:{o.kind}")
        else:
            raise Missing(f"protection:{p.kind}")


@maps("effect", "spell_created_held_object")
def spell_created_held_object(node, place):
    """Flame Blade. It is in the hand as long as the spell lasts, unless its caster lets go of it."""
    node.want("heldBy", "caster")
    node["disappearsWhen"], node["requirements"]
    node.record.close(node["reEvoke"])
    node.record.cut("letting go of the blade, and evoking it again")


@maps("effect", "end_current_effect")
def end_current_effect(node, place):
    if place.guard != "saved":
        raise Missing("effect:end_current_effect(elsewhere)")
    # Nothing has come of the spell, so there is nothing to end but the Concentration on it.
    place.op(".endConcentration .source") if place.rule.concentration else None


@maps("effect", "force_drop_item")
def force_drop_item(node, place):
    node.record.cut("the weapon that it drops, with which it cannot attack any more")


@maps("effect", "compelled_dash_away_each_turn")
def compelled_dash_away_each_turn(node, place):
    """Its action is the Dash action, and nothing else. The effect takes the action and gives the steps."""
    node.want("action", "dash"), node.want("unavailable", "nowhere_to_move"), node["direction"], node["route"]
    word, record, rule = node["whileCondition"], node.record, place.rule
    eff = place._eff
    if eff is None or eff.lists.get("conditions") != [f".{word}"]:
        raise Missing("effect:compelled_dash_away_each_turn")
    eff.put("bars", ".action")
    eff.bars_with = f"some .{word}"
    record.ignored["compelled_dash.route"] = "the caller moves the creature"
    record.cut("acting while there is nowhere to flee to")
    rule.flight = (eff, word)


@maps("effect", "transform_target")
def transform_target(node, place):
    """Gaseous Form: a shape that is told by what it can and cannot do. Another stat block is another matter."""
    form, record, rule = node["newForm"], node.record, place.rule
    if form.kind != "spell_effect_mist_cloud":
        raise Missing("effect:transform_target", form.kind)
    limits, movement, passive = form["activityLimits"], form["movement"], form["passive"]
    eff = place.effect("form")
    known = {"attack": ".striking", "spellcasting": ".casting"}
    if set(limits["prohibitedActivities"]) - set(known):
        raise Missing("effect:transform_target(limits)")
    eff.put("bars", *[known[a] for a in limits["prohibitedActivities"]])
    movement.want("kind", "replace_all_movement_methods"), movement["hover"]
    eff.speed["only"] = f"some (.{movement['speedKind']}, {movement['feet'] // 5})"
    eff.put("conditionImmunities", *[f".{c}" for c in passive["conditionImmunities"]])
    eff.put("resistances", *[f".{t}" for t in passive["damageResistances"]])
    eff.save_mode(passive["savingThrowAdvantage"], "advantage")
    for part in (limits, form["tableSpatial"]):
        record.close(part)
    form["transformedObjects"]
    record.ignored["transform_target:the cloud"] = "what it can pass through, and what it holds, is for the caller"
    for t in node["revertTriggers"]:
        if t.kind == "zero_hp":
            eff.ends_on.append(".downed")
        elif t.kind == "dismissed_by_target":
            t.want("action", "magic_action")
            rule.derived.append(("reform", "ActionSpec", {
                "magic": ".mundane", "magicAction": "true", "requires": "[.hasEffect §0§.id]", "cost": "{ budget := { actions := 1 } }",
                "targeting": ".self", "body": "[{ op := .endEffect (.kind §0§.id) .target }]"}))
        elif t.kind != "spell_ends":
            raise Missing(f"effect:transform_target({t.kind})")


# ---------------------------------------------------------------- damage that becomes less when it is taken

@maps("effect", "reduce_damage_taken")
def reduce_damage_taken(node, place):
    """An answer to damage of one type, whatever it is from. It takes a number off the whole of it."""
    record, amount = node.record, node["amount"]
    if amount.kind != "fixed":
        raise Missing(f"effect:reduce_damage_taken({amount.kind})")
    expr = amount["expr"]
    dice, sides = expr["dice"], expr["dieSize"]
    adjust = f"{{ op := .adjust .soften (.dice (.flat {dice}) {sides}) }}"
    if getattr(place, "passive", False):
        base = record.base
        place.out.defs.append(where("warms : ReactionSpec", {
            "id": f"⟨{base}⟩", "magic": ".effect", "trigger": ".wouldTake", "role": ".target", "requires": f"[.hasFeature ⟨{base}⟩]",
            "occasions": f"[[.dealt [{damage_type(node['damageType'], place.rule)}]]]", "aim": ".self", "forced": "true", "body": lst([adjust])}))
        place.out.reactions.append("warms")
        place.out.grants.append((f"srd-{record.word}", f"fun c => c.learn ⟨{base}⟩"))
        return
    rule, known = place.rule, DIRECTIONS.get(record.id, {})
    kind = damage_type(node["damageType"], rule)
    eff = place.effect("reduction")
    eff.keep = True
    mark = f"{{ id := {rule.record.base + rule.block + 1} }}"
    once = known.get("once", False)
    rule.derived.append(("softens", "ReactionSpec", {
        "magic": rule.after_magic, "trigger": ".wouldTake", "role": ".target",
        "requires": lst(["§e§"] + ([f".unmarked {mark}"] if once else [])).replace("§e§", ".hasEffect §0§.id"),
        "occasions": f"[[.dealt [{kind}]]]", "aim": ".self", "forced": "true",
        "body": lst(([f"{{ op := .mark {mark} .target }}"] if once else []) + [adjust])}))
