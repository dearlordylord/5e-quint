"""Features that change a roll of one's own after it is seen."""
from core import Missing, maps
from kinds.answers import CHECKS, answer, dice, own_roll
from kinds.uses_use_count import number
from rule import Rule


def pool(node, out):
    """Uses of its own: (price, uses for the grant)."""
    if node["resource"].kind != "use_count":
        raise Missing(f"uses:{node['resource'].kind}")
    base = out.record.base
    return f"{{ resource := some (⟨{base}⟩, 1) }}", f"(some (⟨{base}⟩, {number(node['resource']['cap'])}))"


def grant(out, uses="none"):
    out.grants.append((f"srd-{out.record.word}", f"fun c => c.learn ⟨{out.record.base}⟩ {uses}"))


@maps("feature", "failed_saving_throw_reroll")
def failed_saving_throw_reroll(node, out):
    """Indomitable."""
    reroll, more = node["reroll"], "[]"
    reroll.want("mustUseNewRoll", True)
    if "bonus" in reroll:
        if reroll["bonus"].kind != "class_level":
            raise Missing(f"reroll:{reroll['bonus'].kind}")
        reroll["bonus"]["className"]
        more = "[.level]"
    if node["trigger"].kind != "failed_saving_throw":
        raise Missing(f"trigger:{node['trigger'].kind}")
    price, uses = pool(node, out)
    own_roll(out, [f"{{ op := .reroll {more} }}"], price, [f".hasFeature ⟨{out.record.base}⟩"], attacks=False)
    grant(out, uses)


@maps("feature", "failed_saving_throw_reaction_reroll")
def countercharm(node, out):
    """Countercharm."""
    reroll, trigger, base = node["reroll"], node["trigger"], out.record.base
    reroll.want("mustUseNewRoll", True), reroll.want("rollMode", "advantage")
    if node["activationCost"].kind != "reaction" or trigger.kind != "creature_fails_saving_throw":
        raise Missing(f"trigger:{trigger.kind}")
    trigger.want("creatures", "self_or_creature_within_range"), trigger["rangeFeet"]
    out.record.ignored["trigger.rangeFeet"] = "distance is a caller fact (`no-<reaction>`)"
    against = "[" + ", ".join(f".{t}" for t in trigger["againstEffectApplyingAnyOf"]) + "]"
    answer(out, 0, "reaction", ".saveFailed", ".anyone", ["{ op := .recast }"], "{ budget := { reactions := 1 } }",
           [f".hasFeature ⟨{base}⟩"], against=against)
    grant(out)


@maps("feature", "d20_test_natural_one_reroll")
def natural_one(node, out):
    """Luck of a Halfling. It is a choice, so it is asked where the 1 has failed."""
    node.want("optional", True)
    if node["reroll"].kind != "reroll_triggering_d20" or node["reroll"]["use"] != "new_roll" or \
            node["trigger"].kind != "d20_test_roll_is" or node["trigger"]["dieFace"] != 1:
        raise Missing("reroll:other")
    own_roll(out, ["{ op := .reroll }"], None, [f".hasFeature ⟨{out.record.base}⟩"], occasions="[[.face 1]]")
    out.record.cut(CHECKS)
    out.record.cut("a save that succeeds with a 1 on the d20")
    grant(out)


@maps("feature", "d20_test_feature_die")
def feature_die(node, out):
    """Dark One's Own Luck."""
    node.want("refundSpendOnStillFailed", False)
    if node["bonus"].kind != "dice" or node["spends"].kind != "own_use":
        raise Missing("roll:feature die")
    tests = node["trigger"]["tests"]
    if node["trigger"].kind != "d20_test" or sorted(tests) != ["ability_check", "saving_throw"]:
        raise Missing(f"trigger:{node['trigger'].kind}")
    node["spends"]["resetCadence"]
    out.record.ignored["resetCadence"] = "rests and dawns are outside of a battle"
    out.record.close(node["spends"]["resetCadence"])
    price, uses = pool(node["spends"], out)
    own_roll(out, [f"{{ op := .adjust .raise {dice(node['bonus']['expr'])} }}"], price, [f".hasFeature ⟨{out.record.base}⟩"], attacks=False)
    out.record.cut(CHECKS)
    grant(out, uses)


@maps("feature", "triggered_replacement")
def replacement(node, out):
    """"You can drop to 1 Hit Point instead", "you can hit instead"."""
    node.want("optional", True)
    base, trigger = out.record.base, node["trigger"]
    own = [f".hasFeature ⟨{base}⟩"]
    cadence, effect = node["resetCadence"].kind, node["effect"]
    if (trigger.kind, effect.kind, cadence) == ("reduced_to_0_hp_not_killed_outright", "prevent_drop_to_0_hp", "long_rest"):
        effect.want("replacementHp", 1)
        answer(out, 0, "endures", ".wouldDrop", ".target", [], f"{{ resource := some (⟨{base}⟩, 1) }}", own, "[[.notOutright]]", alters="[.spare]")
        grant(out, f"(some (⟨{base}⟩, 1))")
    elif (trigger.kind, effect.kind, cadence) == ("attack_outcome", "replace_miss_with_hit", "start_of_next_turn"):
        trigger.want("on", "attack_missed")
        answer(out, 0, "hits", ".attackMissed", ".source", [], f"{{ marks := [{{ id := {base}, scope := .round }}] }}", own, alters="[.hit]")
        grant(out)
    else:
        raise Missing(f"feature:triggered_replacement({trigger.kind}, {effect.kind})")


@maps("feature", "enemy_zero_hit_point_temporary_hit_points")
def blessing(node, out):
    """Dark One's Blessing. That somebody else has done it within 10 feet of the Warlock is a caller fact."""
    amount, trigger = node["amount"], node["trigger"]
    if amount.kind != "ability_modifier_plus_class_level" or trigger.kind != "enemy_reduced_to_zero_hit_points":
        raise Missing("tempHp:other")
    trigger.want("bySelf", True), trigger["byOtherWithinFeet"]
    base = out.record.base
    out.record.ignored["trigger.byOtherWithinFeet"] = "distance is a caller fact (`near-dark-one`, said of the one who has brought the enemy down)"
    body = [f"{{ op := .gainTempHp (.dice (.flat 0) 1) [.ability .{amount['ability']}, .level] {amount['minimum']} }}"]
    for k, (name, role, occasion) in enumerate((("own", ".source", None), ("others", ".other", f"[[.told (.inside ⟨{base}⟩)]]"))):
        answer(out, k, name, ".dropped", role, body, None, [f".hasFeature ⟨{base}⟩"], occasion, forced="true", foe="true")
    out.verbs = [v for v in out.verbs if v[1] != "reaction"]
    out.words.append(("near-dark-one", f".inside ⟨{base}⟩"))
    grant(out)


@maps("feature", "rest_triggered_heroic_inspiration")
def rested(node, out):
    """A Human starts the day with Heroic Inspiration."""
    if node["grant"].kind != "heroic_inspiration" or node["trigger"].kind != "finish_rest":
        raise Missing("inspiration:other")
    node["trigger"]["rest"]
    inspiration(out, f"{{ resource := some (⟨{out.record.base}⟩, 1) }}")
    grant(out, f"(some (⟨{out.record.base}⟩, 1))")


@maps("feature", "combat_turn_start_heroic_inspiration")
def every_turn(node, out):
    """A Champion has it again at the start of each of its turns. So it is spent until then, and on the sheet it is
    spent until the first one. Nobody has two: what a Human has from its rest is dropped."""
    t = node["trigger"]
    if node["grant"].kind != "heroic_inspiration" or t.kind != "start_turn":
        raise Missing("inspiration:other")
    t.want("encounter", "combat"), t.want("requiresMissingHeroicInspiration", True)
    base, human = out.record.base, out.record.ids["species_human_resourceful"][0]
    mark = f"{{ id := {base}, scope := .round }}"
    inspiration(out, f"{{ marks := [{mark}] }}")
    out.grants.append((f"srd-{out.record.word}", f"fun c => {{ c.learn ⟨{base}⟩ with marks := {mark} :: c.marks, resources := c.resources.filter (·.1 != ⟨{human}⟩) }}"))


def inspiration(out, price):
    own_roll(out, ["{ op := .reroll }"], price, [f".hasFeature ⟨{out.record.base}⟩"])
    out.record.cut("Heroic Inspiration for a die of damage or healing, an ability check, or a roll that has not failed")


@maps("feature", "save_damage_replacement")
def evasion(node, out):
    r, t = node["replacement"], node["trigger"]
    r.want("onFail", "half_damage"), r.want("onSuccess", "no_damage"), t.want("successDamage", "half_damage")
    if t.kind != "saving_throw_damage":
        raise Missing(f"trigger:{t.kind}")
    for s in node["suppressedBy"]:
        if s.kind != "condition" or s["condition"] != "incapacitated":
            raise Missing(f"suppressedBy:{s.kind}")
    always(out, f"evades := {{ PerAbility.all 0 with {t['ability']} := 1 }}")


@maps("feature", "potent_cantrip")
def potent_cantrip(node, out):
    node.want("additionalEffect", "none")
    if node["damage"].kind != "half_spell_damage_if_any":
        raise Missing("potent:damage")
    if sorted((t["on"], t["filter"]["spellLevel"], t["filter"]["target"], t.kind) for t in node["triggers"]) != [
            ("attack_missed", 0, "creature", "spell_outcome"), ("saving_throw_succeeded", 0, "creature", "spell_outcome")]:
        raise Missing("potent:triggers")
    always(out, "potent := 1")


def always(out, contribution):
    base = out.record.base
    out.passives.append(f"{{ feature := ⟨{base}⟩, contribution := {{ {contribution} }} }}")
    grant(out)


@maps("feature", "failed_ability_check_resource_boost")
def tactical_mind(node, out):
    """"If the check still fails, this use of Second Wind isn't expended": the use goes when the check is made."""
    record, base = out.record, out.record.base
    node.want("refundSpendOnStillFailed", True)
    if node["bonus"].kind != "dice" or node["trigger"].kind != "failed_ability_check":
        raise Missing("check:boost")
    pool = node["spends"]["resourceUnitId"]
    term = f"⟨{record.ids[pool][0]}⟩"
    answer(out, 0, "mind", ".checkFailed", ".target", [f"{{ op := .adjust .raise {dice(node['bonus']['expr'])} }}",
           f"{{ op := .exchange {term} 1 ⟨{base}⟩ 0 none, guard := .saved }}"], None, [f".hasFeature ⟨{base}⟩", f".hasUses {term} 1"])
    grant(out)


@maps("feature", "d20_test_die_minimum")
def reliable_talent(node, out):
    record, base = out.record, out.record.base
    node.want("optional", True)
    if node["appliesTo"].kind != "ability_check_using_own_proficiency":
        raise Missing("check:minimum")
    record.cut("leaving a lower roll as it is")
    out.passives.append(f"{{ feature := ⟨{base}⟩, checks := [{{ proficient := true, least := {node['minimumDieFace']} }}] }}")
    grant(out)


@maps("feature", "remarkable_athlete")
def remarkable_athlete(node, out):
    record, base = out.record, out.record.base
    check, start, move = node["abilityCheck"], node["initiative"], node["criticalHitMovement"]
    if (check.kind, check["ability"], check["skill"], start.kind) != ("roll_advantage", "str", "athletics", "roll_advantage"):
        raise Missing("remarkable_athlete:shape")
    start["roll"]
    record.ignored["roll:initiative"] = "the caller gives the order of turns"
    record.close(move)
    record.cut("moving half its Speed after a Critical Hit")
    out.passives.append(f"{{ feature := ⟨{base}⟩, checks := [{{ skills := [.{check['skill']}], modes := {{ adv := 1 }} }}] }}")
    grant(out)
