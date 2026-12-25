"""A saving throw with what follows a failure and a success."""
from core import Missing, maps
from kinds.effect_damage import damage_packet
from kinds.operation_zone import usage
from lean import lst
from rule import Duration, Eff, Place


@maps("phase", "save_gate")
def save_gate(node, rule):
    record = node.record
    ability = node["ability"]
    dc = record.map("dc", node["dc"], rule)
    if rule.duration.why == "instantaneous" and all(r.raw["cadence"].endswith("turn") and r.raw["onSuccess"] == "ends_on_target" for r in node.get("repeatSaves", [None][:0])) \
            and "repeatSaves" in node:
        # "A creature Blinded by this spell makes another save at the end of each of its turns, ending the effect on itself on a success": no time ends it.
        rule.duration = Duration(".never", why="instantaneous")
    if rule.reaction:
        targeting = None
        if record.map("attachment", node["attachment"], rule) != ".creatures 1":
            raise Missing("trigger:several targets")
    elif "attachment" in node:
        targeting = record.map("attachment", node["attachment"], rule)
        origin = node.raw["attachment"].get("value", {}).get("origin", {})
        if origin.get("kind") == "on_primary_target":
            targeting = "burst"
    else:
        targeting = ".creatures everybody"  # whoever is in the area of the spell
    decided = settled(node)
    if "saveAppliesIf" in node:
        node.want("saveAppliesIf", "unwilling_target", "unwilling_creature_target")
        record.cut("a willing target, who makes no save")
    cover = "saveCoverBenefit" not in node or node.want("saveCoverBenefit", "denied") != "denied"
    success = node["onSuccess"]
    half = success.kind == "half_damage"
    repeats = node.get("repeatSaves", [])
    [(r["cadence"], r["onSuccess"]) for r in repeats]
    mark = usage(node, rule)
    one = rule.reaction or rule.single or targeting == ".creatures 1"
    failed = Place(rule, "notSaved", half=half, shared=not one)
    record.map("effect", node["onFail"], failed)
    saved = Place(rule, "saved")
    if success.kind not in ("half_damage", "none"):
        record.map("effect", success, saved)
    shared = []
    if failed.packets and not one:
        shared = failed.packets
        if not cover:
            raise Missing("field:save_gate.saveCoverBenefit(shared damage)")
        roll = f"{{ op := .saveDamage .{ability} {dc}{'' if half else ' (half := false)'} }}"
    else:
        roll = f"{{ op := .saveRoll .{ability} {dc}{'' if cover else ' (cover := false)'} }}"
    if half and not failed.packets and not record.missing:
        raise Missing("onSuccess:half_damage(no damage)")
    if not (failed.packets or failed.before or failed._eff or record.missing or rule.single or rule.quiet) and rule.duration.expiry:
        # What the failure brings is nothing that the model sees. That it lasts is.
        failed.effect("nothing that the model sees").keep = True
    lasting = failed._eff
    before, damage, after = failed.close()
    hits = [damage] if damage else []
    body = hits + before + after if lasting and ".damaged" in lasting.ends_on else before + hits + after
    if saved.packets:
        raise Missing("onSuccess:damage")
    b, _, c = saved.close()
    if repeats:
        if lasting is None:
            if not record.missing:
                raise Missing("repeat:nothing to end")
        else:
            for r in repeats:
                if special(r, rule, lasting, ability, dc):
                    continue
                trigger = record.map("repeat", kinded(r), rule)
                if trigger:
                    rule.repeats.append((lasting, trigger, ability, dc, again(r, rule)))
    body += getattr(rule, "with_failure", [])
    if decided:
        if shared or rule.single:
            raise Missing("field:save_gate.autoSuccessIfTarget(shared damage)")
        unless, instead = decided
        roll = roll[:-2] + f", guard := .if_ [{', '.join(unless)}] }}, " + ", ".join(instead)
    if mark and not rule.single:
        roll = f"{{ op := .mark {mark} .target }}, " + roll
    return targeting, shared, [roll] + body + b + c


# What a predicate about the target is: the circumstance, and its opposite.
def about(p):
    if p.kind == "creature_type":
        t = f"(.ofType [.{p['creatureType']}])"
    elif p.kind == "has_condition_immunity":
        t = f"(.immune .{p['condition']})"
    elif p.kind == "does_not_sleep":
        p.record.ignored["predicate:does_not_sleep"] = "the caller says so (`exempt`): no sheet has it"
        return [(".told .exempt", ".untold .exempt")]
    elif p.kind == "challenge_rating_not_equal":
        p.record.ignored["predicate:challenge_rating_not_equal"] = "the caller says so (`exempt`) of every Beast whose Challenge Rating is another one: no sheet has it"
        p["challengeRating"]
        return [(".told .exempt", ".untold .exempt")]
    elif p.kind == "any":
        return [x for q in p["predicates"] for x in about(q)]
    else:
        raise Missing(f"autoSave:{p.kind}")
    return [(f".target {t}", f".notTarget {t}")]


def settled(node):
    """Saves that are decided without a roll. (when it is rolled, what is done if not)"""
    unless, instead = [], []
    for key, made in (("autoSuccessIfTarget", "true"), ("autoFailIfTarget", "false")):
        if key in node:
            for yes, no in about(node[key]):
                unless.append(no)
                instead.append(f"{{ op := .deed (.settle {made}), guard := .if_ [{yes}] }}")
    return (unless, instead) if unless else None


def again(repeat, rule):
    """What another failure brings."""
    if "onFailAgain" not in repeat:
        return []
    fail = repeat["onFailAgain"]
    if fail.kind != "damage":
        raise Missing(f"repeat:onFailAgain({fail.kind})")
    packet = damage_packet(fail, rule)
    if "slot" in packet:
        rule.by_slot = True
    return [f"{{ op := .damage [{packet}], guard := .notSaved }}"]


def kinded(repeat):
    """The word of a repeated save is its cadence."""
    repeat.kind = repeat["cadence"]
    return repeat


def special(repeat, rule, eff, ability, dc):
    """Repeated saves with a rule of their own."""
    record = rule.record
    if "failuresRequired" in repeat:
        return counted(repeat, rule, eff, ability, dc)
    if repeat.get("onFailAgain", None) and repeat["onFailAgain"].kind == "apply_condition":
        return second_stage(repeat, rule, eff, ability, dc)
    extra = {}
    if "onlyWhen" in repeat:
        repeat.want("onlyWhen", "target_lacks_line_of_sight_to_caster")
        # The end of the turn is about the creature itself: whatever it is afraid of is out of its sight.
        extra["occasions"] = "[[.told .fearOutOfSight]]"
    body = [f"{{ op := .saveRoll .{ability} {dc} }}"]
    if repeat.get("rollMode", None):
        repeat.want("rollMode", "advantage")
        # An effect for the length of this one save.
        eager = Eff(Duration(".endOfTurn"))
        eager.save_mode([ability], "advantage")
        k = own_effect(rule, eager, "eager")
        body = [f"{{ op := .applyEffect §{k}§ .target }}", *body, f"{{ op := .endEffect (.kind §{k}§.id) .target }}"]
    elif not extra:
        return False
    trigger = record.map("repeat", kinded(repeat), rule)
    k = rule.number_of(eff)
    rule.derived.append(("special" + str(len(rule.derived)), "ReactionSpec", rule.forced(trigger, k, [*body, rule.ending(k, "saved")], **extra)))
    return True


def own_effect(rule, eff, name):
    rule.effects.append((eff, rule.prefix(name)))
    return len(rule.effects) - 1


def second_stage(repeat, rule, eff, ability, dc):
    """Sleep: "Incapacitated until the end of its next turn, at which point it must repeat the save". A second failure brings the
    other condition for the duration."""
    repeat.want("cadence", "end_of_target_turn"), repeat.want("onSuccess", "ends_on_target")
    k = rule.number_of(eff)
    first = Eff(Duration(".never", concentration=eff.concentration, ends_on=list(eff.ends_on)))
    first.lists["conditions"] = eff.lists.pop("conditions")
    # The condition for the duration comes with the spell, and the first stage keeps it off until it goes. So no answer has to start
    # something that is concentrated on.
    later = "." + repeat["onFailAgain"]["condition"]
    eff.put("conditions", later)
    first.put("conditionImmunities", later)
    first.per_source = True
    a = own_effect(rule, first, "drowsy")
    rule.stages = [a]
    rule.with_failure = [f"{{ op := .applyEffect §{a}§ .target, guard := .notSaved }}"]
    rule.derived.append(("secondSave", "ReactionSpec", {**rule.forced(".turnEnds", k, [
        f"{{ op := .saveRoll .{ability} {dc} }}", rule.ending(a), rule.ending(k, "saved"),
        # "When this condition ends, you remain Prone": an effect of its own.
        *(["{ op := .applyEffect prone .target, guard := .if_ [.target (.has .unconscious)] }"] if later == ".unconscious" else [])]), "requires": f"[.hasEffect §{k}§.id, .hasEffect §{a}§.id]"}))
    return True


def counted(repeat, rule, eff, ability, dc):
    """"Three successes end it. After three failures it lasts": two tallies."""
    repeat.want("cadence", "end_of_target_turn"), repeat.want("onSuccess", "ends_on_target"), repeat.want("onFailureThreshold", "locks_duration")
    good, bad = repeat["successesRequired"], repeat["failuresRequired"]
    k = rule.number_of(eff)
    tallies = []
    for name in ("passed", "failed"):
        t = Eff(Duration(".never"))
        t.keep, t.more["stacks"] = True, "true"
        tallies.append(own_effect(rule, t, name))
    p, f = tallies
    done = f"guard := .target [.bearsTimes §{p}§.id {good}]"
    # Another casting counts from the beginning.
    rule.with_failure = [rule.ending(p, "notSaved"), rule.ending(f, "notSaved")]
    rule.derived.append(("tally", "ReactionSpec", {
        **rule.forced(".turnEnds", k, [
            f"{{ op := .saveRoll .{ability} {dc} }}", f"{{ op := .applyEffect §{p}§ .target, guard := .saved }}",
            f"{{ op := .applyEffect §{f}§ .target, guard := .notSaved }}", f"{{ op := .endEffect (.kind §{k}§.id) .target, {done} }}"]),
        # Nothing more is rolled when three of a kind are there.
        "requires": f"[.hasEffect §{k}§.id, .unlike (.bearsTimes §{f}§.id {bad})]"}))
    return True
