"""Something that follows a hit: a choice of the attacker, or a consequence."""
from core import Missing, maps
from kinds.casting_after_hit import lean, occasions
from lean import lst, where


@maps("feature", "on_hit_trigger")
def on_hit_trigger(node, out):
    record = node.record
    if "prerequisite" in node:
        return frenzy(node, out)
    effect = node["effect"]
    trigger = node["trigger"]
    occasion = occasions(trigger)
    if "eligibility" in node:
        node.want("eligibility", "advantage_or_non_incapacitated_ally_within_5ft_of_target_without_disadvantage")
        occasion = [w + o for o in occasion for w in ([".advantage"], [".told .allyNear", ".noDisadvantage"])]
    optional = node["optional"]
    limit = None
    if "usageLimit" in node:
        if node["usageLimit"].kind != "once_per_turn":
            raise Missing("rider:usageLimit")
        limit = f"{{ marks := [{{ id := {record.base + getattr(record, 'offset', 0)} }}] }}"
    # A mastery property acts after the damage. At the hit itself, Tactical Master could not take its place any more.
    late = trigger.dealt or record.kind == "mastery"
    fields = record.map("hit", effect, out)
    if fields is None or "done" in fields:
        return
    base = record.base + getattr(record, "offset", 0)
    variants = fields.pop("variants", [(None, None)])
    for i, (word, x) in enumerate(variants):
        name = "reaction" + (word or "").capitalize()
        text = {k: v.replace("§x§", x) if x and isinstance(v, str) else v for k, v in fields.items()}
        out.defs.append(where(f"{name} : ReactionSpec", {
            "id": f"⟨{base + i}⟩", "magic": ".mundane", "trigger": ".struck" if late else text.get("trigger", ".attackHit"), "role": ".source",
            "requires": f"[.hasFeature ⟨{base + (0 if fields.get('free') else i)}⟩" + (", .ownTurn" if getattr(trigger, "own_turn", False) else "") + "]", "occasions": lean(occasion), "aim": text.get("aim", ".target"), "most": text.get("most"),
            "responseTargeting": text.get("responseTargeting"),
            "forced": None if optional else "true", "cost": text["cost"].replace("§marks§", f"[{{ id := {base} }}]") if "cost" in text else limit, "alters": text.get("alters"), "body": text["body"]}))
        out.reactions.append(name)
        full = f"srd-{record.word}" + (f"/{word}" if word else "")
        out.verbs.append((full, "reaction", base + i))
        if not fields.get("free"):
            out.grants.append((full, f"fun c => c.learn ⟨{base + i}⟩"))
    if fields.get("free"):
        # The choice is made with each hit, not on the sheet.
        out.grants.append((f"srd-{record.word}", f"fun c => c.learn ⟨{base}⟩"))


@maps("hit", "add_attack_damage_dice")
def add_attack_damage_dice(node, out):
    dice = node["dice"]
    if not isinstance(node["damageType"], str):
        if node["damageType"].kind != "choose_one_from" or dice.kind != "class_level_table":
            raise Missing("hit:damage type")
        steps = ", ".join(f"({t['atLevel']}, {t['count']}, {dice['dieSize']})" for t in dice["dice"])
        return {"alters": f"[.addPackets [{{ dice := .byLevel [{steps}], type := .fixed §x§ }}]]", "body": "[]", "free": True,
                "variants": [(t, f".{t}") for t in node["damageType"]["options"]]}
    node.want("damageType", "same_as_attack")
    if dice.kind != "class_level_table" or [(t["atLevel"], t["count"]) for t in dice["dice"]] != [(2 * n - 1, n) for n in range(1, 11)]:
        raise Missing("hit:dice that no word of the model has")
    return {"alters": f"[.addPackets [{{ dice := .dice .halfLevel {dice['dieSize']}, type := .weapon }}]]", "body": "[]"}


@maps("hit", "save_gate")
def save_gate(node, out):
    dc = node["dc"]
    if dc.kind != "weapon_attack_dc" or dc["base"] != 8:
        raise Missing(f"dc:{dc.kind}")
    fail = node["onFail"]
    if fail.kind != "apply_condition" or fail["condition"] != "prone" or node["onSuccess"].kind != "none":
        raise Missing("hit:save_gate(outcome)")
    # The DC goes by the ability of the attack: the sheet knows with which one its weapon is used.
    return {"variants": [("str", ".str"), ("dex", ".dex")],
            "body": f"[{{ op := .saveRoll .{node['ability']} (.ability §x§) }}, {{ op := .applyEffect prone .target, guard := .notSaved }}]"}


@maps("hit", "modify_roll_advantage")
def modify_roll_advantage(node, out):
    """Sap: "Disadvantage on its next attack roll before the start of your next turn"."""
    if node["mode"] == "advantage":
        return vex(node, out)
    if node["on"] != ["attack_roll"] or node["count"] != 1 or node["mode"] != "disadvantage":
        raise Missing("hit:modify_roll_advantage")
    ends = node["expiresOn"]
    if getattr(ends, "kind", ends) != "target_uses_or_turn_start":
        raise Missing(f"hit:until {getattr(ends, 'kind', ends)}")
    ident = f"⟨{out.record.base}⟩"
    out.defs.append(where("effect : EffectKind", {"id": ident, "contribution": "{ attackModes := { dis := 1 } }",
                                                  "expiry": ".startOfSource 1", "endsOn": "[.attacks]"}))
    out.effects.append("effect")
    out.effect_names[str(out.record.base)] = [out.record.word]
    return {"body": "[{ op := .applyEffect effect .target }]"}


def vex(node, out):
    """"Advantage on your next attack roll against that creature before the end of your next turn", whoever's turn it is now."""
    ends = node["expiresOn"]
    if node["on"] != ["attack_roll"] or node["count"] != 1 or getattr(ends, "kind", ends) != "end_of_next_turn":
        raise Missing("hit:advantage")
    base, word = out.record.base, out.record.word
    out.defs.append(where("effect : EffectKind", {"id": f"⟨{base}⟩", "expiry": ".endOfSource 1", "endsOn": "[.attackedBySource]",
                                                  "markModes": "{ adv := 1 }", "perSource": "true"}))
    out.defs.append(where("vexed : ReactionSpec", {
        "id": f"⟨{base}⟩", "magic": ".mundane", "trigger": ".struck", "role": ".source", "requires": f"[.hasFeature ⟨{base}⟩]",
        "occasions": f"[[.weapon, .didDamage, .withTag (.mastery {base})]]", "aim": ".target", "forced": "true", "body": "[{ op := .applyEffect effect .target }]"}))
    out.effects.append("effect")
    out.reactions.append("vexed")
    out.effect_names[str(base)] = [word]
    out.grants.append((f"srd-{word}", f"fun c => c.learn ⟨{base}⟩"))
    return {"done": True}


@maps("hit", "follow_up_attack")
def follow_up_attack(node, out):
    """Cleave. The second creature is whom the caller names with the answer, `near-<word>`."""
    node.want("weapon", "same_weapon"), node.want("attackRange", "melee")
    bonus = {"negative_only": ".weaponRest", "added": ".weaponAbility"}[node["damageAbilityModifier"]]
    target = node["target"]
    if target.kind != "different_creature_near_first_target":
        raise Missing("hit:follow_up_attack(target)")
    target.want("alsoWithin", "your_reach"), target.want("notAttackedThisTurn", False), target.want("withinFeetOfFirstTarget", 5)
    out.record.ignored["follow_up_attack.target"] = "geometry is a caller eligibility fact; the model validates selected count, identities and life"
    n = out.record.base + 90
    out.words.append((f"near-{out.record.word}", f".inside ⟨{n}⟩"))
    return {"trigger": ".struck", "aim": f".each (.told (.inside ⟨{n}⟩))", "most": "some 1", "body": f"followUp {bonus}",
            "responseTargeting": "some { targeting := .creatures 1 (others := true), except := [.target] }",
            "cost": "{ budget := { extras := 1 }, marks := §marks§ }"}


@maps("hit", "reroll_weapon_damage_dice")
def savage(node, out):
    """Savage Attacker. The caller gives the sum of the dice, and either of two rolls has the same bounds."""
    node["choose"], node["diceScope"]
    out.record.outside = "the caller gives the sum of the dice, and either of two rolls has the same bounds"
    return {"done": True}


@maps("hit", "speed_delta")
def slow(node, out):
    """The mastery property Slow. "If the creature is hit more than once by weapons that have this property, the Speed
    reduction doesn't exceed 10 feet": there is one effect, whoever causes it."""
    delta, ends = node["deltaFeet"], node["expiresOn"]
    if ends.kind != "start_of_attacker_next_turn" or delta % 5 or node["maximumReductionFeet"] != -delta:
        raise Missing("hit:speed_delta")
    base = out.record.base
    out.defs.append(where("effect : EffectKind", {"id": f"⟨{base}⟩", "expiry": ".startOfSource 1", "speed": f"{{ plus := {delta // 5} }}"}))
    out.effects.append("effect")
    out.effect_names[str(base)] = [out.record.word]
    return {"body": "[{ op := .applyEffect effect .target }]"}


def frenzy(node, out):
    """"If you use Reckless Attack while your Rage is active, you deal extra damage to the first target you hit on your turn with a
    Strength-based attack." The Rage is the hand-written one: its record leaves out the Strength Advantage."""
    record, base, e, t = out.record, out.record.base, node["effect"], node["trigger"]
    node.want("prerequisite", "rage_active_and_reckless_attack_used_this_turn"), node.want("optional", False)
    node.want("hitLimit", "first_target_hit_this_turn"), e.want("damageType", "same_as_attack"), t.want("on", "attack_hit")
    [one] = t["filter"]["anyOf"]
    one.want("attackAbility", "str"), one.want("turn", "your_turn")
    if node["usageLimit"].kind != "once_per_turn" or t.kind != "attack_outcome" or e.kind != "add_attack_damage_dice" or e["dice"].kind != "rage_damage_bonus":
        raise Missing("frenzy:shape")
    rage = next(p for p in record.library["barbarian_rage"]["mechanics"]["phases"][0]["effects"] if p["kind"] == "modify_damage_numeric")["delta"]
    steps = [(1, rage["base"])] + [(x["atLevel"], x["value"]) for x in rage["tiers"]]
    dice = ", ".join(f"({a}, {n}, {e['dice']['dieSize']})" for a, n in steps)
    out.imports |= {"Dnd.Features.Rage", "Dnd.Content.BarbarianRecklessAttack"}
    out.defs.append(where("reaction : ReactionSpec", {
        "id": f"⟨{base}⟩", "magic": ".mundane", "trigger": ".attackHit", "role": ".source",
        "requires": f"[.hasFeature ⟨{base}⟩, .ownTurn, .hasEffect Rage.effect.id, .hasEffect BarbarianRecklessAttack.effect.id]",
        "occasions": "[[.ability .str, .weapon], [.ability .str, .withTag .unarmed]]", "aim": ".target", "compulsory": "true",
        "cost": f"{{ marks := [{{ id := {base} }}] }}", "alters": f"[.addPackets [{{ dice := .byLevel [{dice}], type := .weapon }}]]", "body": "[]"}))
    out.reactions.append("reaction")
    out.verbs.append((f"srd-{record.word}", "reaction", base))
    out.grants.append((f"srd-{record.word}", f"fun c => c.learn ⟨{base}⟩"))
