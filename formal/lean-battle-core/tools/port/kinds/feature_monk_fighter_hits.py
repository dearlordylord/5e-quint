"""Answers to one's own hit of the Monk and the Fighter: Stunning Strike, Tactical Master."""
from core import Missing, maps
from kinds.answers import answer
from kinds.uses_use_count import number
from lean import lst, where


@maps("feature", "stunning_strike")
def stunning_strike(node, out):
    record, base = out.record, out.record.base
    fail, success, t = node["onFail"], node["onSuccess"], node["trigger"]
    node.want("optional", True), t.want("on", "attack_hit")
    if t.kind != "attack_outcome" or node["usageLimit"].kind != "once_per_turn":
        raise Missing("stunning_strike:when")
    fail.want("condition", "stunned"), fail.want("expires", "start_of_source_next_turn")
    roll, speed = success["attackRoll"], success["speed"]
    roll.want("appliesTo", "next_attack_roll_against_target_before_expiration"), roll.want("mode", "advantage")
    speed.want("expires", "start_of_source_next_turn")
    if (fail.kind, speed.kind) != ("apply_condition", "halve"):
        raise Missing("stunning_strike:effects")
    occasions = []
    for one in t["filter"]["anyOf"]:
        one.want("target", "creature")
        if "attackSource" in one:
            one.want("attackSource", "unarmed_strike")
            occasions.append("[.withTag .unarmed]")
            continue
        one.want("weaponUsage", "melee")
        if one["weaponCategory"] == "simple":
            occasions.append("[.weapon, .withoutTag .ranged, .withTag .simple]")
        elif one["weaponProperties"] == ["light"]:
            # A Light weapon is a Simple or a Martial one, and the Simple ones are there already.
            occasions.append("[.weapon, .withoutTag .ranged, .withTag .light]")
        else:
            raise Missing("stunning_strike:weapon")
    record.cut("the attacks of a stat block, which do not say whether they are Monk weapons")
    for k, (name, fields) in enumerate((("stunned", {"conditions": "[.stunned]"}), ("halved", {"speed": "{ halved := true }"}),
                                        ("open_", {"contribution": "{ defenseModes := { adv := 1 } }", "endsOn": "[.attacked]"}))):
        out.defs.append(where(f"{name} : EffectKind", {"id": f"⟨{base + k}⟩", "expiry": ".startOfSource 1", **fields}))
        out.effects.append(name)
        out.effect_names[str(base + k)] = ["stunning-strike"]
    pool, n = node["spends"]["resourceUnitId"], node["spends"]["amount"]
    term = f"⟨{record.ids[pool][0]}⟩"
    # SRD "Monk's Focus": the DC of all its features is 8 + Wisdom modifier + Proficiency Bonus.
    answer(out, 0, "strike", ".attackHit", ".source", [
        f"{{ op := .saveRoll .{node['savingThrow']['ability']} (.ability .wis) }}", "{ op := .applyEffect stunned .target, guard := .notSaved }",
        "{ op := .applyEffect halved .target, guard := .saved }", "{ op := .applyEffect open_ .target, guard := .saved }"],
        f"{{ resource := some ({term}, {n}), marks := [{{ id := {base} }}] }}", [f".hasFeature ⟨{base}⟩"], lst(occasions), aim=".target")
    cap = type(node)(record.library[pool]["mechanics"]["resource"]["cap"], "", record)
    out.grants.append((f"srd-{record.word}", f"fun c => sharing ⟨{base}⟩ {term} ({number(cap)}) c"))


@maps("feature", "weapon_mastery_property_replacement")
def tactical_master(node, out):
    """"You can replace that property with the Push, Sap, or Slow property for that attack": the choice is made when the attack
    has hit, because each of the three does something after a hit only. Whoever has the property can use it."""
    record, base = out.record, out.record.base
    new, t = node["replacement"], node["trigger"]
    new.want("timing", "for_that_attack"), t.want("on", "attack_made")
    if t.kind != "attack_outcome":
        raise Missing(f"trigger:{t.kind}")
    for one in t["filter"]["anyOf"]:
        one.want("attackSource", "weapon"), one.want("weaponMastery", "usable")
    every = ["cleave", "graze", "nick", "push", "sap", "slow", "topple", "vex"]
    can = {m: f"⟨{record.ids[f'mastery_{m}'][0]}⟩" for m in every}
    can["nick"] = "AttackAction.nick"
    learned = f"c.learn ⟨{base}⟩"
    for i, x in enumerate(new["chooseOne"]):
        if x not in ("push", "sap", "slow"):
            raise Missing(f"mastery:{x}")
        learned = f"({learned}).learn {can[x]}"
        out.defs.append(f"/-- The property {x} instead of property `m`, by whoever has the feature `f` for it. -/\n" + where(
            f"{x} (k m : Nat) (f : Feature) : ReactionSpec", {
                "id": f"⟨{base + 10 * i} + k⟩", "magic": ".mundane", "trigger": ".attackHit", "role": ".source",
                "requires": f"[.hasFeature ⟨{base}⟩, .hasFeature f]", "occasions": "[[.weapon, .withTag (.mastery m)]]", "aim": ".target",
                "alters": f"[.remaster {record.ids[f'mastery_{x}'][0]}]", "body": "[]"}))
        for k, m in enumerate(every):
            if m != x:
                out.reactions.append(f"({x} {k} {record.ids[f'mastery_{m}'][0]} {can[m]})")
                out.verbs.append((f"srd-{record.word}/{m}-{x}", "reaction", base + 10 * i + k))
    record.ignored["mastery:push"] = "places are not part of the model: the caller moves the creature that is pushed"
    # The features of the three only count for a weapon that has the property for this attack.
    out.grants.append((f"srd-{record.word}", f"fun c => {learned}"))
