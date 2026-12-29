"""A creature that an item or a spell brings: the sheet of its stat block, which acts right after whoever has brought it."""
from core import Missing, Record, maps
from lean import camel
from module import Module
from rule import Duration, Eff


def usable(record, rid):
    """Has that record a translation?"""
    other = Record(record.library[rid], record.ids, record.ignore_list, record.library)
    other.map("record", other.node, Module(other))
    other.audit()
    return not (other.missing or other.outside)


def bring(rule, stat_block, own=True):
    """`Op.summon` with that stat block. `own`: whoever has brought it can send it away with a Bonus Action."""
    record = rule.record
    if stat_block not in record.library:
        raise Missing(f"spawned:{stat_block}", "no such record")
    if not usable(record, stat_block):
        raise Missing(f"other record:{stat_block}", "the creature has no translation")
    bond = Eff(Duration(".never"))
    bond.keep = True
    bond.stays = not own
    k = len(rule.effects)
    rule.effects.append((bond, rule.prefix("effect" if k == 0 else f"effect{k + 1}")))
    rule.modules.add(f"Dnd.Content.{camel(stat_block)}")
    return f".summon Dnd.Content.{camel(stat_block)}.creature §{k}§"


@maps("feature", "spawned_creature")
def item(node, out):
    record = node.record
    node.kind = "activation"
    node.spawns = True
    record.map("feature", node, out)


@maps("family", "spawned_creature")
def spawned(node, rule):
    record, creature, control, end = node.record, node["creature"], node["control"], node["dismissal"]
    if creature.kind != "catalog_ref":
        raise Missing(f"spawned:{creature.kind}", "a stat block of its own, with numbers of the caster")
    if (control["turnOrder"], control["initiative"], control["commandCost"].kind) != ("immediately_after_caster", "shared_with_caster", "no_action_required"):
        raise Missing("spawned:control")
    control["commandRangeFeet"], control["defaultBehavior"], creature["displayName"], node["range"]
    record.close(node["range"])
    record.ignored["spawned.control"] = "whoever plays the one who has brought it plays it, too. Range is a caller fact"
    end.want("onZeroHp", "disappears"), end.want("onSpellEnd", "disappears"), end.want("manualDismiss", "bonus_action")
    if set(end.raw) != {"onZeroHp", "onSpellEnd", "manualDismiss"} or rule.concentration or rule.duration.expiry != ".startOfSource 600":
        raise Missing("spawned:dismissal")
    record.ignored["duration"] = "an hour is longer than any battle, and a creature at 0 Hit Points is as good as gone"
    rule.targeting = ".self"
    rule.body.append("{ op := " + bring(rule, "stat_block_" + creature["monsterId"]) + " }")


def aftermath(mechanics, rule):
    """Finger of Death: whoever it kills rises as a zombie. Each one is paid with a use that nothing else takes, one for each slot
    that the spell can be cast with, because nobody brings creatures for nothing."""
    record = rule.record
    [after] = mechanics["deathAftermath"]
    if after.kind != "reanimate_creature_killed_by_spell" or rule.targeting != ".creatures 1" or not rule.body:
        raise Missing(f"aftermath:{after.kind}")
    after.want("control", "caster_verbal_orders"), after.want("timing", "start_of_caster_next_turn")
    rising = Eff(Duration(".never"))
    rising.keep = True
    k = len(rule.effects)
    rule.effects.append((rising, "rising"))
    rule.body.append(f"{{ op := .applyEffect §{k}§ .source, guard := .target [.dead, .ofType [.{after['creatureType']}]] }}")
    brings = bring(rule, after["statBlockId"], own=False)
    pool = f"⟨{record.base}⟩"
    # A character of level 20 has two slots of level 7 and one each of level 8 and 9.
    rule.spare = (pool, 4)
    rule.derived.append(("rises", "ReactionSpec", {
        "magic": ".effect", "trigger": ".turnStarts", "role": ".target", "requires": f"[.hasEffect §{k}§.id]", "aim": ".self",
        "compulsory": "true", "cost": f"{{ resource := some ({pool}, 1) }}",
        "body": f"[{{ op := {brings} }}, {{ op := .endEffect (.kind §{k}§.id) .source }}]"}))


@maps("feature", "druid_wild_companion_spell_cast")
def wild_companion(node, out):
    """Find Familiar as a Magic action. The SRD text of the spell: "A familiar can't attack", "You can't have more than one familiar".
    It rolls its own Initiative; here it acts right after the Druid, which is one of the rolls that there can be."""
    from lean import where
    record, base = out.record, out.record.base
    cost, end = node["activationCost"], node["familiarDismissal"]
    if (cost.kind, cost["action"], end.kind) != ("standard_action", "magic", "caster_finishes_long_rest") or node["spellId"] != "find_familiar":
        raise Missing("familiar:shape")
    record.close(node["componentOverride"])
    record.ignored["componentOverride"] = "components are not tracked"
    kind = node["spellModeOverride"]
    if kind.kind != "fixed_creature_type_mode_option" or kind["optionId"] != "fey":
        raise Missing("familiar:type")
    forms = record.library["find_familiar"]["mechanics"]["creature"]["normalForms"]
    for what in ("another form of the familiar, or a second one after the first is gone", "sending it away for a while, its senses and touch spells through it",
                 "another place in the order of turns", "a slot of level 2 or higher"):
        record.cut(what)
    pools = []
    for o in node["spendOptions"]:
        if o.kind == "spell_slot":
            pools.append(("slot", ".spellSlot 1"))
        elif o.kind == "one_class_feature_use":
            pools.append(("wild-shape", f"⟨{record.ids[o['resourceUnitId']][0]}⟩"))
        else:
            raise Missing(f"familiar:{o.kind}")
    out.defs += [
        where("bond : EffectKind", {"id": f"⟨{base}⟩", "expiry": ".never", "bars": "[.striking]"}),
        "/-- The Druid has had its familiar. -/\n" + where("had : EffectKind", {"id": f"⟨{base + 1}⟩", "expiry": ".never"}),
        where("action (n : Nat) (form : Creature) (pool : Resource) : ActionSpec", {
            "id": f"⟨{base} + n⟩", "magic": ".mundane", "magicAction": "true", "requires": f"[.hasFeature ⟨{base}⟩, .lacksEffect had.id]",
            "cost": "{ budget := { actions := 1 }, resource := some (pool, 1) }", "targeting": ".self",
            "body": "[{ op := .summon { form with type := .fey } bond }, { op := .applyEffect had .source }]"})]
    out.effects += ["bond", "had"]
    out.effect_names.update({str(base): [], str(base + 1): []})
    n = 0
    for form in forms:
        if record.library[form["statBlockId"]]["statBlock"].get("resources"):
            record.cut(f"the form {form['formId']}: nobody brings a creature with uses of its own")
            continue
        if not usable(record, form["statBlockId"]):
            record.cut(f"the form {form['formId']}, which has no translation")
            continue
        out.imports.add(f"Dnd.Content.{camel(form['statBlockId'])}")
        for word, pool in pools:
            out.actions.append(f"action {n} {camel(form['statBlockId'])}.creature ({pool})")
            out.verbs.append((f"srd-{record.word}/{form['formId']}/{word}", "action", base + n))
            n += 1
    shape = record.library["druid_wild_shape"]["mechanics"]["resource"]["cap"]
    out.grants.append((f"srd-{record.word}", f"fun c => (c.learn ⟨{base}⟩ (some (.spellSlot 1, 1)))"))
    from kinds.feature_exchange import Plain
    from kinds.uses_use_count import number
    out.grants[-1] = (out.grants[-1][0], f"fun c => sharing ⟨{base}⟩ ⟨{record.ids['druid_wild_shape'][0]}⟩ ({number(Plain(shape))}) (c.learn ⟨{base}⟩ (some (.spellSlot 1, 1)))")
