"""Rules about the Attack action: what may take the place of an attack, two Light weapons, Unarmed Strikes.
The rules themselves are in `Dnd/Features/AttackAction.lean`."""
from core import Missing, maps
from kinds.answers import answer
from lean import lst, where


@maps("casting", "replace_attack")
def replace_attack(node, rule):
    rule.cost = {"attacksLeft": 1}
    rule.instead = True


def learns(out, feature):
    out.grants.append((f"srd-{out.record.word}", f"fun c => c.learn {feature}"))


@maps("feature", "light_property_extra_attack_timing")
def nick(node, out):
    r = node["replacement"]
    if (r["from"], r["to"]) != ("bonus_action", "attack_action") or node["trigger"].kind != "light_property_extra_attack":
        raise Missing("light:timing")
    if node["usageLimit"].kind != "once_per_turn":
        raise Missing("light:usageLimit")
    node.want("optional", True)
    learns(out, "AttackAction.nick")


@maps("feature", "light_extra_attack_damage_ability_modifier")
def two_weapons(node, out):
    e, t = node["effect"], node["trigger"]
    if (e.kind, t.kind) != ("permit_attack_damage_ability_modifier", "light_property_extra_attack_damage_roll"):
        raise Missing("light:damage")
    e.want("appliesWhen", "not_already_adding_ability_modifier"), e.want("modifierSource", "attack_ability_modifier")
    if t["attackWeapon"].kind != "weapon_with_light_property":
        raise Missing("light:weapon")
    node.want("optional", True)
    learns(out, "AttackAction.twoWeapons")


@maps("effect", "make_weapon_attack")
def make_weapon_attack(node, place):
    raise Missing("effect:make_weapon_attack(with others)")


def spell_strike(node, rule):
    """True Strike: one attack with the weapon, made with the spellcasting ability."""
    node.want("abilityOverride", "spellcasting"), node.want("weapon", "material_component")
    if node["damageTypeChoice"] != ["radiant", "weapon_normal"]:
        raise Missing("effect:make_weapon_attack(type)")
    more, rule.ability = node["bonusDamage"], True
    a = more["amount"]
    if a.kind != "threshold_tiers":
        raise Missing(f"amount:{a.kind}")
    a.want("axis", "character")
    sides = a["base"]["dieSize"]
    steps = [(1, a["base"]["dice"])] + [(t["atLevel"], t["override"]["dice"]) for t in a["tiers"]]
    dice = "[" + ", ".join(f"({n}, {k}, {sides})" for n, k in steps) + "]"
    x = rule.choose("DamageKind", [("radiant", ".fixed .radiant"), ("weapon", ".weapon")])
    return ".creatures 1 (others := true)", [], [
        "{ op := .attackRoll (.weaponWith a) }",
        f"{{ op := .damage [{{ dice := .weapon, bonus := .weaponWith a, type := {x} }}, {{ dice := .byLevel {dice}, type := .fixed .{more['damageType']} }}], guard := .hit }}",
        "{ op := .aftermath, guard := .hit }"]


@maps("feature", "sacred_weapon")
def sacred_weapon(node, out):
    record, base = out.record, out.record.base
    cost, bonus, spends, lasts = node["activationCost"], node["attackRollBonus"], node["spends"], node["duration"]
    if (cost.kind, cost["action"], bonus.kind, node["target"].kind) != ("standard_action", "attack", "ability_modifier", "held_melee_weapon"):
        raise Missing("sacred_weapon:shape")
    bonus.want("appliesTo", "imbued_weapon_attack_rolls"), lasts.want("unit", "minute")
    if node["hitDamageType"]["choice"] != ["normal", "radiant"]:
        raise Missing("sacred_weapon:type")
    record.close(node["light"])
    record.ignored["sacred_weapon.light"] = "light and sight are caller facts"
    for end in lasts["endsOn"]:
        if end == "dismiss_no_action":
            record.cut("ending the effect at will")
        elif end == "not_carrying_weapon":
            record.ignored["sacred_weapon.not_carrying_weapon"] = "what a creature carries is not part of the model"
        elif end != "use_feature_again":
            raise Missing(f"sacred_weapon:{end}")
    record.cut("imbuing another weapon than the first one of the sheet")
    out.defs += [
        where("effect : EffectKind", {"id": f"⟨{base}⟩", "expiry": f".startOfSource {10 * lasts['amount']}",
              "modifiers": f"[{{ of := [.attack 0, .withoutTag .ranged], toHit := .ability .{bonus['ability']}, least := some {bonus['minimum']} }}]"}),
        '/-- "When you take the Attack action": it opens that action. -/\n'
        + where("action : ActionSpec", {
            "id": f"⟨{base}⟩", "magic": ".mundane", "requires": f"[.hasFeature ⟨{base}⟩]",
            "cost": f"{{ budget := {{ actions := 1 }}, resource := some (⟨{record.ids[spends['resourceUnitId']][0]}⟩, {spends['amount']}) }}",
            "targeting": ".self", "body": "AttackAction.take.body ++ [{ op := .applyEffect effect .source }]"})]
    out.actions.append("action")
    out.effects.append("effect")
    out.effect_names[str(base)] = [record.word.removeprefix("paladin-")]
    out.verbs.append((f"srd-{record.word}", "action", base))
    answer(out, 1, "radiant", ".attackHit", ".source", [], None, [".hasEffect effect.id"], "[[.attack 0, .withoutTag .ranged]]",
           aim=".target", alters="[.retype .radiant]")
    # Every use of the pool brings it along.
    pool = record.library[spends["resourceUnitId"]]["mechanics"]["resource"]["cap"]
    if pool["kind"] != "fixed":
        raise Missing(f"uses:{pool['kind']}")
    out.grants.append((f"srd-{record.word}", f"sharing ⟨{base}⟩ ⟨{record.ids[spends['resourceUnitId']][0]}⟩ {pool['uses']}"))


@maps("feature", "grappler")
def grappler(node, out):
    record, base = out.record, out.record.base
    adv, punch = node["attackAdvantage"], node["punchAndGrab"]
    if adv["on"] != ["attack_roll"]:
        raise Missing("grappler:advantage")
    adv.want("mode", "advantage"), adv.want("target", "creature_grappled_by_you")
    if punch["options"] != ["damage", "grapple"] or punch["usageLimit"].kind != "once_per_turn":
        raise Missing("grappler:punch and grab")
    punch.want("trigger", "attack_action_unarmed_strike_hit_on_turn")
    record.close(node["fastWrestler"])
    record.ignored["grappler.fastWrestler"] = "the caller counts the steps of a path"
    out.imports.add("Dnd.Features.Grapple")
    out.passives.append(f"{{ feature := ⟨{base}⟩, holds := [(.grappled, {{ adv := 1 }})] }}")
    out.borrow("Grapple.grappled")
    answer(out, 0, "punch", ".struck", ".source", [], f"{{ marks := [{{ id := {base} }}] }}", [f".hasFeature ⟨{base}⟩", ".ownTurn"],
           "[[.withTag .unarmed]]", aim=".target", largerBy="some 1", body_term="Grapple.hold Grapple.grappled")
    learns(out, f"⟨{base}⟩")


@maps("feature", "attack_roll_defense_choice")
def defensive_tactics(node, out):
    record, base = out.record, out.record.base
    node["choice"].want("kind", "choose_one"), node["choice"]["replaceOn"]
    for k, o in enumerate(node["options"]):
        ident, roll = base + 20 * k, o["attackRoll"]
        roll.want("mode", "disadvantage")
        if o["id"] == "escape_the_horde" and o["trigger"].kind == "opportunity_attack":
            out.imports.add("Dnd.Features.Opportunity")
            out.passives.append(f"{{ feature := ⟨{ident}⟩, guards := [(.announced Opportunity.steps, {{ dis := 1 }})] }}")
        elif o["id"] == "multiattack_defense" and o["trigger"].kind == "hit_by_attack_roll":
            roll.want("appliesTo", "same_attacker_against_self"), roll.want("until", "end_of_current_turn")
            out.defs.append(where("wary : EffectKind", {"id": f"⟨{ident}⟩", "expiry": ".endOfTurn", "sourceModes": "{ dis := 1 }", "perSource": "true"}))
            out.effects.append("wary")
            out.effect_names[str(ident)] = []
            answer(out, 20 * k, "defense", ".struck", ".target", ["{ op := .applyEffect wary .target }"], None, [f".hasFeature ⟨{ident}⟩"],
                   aim=".source", forced="true")
            out.verbs.pop()
        else:
            raise Missing(f"defense:{o['id']}")
        out.grants.append((f"srd-{record.word}/{o['id'].replace('_', '-')}", f"fun c => c.learn ⟨{ident}⟩"))


def only(items, what):
    """The only one of a list."""
    if len(items) != 1:
        raise Missing(f"{what}:several")
    return items[0]


def own_effects(node):
    """The effects on oneself of the only phase."""
    phase = only(node["phases"], "phase")
    if phase.kind != "direct" or phase["attachment"].kind != "self":
        raise Missing("phase:not on oneself")
    return phase["effects"]


def free_choice(node, out):
    """What costs nothing but its "once per turn": Action Surge and Reckless Attack."""
    record, effects = node.record, own_effects(node)
    if node["usageLimit"].kind != "once_per_turn":
        raise Missing("usageLimit:other")
    if [e.kind for e in effects] == ["grant_extra_action"]:
        limit = effects[0]["restriction"]
        if limit.kind != "exclude" or limit["actions"] != ["magic"] or node["resource"].kind != "use_count":
            raise Missing("effect:grant_extra_action(other)")
        node["resetCadence"].kind
        from kinds.uses_use_count import number
        out.imports.add("Dnd.Features.ActionSurge")
        out.verbs.append((f"srd-{record.word}", "action", 60))
        out.grants.append((f"srd-{record.word}", f"fun c => c.learn ActionSurge.feature (some (ActionSurge.resource, {number(node['resource']['cap'])}))"))
        return
    reckless(node, out, effects)


def reckless(node, out, effects):
    """"When you make your first attack roll on your turn": it opens the Attack action, if no attack was made yet in this turn."""
    base, life = out.record.base, node["ongoingFeature"]["lifecycle"]
    node["ongoingFeature"].want("activationTiming", "first_attack_roll"), life.want("initialExpiration", "start_of_next_turn")
    if life.kind != "turn_boundary" or len(effects) != 2:
        raise Missing("reckless:shape")
    mine, theirs = effects
    for e, whose in ((mine, "self_roll"), (theirs, "rolls_against_self")):
        if e.kind != "modify_roll_advantage" or e["on"] != ["attack_roll"]:
            raise Missing("reckless:effects")
        e.want("mode", "advantage"), e.want("affects", whose)
    a = only(mine["abilityFilter"], "abilityFilter")
    out.record.cut("attacking recklessly with a first attack that is not one of the Attack action")
    out.defs += [
        where("effect : EffectKind", {"id": f"⟨{base}⟩", "expiry": ".startOfSource 1", "contribution": "{ defenseModes := { adv := 1 } }",
              "modifiers": f"[{{ of := [.ability .{a}], modes := {{ adv := 1 }} }}]"}),
        "/-- An attack roll was made in this turn. -/\n" + f"def attacked : Mark := {{ id := {base + 1} }}",
        where("notes (id : Nat) (t : Trigger) : ReactionSpec", {
            "id": "⟨id⟩", "magic": ".mundane", "trigger": "t", "role": ".source", "requires": f"[.hasFeature ⟨{base}⟩]", "aim": ".self", "forced": "true",
            "body": "[{ op := .mark attacked .source }]"}),
        where("action : ActionSpec", {
            "id": f"⟨{base}⟩", "magic": ".mundane", "requires": f"[.hasFeature ⟨{base}⟩, .ownTurn, .unmarked attacked]",
            "cost": f"{{ budget := {{ actions := 1 }}, marks := [{{ id := {base} }}] }}",
            "targeting": ".self", "body": "AttackAction.take.body ++ [{ op := .applyEffect effect .source }]"})]
    out.actions.append("action")
    out.reactions += [f"(notes {base} .attackHit)", f"(notes {base + 1} .attackMissed)"]
    out.effects.append("effect")
    out.effect_names[str(base)] = ["reckless-attack"]
    out.verbs.append((f"srd-{out.record.word}", "action", base))
    learns(out, f"⟨{base}⟩")


def retaliation(node, out):
    record, base = node.record, node.record.base
    when, effect = node["activationCost"]["trigger"], only(own_effects(node), "effect")
    limit = effect["restriction"]
    act = only(limit["actions"], "restriction")
    if effect.kind != "grant_extra_action" or when.kind != "takes_damage_from_creature" or when["rangeFeet"] != 5 or limit.kind != "allow_only" or act["action"] != "attack" \
            or act["attackLimit"].kind != "attack_count" or act["attackLimit"]["count"] != 1 or node["resource"]["cap"].kind != "unlimited":
        raise Missing("retaliation:shape")
    node["resource"].kind, node["resetCadence"].kind
    answer(out, 0, "strikeBack", ".damaged", ".target", [], "{ budget := { reactions := 1 } }", [f".hasFeature ⟨{base}⟩"], "[[.untold .far]]",
           aim=".source", melee="true", body_term="Basic.weaponHit")
    learns(out, f"⟨{base}⟩")
