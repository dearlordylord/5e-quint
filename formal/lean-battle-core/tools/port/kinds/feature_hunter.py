"""Answers to one's own attack that are no `on_hit_trigger` in the content: Graze, Hunter's Prey, Cunning Strike."""
from core import Missing, maps
from kinds.answers import answer
from kinds.casting_after_hit import lean, occasions
from rule import Duration, Eff


@maps("feature", "weapon_attack_miss_damage")
def graze(node, out):
    e, base = node["effect"], out.record.base
    node.want("optional", True), e.want("increaseLimit", "attack_ability_modifier_only")
    if (e.kind, node["trigger"].kind) != ("deal_weapon_damage", "attack_outcome") or e["amount"].kind != "attack_ability_modifier" or e["damageType"].kind != "weapon_damage_type":
        raise Missing("miss:damage")
    trigger = node["trigger"]
    trigger.want("on", "attack_missed")
    for one in trigger["filter"]["anyOf"]:
        one.want("attackSource", "weapon"), one.want("target", "creature")
    answer(out, 0, "graze", ".attackMissed", ".source",
           ["{ op := .damage [{ dice := .dice (.flat 0) 1, bonus := .weaponModifier, type := .weapon }] }"], None,
           [f".hasFeature ⟨{base}⟩"], f"[[.weapon, .withTag (.mastery {base})]]", aim=".target")
    out.grants.append((f"srd-{out.record.word}", f"fun c => c.learn ⟨{base}⟩"))


@maps("feature", "hunters_prey")
def hunters_prey(node, out):
    record, base = out.record, out.record.base
    node["choice"].want("kind", "choose_one"), node["choice"]["replaceOn"]
    for k, o in enumerate(node["options"]):
        ident = base + 20 * k
        own = [f".hasFeature ⟨{ident}⟩"]
        if o["usageLimit"].kind != "once_per_turn":
            raise Missing("rider:usageLimit")
        when = lean(occasions(o["trigger"])) if o["trigger"].raw["on"] == "attack_hit" else None
        if o["id"] == "colossus_slayer":
            d = o["damage"]
            if d.kind != "add_attack_damage_dice":
                raise Missing("hunters_prey:damage")
            d.want("damageType", "same_as_attack"), o.want("targetPredicate", "missing_any_hit_points")
            packet = f"{{ dice := .dice (.flat {d['dice']['dice']}) {d['dice']['dieSize']}, type := .weapon }}"
            answer(out, 20 * k, "slayer", ".attackHit", ".source", [], f"{{ marks := [{{ id := {ident} }}] }}", own, when, aim=".target",
                   targetRequires="[.hurt]", alters=f"[.addPackets [{packet}]]")
        elif o["id"] == "horde_breaker":
            f, t = o["followUpAttack"], o["trigger"]
            if (f.kind, t.kind) != ("follow_up_attack", "attack_outcome"):
                raise Missing("hunters_prey:follow up")
            f.want("attackRange", "any"), f.want("damageAbilityModifier", "added"), f.want("weapon", "same_weapon"), t.want("on", "attack_made")
            target = f["target"]
            if target.kind != "different_creature_near_first_target":
                raise Missing("hunters_prey:target")
            target.want("alsoWithin", "weapon_range"), target.want("notAttackedThisTurn", True), target.want("withinFeetOfFirstTarget", 5)
            for one in t["filter"]["anyOf"]:
                one.want("attackSource", "weapon"), one.want("turn", "your_turn")
            record.ignored["follow_up_attack.target"] = "geometry and not-attacked-this-turn are caller eligibility facts; the model validates selected count, identities and life"
            out.words.append(("near-horde-breaker", f".inside ⟨{base + 90}⟩"))
            for j, (name, trigger) in enumerate((("horde", ".struck"), ("hordeAfterMiss", ".attackMissed"))):
                answer(out, 20 * k + j, name, trigger, ".source", [], f"{{ budget := {{ extras := 1 }}, marks := [{{ id := {ident} }}] }}",
                       own + [".ownTurn"], "[[.weapon]]", aim=f".each (.told (.inside ⟨{base + 90}⟩))", most="some 1", body_term="followUp",
                       responseTargeting="some { targeting := .creatures 1 (others := true), except := [.target] }")
        else:
            raise Missing(f"hunters_prey:{o['id']}")
        out.grants.append((f"srd-{record.word}/{o['id'].replace('_', '-')}", f"fun c => c.learn ⟨{ident}⟩"))


@maps("feature", "marked_damage_secondary_target")
def second_mark(node, out):
    """Superior Hunter's Prey: the dice of Hunter's Mark for a second creature."""
    record, base = out.record, out.record.base
    spell = record.library[node["spellId"]]
    if node["damage"].kind != "marked_spell_extra_damage" or node["trigger"].kind != "deal_damage_to_creature_marked_by_your_spell" \
            or node["usageLimit"].kind != "once_per_turn" or node["spellId"] != "hunters_mark":
        raise Missing("hit:marked damage")
    node.want("optional", True)
    [node["target"][k] for k in ("kind", "withinFeetOfOriginalTarget")]
    record.ignored["secondary target"] = "which creatures are near and seen is a caller fact"
    mark = record.ids["hunters_mark"][0]
    out.imports.add("Dnd.Content.HuntersMark")
    out.words.append(("near-marked", f".inside ⟨{base + 90}⟩"))
    answer(out, 0, "second", ".damaged", ".source", ["{ op := .damage HuntersMark.effect.markRiders }"],
           f"{{ budget := {{ extras := 1 }}, marks := [{{ id := {base} }}] }}", [f".hasFeature ⟨{base}⟩"], aim=f".each (.told (.inside ⟨{base + 90}⟩))",
           most="some 1", targetRequires=f"[.hasEffect HuntersMark.effect.id]", mine="some HuntersMark.effect.id")
    out.grants.append((f"srd-{record.word}", f"fun c => c.learn ⟨{base}⟩"))


@maps("feature", "cunning_strike")
def cunning_strike(node, out):
    """Sneak Attack with one die less, and something else instead. The choice takes the place of the Sneak Attack."""
    record, base = out.record, out.record.base
    if node["trigger"].kind != "deal_sneak_attack_damage" or node["trigger"]["sourceUnitId"] != "rogue_sneak_attack":
        raise Missing("trigger:cunning strike")
    dc = node["effectSaveDc"]
    if dc.kind != "class_feature_ability_save_dc" or dc["base"] != 8:
        raise Missing("dc:cunning strike")
    node["choice"].want("kind", "choose_one"), node["choice"].want("maxOptions", 1)
    sneak = record.ids["rogue_sneak_attack"][0]
    out.imports.add("Dnd.Content.RogueSneakAttack")
    for k, o in enumerate(node["options"]):
        cost = o["cost"]
        cost.want("kind", "sneak_attack_damage_dice"), cost.want("dice", 1), cost.want("dieSize", 6)
        if o["id"] == "withdraw":
            record.cut("Cunning Strike, Withdraw: moving half the Speed at once")
            record.close(o)
            continue
        save, fail, more = o["save"]["ability"], o["onFail"], {}
        if fail.kind != "apply_condition":
            raise Missing(f"cunning strike:{fail.kind}")
        effect = "prone"
        if "target" in o:
            more["targetRequires"] = f"[.sizeUpTo .{o['target']['maxSize']}]"
        if "requires" in o:
            record.close(o["requires"])
            record.ignored["cunning_strike.equipment"] = "the sheet says who has the kit"
        if "duration" in fail:
            fail["duration"].want("unit", "minute"), fail["duration"].want("amount", 1)
            again = fail["repeatSave"]
            again.want("cadence", "end_of_target_turn"), again.want("onSuccess", "end_condition")
            effect = "effect"
            out.defs.append(f"def effect : EffectKind where\n  id := ⟨{base}⟩\n  conditions := [.{fail['condition']}]\n  expiry := .startOfSource 10")
            out.effects.append("effect")
            out.effect_names[str(base)] = ["cunning-strike"]
            answer(out, 10, "repeatSave", ".turnEnds", ".target",
                   [f"{{ op := .saveRoll .{save} (.ability .{dc['ability']}) }}", "{ op := .endEffect (.kind effect.id) .target, guard := .saved }"], None,
                   ["{0}".format(".hasEffect effect.id")], onBehalf="some effect.id", forced="true")
            out.verbs.pop()
        elif fail["condition"] != "prone":
            raise Missing("cunning strike:condition")
        out.defs.append(f"/-- Cunning Strike, {o['id']}. -/\ndef {o['id']} : ReactionSpec :=\n  {{ RogueSneakAttack.reaction with\n    id := ⟨{base + k}⟩\n"
                        f"    requires := [.hasFeature ⟨{sneak}⟩, .hasFeature ⟨{base}⟩]\n"
                        + "".join(f"    {a} := {b}\n" for a, b in more.items())
                        + "    alters := [.addPackets [{ dice := .byLevel fewer, type := .weapon }]]\n"
                        f"    body := [{{ op := .saveRoll .{save} (.ability .{dc['ability']}) }}, {{ op := .applyEffect {effect} .target, guard := .notSaved }}] }}")
        out.reactions.append(o["id"])
        out.verbs.append((f"srd-{record.word}/{o['id']}", "reaction", base + k))
    out.defs.insert(0, "/-- The dice of a Sneak Attack, one less. -/\ndef fewer : List (Nat × Nat × Nat) :=\n  (List.range 10).map fun n => (2 * n + 1, n, 6)")
    out.grants.append((f"srd-{record.word}", f"fun c => c.learn ⟨{base}⟩"))


@maps("feature", "cunning_strike_option_grant")
def supreme_sneak(node, out):
    if node["option"]["effect"].kind != "suppress_attack_end_of_invisible_condition":
        raise Missing("cunning strike:option")
    node["option"]["cost"]
    out.record.close(node["option"])
    node["sourceUnitId"]
    out.record.outside = "Hide is not in the model, so there is no Invisible condition from it"
